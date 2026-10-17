// Ship wake: a world-locked persistent buffer (foam + turbulent water) that scrolls with the ship,
// plus Kelvin wave crests emitted at the bow/stern shoulders as particles travelling outward at the
// Kelvin angle (19.47°), splatted every frame into a height/foam buffer. Works for turning ships too.
import * as THREE from 'three';
import { FSPass, shaderPass, makeRT, GLSL_COMMON } from './gpu.js';


const UPDATE_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D tPrev;
uniform sampler2D tHull;
uniform vec2 uShift;
uniform float uDt;
uniform mat4 uShipInv;
uniform vec2 uShipZ;
uniform float uSpeed;
#define MAX_ESC 9
uniform vec4 uEscPose[MAX_ESC];   // escorts: world x, z, sin(heading), cos(heading)
uniform vec4 uEscHull[MAX_ESC];   // zMin, zMax, speed, hull-atlas row (v)
uniform int uEscCount;
uniform float uHullV0;
uniform float uTime;
uniform float uResolution;
uniform vec4 uRect;
uniform vec2 uWorldOffset;
uniform vec4 uStamps[8];     // extra foam stamps: xy world, z radius, w strength
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 px = 1.0 / vec2(uResolution);
  vec2 puv = vUv + uShift;
  vec4 c = vec4(0.0);
  if (puv.x > px.x && puv.x < 1.0 - px.x && puv.y > px.y && puv.y < 1.0 - px.y) {
    vec4 m = texture(tPrev, puv);
    vec4 n = texture(tPrev, puv + vec2(px.x, 0.0)) + texture(tPrev, puv - vec2(px.x, 0.0))
           + texture(tPrev, puv + vec2(0.0, px.y)) + texture(tPrev, puv - vec2(0.0, px.y));
    // separate diffusion for foam (r) and turbulence (g)
    float metresPerTexel=uRect.z/uResolution;
    // turbulent spreading: a big ship's white wake is about one beam wide at the stern and two to three beams
    // wide a kilometre astern
    vec2 k = clamp(4.0*vec2(2.5, 9.0)*uDt/(metresPerTexel*metresPerTexel), 0.0, 0.95);
    c.r = mix(m.r, n.r * 0.25, k.x);
    c.g = mix(m.g, n.g * 0.25, k.y);
    c.ba = mix(m.ba,n.ba*.25,k.y);
    // bubbles keep the wake white for one to two minutes (1-2 km at 20+ knots, as on the aerial photographs
    // of Yamato); the smoothed, lighter turbulent water lasts several minutes
    c.r *= exp(-uDt / 80.0);
    c.g *= exp(-uDt / 240.0);
    c.ba *= exp(-uDt / 240.0);
  }
  vec2 world = uRect.xy + vUv * uRect.zw;
  for (int vessel = -1; vessel < MAX_ESC; vessel++) {
  if (vessel >= uEscCount) break;
  vec4 hz = vessel < 0 ? vec4(uShipZ, uSpeed, uHullV0) : uEscHull[vessel];
  vec2 zrange = hz.xy;
  float speed = hz.z;
  if (speed < 0.01) continue;
  vec3 sl;
  if (vessel < 0) sl = (uShipInv * vec4(world.x, 0.0, world.y, 1.0)).xyz;
  else { vec4 pp = uEscPose[vessel]; vec2 dd = world - pp.xy; sl = vec3(pp.w * dd.x - pp.z * dd.y, 0.0, pp.z * dd.x + pp.w * dd.y); }
  float len = zrange.y - zrange.x;
  float t = (sl.z - zrange.x) / len;
  float fr = clamp(speed / sqrt(9.80665*len) / 0.28, 0.0, 1.3);
  if (t > -0.6 && t < 1.05 && fr > 0.01) {
    float hb = texture(tHull, vec2(clamp(t, 0.0, 1.0), hz.w)).r;
    float side = abs(sl.x) - hb;
    float inHull = step(0.0, t) * step(t, 1.0);
    float band = exp(-pow((side - 1.0) / 2.2, 2.0)) * inHull;
    float bowF = smoothstep(0.6, 0.97, t);
    float race0 = smoothstep(0.5, 1.1, fr);
    // at speed the broken bow wave runs white along the sides of the hull
    float foamSrc = band * (mix(0.05, 0.35, race0) + bowF * 1.2);
    // stern wash: propeller turbulence widening behind the stern
    float behind = -(sl.z - zrange.x);
    float beam=2.0*max(texture(tHull,vec2(.45,hz.w)).r,texture(tHull,vec2(.6,hz.w)).r);
    // Only inject fresh propeller wash close to the stern. The trail downstream is its
    // persistent history in the water, so a turn cannot drag a long white decal sideways.
    float race = smoothstep(0.5, 1.1, fr);
    float wid = max(2.0, beam * mix(.28,.38,race));
    vec2 wp=world+uWorldOffset;
    float eddy = .80+.13*sin(wp.x*.23+sin(wp.y*.17))+.07*sin(wp.y*.51+wp.x*.31);
    float lanes=.65*exp(-pow((abs(sl.x)-beam*.13)/max(2.0,beam*.13),2.0))+.35*exp(-pow(sl.x/wid,2.0));
    float wash=lanes*smoothstep(-6.0,2.0,behind)*(1.0-smoothstep(14.0,40.0,behind));
    // bow wave foam that is left behind on the water (outer edges of the "moustache")
    float zs = (1.0 - t) * len;
    float xl = zs * 0.45 + 1.0;
    float bowTrail = exp(-pow((abs(sl.x) - xl) / 2.5, 2.0)) * exp(-max(zs, 0.0) / 40.0) * step(0.0, zs);
    float foamNew = min(1.4,(foamSrc*.85+wash*1.6+bowTrail*.60)*fr*min(fr,1.0)*eddy);
    float turbNew = min(1.3,(wash*1.25+band*.3)*fr);
    if(turbNew>c.g){
      vec2 forward = vessel<0 ? normalize(vec2(uShipInv[0][2],uShipInv[2][2])) : uEscPose[vessel].zw;
      c.ba=forward*turbNew;
    }
    c.r = max(c.r, foamNew);
    c.g = max(c.g, turbNew);
  }
  }
  for (int i = 0; i < 8; i++) {
    vec4 s = uStamps[i];
    if (s.w <= 0.0) continue;
    float d = length(world - s.xy) / s.z;
    float ring = exp(-d * d * 2.0);
    c.r = max(c.r, ring * s.w);
    c.g = max(c.g, ring * s.w * 0.8);
  }
  fragColor = c;
}
`;

// Fuel oil leaking from a holed ship (Bismarck after the Denmark Strait): a world-locked film that the
// passing hull leaves along its sides, the stern race mixes across the track and that then spreads slowly
// (heavy fuel oil, hours to disperse). r: film fraction 0..1.
const OIL_FRAG = /* glsl */`
uniform sampler2D tPrev;
uniform sampler2D tHull;
uniform vec2 uShift;
uniform float uDt;
uniform mat4 uShipInv;
uniform vec2 uShipZ;
uniform float uHullV0;
uniform float uLeak;
uniform vec2 uHole;          // leaking stretch of the hull, fraction of the length from the stern
uniform vec4 uRect;
uniform float uResolution;
uniform float uSeep;         // a holed ship lying stopped: oil wells out along her waterline
uniform vec2 uDrift;         // wind drift of the film, buffer units per second (~3% of the wind)
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 px = 1.0 / vec2(uResolution);
  vec2 puv = vUv + uShift - uDrift * uDt;
  float o = 0.0;
  if (puv.x > px.x && puv.x < 1.0 - px.x && puv.y > px.y && puv.y < 1.0 - px.y) {
    float m = texture(tPrev, puv).r;
    float n = texture(tPrev, puv + vec2(px.x, 0.0)).r + texture(tPrev, puv - vec2(px.x, 0.0)).r
            + texture(tPrev, puv + vec2(0.0, px.y)).r + texture(tPrev, puv - vec2(0.0, px.y)).r;
    float mpt = uRect.z / uResolution;
    // gravity-viscous spreading of a heavy oil: the slick widens to a few hundred metres within the hour
    o = mix(m, n * 0.25, clamp(4.0 * 7.0 * uDt / (mpt * mpt), 0.0, 0.95));
    o *= exp(-uDt / 5400.0);
  }
  vec2 world = uRect.xy + vUv * uRect.zw;
  vec3 sl = (uShipInv * vec4(world.x, 0.0, world.y, 1.0)).xyz;
  float len = uShipZ.y - uShipZ.x, t = (sl.z - uShipZ.x) / len;
  float hb = texture(tHull, vec2(clamp(t, 0.0, 1.0), uHullV0)).r;
  // out of the holes in the forecastle (the 14-inch shell went through from side to side) and pressed against
  // both sides by the flow along the hull, from the bow all the way aft: the slick starts at the bow
  float along = (1.0 - smoothstep(uHole.y, uHole.y + 0.015, t)) * step(-0.02, t);
  float atHole = smoothstep(uHole.x - 0.03, uHole.x, t);
  float src = exp(-pow((abs(sl.x) - hb - 2.0) / 3.5, 2.0)) * along * mix(0.75, 1.0, atHole);
  // what reaches the stern is stirred across the whole track by the propellers
  float behind = uShipZ.x - sl.z;
  float beam = 2.0 * max(texture(tHull, vec2(.45, uHullV0)).r, texture(tHull, vec2(.6, uHullV0)).r);
  float race = exp(-pow(sl.x / (beam * 0.45), 2.0)) * smoothstep(-4.0, 4.0, behind) * (1.0 - smoothstep(20.0, 60.0, behind));
  o = max(o, uLeak * max(src, race * 0.85));
  // stopped and holed: heaviest amidships, where the bunkers lie behind the torpedo and shell holes
  float seep = exp(-pow((abs(sl.x) - hb - 1.5) / 4.0, 2.0)) * step(0.0, t) * step(t, 1.0) * (0.55 + 0.45 * sin(3.14159 * clamp(t, 0.0, 1.0)));
  o = max(o, uSeep * seep * 0.85);
  fragColor = vec4(min(o, 1.0), 0.0, 0.0, 1.0);
}
`;

// the film goes to the blue channel of the per-frame wave buffer: the ocean shader has no texture unit to spare
const OIL_COPY_FRAG = /* glsl */`
uniform sampler2D tOil;
in vec2 vUv;
out vec4 fragColor;
void main() { fragColor = vec4(0.0, 0.0, texture(tOil, vUv).r, 0.0); }
`;

const CREST_VERT = /* glsl */`
in vec4 iPosDir;   // xy world pos, zw crest direction (unit)
in vec4 iParams;   // x length, y width, z amplitude, w foam
uniform vec4 uRect;
out vec2 vLocal;
out vec2 vAmpFoam;
void main() {
  vec2 along = iPosDir.zw;
  vec2 across = vec2(-along.y, along.x);
  vec2 p = iPosDir.xy + along * position.x * iParams.x + across * position.y * iParams.y;
  vec2 uv = (p - uRect.xy) / uRect.zw;
  vLocal = position.xy;
  vAmpFoam = iParams.zw;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
`;
const CREST_FRAG = /* glsl */`
in vec2 vLocal;
in vec2 vAmpFoam;
out vec4 fragColor;
void main() {
  float a = vLocal.x * 2.0, b = vLocal.y * 2.0;
  float env = exp(-a * a * 2.2) * exp(-b * b * 2.6);
  float prof = cos(b * 3.14159 * 2.0);
  float h = vAmpFoam.x * env * prof;
  float foam = vAmpFoam.y * env * smoothstep(0.3, 1.0, prof);
  fragColor = vec4(h, foam, 0.0, 1.0);
}
`;

export class Wake {
  // fleet: 'solo' (one ship, 2 m texels), 'pair' (Denmark Strait line ahead, 2.5 km apart), 'ring'
  // (Ten-Go: escorts on a 1.5 km circle around the focus ship) or 'final' (ships 2-3 km off a sinking one)
  constructor(renderer, ship,{layout='solo'}={}) {
    this.res=layout==='solo'?1024:2048;this.size=layout==='pair'||layout==='final'?6144:layout==='ring'||layout==='compare'?4096:2048;
    const RES=this.res,SIZE=this.size;
    this.renderer = renderer;
    this.ship = ship;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter };
    this.a = makeRT(RES, RES, o);
    this.b = makeRT(RES, RES, o);
    this.waves = makeRT(RES, RES, o);
    // oil film: only built for a scene with a leaking ship
    this.oilLeak = 0;
    this.rect = new THREE.Vector4(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
    this.stamps = Array.from({ length: 8 }, () => new THREE.Vector4());
    this.stampQueue = [];
    this.pass = new FSPass(shaderPass(UPDATE_FRAG, {
      tPrev: { value: null }, tHull: { value: ship.hullProfile }, uShift: { value: new THREE.Vector2() }, uDt: { value: 0 },
      uShipInv: { value: new THREE.Matrix4() }, uShipZ: { value: new THREE.Vector2(ship.zMin, ship.zMax) },
      uSpeed: { value: 0 }, uTime: { value: 0 }, uRect: { value: this.rect }, uStamps: { value: this.stamps },
      uResolution:{value:this.res},
      uWorldOffset:{value:new THREE.Vector2()},
      uEscPose:{value:Array.from({length:9},()=>new THREE.Vector4())},uEscHull:{value:Array.from({length:9},()=>new THREE.Vector4())},
      uEscCount:{value:0},uHullV0:{value:.5},
    }));
    // kelvin crest particles
    this.max = layout==='ring'?7000:layout==='pair'||layout==='final'?4000:2400;
    this.crests = [];
    this.travel = this.travelStern = this.travelTransverse = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.posDir = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    this.params = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4);
    this.posDir.setUsage(THREE.DynamicDrawUsage); this.params.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPosDir', this.posDir);
    g.setAttribute('iParams', this.params);
    g.instanceCount = 0;
    this.crestMat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: CREST_VERT, fragmentShader: CREST_FRAG,
      uniforms: { uRect: { value: this.rect } },
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    });
    this.crestMesh = new THREE.Mesh(g, this.crestMat);
    this.crestMesh.frustumCulled = false;
    this.crestCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.travel = 0;
    this.travelStern = 0;
  }

  // start (or stop) a fuel-oil leak from the focus ship; hole = [from, to] as fractions of the length from the stern
  // seep: the ship lies stopped and holed (final-state scenes); the slick then grows round her and drifts downwind
  setOil(leak, hole = [0.82, 0.92], seep = false) {
    this.oilLeak = leak;
    if (seep && !this.oilSeep) this.oilWarm = true;
    this.oilSeep = seep;
    if (!leak || this.oilA) { if (this.oilPass) this.oilPass.uniforms.uHole.value.set(...hole); return; }
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, format: THREE.RedFormat };
    this.oilRes = this.res;
    this.oilA = makeRT(this.oilRes, this.oilRes, o); this.oilB = makeRT(this.oilRes, this.oilRes, o);
    for (const t of [this.oilA, this.oilB]) { this.renderer.setRenderTarget(t); this.renderer.setClearColor(0x000000, 0); this.renderer.clear(true, false, false); }
    this.oilCopy = new FSPass(shaderPass(OIL_COPY_FRAG, { tOil: { value: null } }));
    this.oilPass = new FSPass(shaderPass(OIL_FRAG, {
      tPrev: { value: null }, tHull: { value: this.pass.uniforms.tHull.value }, uShift: { value: new THREE.Vector2() }, uDt: { value: 0 },
      uShipInv: { value: new THREE.Matrix4() }, uShipZ: { value: this.pass.uniforms.uShipZ.value }, uHullV0: { value: .5 },
      uLeak: { value: 0 }, uHole: { value: new THREE.Vector2(...hole) }, uRect: { value: this.rect }, uResolution: { value: this.oilRes },
      uSeep: { value: 0 }, uDrift: { value: new THREE.Vector2() },
    }));
  }
  get oilTexture() { return this.oilA?.texture ?? null; }
  get texture() { return this.a.texture; }
  get wavesTexture() { return this.waves.texture; }

  addFoam(x, z, radius, strength = 1) { this.stampQueue.push(new THREE.Vector4(x, z, radius, strength)); }

  clear() {
    const r = this.renderer;
    r.setClearColor(0x000000, 0);
    for (const t of [this.a, this.b, this.waves, this.oilA, this.oilB]) { if (!t) continue; r.setRenderTarget(t); r.clear(true, false, false); }
    this.crests = [];
    this.travel = this.travelStern = this.travelTransverse = 0;
    this.stampQueue = [];
  }

  shift(dx, dz) {
    this.rect.x -= dx; this.rect.y -= dz;
    for (const c of this.crests) { c.x -= dx; c.z -= dz; }
  }

  emitCrests(dt, ship) {
    const v = ship.speed;
    if (v < 1) return;
    const h = ship.heading;
    const fwd = new THREE.Vector2(Math.sin(h), Math.cos(h));
    const right = new THREE.Vector2(-fwd.y, fwd.x); // port/starboard (sign irrelevant, both emitted)
    const p = ship.root.position;
    this.travel += v * dt;
    this.travelStern += v * dt;
    this.travelTransverse += v * dt;
    const fr = Math.min(v/Math.sqrt(9.80665*ship.length)/.28,1.3);
    const emit = (zLocal, halfBeam, amp, foam) => {
      for (const s of [-1, 1]) {
        if (this.crests.length >= this.max) this.crests.shift();
        const out = new THREE.Vector2(right.x * s, right.y * s);
        // Deep-water cusp: crest tangent 54.74°, group velocity gives a 19.47° wake envelope.
        const ang = Math.acos(1/Math.sqrt(3));
        const dir = new THREE.Vector2(-fwd.x * Math.cos(ang) + out.x * Math.sin(ang), -fwd.y * Math.cos(ang) + out.y * Math.sin(ang)).normalize();
        this.crests.push({
          x: p.x + fwd.x * zLocal + out.x * (halfBeam + 2), z: p.z + fwd.y * zLocal + out.y * (halfBeam + 2),
          ox: out.x, oz: out.y, dx: dir.x, dz: dir.y,
          vx:fwd.x*v/3+out.x*v*Math.SQRT2/6,vz:fwd.y*v/3+out.y*v*Math.SQRT2/6,
          age: 0, amp, foam, wavelength:2*Math.PI*v*v/9.80665*(2/3),
        });
      }
    };
    // Deep-water dispersion sets the wavelength; fixed six-metre stripes were wrong at every speed.
    const wavelength=2*Math.PI*v*v/9.80665;
    // Relative group speed normal to a cusp crest is U/sqrt(6); lambda_cusp = 2/3 lambda_0.
    const spacing = Math.max(5,wavelength*(2/3)*Math.sqrt(6));
    while (this.travel > spacing) {
      this.travel -= spacing;
      emit(ship.zMax - ship.length*.087, ship.halfBeam * 0.55, 0.32 * fr * fr*(ship.halfBeam/18), 0.08 * fr*fr);
    }
    while (this.travelStern > spacing * 1.5) {
      this.travelStern -= spacing * 1.5;
      emit(ship.zMin + 12, ship.halfBeam * 0.65, 0.14 * fr * fr, 0.025 * fr);
    }
    // Transverse component: crests cross the track and propagate at half the ship's speed.
    while(this.travelTransverse>Math.max(8,2*wavelength)){
      this.travelTransverse-=Math.max(8,2*wavelength);
      if(this.crests.length>=this.max)this.crests.shift();
      this.crests.push({x:p.x+fwd.x*ship.zMin,z:p.z+fwd.y*ship.zMin,
        dx:right.x,dz:right.y,vx:fwd.x*v*.5,vz:fwd.y*v*.5,age:0,
        amp:.10*fr*fr,foam:0,wavelength,initialLength:ship.halfBeam*2,spread:v*.35});
    }
  }

  update(dt, ship, env, offset, escorts = []) {
    const SIZE=this.size,RES=this.res;
    dt = Math.min(dt, 0.1);
    // recentre the buffer on the ship in whole texels
    const texel = SIZE / RES;
    const p = ship.root.position;
    const nx = Math.round((p.x - SIZE / 2) / texel) * texel;
    const nz = Math.round((p.z - SIZE / 2) / texel) * texel;
    const shift = this.pass.uniforms.uShift.value.set((nx - this.rect.x) / SIZE, (nz - this.rect.y) / SIZE);
    this.rect.x = nx; this.rect.y = nz;

    const u = this.pass.uniforms;
    u.tPrev.value = this.b.texture;
    u.uDt.value = dt;
    u.uTime.value += dt;
    u.uWorldOffset.value.copy(offset);
    u.uSpeed.value = ship.speed;
    u.uShipInv.value.makeRotationY(ship.heading).setPosition(p.x, 0, p.z).invert();
    u.uEscCount.value = Math.min(escorts.length, 9);
    escorts.slice(0, 9).forEach((e, i) => {
      u.uEscPose.value[i].set(e.root.position.x, e.root.position.z, Math.sin(e.heading), Math.cos(e.heading));
      u.uEscHull.value[i].set(e.zMin, e.zMax, e.speed, e.hullAtlasV ?? 0.5);
    });
    u.uHullV0.value = ship.hullAtlasV ?? 0.5;
    for (let i = 0; i < 8; i++) {
      const s = this.stampQueue.shift();
      if (s) this.stamps[i].copy(s); else this.stamps[i].set(0, 0, 1, 0);
    }
    [this.a, this.b] = [this.b, this.a];
    u.tPrev.value = this.b.texture;
    this.pass.render(this.renderer, this.a);
    if (this.oilPass) {
      const ou = this.oilPass.uniforms;
      ou.uShift.value.copy(shift); ou.uDt.value = dt; ou.uShipInv.value.copy(u.uShipInv.value); ou.uHullV0.value = u.uHullV0.value;
      ou.tHull.value = u.tHull.value; ou.uLeak.value = this.oilLeak * Math.min(1, ship.speed / 3);
      ou.uSeep.value = this.oilSeep ? 1 : 0;
      const drift = 0.03 * (env?.wind ?? 0) / SIZE;
      ou.uDrift.value.set(Math.cos(env?.windDir ?? 0) * drift, Math.sin(env?.windDir ?? 0) * drift);
      // the oil had been coming out for a long time before this moment: build up some ten minutes of it at once
      const steps = this.oilWarm ? 300 : 1;
      for (let i = 0; i < steps; i++) {
        if (this.oilWarm) { ou.uDt.value = 2; if (i) ou.uShift.value.set(0, 0); }
        [this.oilA, this.oilB] = [this.oilB, this.oilA];
        ou.tPrev.value = this.oilB.texture;
        this.oilPass.render(this.renderer, this.oilA);
      }
      this.oilWarm = false;
    }
    shift.set(0, 0);

    // crests
    this.emitCrests(dt, ship);
    for (const escort of escorts) {
      const primaryTravel=this.travel,primaryStern=this.travelStern,primaryTransverse=this.travelTransverse;
      this.travel=escort.wakeTravel??0;this.travelStern=escort.wakeTravelStern??0;
      this.travelTransverse=escort.wakeTravelTransverse??0;
      this.emitCrests(dt,escort);escort.wakeTravel=this.travel;escort.wakeTravelStern=this.travelStern;
      escort.wakeTravelTransverse=this.travelTransverse;this.travelTransverse=primaryTransverse;
      this.travel=primaryTravel;this.travelStern=primaryStern;
    }
    const live = [];
    for (const c of this.crests) {
      c.age += dt;
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      if (c.age < 75) live.push(c);
    }
    this.crests = live;
    const pd = this.posDir.array, pr = this.params.array;
    let n = 0;
    for (const c of this.crests) {
      const fadeIn = Math.min(1, c.age / 1.5);
      const decay = 1 / Math.sqrt(1 + c.age * 0.35) * Math.exp(-c.age / 55);
      pd[n * 4] = c.x; pd[n * 4 + 1] = c.z; pd[n * 4 + 2] = c.dx; pd[n * 4 + 3] = c.dz;
      pr[n * 4] = (c.initialLength??35) + c.age * (c.spread??2.4);
      pr[n * 4 + 1] = Math.max(8,2*c.wavelength);
      pr[n * 4 + 2] = c.amp * decay * fadeIn;
      pr[n * 4 + 3] = c.foam * Math.exp(-c.age / 9) * fadeIn;
      n++;
    }
    this.crestMesh.geometry.instanceCount = n;
    this.posDir.needsUpdate = true;
    this.params.needsUpdate = true;
    const r = this.renderer;
    r.setRenderTarget(this.waves);
    r.setClearColor(0x000000, 0);
    r.clear(true, false, false);
    // the film first, then the crests added on top: no automatic clear between the two draws
    const autoClear = r.autoClear; r.autoClear = false;
    if (this.oilCopy) { this.oilCopy.uniforms.tOil.value = this.oilA.texture; this.oilCopy.render(r, this.waves); }
    if (n) r.render(this.crestMesh, this.crestCam);
    r.autoClear = autoClear;
  }
}
