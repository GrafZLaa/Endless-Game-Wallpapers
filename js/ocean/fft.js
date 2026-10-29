// GPU FFT ocean (Tessendorf) with three cascades stacked vertically in one texture.
// Spectrum: JONSWAP wind sea + optional swell, Mitsuyasu/Hasselmann directional spreading.
import * as THREE from 'three';
import { FSPass, shaderPass, makeRT, GLSL_COMMON } from '../gpu.js';
import { readAsync } from '../readback.js';

const HEAD = /* glsl */`
precision highp float;
precision highp int;
${GLSL_COMMON}
uniform float uN;
uniform vec3 uLengths;
vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
`;

const INIT_FRAG = /* glsl */`
${HEAD}
uniform vec2 uBounds;          // k boundaries between cascades
uniform float uWindSpeed, uWindDir, uFetch, uSpread;
uniform float uSwellAmp, uSwellDir, uSwellPeriod;
uniform float uAmp, uShortFade, uSeed;
out vec4 fragColor;
const float G = 9.81;

uint pcg(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
vec2 gauss(ivec2 n, int c) {
  uint s = pcg(uint(n.x + 8192) ^ pcg(uint(n.y + 8192) ^ pcg(uint(c) * 7919u + uint(uSeed))));
  uint s2 = pcg(s);
  float u1 = max(float(s) / 4294967295.0, 1e-7);
  float u2 = float(s2) / 4294967295.0;
  float r = sqrt(-2.0 * log(u1));
  return vec2(r * cos(6.2831853 * u2), r * sin(6.2831853 * u2));
}
float jonswap(float w, float wp, float alpha, float gamma) {
  float sigma = w <= wp ? 0.07 : 0.09;
  float r = exp(-(w - wp) * (w - wp) / (2.0 * sigma * sigma * wp * wp));
  return alpha * G * G / pow(w, 5.0) * exp(-1.25 * pow(wp / w, 4.0)) * pow(gamma, r);
}
float spreadNorm(float s) { return sqrt(s + 0.25) / (2.0 * 1.7724539); }
float spreading(float theta, float w, float wp, float extraS) {
  float s = w > wp ? 9.77 * pow(w / wp, -2.5) : 6.97 * pow(w / wp, 5.0);
  s = s * uSpread + extraS;
  s = clamp(s, 0.3, 60.0);
  // small backwards-travelling component keeps the field lively
  return spreadNorm(s) * pow(abs(cos(0.5 * theta)), 2.0 * s);
}
float angleDiff(float a, float b) { float d = a - b; return atan(sin(d), cos(d)); }

vec2 amplitude(ivec2 nk, int c) {
  float L = uLengths[c];
  float dk = 6.2831853 / L;
  vec2 k = vec2(nk) * dk;
  float kl = length(k);
  float kLo = c == 0 ? 0.0 : uBounds[c - 1];
  float kHi = c == 2 ? 1e9 : uBounds[c];
  if (kl < 1e-6 || kl < kLo || kl >= kHi) return vec2(0.0);
  float w = sqrt(G * kl);
  float dwdk = G / (2.0 * w);
  float ang = atan(k.y, k.x);
  // wind sea (fetch limited JONSWAP)
  float U = max(uWindSpeed, 0.5);
  float wp = 22.0 * pow(G * G / (U * uFetch), 1.0 / 3.0);
  float alpha = 0.076 * pow(U * U / (uFetch * G), 0.22);
  float S = jonswap(w, wp, alpha, 3.3) * spreading(angleDiff(ang, uWindDir), w, wp, 0.0);
  // swell (long period, narrow)
  if (uSwellAmp > 0.0) {
    float wps = 6.2831853 / uSwellPeriod;
    // alpha chosen so that swellAmp = 1 gives Hs ~ 1.5 m
    S += uSwellAmp * jonswap(w, wps, 0.0005, 2.0) * spreading(angleDiff(ang, uSwellDir), w, wps, 18.0);
  }
  S *= exp(-kl * kl * uShortFade * uShortFade);
  vec2 g = gauss(nk, c);
  // Var(h) = sum over k of |h0(k)|^2 + |h0(-k)|^2 with E|g|^2 = 2  ->  A = sqrt(S2D dk^2) / 2
  return g * sqrt(S * dwdk / kl * dk * dk) * 0.5 * uAmp;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int N = int(uN);
  int c = p.y / N;
  ivec2 n = ivec2(p.x, p.y - c * N);
  ivec2 nk = ivec2(n.x < N / 2 ? n.x : n.x - N, n.y < N / 2 ? n.y : n.y - N);
  vec2 h0 = amplitude(nk, c);
  vec2 h0m = amplitude(-nk, c);
  fragColor = vec4(h0, h0m.x, -h0m.y);
}
`;

