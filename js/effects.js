// Particle effects: funnel smoke, bow spray, rain, lightning bolts.
import * as THREE from 'three';
import { GLSL_COMMON } from './gpu.js';
import { SKY_LOOKUP_GLSL } from './atmosphere.js';
import { BattleFire } from './battle-fire.js';

const FUNNEL = new THREE.Vector3(0, 26.6, 8.4);   // model space, under the funnel cap

const P_VERT = /* glsl */`
in vec3 iPos;
in vec4 iData;   // x size, y rotation, z alpha, w atlas cell
in vec3 iColor;  // albedo (lit) or emission (additive)
in float iGlow;  // emission of fire-lit smoke just above the flames
in vec4 iAxis;   // xyz axis of a flame tongue, w its elongation (0: an ordinary round puff)
out vec2 vUv;
out vec3 vWorld;
out vec4 vData;
out vec3 vColor;
out vec3 vRight;
out vec3 vUp;
out float vGlow;
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float c = cos(iData.y), s = sin(iData.y);
  vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
  vec3 wp = iPos + (right * q.x + up * q.y) * iData.x;
  vRight = right * c + up * s;
  vUp = -right * s + up * c;
  if (iAxis.w > 0.0) {
    // a flame tongue faces the camera but stays stretched along its own axis (foreshortened seen end-on)
    vec3 V = normalize(cameraPosition - iPos), ax = iAxis.xyz - V * dot(iAxis.xyz, V);
    float l = length(ax);
    vec3 u2 = l > 1e-3 ? ax / l : up, r2 = normalize(cross(u2, V));
    wp = iPos + (r2 * position.x + u2 * (position.y * (1.0 + iAxis.w * l))) * iData.x;
    vRight = r2; vUp = u2;
  }
  vUv = position.xy + 0.5;
  vWorld = wp;
  vData = iData;
  vColor = iColor;
  vGlow = iGlow;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const P_FRAG = /* glsl */`
