// Starshell over the target: North Cape, 26 December 1943 (Fraser §76: "the starshell and searchlights of the
// surrounding ships"; §67 after 19:01, star shell over her "like a chandelier"). A moonless overcast polar night
// (new moon on 27 December): apart from her own fires, all the light there was came from star shell, each a flare
// candle burning under a parachute for some 30-45 s, drifting with the gale as it sank. Representative values, no
// Admiralty figures to hand: some 4e5 cd, burst 350-500 m up, a few hundred metres to a kilometre beyond the target
// from the ship that fired it, coming down at 4-5 m/s; the next shell bursts before the last burns out, so that
// several hang over her at once.
// What they light - the ship, the sea, the smoke - is handed to main.js as the key light: their illuminance
// summed, its direction weighted by each flare's share, so that the shadows move as they drift; the light thrown
// back by the sea and the smoke as a fill. Drawn: the candle (a point far brighter than anything about it: bloom),
// the glow of the haze round it (single scattering from a point source, L = sigma I / (4 b) at the closest
// distance b of the line of sight) and the flare's own smoke above it, lit from below. A gun flash on a ship of
// the scene when it fires, the shell bursting some seconds later; the others come from ships out in the dark.
import * as T from 'three';

const LUX = 31650;   // irradiance of one scene unit, lux (post.js: SUN_E = 4 stands for ~126,600 lux)
// a magnesium / sodium nitrate candle: a yellowish white, normalised to unit luminance
const TINT = new T.Vector3(1, .86, .64).multiplyScalar(1 / (.2126 + .7152 * .86 + .0722 * .64));

const VERT = /* glsl */`
in vec3 iPos;
in vec4 iData;    // kind (0 candle, 1 glow, 2 smoke), size (m), intensity (cd/31650, pre-exposed), length (m)
uniform float uPx;
out vec2 vUv;
out float vKind, vI, vSize, vDist, vLen;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float kind = iData.x, d = distance(iPos, cameraPosition);
  vec3 w;
  if (kind < 1.5) {
    // the candle never smaller than a few pixels: its light, not its size, is what is seen
    float s = kind < .5 ? max(iData.y, d * uPx * 3.0) : iData.y;
    w = iPos + (right * position.x + up * position.y) * s; vSize = s;
  } else {
    // the smoke stands up from the candle, a ribbon turned to the camera about the vertical
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), iPos - cameraPosition));
    float h = position.y * .5 + .5;
    w = iPos + side * position.x * iData.y * (.35 + .65 * h) + vec3(0.0, h * iData.w, 0.0); vSize = iData.y;
  }
  vUv = position.xy; vKind = kind; vI = iData.z; vDist = d; vLen = iData.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uTint;
uniform float uSigma;
in vec2 vUv;
in float vKind, vI, vSize, vDist, vLen;
out vec4 fragColor;
void main() {
  float r = length(vUv);
  vec3 L;
  if (vKind < .5) {
    // the candle's intensity spread as a small gaussian: peak I / (2 pi s^2), its integral the intensity
    float s = vSize / 2.5, m = r * vSize / s;
    L = min(uTint * vI / (6.2832 * s * s) * exp(-.5 * m * m), vec3(6e4));
  } else if (vKind < 1.5) {
    float b = r * vSize + 6.0;
    L = uTint * (uSigma * vI / (4.0 * b)) * (1.0 - smoothstep(.5, 1.0, r));
  } else {
    // white smoke, single scattering of the light from below: ~0.02 I / h^2
    float h = (vUv.y * .5 + .5) * vLen + 2.5;
    L = uTint * (.02 * vI / (h * h)) * (1.0 - smoothstep(.25, 1.0, abs(vUv.x))) * (1.0 - smoothstep(.75, 1.0, vUv.y * .5 + .5));
  }
  fragColor = vec4(L * exp(-uSigma * vDist), 0.0);
}`;