const TIME_FRAG = /* glsl */`
${HEAD}
uniform sampler2D tH0;
uniform float uTime;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int N = int(uN);
  int c = p.y / N;
  ivec2 n = ivec2(p.x, p.y - c * N);
  ivec2 nk = ivec2(n.x < N / 2 ? n.x : n.x - N, n.y < N / 2 ? n.y : n.y - N);
  vec2 k = vec2(nk) * (6.2831853 / uLengths[c]);
  float kl = length(k);
  vec4 h0 = texelFetch(tH0, p, 0);
  // Deep-water dispersion. Negative time phase makes the inverse FFT travel with +k (the wind).
  float w = sqrt(9.81 * kl);
  float ph = mod(w * uTime, 6.2831853);
  vec2 e = vec2(cos(ph), -sin(ph));
  vec2 h = cmul(h0.xy, e) + cmul(h0.zw, vec2(e.x, -e.y));
  vec2 ih = vec2(-h.y, h.x);
  float ik = kl > 1e-6 ? 1.0 / kl : 0.0;
  vec2 Dx = ih * k.x * ik;
  vec2 Dz = ih * k.y * ik;
  vec2 Dy = h;
  vec2 Dyx = ih * k.x;
  vec2 Dyz = ih * k.y;
  vec2 Dxx = -h * k.x * k.x * ik;
  vec2 Dzz = -h * k.y * k.y * ik;
  vec2 Dxz = -h * k.x * k.y * ik;
  o0 = vec4(Dx + vec2(-Dy.y, Dy.x), Dz + vec2(-Dyx.y, Dyx.x));
  o1 = vec4(Dyz + vec2(-Dxx.y, Dxx.x), Dzz + vec2(-Dxz.y, Dxz.x));
  // Linear incident pressure / rho*g at depths 0, 4, 8 and 14 m.
  // The last level includes the 12.7 m design draft of H-44.
  // It shares the surface spectrum and phase, but not the cosmetic horizontal
  // crest displacement. Short waves decay as exp(-|k| depth).
  vec2 p4=h*exp(-kl*4.0),p8=h*exp(-kl*8.0),p14=h*exp(-kl*14.0);
  o2=vec4(h+vec2(-p4.y,p4.x),p8+vec2(-p14.y,p14.x));
}
`;

const BUTTERFLY_FRAG = /* glsl */`
${HEAD}
uniform sampler2D tIn0;
uniform sampler2D tIn1;
uniform sampler2D tIn2;
uniform int uStage;
uniform int uDir;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int N = int(uN);
  int c = p.y / N;
  int ly = p.y - c * N;
  int idx = uDir == 0 ? p.x : ly;
  int Ns = 1 << uStage;
  int within = idx % (2 * Ns);
  int block = idx / (2 * Ns);
  int r = within / Ns;
  int kk = within - r * Ns;
  int j = block * Ns + kk;
  int ia = j, ib = j + N / 2;
  float ang = 6.283185307 * float(kk) / float(2 * Ns);
  vec2 w = vec2(cos(ang), sin(ang));
  ivec2 pa = uDir == 0 ? ivec2(ia, p.y) : ivec2(p.x, c * N + ia);
  ivec2 pb = uDir == 0 ? ivec2(ib, p.y) : ivec2(p.x, c * N + ib);
  vec4 a0 = texelFetch(tIn0, pa, 0), b0 = texelFetch(tIn0, pb, 0);
  vec4 a1 = texelFetch(tIn1, pa, 0), b1 = texelFetch(tIn1, pb, 0);
  vec4 a2 = texelFetch(tIn2, pa, 0), b2 = texelFetch(tIn2, pb, 0);
  float s = r == 0 ? 1.0 : -1.0;
  o0 = vec4(a0.xy + s * cmul(w, b0.xy), a0.zw + s * cmul(w, b0.zw));
  o1 = vec4(a1.xy + s * cmul(w, b1.xy), a1.zw + s * cmul(w, b1.zw));
  o2 = vec4(a2.xy + s * cmul(w, b2.xy), a2.zw + s * cmul(w, b2.zw));
}
`;