${GLSL_COMMON}
${SKY_LOOKUP_GLSL}
uniform sampler2D tSmoke;
uniform sampler2D tCloudShadow;
uniform vec4 uCloudShadowRect;
uniform vec3 uKeyDir;
uniform vec3 uKeyColor;
uniform vec3 uAmbient;
uniform float uAdditive;
uniform float uSelfShadow; // how much an optically thick plume shades itself from the sun (0: thin wisps)
in vec2 vUv;
in vec3 vWorld;
in vec4 vData;
in vec3 vColor;
in vec3 vRight;
in vec3 vUp;
in float vGlow;
out vec4 fragColor;
void main() {
  float cell = mod(vData.w, 4.0);
  vec2 uv = (vUv + vec2(mod(cell, 2.0), floor(cell / 2.0))) * 0.5;
  vec4 t = texture(tSmoke, uv);
  if (vData.w > 3.5) {
    // Flame, sorted with the smoke it burns in: smoke in front hides it, smoke behind does not dim it. An
    // elongated soft tongue, hottest low in its body, its edge torn by the puff texture; the soot of a large
    // oil flame makes it partly opaque.
    float r = length((vUv - 0.5) * 2.0);
    float body = t.a * pow(max(0.0, 1.0 - r), 1.3);
    // the hot inner part of a tongue is yellow-white; its edges are orange to dull red
    float core = pow(body, 3.0);
    vec3 e = (vColor * body + vec3(1.0, 0.82, 0.5) * vColor.r * core * 1.6) * vData.z * mix(1.3, 0.5, vUv.y);
    float occ = clamp(body * vData.z * 0.3, 0.0, 1.0);
    vec3 col = aerialPerspective(e, vWorld, cameraPosition) - (1.0 - occ) * aerialPerspective(vec3(0.0), vWorld, cameraPosition);
    // never a NaN or an overflow into the half-float target (they come out as black or white specks)
    col = clamp(col, vec3(0.0), vec3(60.0));
    if (any(isnan(col)) || isnan(occ)) discard;
    fragColor = vec4(col, occ);
    return;
  }
  if (uAdditive > 0.5) {
    float r = length(vUv - 0.5) * 2.0;
    float glow = exp(-r * r * 3.5) * (0.6 + 0.4 * t.a);
    // Emission is dimmed by the same air as the hull, without adding the inscatter twice.
    vec3 e = vColor * glow * vData.z;
    fragColor = vec4(max(vec3(0.0), aerialPerspective(e, vWorld, cameraPosition) - aerialPerspective(vec3(0.0), vWorld, cameraPosition)), 0.0);
    return;
  }
  // a puff thins out as the camera enters it: inside a plume one sees wisps, not a flat grey wall
  float a = t.a * vData.z * smoothstep(0.15, 0.6, distance(cameraPosition, vWorld) / max(vData.x, 1.0));
  if (a < 0.004) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vRight * (t.r * 2.0 - 1.0) + vUp * (t.g * 2.0 - 1.0) + V * (t.b * 2.0 - 1.0));
  // thick oil smoke: billows with a lit and a shaded side, not an evenly lit veil
  float ndl = max(dot(n, uKeyDir) * mix(0.6, 0.92, uSelfShadow) + mix(0.4, 0.08, uSelfShadow), 0.0);
  float fwd = hgPhase(dot(-V, uKeyDir), 0.45) * 4.0 * PI;
  vec2 cuv = (vWorld.xz - uCloudShadowRect.xy) / uCloudShadowRect.zw;
  float csh = (cuv.x > 0.0 && cuv.x < 1.0 && cuv.y > 0.0 && cuv.y < 1.0) ? texture(tCloudShadow, cuv).r : 1.0;
  // A thick plume is lit on its sunward side only: seen with the sun behind the camera its face is bright,
  // seen against the sun it is dark (no volumetric shadowing; this stands in for it). It also hides the sky.
  float shade = mix(1.0, mix(0.2, 0.85, 0.5 + 0.5 * dot(V, uKeyDir)), uSelfShadow);
  vec3 lit = uKeyColor * csh * ndl * shade * mix(1.0, fwd, 0.35 * (1.0 - a)) / PI + uAmbient * mix(1.5, 1.1, uSelfShadow) / PI;
  vec3 col = vColor * lit + vec3(1.0, 0.42, 0.12) * vGlow;
  col = aerialPerspective(col, vWorld, cameraPosition);
  fragColor = vec4(col * a, a);
}
`;

class ParticleSystem {
  constructor(max, material) {
    this.max = max;
    this.list = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.aData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.aGlow = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.aAxis = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.aPos, this.aData, this.aCol, this.aGlow, this.aAxis]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos);
    g.setAttribute('iData', this.aData);
    g.setAttribute('iColor', this.aCol);
    g.setAttribute('iGlow', this.aGlow);
    g.setAttribute('iAxis', this.aAxis);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }
  add(p) { if (this.list.length < this.max) this.list.push(p); }
  shift(dx, dz) { for (const p of this.list) { p.pos.x -= dx; p.pos.z -= dz; } }
  update(dt, wind, cam, sort) {
    const alive = [];
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const k = 1 - Math.exp(-dt / p.drag);
      p.vel.x += (wind.x - p.vel.x) * k;
      p.vel.z += (wind.z - p.vel.z) * k;
      // Bent-over buoyant plume (Briggs): rise rate ~ t^(-1/3) until the final rise is reached.
      const lift = p.riseK ? (p.age < p.riseTf ? p.riseK * Math.pow(Math.max(p.age, 0.25), -1 / 3) : 0) : p.rise * Math.exp(-p.age / p.riseT);
      p.vel.y += (lift - p.vel.y) * k - p.gravity * dt;
      if (p.turbulence) {
        const phase = p.age * 0.8 + p.phase;
        p.vel.x += Math.sin(phase + p.pos.y * 0.08) * p.turbulence * dt;
        p.vel.z += Math.cos(phase * 0.73 + p.pos.y * 0.1) * p.turbulence * dt;
      }
      p.pos.addScaledVector(p.vel, dt);
      if (p.floor !== undefined && p.pos.y < p.floor) { p.pos.y = p.floor; p.vel.y = 0; p.life = Math.min(p.life, p.age + 0.6); }
      p.rot += p.spin * dt;
      alive.push(p);
    }
    this.list = alive;
    if (sort) {
      for (const p of alive) p.d2 = p.pos.distanceToSquared(cam);
      alive.sort((a, b) => b.d2 - a.d2);
    }
    const P = this.aPos.array, D = this.aData.array, C = this.aCol.array, G = this.aGlow.array, A = this.aAxis.array;
    let i = 0;
    for (const p of alive) {
      const t = p.age / p.life;
      const fadeIn = Math.min(1, p.age / p.fadeIn);
      const fadeOut = 1 - Math.pow(t, p.fadePow);
      P[i * 3] = p.pos.x; P[i * 3 + 1] = p.pos.y; P[i * 3 + 2] = p.pos.z;
      const growth = p.gravity ? Math.sqrt(t) : (1 - Math.exp(-p.age / 10)) / (1 - Math.exp(-p.life / 10));
      const size = p.size0 + (p.size1 - p.size0) * growth;
      D[i * 4] = size;
      D[i * 4 + 1] = p.rot;
      // Dilution conserves projected smoke mass as each puff entrains air and expands.
      const opticalDepth = p.alpha * (p.gravity ? 1 : Math.pow(p.size0 / size, 2));
      D[i * 4 + 2] = (1-Math.exp(-opticalDepth)) * fadeIn * fadeOut;
      D[i * 4 + 3] = p.cell + (p.flame ? 4 : 0);
      if (p.axis) { A[i * 4] = p.axis.x; A[i * 4 + 1] = p.axis.y; A[i * 4 + 2] = p.axis.z; A[i * 4 + 3] = p.stretch; } else A[i * 4 + 3] = 0;
      const g = p.colorEnd ? t : 0;
      C[i * 3] = p.color[0] + ((p.colorEnd?.[0] ?? 0) - p.color[0]) * g;
      C[i * 3 + 1] = p.color[1] + ((p.colorEnd?.[1] ?? 0) - p.color[1]) * g;
      C[i * 3 + 2] = p.color[2] + ((p.colorEnd?.[2] ?? 0) - p.color[2]) * g;
      G[i] = p.glow ? p.glow * Math.exp(-p.age / p.glowT) : 0;
      i++;
    }
    this.mesh.geometry.instanceCount = i;
    this.aPos.needsUpdate = this.aData.needsUpdate = this.aCol.needsUpdate = this.aGlow.needsUpdate = this.aAxis.needsUpdate = true;
  }
}

function particle(o) {
  return {
    pos: o.pos.clone(), vel: o.vel ? o.vel.clone() : new THREE.Vector3(), age: 0, life: o.life ?? 10,
    size0: o.size0 ?? 5, size1: o.size1 ?? 20, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * (o.spin ?? 0.2),
    alpha: o.alpha ?? 1, fadeIn: o.fadeIn ?? 0.5, fadePow: o.fadePow ?? 2, cell: Math.floor(Math.random() * 4),
    color: o.color ?? [0.3, 0.3, 0.3], colorEnd: o.colorEnd, drag: o.drag ?? 2, rise: o.rise ?? 0, riseT: o.riseT ?? 10,
    gravity: o.gravity ?? 0, floor: o.floor, riseK: o.riseK ?? 0, riseTf: o.riseTf ?? 0, glow: o.glow ?? 0, glowT: o.glowT ?? 1,
    turbulence: o.turbulence ?? 0, phase: Math.random() * Math.PI * 2,
    flame: !!o.flame, axis: o.axis, stretch: o.stretch ?? 0,
  };
}

// ---------------------------------------------------------------- rain
const RAIN_VERT = /* glsl */`
in vec3 iOff;
uniform vec3 uCamPos;
uniform vec3 uVel;
uniform vec3 uViewVelocity;
uniform vec3 uRainDrift;
uniform float uTime;
uniform float uBox;
out float vA;
out vec2 vUv;
void main() {
  vec3 p = iOff * uBox;
  p += uRainDrift;
  p = mod(p - uCamPos + uBox * 0.5, uBox) - uBox * 0.5 + uCamPos;
  vec3 relativeVelocity = uVel-uViewVelocity;
  vec3 dir = normalize(relativeVelocity);
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(dir, toCam));
  float len = length(relativeVelocity) * 0.016 * (0.6+0.4*iOff.z);
  vec3 wp = p + dir * position.y * len + side * position.x * (0.004+0.006*iOff.z);
  float d = length(cameraPosition - p);
  vA = smoothstep(uBox * 0.5, uBox * 0.2, d) * smoothstep(0.5, 2.5, d) * step(0.0, p.y);
  vUv = position.xy + 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