const lerp = (r, u) => r[0] + (r[1] - r[0]) * u;

export class Starshell {
  constructor(app, cfg) {
    this.app = app; this.cfg = cfg;
    this.flares = []; this.flashes = []; this.wait = 0; this.lux = 0;
    this.N = 4 * ((cfg.max ?? 7) + 4);
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new T.InstancedBufferAttribute(new Float32Array(this.N * 3), 3); this.aPos.setUsage(T.DynamicDrawUsage);
    this.aData = new T.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); this.aData.setUsage(T.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iData', this.aData); g.instanceCount = 0;
    this.material = new T.ShaderMaterial({
      glslVersion: T.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
      uniforms: { uPx: { value: .001 }, uSigma: { value: 3e-4 }, uTint: { value: TINT.clone() } },
      transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    });
    // drawn before the smoke (renderOrder 10-12), so that a plume in front of a flare dims it
    this.mesh = new T.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
    this.mesh.name = 'Starshell';
    app.scene.add(this.mesh);
    this.fill = { sky: new T.Color(), ground: new T.Color(), intensity: 0 };
    this.reset();
  }

  // the scene opens with the shells of the last minutes already over her, each at its own age
  reset() {
    this.flares.length = 0; this.flashes.length = 0; this.wait = lerp(this.cfg.interval, Math.random());
    const n = Math.round((this.cfg.max ?? 7) * .6);
    for (let i = 0; i < n; i++) { const f = this.spawn(false); f.age = f.burn * (i + Math.random()) / n; f.pos.y -= f.age * this.cfg.descent; }
  }

  spawn(fired = true) {
    const c = this.cfg, R = Math.random, centre = this.app.ship.root.position;
    // fired by one of the scene's ships (her gun flash is seen), or by one of those out in the dark beyond it
    const others = this.app.fleet.slice(1).filter((s) => s.root.visible);
    const src = fired && others.length && R() < .45 ? others[Math.floor(R() * others.length)] : null;
    let az = R() * Math.PI * 2;
    // a shell is burst beyond the target, so that she stands out against the light from where it was fired
    if (src) { const v = src.root.position.clone().sub(centre); az = Math.atan2(v.x, v.z) + Math.PI + (R() - .5) * 1.6; }
    const dist = lerp(c.range, R());
    const f = {
      pos: new T.Vector3(centre.x + Math.sin(az) * dist, lerp(c.height, R()), centre.z + Math.cos(az) * dist),
      burn: lerp(c.burn, R()), I: lerp(c.candela, R()), seed: R() * 100, age: 0, cur: 0,
    };
    if (src) {
      // flight time to the burst; the flash on the ship's side, her report arriving at the speed of sound
      f.age = -lerp(c.tof, R());
      const at = src.root.position.clone().add(new T.Vector3((R() - .5) * 60, 9 + R() * 5, (R() - .5) * 60));
      this.flashes.push({ at, t: 0 });
      this.app.audio?.event?.('explosion', at, .08);
    }
    this.flares.push(f);
    return f;
  }

  intensity(f) {
    const a = f.age;
    if (a < 0 || a > f.burn) return 0;
    const left = f.burn - a;
    let k = Math.min(1, a / .6) * Math.min(1, left / 3);
    k *= 1 + .07 * Math.sin(a * 41 + f.seed) + .05 * Math.sin(a * 17.3 + 2 * f.seed) + .08 * Math.sin(a * 3.1 + .7 * f.seed);
    // burning out it sputters
    if (left < 3.5) k *= .55 + .45 * Math.max(0, Math.sin(a * 29 + f.seed) * Math.sin(a * 11.7));
    return f.I * k;
  }