const ASSEMBLE_FRAG = /* glsl */`
${HEAD}
uniform sampler2D tF0;
uniform sampler2D tF1;
uniform sampler2D tPrev0;
uniform sampler2D tPrev1;
uniform sampler2D tPrev2;
uniform vec3 uLambda;
uniform float uDt;
uniform vec4 uFoam; // x decay rate, y jacobian bias, z add rate, w max
layout(location = 0) out vec4 disp0;
layout(location = 1) out vec4 der0;
layout(location = 2) out vec4 disp1;
layout(location = 3) out vec4 der1;
layout(location = 4) out vec4 disp2;
layout(location = 5) out vec4 der2;
void cascade(int c, ivec2 p, float prevFoam, out vec4 disp, out vec4 der) {
  int N = int(uN);
  ivec2 q = ivec2(p.x, p.y + c * N);
  vec4 f0 = texelFetch(tF0, q, 0);
  vec4 f1 = texelFetch(tF1, q, 0);
  float lam = uLambda[c];
  float dxx = lam * f1.y, dzz = lam * f1.z, dxz = lam * f1.w;
  float J = (1.0 + dxx) * (1.0 + dzz) - dxz * dxz;
  float foam = prevFoam * exp(-uFoam.x * uDt);
  foam += uDt * uFoam.z * max(uFoam.y - J, 0.0);
  foam = min(foam, uFoam.w);
  disp = vec4(lam * f0.x, f0.y, lam * f0.z, foam);
  der = vec4(f0.w, f1.x, dxx, dzz);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  cascade(0, p, texelFetch(tPrev0, p, 0).a, disp0, der0);
  cascade(1, p, texelFetch(tPrev1, p, 0).a, disp1, der1);
  cascade(2, p, texelFetch(tPrev2, p, 0).a, disp2, der2);
}
`;

const PRESSURE_FRAG = /* glsl */`
${HEAD}
uniform sampler2D tF2;
out vec4 fragColor;
void main(){fragColor=texelFetch(tF2,ivec2(gl_FragCoord.xy),0);}
`;

