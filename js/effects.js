// Particle effects: funnel smoke, bow spray, rain, lightning bolts.
import * as THREE from 'three';
import { GLSL_COMMON } from './gpu.js';
import { SKY_LOOKUP_GLSL } from './atmosphere.js';
import { BattleFire } from './battle-fire.js';
import { ParticleLayer } from './particle-layer.js';

const FUNNEL = new THREE.Vector3(0, 26.6, 8.4);   // model space, under the funnel cap

// Radius of a magazine explosion's blast front t s after it (m): faster than sound in its first few hundred metres
// (a few hundred tonnes going up: the shock is strong out to ~100-200 m), then at the speed of sound. scale 1 =
// a battleship's forward magazines. The sound is heard when this front reaches the camera (ambience.js).
export function shockRadius(t, scale = 1) { return 343 * t + 120 * Math.cbrt(scale) * (1 - Math.exp(-t / .25)); }

const P_VERT = /* glsl */`
in vec3 iPos;
in vec4 iData;   // x size, y rotation, z alpha, w atlas cell
in vec3 iColor;  // albedo (lit) or emission (additive)
in float iGlow;  // emission of fire-lit smoke just above the flames
in vec4 iAxis;   // xyz axis of a flame tongue, w its elongation (0: an ordinary round puff)
uniform float uAdditive;
uniform float uViewH;   // drawing buffer height, pixels
out float vFade;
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
  // A glowing point smaller than a pixel (a firebrand some metres off) is drawn 1.5 px wide with its light
  // spread over that area, as a camera's lens and sensor do: otherwise sub-pixel sparks alias into flickering
  // sand-like grain. Only the additive (emissive) particles; smoke keeps its own size.
  vFade = 1.0;
  if (uAdditive > 0.5) {
    float w = max((projectionMatrix * viewMatrix * vec4(iPos, 1.0)).w, 1e-3);
    float px = iData.x * projectionMatrix[1][1] * 0.5 * uViewH / w;
    if (px < 1.5) { float k = 1.5 / max(px, 1e-3); wp = iPos + (wp - iPos) * k; vFade = 1.0 / (k * k); }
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
uniform float uParticleDepthOn;
uniform sampler2D tParticleDepth;
uniform vec2 uParticleSize,uParticleNearFar;
in vec2 vUv;
in vec3 vWorld;
in vec4 vData;
in vec3 vColor;
in vec3 vRight;
in vec3 vUp;
in float vGlow;
in float vFade;
out vec4 fragColor;
void main() {
  // Soft particles: a puff is a volume, not a flat card. Where the sea or the hull comes up through it, it
  // thins out instead of being cut off - a hard cut along every wave crest left the far sea showing through
  // low smoke in bright lines. The puff is a Gaussian ball (sigma ~0.18 of the card's width, as its sprite):
  // of its column the part in front of a surface d metres behind its centre is Phi(d/sigma) - half where the
  // surface passes through the centre, not none. (The earlier linear fade from zero at the surface left smoke
  // born at the hull - all of a burning ship's - transparent there: her outlines showed sharp through it.)
  float soft=1.0;
  if(uParticleDepthOn>.5){
    float z=gl_FragCoord.z*2.0-1.0,n=uParticleNearFar.x,f=uParticleNearFar.y;
    // (w: the ball is a ragged billow, its depth uncertain by a good part of its size - a wider blend keeps the
    // density step at a silhouette inside the smoke from drawing the outline)
    float d=2.0*n*f/(f+n-z*(f-n)),w=max(.5,vData.x*.5);
    soft=smoothstep(-w,w,texture(tParticleDepth,gl_FragCoord.xy/uParticleSize).r-d);
    if(soft<=0.0)discard;
  }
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
    // The safety limit lives in pre-exposed HDR units too. A fixed 60 clipped a 100000x-scaled night flame
    // before eye adaptation could see it. Limit magnitude while preserving its orange/yellow chromaticity.
    col=max(col,vec3(0.0));
    float peak=max(max(col.r,col.g),col.b),limit=min(30000.0,60.0*uPreExposure);
    col*=min(1.0,limit/max(peak,1e-8));
    if (any(isnan(col)) || isnan(occ)) discard;
    fragColor = vec4(col, occ) * soft;
    return;
  }
  if (uAdditive > 0.5) {
    float r = length(vUv - 0.5) * 2.0;
    float glow = exp(-r * r * 3.5) * (0.6 + 0.4 * t.a);
    // Emission is dimmed by the same air as the hull, without adding the inscatter twice.
    vec3 e = vColor * glow * vData.z * vFade;
    fragColor = vec4(max(vec3(0.0), aerialPerspective(e, vWorld, cameraPosition) - aerialPerspective(vec3(0.0), vWorld, cameraPosition)), 0.0) * soft;
    return;
  }
  // a puff thins out as the camera enters it: inside a plume one sees wisps, not a flat grey wall
  float a = t.a * vData.z * smoothstep(0.15, 0.6, distance(cameraPosition, vWorld) / max(vData.x, 1.0)) * soft;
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
  // tag: set while an event emits (explode, torpedoHit, burst, the blast's own update), so that a replay can take
  // back what the event threw up and leave the funnel smoke and the fires
  add(p) { if (this.tag) p.tag = this.tag; if (this.list.length < this.max) this.list.push(p); }
  drop(tag) { this.list = this.list.filter((p) => p.tag !== tag); }
  shift(dx, dz) { for (const p of this.list) { p.pos.x -= dx; p.pos.z -= dz; } }
  update(dt, wind, cam, sort) {
    const alive = this.list;let count=0;
    for (let index=0,n=alive.length;index<n;index++) {
      const p=alive[index];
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
      alive[count++]=p;
    }
    alive.length=count;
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
      if (p.streak) { const v = p.vel.length(); p.axis = p.axis ?? new THREE.Vector3(); if (v > .01) p.axis.copy(p.vel).divideScalar(v); p.stretch = v * p.streak / Math.max(size, .01); }
      if (p.axis) { A[i * 4] = p.axis.x; A[i * 4 + 1] = p.axis.y; A[i * 4 + 2] = p.axis.z; A[i * 4 + 3] = p.stretch; } else A[i * 4 + 3] = 0;
      const g = p.colorEnd ? t : 0;
      C[i * 3] = p.color[0] + ((p.colorEnd?.[0] ?? 0) - p.color[0]) * g;
      C[i * 3 + 1] = p.color[1] + ((p.colorEnd?.[1] ?? 0) - p.color[1]) * g;
      C[i * 3 + 2] = p.color[2] + ((p.colorEnd?.[2] ?? 0) - p.color[2]) * g;
      G[i] = p.glow ? p.glow * Math.exp(-p.age / p.glowT) : 0;
      i++;
    }
    this.mesh.geometry.instanceCount = i;
    // Upload live instances only, rather than the full 12,000-particle capacity.
    for(const a of [this.aPos,this.aData,this.aCol,this.aGlow,this.aAxis]){
      a.clearUpdateRanges();if(i){a.addUpdateRange(0,i*a.itemSize);a.needsUpdate=true;}
    }
  }
}

function particle(o) {
  return {
    pos: o.pos.clone(), vel: o.vel ? o.vel.clone() : new THREE.Vector3(), age: 0, life: o.life ?? 10,
    size0: o.size0 ?? 5, size1: o.size1 ?? 20, rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * (o.spin ?? 0.2),
    alpha: o.alpha ?? 1, fadeIn: o.fadeIn ?? 0.5, fadePow: o.fadePow ?? 2, cell: Math.floor(Math.random() * 4),
    color: o.color ?? [0.3, 0.3, 0.3], colorEnd: o.colorEnd, drag: o.drag ?? 2, rise: o.rise ?? 0, riseT: o.riseT ?? 10,
    gravity: o.gravity ?? 0, floor: o.floor, riseK: o.riseK ?? 0, riseTf: o.riseTf ?? 0, glow: o.glow ?? 0, glowT: o.glowT ?? 1,
    turbulence: o.turbulence ?? 0, phase: Math.random() * Math.PI * 2, streak: o.streak ?? 0,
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
    this.viewH = { value: 1080 };
    const U = app.U;
    const lightU = {
      uKeyDir: app.oceanU.uKeyDir, uKeyColor: app.oceanU.uKeyColor, uAmbient: app.oceanU.uAmbient,
    };
    const mk = (additive) => new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: P_VERT, fragmentShader: P_FRAG,
      uniforms: { ...U, ...lightU, tSmoke: { value: tex.smoke }, uAdditive: { value: additive ? 1 : 0 }, uSelfShadow: { value: 0 }, uViewH: this.viewH,
        uParticleDepthOn:{value:0},tParticleDepth:{value:null},uParticleSize:{value:new THREE.Vector2()},uParticleNearFar:{value:new THREE.Vector2()} },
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
    this.particleLayer=new ParticleLayer(app,[this.smoke,this.battle.smoke]);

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

  resize(w, h) { this.viewH.value = h; }
  samplePoints() { return []; }
  shift(dx, dz) {
    this.battle.shift(dx,dz);
    for (const s of [this.smoke, this.spray]) s.shift(dx, dz);
    if(this.previousCamera){this.previousCamera.x-=dx;this.previousCamera.z-=dz;}
    this.rainU.uRainDrift.value.x-=dx;this.rainU.uRainDrift.value.z-=dz;
  }
  onCut() { this.previousCamera=null;this.rainU.uViewVelocity.value.set(0,0,0); }
  beginOverlay(){this.particleLayer.begin()}
  restoreOverlay(){this.particleLayer.restore()}
  renderOverlay(target){this.particleLayer.render(target)}

  funnelWorld() { return FUNNEL.clone().applyMatrix4(this.app.ship.root.matrixWorld); }

  // A magazine explosion (Yamato, 14:23, 7 April 1945): a flash, a fireball, the shock flashing out over the water,
  // wreckage thrown up in arcs that splash down, a column of water falling back, a low ring of spray and steam
  // rolling out over the sea, and the column of smoke that rose some 6 km into a mushroom seen from Kagoshima,
  // 200 km off (Japanese accounts; the US aircrews' photographs). Heights are drawn to that; the rest is
  // illustrative. scale 1 = a battleship's forward magazines. Few, large puffs: the whole blast is a few hundred
  // sprites in the scene's own particle systems (no new shader or material at the moment it goes up). The flash
  // light is made once, beforehand: a light added or removed later makes every material recompile (a freeze).
  prepareBlast() {
    if (!this.flash) { this.flash = new THREE.PointLight(0xffc27a, 0, 0, 2); this.flash.name = 'blast-flash'; this.group.add(this.flash); }
    if (!this.shockRing) {
      // The front of the blast wave, seen: on the sea a band of darker, ruffled water racing outward (the shock
      // roughens the surface, and rough water gives back less of the bright overcast sky), at first faster than
      // sound and then at it; close in, in the humid air over the sea, a white shell of condensation flashing
      // out behind the front for a fraction of a second (a Wilson cloud, as over the large blasts at sea that
      // were filmed). The sound and the jolt come when the front reaches the camera (ambience.js, jolt()).
      const ring = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uR: { value: 0 }, uW: { value: 20 }, uA: { value: 0 } },
        vertexShader: 'varying vec2 vP;varying float vD;void main(){vP=position.xz;vec4 w=modelMatrix*vec4(position,1.0);vD=distance(w.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
        // (a sharp front, the ruffled water close behind it settling over a few widths; lost in the haze far off)
        // (the ruffling is uneven: patches and streaks along the front, from world-space noise)
        fragmentShader: 'uniform float uR,uW,uA;varying vec2 vP;varying float vD;float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float r=length(vP);vec2 q=vP/max(r,1e-4);'
          + 'float wob=(n3(vec3(q*9.0,uR*3.0))-0.5)*0.9;float d=(r-uR)/uW+wob;'
          + 'float a=d>0.0?exp(-d*d*6.0):exp(d*0.45);a*=0.45+0.9*n3(vec3(vP*(260.0+uR*900.0)*0.004,1.7));'
          + 'gl_FragColor=vec4(0.0,0.0,0.0,clamp(a*uA*exp(-vD/7000.0),0.0,0.5));}',
      });
      this.shockRing = new THREE.Mesh(new THREE.CircleGeometry(1, 192).rotateX(-Math.PI / 2), ring);
      this.shockRing.name = 'blast-shock-front'; this.shockRing.visible = false; this.shockRing.renderOrder = 2; this.shockRing.frustumCulled = false;
      const dome = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uA: { value: 0 }, uLight: { value: new THREE.Vector3() } },
        vertexShader: 'varying vec3 vN,vV;void main(){vec4 w=modelMatrix*vec4(position,1.0);vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
        // (mottled, torn: a condensation shell is never a smooth bubble)
        fragmentShader: 'uniform float uA;uniform vec3 uLight;varying vec3 vN,vV;float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}void main(){float f=1.0-abs(dot(vN,vV));'
          + 'float m=n3(vN*7.0)*0.6+n3(vN*19.0)*0.4;float a=uA*(0.45+0.55*f)*smoothstep(0.45,0.8,m*(0.7+0.3*f))*smoothstep(0.0,0.25,vN.y+0.05);gl_FragColor=vec4(uLight*a,a);}',
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      });
      this.shockDome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), dome);
      this.shockDome.name = 'blast-condensation'; this.shockDome.visible = false; this.shockDome.renderOrder = 3; this.shockDome.frustumCulled = false;
      this.group.add(this.shockRing, this.shockDome);
    }
    return this.flash;
  }
  // a camera's small jolt as the blast front passes it (main.js after the camera is placed)
  jolt(camera) {
    let a = 0;
    for (const b of this.blasts ?? []) {
      const d = camera.position.distanceTo(b.at);
      if (b.joltAt === undefined && shockRadius(b.age, b.scale) >= d) b.joltAt = b.age;
      if (b.joltAt === undefined) continue;
      const u = b.age - b.joltAt; if (u > 2) continue;
      a += .02 * b.scale * Math.min(1, 500 / Math.max(d, 1)) * Math.exp(-u / .35) * Math.sin(u * 2 * Math.PI * 7);
    }
    if (a) { camera.rotateX(a); camera.rotateZ(.6 * a); }
  }
  // opts.water === false: a blast inside the hull above the waterline (Taihō's hangar) - no column of sea thrown
  // up and no base surge, only the fireball, the wreckage and the smoke
  explode(at, scale = 1, opts = {}) {
    const water = opts.water !== false;
    // opts.fireball: the size of the fireball where it differs from the blast's (Taihō's avgas vapour: a huge
    // flame over little charge); opts.column: the height the smoke column reaches (Yamato's ~6 km by default)
    const fb = opts.fireball ?? scale, column = opts.column ?? 6000;
    const K = this.app.preExposure ?? 1, R = Math.random, V = (x, y, z) => new THREE.Vector3(x, y, z);
    this.blasts ??= [];
    this.prepareBlast().position.copy(at).add(V(0, 60, 0));
    // wreckage thrown out in arcs, each trailing smoke, splashing where it comes down
    const chunks = [];
    for (let i = 0; i < Math.round(22 * scale); i++) {
      const a = R() * Math.PI * 2, el = .5 + .9 * R(), v = (45 + 95 * R()) * Math.sqrt(scale);
      chunks.push({ pos: at.clone().add(V(0, 6, 0)), vel: V(Math.cos(a) * Math.cos(el) * v, Math.sin(el) * v, Math.sin(a) * Math.cos(el) * v), acc: R() });
    }
    this.blasts.push({ at: at.clone(), age: 0, scale, capAcc: 0, stemAcc: 0, foamAcc: 0, chunks, water, column });
    this.shockRing.position.set(at.x, 1.2, at.z); this.shockDome.position.set(at.x, 0, at.z);
    // the fireball: flame tongues bursting out and up
    for (let i = 0; i < 28 * fb; i++) {
      // (a burning fireball outshines sunlit cloud: at the old .55 it vanished in daylight; much brighter and the
      // tone mapping turns its orange to white)
      const dir = V(R() - .5, .4 + R(), R() - .5).normalize(), v = (30 + 60 * R()) * fb, L = .95 * K, hot = .8 + .2 * R();
      this.smoke.add(particle({ pos: at.clone().addScaledVector(dir, 12 * R()), vel: dir.multiplyScalar(v), life: 2.5 + 3 * R(), size0: 60 * fb, size1: (200 + 160 * R()) * fb,
        alpha: .9, fadeIn: .05, fadePow: 1.4, color: [1.0 * hot * L, .55 * hot * L, .16 * L], colorEnd: [.25 * L, .06 * L, .01 * L], drag: 3, rise: 30, riseT: 4, flame: true, glow: .05 * K, glowT: 2 }));
    }
    // the shock: a thin white shell of condensation and spray flashing out low over the water in a second
    for (let i = 0; i < 48; i++) {
      const a = (i + R()) / 48 * Math.PI * 2;
      this.spray.add(particle({ pos: at.clone().add(V(Math.cos(a) * 20, 4, Math.sin(a) * 20)), vel: V(Math.cos(a) * 320 * scale, 8 + 40 * R(), Math.sin(a) * 320 * scale),
        life: 1.1 + .5 * R(), size0: 20 * scale, size1: 90 * scale, alpha: .22, fadeIn: .02, fadePow: 1.2, color: [.95, .96, .97], drag: .9 }));
    }
    // the water thrown up, falling back
    for (let i = 0; water && i < 220 * scale; i++) {
      const a = R() * Math.PI * 2, r = R() * 60 * scale, up = (40 + 130 * R() ** 1.5) * scale;
      this.spray.add(particle({ pos: at.clone().add(V(Math.cos(a) * r, 2, Math.sin(a) * r)), vel: V(Math.cos(a) * (8 + 25 * R()), up, Math.sin(a) * (8 + 25 * R())),
        life: 7 + 8 * R(), size0: 10 + 12 * R(), size1: 40 + 50 * R(), alpha: .4 + .25 * R(), fadeIn: .05, fadePow: 1.3, color: [.86, .88, .9], drag: 6, gravity: 9.81, spin: .6, floor: -1 }));
    }
    // the base surge: a low ring of spray and steam rolling out over the sea, slowing, settling
    for (let i = 0; water && i < 64 * scale; i++) {
      const a = R() * Math.PI * 2, v = 45 * (.7 + .6 * R()) * Math.sqrt(scale);
      this.spray.add(particle({ pos: at.clone().add(V(Math.cos(a) * 30, 3, Math.sin(a) * 30)), vel: V(Math.cos(a) * v, 6 + 6 * R(), Math.sin(a) * v),
        life: 18 + 10 * R(), size0: 25 * scale, size1: (70 + 50 * R()) * scale, alpha: .5, fadeIn: .3, fadePow: 2, color: [.9, .91, .93], colorEnd: [.74, .76, .79], drag: 6, rise: 2, riseT: 5 }));
    }
  }
  updateBlasts(dt) {
    if (!this.blasts?.length) return;
    const K = this.app.preExposure ?? 1, R = Math.random, wake = this.app.wake;
    let flash = 0;
    for (const b of this.blasts) {
      b.age += dt; const s = b.scale;
      flash = Math.max(flash, 9e5 * K * s * Math.exp(-b.age / .6));
      // the wreckage in flight
      for (const c of b.chunks) {
        if (c.done) continue;
        c.vel.y -= 9.81 * dt; c.vel.multiplyScalar(Math.exp(-dt * .08)); c.pos.addScaledVector(c.vel, dt);
        c.acc += dt * 6;
        while (c.acc > 1) {
          c.acc -= 1;
          this.smoke.add(particle({ pos: c.pos, vel: new THREE.Vector3(0, 1, 0), life: 6 + 4 * R(), size0: 3 * Math.sqrt(s), size1: 12 + 10 * R(), alpha: 1.2, fadeIn: .05, fadePow: 2,
            color: [.12, .11, .1], colorEnd: [.36, .35, .34], drag: 3, rise: 1.5, riseT: 4 }));
        }
        if (c.pos.y < 0) { c.done = true; this.burst(c.pos.clone().setY(.3), { n: 40, up: 14, spread: 5, size: 3 }); wake?.addFoam(c.pos.x, c.pos.z, 10, 1.2); }
      }
      // the stem: dark, oily smoke and steam rising at up to ~150 m/s, slowing as it climbs to ~6 km (fed for a
      // minute: the burning wreckage and oil below keep the stem joined to its head). In the photograph taken from
      // the aircraft (80-G-413914) it is a massive dark trunk, some two destroyer-lengths (~250 m) across at the sea
      // and widening upward into the head, not a thin column
      if (b.age < 60) {
        const feed = b.age < 30 ? 1 : Math.exp(-(b.age - 30) / 22);
        b.stemAcc += dt * 6.5 * s * feed;
        while (b.stemAcc > 1) {
          b.stemAcc -= 1;
          const a = R() * Math.PI * 2, r = R() ** .7 * (60 + 50 * Math.min(1, b.age / 12)) * s, v = (.6 + .4 * R()) * (b.age < 30 ? 1 : .45 + .55 * feed), tone = .08 + .1 * R();
          this.smoke.add(particle({ pos: b.at.clone().add(new THREE.Vector3(Math.cos(a) * r, 15, Math.sin(a) * r)), vel: new THREE.Vector3(Math.cos(a) * 11, 60 * v, Math.sin(a) * 11),
            life: 300 + 150 * R(), size0: 140 * s, size1: (440 + 300 * R()) * s, alpha: 9, fadeIn: .3, fadePow: 3, color: [tone, tone * .95, tone * .9], colorEnd: [.3, .29, .28],
            drag: 3.5, rise: 160 * v, riseT: 36, turbulence: 2, spin: .03 }));
        }
      }
      // the dark mass at the foot of it: smoke and steam rolled out low over the sea by the blast, lifting slowly
      if (b.age < 25) {
        b.baseAcc = (b.baseAcc ?? 0) + dt * 4 * s;
        while (b.baseAcc > 1) {
          b.baseAcc -= 1;
          const a = R() * Math.PI * 2, r = (50 + 150 * R()) * s, tone = .12 + .1 * R();
          this.smoke.add(particle({ pos: b.at.clone().add(new THREE.Vector3(Math.cos(a) * r, 10 + 50 * R(), Math.sin(a) * r)), vel: new THREE.Vector3(Math.cos(a) * (10 + 15 * R()), 4, Math.sin(a) * (10 + 15 * R())),
            life: 120 + 60 * R(), size0: 90 * s, size1: (260 + 160 * R()) * s, alpha: 7, fadeIn: .4, fadePow: 2.5, color: [tone, tone * .96, tone * .92], colorEnd: [.4, .4, .4],
            drag: 8, rise: 12, riseT: 30, turbulence: 1.5, spin: .03 }));
        }
      }
      // the head: rolling out at the top of the column as it reaches its height, lit white and grey
      if (b.age > 10 && b.age < 75) {
        b.capAcc += dt * 2.5 * s;
        const top = Math.min(b.column ?? 6000, 160 * 36 * (1 - Math.exp(-b.age / 36)));
        while (b.capAcc > 1) {
          b.capAcc -= 1;
          // (a cauliflower of grey cloud, its tops lit, its flanks and underside in shadow - the photograph)
          const a = R() * Math.PI * 2, out = 15 + 30 * R(), tone = .34 + .3 * R();
          this.smoke.add(particle({ pos: b.at.clone().add(new THREE.Vector3(Math.cos(a) * 260 * s * R(), top - 320 * R(), Math.sin(a) * 260 * s * R())),
            vel: new THREE.Vector3(Math.cos(a) * out, 4 + 6 * R(), Math.sin(a) * out), life: 420 + 200 * R(), size0: 520 * s, size1: (1100 + 700 * R()) * s,
            alpha: 7, fadeIn: 2, fadePow: 3, color: [tone, tone, tone * 1.02], colorEnd: [.5, .5, .52], drag: 70, rise: 3, riseT: 80, turbulence: 1, spin: .02 }));
        }
      }
      // the sea: a ring of foam spreading from the blast as the surge rolls out
      if (b.age < 30 && wake && b.water !== false) {
        const r = (40 + 380 * (1 - Math.exp(-b.age / 10))) * s;
        b.foamAcc += dt * 4;
        while (b.foamAcc > 1) {
          b.foamAcc -= 1;
          for (let k = 0; k < 16; k++) { const a = (k + R()) / 16 * Math.PI * 2; wake.addFoam(b.at.x + Math.cos(a) * r, b.at.z + Math.sin(a) * r, 18 + .06 * r, 1.4 * Math.exp(-b.age / 20)); }
        }
      }
    }
    if (this.flash) this.flash.intensity = flash > 1e-3 * K ? flash : 0;
    // the front of the largest blast still running out (prepareBlast)
    const front = this.blasts.filter((b) => b.age < 14).sort((a, b) => b.scale - a.scale)[0];
    this.shockRing.visible = this.shockDome.visible = false;
    if (front) {
      const r = shockRadius(front.age, front.scale), u = this.shockRing.material.uniforms;
      this.shockRing.position.set(front.at.x, 1.2, front.at.z); this.shockRing.scale.setScalar(r + 200);
      u.uR.value = r / (r + 200); u.uW.value = (14 + .02 * r) / (r + 200);
      // the front weakens as it spreads (overpressure ~ 1/r beyond the first few hundred metres)
      u.uA.value = .5 * Math.min(1, front.age / .05) * Math.min(1, 350 * Math.cbrt(front.scale) / Math.max(r, 1)); this.shockRing.visible = true;
      // (it forms behind the front out to a few hundred metres and is gone within half a second)
      const cloud = front.age > .06 && front.age < .6 && r < 330 * Math.cbrt(front.scale) ? Math.sin(Math.PI * (front.age - .06) / .54) ** 2 : 0;
      if (cloud > .01) {
        // lit as the smoke is: a white cloud under the scene's sun and sky
        const su = this.smoke.mesh.material.uniforms, du = this.shockDome.material.uniforms;
        const key = su.uKeyColor.value, amb = su.uAmbient.value, c3 = (v) => [v.x ?? v.r, v.y ?? v.g, v.z ?? v.b];
        du.uLight.value.fromArray(c3(key)).multiplyScalar(.5).add(new THREE.Vector3().fromArray(c3(amb)).multiplyScalar(1.3)).multiplyScalar(.9 / Math.PI);
        this.shockDome.position.set(front.at.x, 0, front.at.z); this.shockDome.scale.setScalar(r * .96); du.uA.value = .3 * cloud * Math.min(1, front.scale * 1.5); this.shockDome.visible = true;
      }
    }
    this.blasts = this.blasts.filter((b) => b.age < 600);
  }
  // the sinking played back from its start (sinking.js reset): the blasts, everything they and the torpedo hits,
  // splashes and the boil threw up, and the white water they left on the sea (the slick of a holed ship grows
  // back at once, as when the scene is loaded)
  clearBlasts() {
    this.blasts = []; if (this.flash) this.flash.intensity = 0; if (this.shockRing) this.shockRing.visible = this.shockDome.visible = false;
    this.smoke.drop('event'); this.spray.drop('event');
    const wake = this.app.wake; if (wake) { wake.clear(); if (wake.oilSeep) wake.oilWarm = true; }
  }

  // A torpedo against the side: the charge goes off under water, so no flame - the sea thrown up alongside in a
  // white wall some 20-50 m high and 20-30 m long against the plating (photographs of torpedo hits in the war:
  // mast-high), leaning out from the hull and falling back as heavy rain, a drift of mist downwind, a ring of white
  // water. at: the waterline at the side; out: horizontal, away from the side; along: the ship's length.
  torpedoHit(at, out, along = new THREE.Vector3(out.z, 0, -out.x)) {
    const R = Math.random, V = (x, y, z) => new THREE.Vector3(x, y, z);
    // jets of water: thin and fast in the middle of the wall, lower and fanning out at its ends, drawn out along
    // their flight (streaks), so that the column has a ragged crown and falling curtains, not a soft outline
    for (let i = 0; i < 760; i++) {
      const s = (R() + R() + R() - 1.5) * 14, c = 1 - Math.min(1, Math.abs(s) / 16), o = 3 + R() ** 1.5 * 6;
      const up = (16 + 38 * R() ** 1.3) * (.55 + .45 * c), lean = 3 + 10 * R(), fan = (R() - .5) * 6 + s * .25;
      const jet = R() < .55;
      this.spray.add(particle({ pos: at.clone().addScaledVector(along, s).addScaledVector(out, o).setY(1),
        vel: out.clone().multiplyScalar(lean).addScaledVector(along, fan).setY(up), life: 5 + 4 * R(),
        size0: jet ? 1.5 + 2 * R() : 3 + 3 * R(), size1: jet ? 6 + 6 * R() : 12 + 12 * R(), streak: jet ? .09 : 0,
        alpha: jet ? .8 : .5 + .3 * R(), fadeIn: .02, fadePow: 1.4, color: [.9, .92, .94], drag: 3.2, gravity: 9.81, spin: .6, floor: -1 }));
    }
    // the white boil at the foot of the wall
    for (let i = 0; i < 120; i++) {
      const s = (R() - .5) * 34, o = 2 + R() * 14;
      this.spray.add(particle({ pos: at.clone().addScaledVector(along, s).addScaledVector(out, o).setY(.5), vel: out.clone().multiplyScalar(2 + 4 * R()).setY(3 + 6 * R()),
        life: 4 + 4 * R(), size0: 5 + 4 * R(), size1: 16 + 12 * R(), alpha: .6, fadeIn: .05, fadePow: 1.6, color: [.92, .93, .95], drag: 1.5, gravity: 9.81, floor: -.5 }));
    }
    for (let i = 0; i < 40; i++) {
      const a = R() * Math.PI * 2;
      this.spray.add(particle({ pos: at.clone().add(V(Math.cos(a) * 6 + out.x * 6, 8 + 30 * R(), Math.sin(a) * 6 + out.z * 6)), vel: V(Math.cos(a) * 3 + out.x * 3, 1.5 * R(), Math.sin(a) * 3 + out.z * 3),
        life: 10 + 6 * R(), size0: 14, size1: 45 + 30 * R(), alpha: .22, fadeIn: .2, fadePow: 2, color: [.9, .91, .93], drag: 1.5 }));
    }
    for (let k = 0; k < 14; k++) { const a = (k + R()) / 14 * Math.PI * 2, r = 10 + 14 * R(); this.app.wake?.addFoam(at.x + out.x * 10 + Math.cos(a) * r, at.z + out.z * 10 + Math.sin(a) * r, 7 + 6 * R(), .7); }
  }

  // white water thrown up at a point of the sea: a gunhouse falling in, the air boiling up where a ship went down
  burst(at, { n = 60, up = 8, spread = 4, size = 1.5 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
      const pos = at.clone().add(new THREE.Vector3(Math.cos(a) * r, Math.random() * .5, Math.sin(a) * r));
      const vel = new THREE.Vector3(Math.cos(a) * r * .6, up * (.5 + Math.random() * .7), Math.sin(a) * r * .6);
      this.spray.add(particle({ pos, vel, life: 1.4 + Math.random() * 1.6, size0: size * (.3 + Math.random() * .4), size1: size * (1.5 + Math.random() * 2),
        alpha: .28 + Math.random() * .16, fadeIn: .04, fadePow: 1.5, color: [.84, .87, .89], drag: 1.1, gravity: 9.81, spin: .8, floor: -.5 }));
    }
  }

  update(dt) {
    const app = this.app, ship = app.ship, env = app.env, cam = app.camera;
    // wind vector (world) for drifting smoke
    const ws = env.wind;
    this.wind.set(Math.cos(env.windDir) * ws, 0, Math.sin(env.windDir) * ws);
    this.battle.update(dt,this.wind);
    this.updateBlasts(dt);

    // funnel smoke
    this.smokePhase = (this.smokePhase ?? 0) + dt;
    for(const ship of app.fleet || [app.ship]) if (ship.ready) {
      // emission pulses: the boilers' output varies, giving a lumpy, irregular plume
      const pulse = .92+.08*Math.sin(this.smokePhase*.29+ship.length)*Math.sin(this.smokePhase*.13+1.3);
      const load=ship.engineLoad??.2, width=ship.definition.exhaustWidth;
      // fewer, smaller puffs from a destroyer's narrow funnels than from a capital ship's
      // a ship lying stopped in a final scene (her boilers out or shut down: Taiho after the 14:32 explosion,
      // Bismarck after the scuttling order) has only a thin wisp of the last warmth from her funnel
      const dead = ship === app.ship && app.scenario?.motion === 'disabled' ? .08 : 1;
      const rate = ship.definition.funnels?.length ? (8+19*Math.sqrt(load)) * this.smokeAmount * pulse * dead * (ship.definition.escort ? Math.min(1, Math.sqrt(width / 6)) : 1) : 0;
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

// what an event throws up is tagged, so that clearBlasts can take it back (ParticleSystem.add)
for (const name of ['explode', 'torpedoHit', 'burst', 'updateBlasts']) {
  const f = Effects.prototype[name];
  Effects.prototype[name] = function (...args) {
    this.smoke.tag = this.spray.tag = 'event';
    try { return f.apply(this, args); } finally { this.smoke.tag = this.spray.tag = null; }
  };
}