  update(dt) {
    const c = this.cfg, wind = this.app.effects?.wind ?? new T.Vector3();
    this.wait -= dt;
    const burning = this.flares.filter((f) => f.age < f.burn).length;
    if (this.wait <= 0 && burning < (c.max ?? 7)) { this.spawn(); this.wait = lerp(c.interval, Math.random()); }
    for (const f of this.flares) {
      f.age += dt;
      // under its parachute the candle goes with the wind
      if (f.age > 0) { f.pos.addScaledVector(wind, c.drift * dt); f.pos.y -= c.descent * dt; }
      f.cur = this.intensity(f);
    }
    this.flares = this.flares.filter((f) => f.age < f.burn + 1 && f.pos.y > 20);
    for (const fl of this.flashes) fl.t += dt;
    this.flashes = this.flashes.filter((fl) => fl.t < .12);

    // the sprites
    const K = this.app.preExposure ?? 1, P = this.aPos.array, Q = this.aData.array;
    let n = 0;
    const put = (p, kind, size, I, len) => {
      if (n >= this.N) return;
      P.set([p.x, p.y, p.z], n * 3); Q.set([kind, size, I / LUX * K, len], n * 4); n++;
    };
    for (const f of this.flares) {
      if (f.cur <= 0) continue;
      put(f.pos, 0, .4, f.cur, 0);
      put(f.pos, 1, 1600, f.cur, 0);
      put(f.pos, 2, 3 + Math.min(f.age, 30) * .25, f.cur, Math.min(f.age * c.descent, 170));
    }
    // a 4-inch flash: some 1e7 cd for a tenth of a second
    for (const fl of this.flashes) { const k = 1 - fl.t / .12; put(fl.at, 0, 2, 1.5e7 * k, 0); put(fl.at, 1, 500, 1.5e7 * k, 0); }
    this.mesh.geometry.instanceCount = n;
    this.aPos.needsUpdate = this.aData.needsUpdate = true;
    const cam = this.app.camera;
    this.material.uniforms.uPx.value = 2 * Math.tan(T.MathUtils.degToRad(cam.fov) / 2) / Math.max(1, this.app.size?.h ?? 1080);
    this.material.uniforms.uSigma.value = 3 / Math.max(2000, this.app.env.visibilityMetres ?? 10000);
    this.mesh.visible = !this.app.deep;
  }

  // the light at the ship: { dir, col (pre-exposed irradiance), lux } or null
  light(target, K) {
    if (this.app.deep) { this.fill.intensity = 0; return null; }
    const wind = this.app.effects?.wind, wl = wind ? Math.hypot(wind.x, wind.z) : 0, sigma = this.material.uniforms.uSigma.value;
    const dir = new T.Vector3(), v = new T.Vector3();
    let E = 0;
    for (const f of this.flares) {
      if (f.cur <= 0) continue;
      v.copy(f.pos).sub(target);
      const r = v.length(), h = Math.hypot(v.x, v.z);
      // her own smoke streams away downwind: a flare beyond it lights her through it
      const down = wl > .1 && h > 1 ? Math.max(0, (v.x * wind.x + v.z * wind.z) / (h * wl)) : 0;
      const e = f.cur / (r * r) * Math.exp(-sigma * r) * (1 - (this.cfg.smoke ?? 0) * down);
      dir.addScaledVector(v, e / r); E += e;
    }
    this.lux = E;
    if (E <= 0) { this.fill.intensity = 0; return null; }
    dir.normalize();
    if (dir.y < .08) { dir.y = .08; dir.normalize(); }
    // thrown back: the underside of the smoke and the cloud deck above the flares, and the sea
    this.fill.sky.setRGB(TINT.x * .14, TINT.y * .14, TINT.z * .14);
    this.fill.ground.setRGB(TINT.x * .04, TINT.y * .04, TINT.z * .04);
    this.fill.intensity = E / LUX * K;
    return { dir, col: TINT.clone().multiplyScalar(E / LUX * K), lux: E };
  }

  dispose() {
    this.app.scene.remove(this.mesh);
    this.mesh.geometry.dispose(); this.material.dispose();
    this.fill.intensity = 0;
  }
}