// Samples the wave height under arbitrary world points (inverse of the horizontal displacement). 165 points a
// hull (hydrostatics.js), the men in the water and the camera: Bismarck's last scene with six ships and some
// 800 swimmers needs ~1,800, more than 2,048 once a seventh ship is added. A 4,096-wide row reads back 64 KB.
const SAMPLE_CAPACITY = 4096;
const SAMPLE_FRAG = /* glsl */`
${HEAD}
uniform sampler2D tD0;
uniform sampler2D tD1;
uniform sampler2D tD2;
uniform sampler2D tPoints;
uniform sampler2D tPressure;
uniform vec2 uOff0;
uniform vec2 uOff1;
uniform vec2 uOff2;
out vec4 fragColor;
vec3 disp(vec2 xz) {
  return textureLod(tD0, (xz + uOff0) / uLengths.x, 0.0).xyz + textureLod(tD1, (xz + uOff1) / uLengths.y, 0.0).xyz + textureLod(tD2, (xz + uOff2) / uLengths.z, 0.0).xyz;
}
vec4 pressureAt(vec2 p){
  vec4 sum=vec4(0.0);
  for(int c=0;c<3;c++){
    vec2 off=c==0?uOff0:(c==1?uOff1:uOff2);
    // Manual periodic bilinear lookup avoids filtering across cascade borders.
    vec2 q=(p+off)/uLengths[c]*uN-0.5, f=fract(q);
    ivec2 a=ivec2(mod(floor(q),uN)),b=ivec2(mod(floor(q)+1.0,uN));
    int y=c*int(uN);
    sum+=mix(mix(texelFetch(tPressure,ivec2(a.x,a.y+y),0),texelFetch(tPressure,ivec2(b.x,a.y+y),0),f.x),
             mix(texelFetch(tPressure,ivec2(a.x,b.y+y),0),texelFetch(tPressure,ivec2(b.x,b.y+y),0),f.x),f.y);
  }
  return sum;
}
float atDepth(vec4 p,float depth){
  float d=depth<=8.0?clamp(depth/4.0,0.0,2.0):2.0+clamp((depth-8.0)/6.0,0.0,1.0);int j=min(int(d),2);
  return mix(p[j],p[j+1],d-float(j));
}
void main() {
  int i = int(gl_FragCoord.x);
  vec4 point=texelFetch(tPoints,ivec2(i,0),0);
  vec2 P = point.xy;
  vec2 x = P;
  // Find the undisplaced point x that the waves carry to P (x + D(x) = P). The plain iteration x = P - D(x)
  // diverges where steep, choppy crests fold the surface (a gale: choppiness ~0.95) and then returns the
  // height of a neighbouring crest, metres off. Damped steps converge wherever the surface does not overturn.
  for (int it = 0; it < 8; it++) { vec3 d = disp(x); x += 0.6 * (P - x - d.xz); }
  vec3 d = disp(x);
  vec4 p=pressureAt(P);
  vec2 added=texelFetch(tPoints,ivec2(i,1),0).xy;
  float halfDraft=point.z*0.5,delta=max(0.01,min(2.0,halfDraft));
  // Strip-theory long-wave diffraction: A33 * vertical fluid acceleration
  // at half draft. d(p/rho/g)/d(depth) = -k*a*exp(-k*depth).
  // This term opposes incident bottom pressure; omitting it over-excites heave
  // and pitch near their natural frequencies (MIT 2.019, lecture 7).
  float gradient=(atDepth(p,halfDraft+delta)-atDepth(p,halfDraft-delta))/(2.0*delta);
  float bottom=atDepth(p,point.z);
  fragColor = vec4(d.y,bottom+added.x*gradient,atDepth(p,point.w),bottom+added.y*gradient);
}
`;

// Measures the fraction of sea surface that renders as foam (same mapping as the surface shader),
// so whitecap coverage can be held to the observed Monahan & O'Muircheartaigh (1980) law.
const COVERAGE_FRAG = /* glsl */`
${HEAD}
uniform sampler2D tD0;
uniform sampler2D tD1;
uniform sampler2D tD2;
uniform sampler2D tFoamTex;
uniform vec2 uOff0;
uniform vec2 uOff1;
uniform vec2 uOff2;
uniform float uFoamScale;
uniform float uFoamTexScale;
uniform vec3 uWindStreak;
uniform float uTime;
out vec4 fragColor;
void main() {
  // 64 x 64 jittered samples over ~470 m of sea. Monahan's W is the fraction of the surface covered by
  // white water, so a sample counts when the rendered foam there is at least half opaque (same lace texture
  // and mapping as the surface shader), not by its mean opacity: faint film spread everywhere is not W.
  vec2 cell = gl_FragCoord.xy - 0.5;
  vec2 xz = (cell + hash22(cell + 0.37)) * 7.3;
  float white = (textureLod(tD0, (xz + uOff0) / uLengths.x, 0.0).a * 0.9
               + textureLod(tD1, (xz + uOff1) / uLengths.y, 0.0).a * 0.7
               + textureLod(tD2, (xz + uOff2) / uLengths.z, 0.0).a * 0.2) * uFoamScale;
  vec2 fuv = xz * uFoamTexScale;
  float lace = textureLod(tFoamTex, fuv + vec2(uTime * 0.004, 0.0), 0.0).r * 0.65
             + textureLod(tFoamTex, fuv * 0.37 + vec2(0.5, uTime * 0.003), 0.0).g * 0.6;
  // as the surface (ocean/surface.js): solid white only where the crest is breaking now; the foam it leaves
  // behind tears into lace with dark water between
  float age = 1.0 - smoothstep(0.9, 1.3, white);
  vec2 rw = normalize(uWindStreak.xy + vec2(1e-4, 0.0)), rq = vec2(dot(xz, vec2(-rw.y, rw.x)), dot(xz, rw));
  float rl = textureLod(tFoamTex, rq * vec2(uFoamTexScale * 1.7, uFoamTexScale * 0.5) + vec2(0.21, uTime * 0.004), 0.0).r;
  float fpatch = smoothstep(0.5, 0.9, white + (lace - 0.6) * 0.25);   // as the surface
  float raft = 0.3 + 0.55 * smoothstep(0.35, 0.8, rl * 0.75 + lace * 0.35);
  float rpatch = smoothstep(0.35, 0.7, textureLod(tFoamTex, xz * 0.006 + 0.63, 0.0).g);
  float remnant = smoothstep(0.55, 1.0, white) * rpatch * smoothstep(0.45, 0.8, rl);   // as the surface
  float cap = max(fpatch * mix(1.0, raft, age), remnant * 0.38);
  float streak = 0.0;
  if (uWindStreak.z > 0.0) {
    vec2 wd = uWindStreak.xy, wp = vec2(-wd.y, wd.x);
    vec2 q = vec2(dot(xz, wp), dot(xz, wd) - uTime * 0.45);
    q.x += (textureLod(tFoamTex, xz * 0.0035 + 0.11, 0.0).g - 0.5) * 22.0 + (textureLod(tFoamTex, xz * 0.011 + 0.57, 0.0).r - 0.5) * 5.0;
    float s1 = textureLod(tFoamTex, vec2(q.x * 0.085, q.y * 0.006), 0.0).b;
    float s2 = textureLod(tFoamTex, vec2(q.x * 0.2, q.y * 0.014) + 0.43, 0.0).r;
    float lines = smoothstep(0.62, 0.88, s1 * 0.82 + s2 * 0.26);   // as the surface
    float patchy = smoothstep(0.3, 0.75, textureLod(tFoamTex, xz * 0.0022 + 0.2, 0.0).g);
    streak = lines * patchy * uWindStreak.z * 0.8;
  }
  fragColor = vec4(step(0.5, max(cap, streak)), step(0.5, cap), step(0.5, streak), 1.0);
}
`;