const RAIN_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uAlpha;
in float vA;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float a = vA * uAlpha * (1.0 - abs(vUv.x * 2.0 - 1.0)) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  fragColor = vec4(uColor * a, a);
}
`;

// ---------------------------------------------------------------- lightning bolt
function makeBolt(seed) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647); };
  const pts = [];
  const segs = 48;
  let x = 0, z = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    x += (rnd() - 0.5) * 70; z += (rnd() - 0.5) * 70;
    pts.push(new THREE.Vector3(x, 1.0 - t, z));
  }
  return pts;
}

export class Effects {
  constructor(app, tex) {
    this.app = app;
    this.group = new THREE.Group();
    this.group.name = 'Effects';
    const U = app.U;
    const lightU = {
      uKeyDir: app.oceanU.uKeyDir, uKeyColor: app.oceanU.uKeyColor, uAmbient: app.oceanU.uAmbient,
    };
    const mk = (additive) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: P_VERT, fragmentShader: P_FRAG,
      uniforms: { ...U, ...lightU, tSmoke: { value: tex.smoke }, uAdditive: { value: additive ? 1 : 0 }, uSelfShadow: { value: 0 } },
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    });
    // a Ten-Go screen of eight escorts needs room for their plumes too
    this.smoke = new ParticleSystem((app.fleet?.length ?? 1) > 2 ? 6500 : 1900, mk(false));
    this.spray = new ParticleSystem(2500, mk(false));
    this.smoke.mesh.renderOrder = 10;
    this.spray.mesh.renderOrder = 11;
    this.group.add(this.smoke.mesh, this.spray.mesh);
    this.battle=new BattleFire(app,ParticleSystem,particle,mk(false),mk(true));
    this.group.add(this.battle.group);

    // rain
    const RN = 9000;
    const rg = new THREE.InstancedBufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    rg.setIndex([0, 1, 2, 0, 2, 3]);
    const offs = new Float32Array(RN * 3);
    for (let i = 0; i < RN * 3; i++) offs[i] = Math.random();
    rg.setAttribute('iOff', new THREE.InstancedBufferAttribute(offs, 3));
    rg.instanceCount = 0;
    this.rainU = {
      uCamPos: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3(0, -9, 0) }, uTime: U.uTime,
      uViewVelocity:{value:new THREE.Vector3()},uRainDrift:{value:new THREE.Vector3()},
      uBox: { value: 60 }, uColor: { value: new THREE.Vector3(1, 1, 1) }, uAlpha: { value: 0 },
    };
    this.rain = new THREE.Mesh(rg, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, uniforms: this.rainU,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    }));
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 20;
    this.rainMax = RN;
    this.group.add(this.rain);

    // lightning bolt ribbon
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), this.boltMat);
    this.bolt.frustumCulled = false;
    this.bolt.visible = false;
    this.group.add(this.bolt);
    this.boltSeed = -1;

    this.smokeAcc = 0;
    this.sprayCooldown = 0;
    this.waterSamples = null;
    this.smokeAmount = 1;
    this.wind = new THREE.Vector3();
    this.previousCamera = null;
  }

  resize() {}
  samplePoints() { return []; }
  shift(dx, dz) {
    this.battle.shift(dx,dz);
    for (const s of [this.smoke, this.spray]) s.shift(dx, dz);
    if(this.previousCamera){this.previousCamera.x-=dx;this.previousCamera.z-=dz;}
    this.rainU.uRainDrift.value.x-=dx;this.rainU.uRainDrift.value.z-=dz;
  }
  onCut() { this.previousCamera=null;this.rainU.uViewVelocity.value.set(0,0,0); }
  renderOverlay() {}

  funnelWorld() { return FUNNEL.clone().applyMatrix4(this.app.ship.root.matrixWorld); }

  update(dt) {
    const app = this.app, ship = app.ship, env = app.env, cam = app.camera;
    // wind vector (world) for drifting smoke
    const ws = env.wind;
    this.wind.set(Math.cos(env.windDir) * ws, 0, Math.sin(env.windDir) * ws);
    this.battle.update(dt,this.wind);

    // funnel smoke
    this.smokePhase = (this.smokePhase ?? 0) + dt;
    for(const ship of app.fleet || [app.ship]) if (ship.ready) {
      // emission pulses: the boilers' output varies, giving a lumpy, irregular plume
      const pulse = .92+.08*Math.sin(this.smokePhase*.29+ship.length)*Math.sin(this.smokePhase*.13+1.3);
      const load=ship.engineLoad??.2, width=ship.definition.exhaustWidth;
      // fewer, smaller puffs from a destroyer's narrow funnels than from a capital ship's
      const rate = (8+19*Math.sqrt(load)) * this.smokeAmount * pulse * (ship.definition.escort ? Math.min(1, Math.sqrt(width / 6)) : 1);
      ship.smokeAcc = (ship.smokeAcc??0)+dt*rate;
      const funnel=ship.definition.funnels;
      while (ship.smokeAcc > 1) {
        ship.smokeAcc -= 1;
        const fp=new THREE.Vector3(...funnel[Math.floor(Math.random()*funnel.length)]).applyMatrix4(ship.root.matrixWorld);
        const turb = new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.5, (Math.random() - 0.5) * 3);
        const dark = .26-load*.1+Math.random()*.025;
        this.smoke.add(particle({
          pos: fp.clone().add(new THREE.Vector3((Math.random() - 0.5)*width*.55, Math.random()*.7, (Math.random()-.5)*width*.5)),
          vel: ship.velocity.clone().add(new THREE.Vector3(0,6+load*4+Math.random()*1.5,0)).add(turb),
          life: 38+Math.random()*12, size0: width*(.65+Math.random()*.2), size1: 25+Math.random()*18,
          alpha: (.08+load*.22)*(0.85+Math.random()*.3)*pulse, fadeIn:.08, fadePow:1.5,
          color: [dark, dark * 0.98, dark * 0.96], colorEnd: [0.29, 0.3, 0.31], drag: 1.6 + Math.random() * 1.5,
          rise: 3+load*2+Math.random(), riseT:10, spin:.06, turbulence:.35,
        }));
      }
      // bow spray when plunging into waves / at speed in a seaway
      ship.sprayCooldown = (ship.sprayCooldown??0)-dt;
      const plunge = ship.bowImpact;
      if (ship.sprayCooldown <= 0 && ship.speed > 1 && plunge > 0.3) {
        ship.sprayCooldown = 0.35 + Math.random() * 0.25;
        const n = Math.min(70, Math.floor(plunge * 28));
        for (const side of [-1, 1]) {
          for (let i = 0; i < n; i++) {
            // sheets of fine droplets thrown off the stem, quickly torn into mist by the wind
            const lp = new THREE.Vector3(side * (2 + Math.random() * 7), 1 + Math.random() * 2.5, ship.zMax - 8 - Math.random() * 34).applyMatrix4(ship.root.matrixWorld);
            lp.y = Math.max(lp.y, ship.bowWaveHeight + 0.3);
            const out = new THREE.Vector3(side * (4 + Math.random() * 10), 4 + Math.random() * 11 * Math.min(plunge, 2), 3 + Math.random() * 6)
              .applyAxisAngle(new THREE.Vector3(0, 1, 0), ship.heading);
            this.spray.add(particle({
              pos: lp, vel: out.add(ship.velocity.clone().multiplyScalar(0.85)), life: 1.0 + Math.random() * 1.3,
              size0: 0.25 + Math.random() * 0.5, size1: 1.4 + Math.random() * 2.8, alpha: 0.24 + Math.random() * 0.16, fadeIn: 0.04, fadePow: 1.6,
              color: [0.82, 0.86, 0.88], drag: 1.6, gravity: 9.81, spin: 1.0, floor: ship.bowWaveHeight - 0.2,
            }));
          }
        }
      }
    }
    // A ship lying stopped beam-on in a gale (Bismarck, force 8): seas bursting against her weather side throw
    // up sheets of spray that the wind carries across her. Only in the final-state scenes, only above force 6.
    if (ship.battleDamage && ws > 12 && ship.ready) {
      this.washAcc = (this.washAcc ?? 0) + dt * 0.9 * (ws - 12) / 7;
      const down = this.wind.clone().normalize();
      while (this.washAcc > 1) {
        this.washAcc -= 1;
        const z = ship.zMin + 15 + Math.random() * (ship.zMax - ship.zMin - 30);
        for (const side of [-1, 1]) {
          const n = new THREE.Vector3(side, 0, 0).transformDirection(ship.root.matrixWorld).setY(0).normalize();
          if (n.dot(down) > -0.25) continue;   // the lee side gets none
          const hb = Math.max(4, ship.halfBeam * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - ship.zMin) / (ship.zMax - ship.zMin)))));
          const at = new THREE.Vector3(side * hb, 0, z).applyMatrix4(ship.root.matrixWorld);
          at.y = 0.3;
          const count = 18 + Math.floor(Math.random() * 18), reach = 0.6 + Math.random() * 0.8;
          for (let i = 0; i < count; i++) {
            const pos = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 1.5, (Math.random() - 0.5) * 6));
            const vel = n.clone().multiplyScalar(1 + Math.random() * 3).add(new THREE.Vector3(0, (5 + Math.random() * 9) * reach, 0)).addScaledVector(down, Math.random() * 4);
            this.spray.add(particle({ pos, vel, life: 1.2 + Math.random() * 1.4, size0: 0.4 + Math.random() * 0.8, size1: 2 + Math.random() * 4,
              alpha: 0.22 + Math.random() * 0.14, fadeIn: 0.05, fadePow: 1.4, color: [0.8, 0.84, 0.86], drag: 1.2, gravity: 9.81, spin: 0.8, floor: -0.3 }));
          }
        }
      }
    }
    // Spindrift: from about force 8 (17 m/s) the wind tears spray off the breaking crests and drives it low over
    // the sea in streaks (Beaufort's "edges of crests break into spindrift"). Bursts round the camera.
    if (ws > 15 && cam.position.y > app.rig.waterHeight) {
      this.driftAcc = (this.driftAcc ?? 0) + dt * 2.2 * (ws - 15);
      const down = this.wind.clone().normalize(), across = new THREE.Vector3(-down.z, 0, down.x);
      while (this.driftAcc > 1) {
        this.driftAcc -= 1;
        const a = Math.random() * Math.PI * 2, d = 25 + Math.random() ** .7 * 220;
        const at = new THREE.Vector3(cam.position.x + Math.cos(a) * d, .6 + Math.random() * 1.6, cam.position.z + Math.sin(a) * d);
        const count = 6 + Math.floor(Math.random() * 8), len = 4 + Math.random() * 8;
        for (let i = 0; i < count; i++) {
          const pos = at.clone().addScaledVector(across, (Math.random() - .5) * len).add(new THREE.Vector3(0, Math.random() * .6, 0));
          this.spray.add(particle({ pos, vel: down.clone().multiplyScalar(ws * (.35 + Math.random() * .25)).add(new THREE.Vector3(0, .8 + Math.random() * 1.6, 0)),
            life: 1.2 + Math.random() * 1.6, size0: .5 + Math.random() * .7, size1: 3 + Math.random() * 4, alpha: .07 + Math.random() * .08,
            fadeIn: .15, fadePow: 1.3, color: [0.8, 0.84, 0.86], drag: 1.4, gravity: 2.5, spin: .4, floor: -.5 }));
        }
      }
    }
    const cp = cam.position;
    this.smoke.update(dt, this.wind, cp, true);
    this.spray.update(dt, this.wind.clone().multiplyScalar(0.5), cp, true);

    // rain
    const rain = env.rain;
    const ru = this.rainU;
    this.rain.visible = rain > 0.002 && cp.y>app.rig.waterHeight;
    this.rain.geometry.instanceCount = Math.floor(this.rainMax * Math.min(1, rain));
    ru.uCamPos.value.copy(cp);
    ru.uVel.value.set(this.wind.x*.85,-7.5,this.wind.z*.85);
    ru.uRainDrift.value.addScaledVector(ru.uVel.value,dt);
    for(const axis of ['x','y','z'])ru.uRainDrift.value[axis]%=ru.uBox.value;
    if(this.previousCamera){
      const delta=cp.clone().sub(this.previousCamera);
      const velocity=delta.length()<30 ? delta.multiplyScalar(1/Math.max(dt,.001)) : new THREE.Vector3();
      ru.uViewVelocity.value.lerp(velocity,1-Math.exp(-dt*12));
    }
    this.previousCamera=cp.clone();
    const amb = app.oceanU.uAmbient.value;
    ru.uColor.value.set(amb.x, amb.y, amb.z).multiplyScalar(0.22).add(app.oceanU.uKeyColor.value.clone().multiplyScalar(0.02));
    ru.uAlpha.value = .09+.045*Math.min(1,rain);

    // lightning bolt
    const L = env.lightning;
    if (L.t >= 0 && L.bolt && L.intensity > 0.15) {
      if (this.boltSeed !== L.seed) {
        this.boltSeed = L.seed;
        const pts = makeBolt(Math.floor(L.seed * 1000) + 1);
        const base = env.cur.base;
        const top = new THREE.Vector3(cp.x + L.pos.x, base, cp.z + L.pos.z);
        const pos = [];
        const w = 7;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = new THREE.Vector3(top.x + pts[i].x, pts[i].y * base, top.z + pts[i].z);
          const b = new THREE.Vector3(top.x + pts[i + 1].x, pts[i + 1].y * base, top.z + pts[i + 1].z);
          const side = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(cp, a)).normalize().multiplyScalar(w);
          pos.push(a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z, b.x + side.x, b.y + side.y, b.z + side.z);
          pos.push(a.x - side.x, a.y - side.y, a.z - side.z, b.x + side.x, b.y + side.y, b.z + side.z, b.x - side.x, b.y - side.y, b.z - side.z);
        }
        this.bolt.geometry.dispose();
        this.bolt.geometry = new THREE.BufferGeometry();
        this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      }
      this.bolt.visible = true;
      const k = L.intensity * 160 * (app.preExposure ?? 1);
      this.boltMat.color.setRGB(k * 0.8, k * 0.85, k);
    } else this.bolt.visible = false;
  }
}