export function monahanWhitecapFraction(windSpeed) {
  // W = 3.84e-6 * U10^3.41  (Monahan & O'Muircheartaigh 1980); no breaking below ~3.5 m/s
  if (windSpeed < 3.5) return 0;
  return Math.min(0.6, 3.84e-6 * Math.pow(windSpeed, 3.41));
}

export class OceanFFT {
  constructor(renderer, { size = 256, lengths = [1100, 170, 31] } = {}) {
    this.renderer = renderer;
    this.N = size;
    this.lengths = new THREE.Vector3(...lengths);
    const N = size;
    const fopts = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.h0 = makeRT(N, N * 3, fopts);
    this.ping = makeRT(N, N * 3, { ...fopts, count: 3 });
    this.pong = makeRT(N, N * 3, { ...fopts, count: 3 });
    this.pressureRT=makeRT(N,N*3,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});
    this.pressurePass=new FSPass(shaderPass(PRESSURE_FRAG,{tF2:{value:null}}));
    this.hasPressureSamples=true;
    const oopts = {
      type: THREE.HalfFloatType, count: 6, wrap: THREE.RepeatWrapping,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, mipmaps: true, anisotropy: 8,
    };
    this.outA = makeRT(N, N, oopts);
    this.outB = makeRT(N, N, oopts);
    this.cur = this.outA; this.prev = this.outB;

    const b1 = (2 * Math.PI / lengths[1]) * 6;
    const b2 = (2 * Math.PI / lengths[2]) * 6;
    const base = { uN: { value: N }, uLengths: { value: this.lengths } };
    this.params = {
      windSpeed: 9, windDir: 0.3, fetch: 120000, spread: 1.0,
      swellAmp: 0.6, swellDir: 1.1, swellPeriod: 12,
      amp: 1.0, shortFade: 0.07, seed: 1337,
      choppiness: [1.0, 1.0, 0.9],
    };
    this.initPass = new FSPass(shaderPass(INIT_FRAG, {
      ...base,
      uBounds: { value: new THREE.Vector2(b1, b2) },
      uWindSpeed: { value: 9 }, uWindDir: { value: 0 }, uFetch: { value: 300000 }, uSpread: { value: 1 },
      uSwellAmp: { value: 0.5 }, uSwellDir: { value: 1 }, uSwellPeriod: { value: 12 },
      uAmp: { value: 1 }, uShortFade: { value: 0.02 }, uSeed: { value: 1337 },
    }));
    this.timePass = new FSPass(shaderPass(TIME_FRAG, { ...base, tH0: { value: this.h0.texture }, uTime: { value: 0 } }));
    this.bfPass = new FSPass(shaderPass(BUTTERFLY_FRAG, {
      ...base, tIn0: { value: null }, tIn1: { value: null }, tIn2:{value:null}, uStage: { value: 0 }, uDir: { value: 0 },
    }));
    this.asmPass = new FSPass(shaderPass(ASSEMBLE_FRAG, {
      ...base, tF0: { value: null }, tF1: { value: null },
      tPrev0: { value: null }, tPrev1: { value: null }, tPrev2: { value: null },
      uLambda: { value: new THREE.Vector3(1, 1, 1) }, uDt: { value: 0.016 },
      uFoam: { value: new THREE.Vector4(0.25, 0.92, 4.0, 2.0) },
    }));

    // height sampling for buoyancy / camera
    // 165 quadrature points per hull, including the whole nine-ship Ten-Go fleet.
    this.sampleCapacity = SAMPLE_CAPACITY;
    this.samplePointData = new Float32Array(SAMPLE_CAPACITY * 8);
    this.samplePointTex = new THREE.DataTexture(this.samplePointData, SAMPLE_CAPACITY, 2, THREE.RGBAFormat, THREE.FloatType);
    this.samplePointTex.minFilter = this.samplePointTex.magFilter = THREE.NearestFilter;
    this.sampleRT = makeRT(SAMPLE_CAPACITY, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.samplePass = new FSPass(shaderPass(SAMPLE_FRAG, {
      ...base, tD0: { value: null }, tD1: { value: null }, tD2: { value: null }, tPoints: { value: this.samplePointTex },
      tPressure:{value:this.pressureRT.texture},
      uOff0: { value: new THREE.Vector2() }, uOff1: { value: new THREE.Vector2() }, uOff2: { value: new THREE.Vector2() },
    }));
    this.sampleBuf = new Float32Array(SAMPLE_CAPACITY * 4);
    this.sampleResult = new Float32Array(SAMPLE_CAPACITY * 4);
    this.sampleBusy = false;
    this.sampleSerial = 0;
    this.dirty = true;
  }

  setParams(p) {
    Object.assign(this.params, p);
    this.dirty = true;
  }

  get textures() {
    const t = this.cur.textures;
    return { disp: [t[0], t[2], t[4]], deriv: [t[1], t[3], t[5]] };
  }

  regenerate() {
    const u = this.initPass.uniforms, p = this.params;
    u.uWindSpeed.value = p.windSpeed; u.uWindDir.value = p.windDir; u.uFetch.value = p.fetch; u.uSpread.value = p.spread;
    u.uSwellAmp.value = p.swellAmp; u.uSwellDir.value = p.swellDir; u.uSwellPeriod.value = p.swellPeriod;
    u.uAmp.value = p.amp; u.uShortFade.value = p.shortFade; u.uSeed.value = p.seed;
    this.initPass.render(this.renderer, this.h0);
    this.dirty = false;
  }

  update(time, dt) {
    const r = this.renderer;
    if (this.dirty) this.regenerate();
    this.timePass.uniforms.uTime.value = time;
    this.timePass.render(r, this.ping);
    let src = this.ping, dst = this.pong;
    const stages = Math.log2(this.N);
    const bu = this.bfPass.uniforms;
    for (let dir = 0; dir < 2; dir++) {
      for (let s = 0; s < stages; s++) {
        bu.tIn0.value = src.textures[0];
        bu.tIn1.value = src.textures[1];
        bu.tIn2.value = src.textures[2];
        bu.uStage.value = s;
        bu.uDir.value = dir;
        this.bfPass.render(r, dst);
        [src, dst] = [dst, src];
      }
    }
    // swap output buffers (foam persistence)
    [this.cur, this.prev] = [this.prev, this.cur];
    const au = this.asmPass.uniforms;
    au.tF0.value = src.textures[0];
    au.tF1.value = src.textures[1];
    au.tPrev0.value = this.prev.textures[0];
    au.tPrev1.value = this.prev.textures[2];
    au.tPrev2.value = this.prev.textures[4];
    au.uLambda.value.set(...this.params.choppiness);
    au.uDt.value = Math.min(dt, 0.1);
    this.asmPass.render(r, this.cur);
    this.pressurePass.uniforms.tF2.value=src.textures[2];
    this.pressurePass.render(r,this.pressureRT);
  }

  // Asynchronously measures foam coverage; resolves to {total, caps, streaks} fractions, or null if busy.
  measureFoamCoverage(foamTex, foamScale, windStreak, time, offsets, foamTexScale = 0.11) {
    if (this.coverBusy) return null;
    if (!this.coverPass) {
      this.coverRT = makeRT(64, 64, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.coverBuf = new Float32Array(64 * 64 * 4);
      this.coverPass = new FSPass(shaderPass(COVERAGE_FRAG, {
        uN: { value: this.N }, uLengths: { value: this.lengths },
        tD0: { value: null }, tD1: { value: null }, tD2: { value: null }, tFoamTex: { value: null },
        uOff0: { value: new THREE.Vector2() }, uOff1: { value: new THREE.Vector2() }, uOff2: { value: new THREE.Vector2() },
        uFoamScale: { value: 1 }, uFoamTexScale: { value: 0.11 }, uWindStreak: { value: new THREE.Vector3() }, uTime: { value: 0 },
      }));
    }
    const u = this.coverPass.uniforms, t = this.textures;
    u.tD0.value = t.disp[0]; u.tD1.value = t.disp[1]; u.tD2.value = t.disp[2]; u.tFoamTex.value = foamTex;
    u.uOff0.value.copy(offsets[0]); u.uOff1.value.copy(offsets[1]); u.uOff2.value.copy(offsets[2]);
    u.uFoamScale.value = foamScale; u.uFoamTexScale.value = foamTexScale; u.uWindStreak.value.copy(windStreak); u.uTime.value = time;
    this.coverPass.render(this.renderer, this.coverRT);
    this.coverBusy = true;
    return readAsync(this.renderer, this.coverRT, 64, 64, this.coverBuf).then(() => {
      const b = this.coverBuf; let total = 0, caps = 0, streaks = 0;
      for (let i = 0; i < b.length; i += 4) { total += b[i]; caps += b[i + 1]; streaks += b[i + 2]; }
      const n = b.length / 4;
      this.coverBusy = false;
      return { total: total / n, caps: caps / n, streaks: streaks / n };
    }).catch(() => { this.coverBusy = false; return null; });
  }

  // Queue a sampling of wave heights at up to SAMPLE_CAPACITY world xz points; results arrive asynchronously.
  requestSamples(points) {
    if (this.sampleBusy) return false;
    if(points.length>SAMPLE_CAPACITY)throw new RangeError('Ocean sample capacity exceeded');
    const n = points.length;
    for (let i = 0; i < n; i++) {
      this.samplePointData[i*4]=points[i].x;this.samplePointData[i*4+1]=points[i].y;
      this.samplePointData[i*4+2]=points[i].heaveDepth??0;this.samplePointData[i*4+3]=points[i].rollDepth??0;
      this.samplePointData[(SAMPLE_CAPACITY+i)*4]=points[i].heaveAddedLength??0;
      this.samplePointData[(SAMPLE_CAPACITY+i)*4+1]=points[i].pitchAddedLength??0;
    }
    this.samplePointTex.needsUpdate = true;
    const t = this.textures;
    const su = this.samplePass.uniforms;
    su.tD0.value = t.disp[0]; su.tD1.value = t.disp[1]; su.tD2.value = t.disp[2];
    this.samplePass.render(this.renderer, this.sampleRT);
    this.sampleBusy = true;
    const serial = ++this.sampleSerial;
    readAsync(this.renderer, this.sampleRT, SAMPLE_CAPACITY, 1, this.sampleBuf).then(() => {
      if (serial === this.sampleSerial) this.sampleResult.set(this.sampleBuf);
      this.sampleBusy = false;
      this.sampleFresh = true;
    }).catch(() => { this.sampleBusy = false; });
    return true;
  }
}
