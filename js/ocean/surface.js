// Ocean surface: camera-following radially warped grid, FFT displacement, physically motivated shading.
import * as THREE from 'three';
import { GLSL_COMMON } from '../gpu.js';
import { SKY_LOOKUP_GLSL } from '../atmosphere.js';

export function makeOceanGeometry(M = 256) {
  const n = 2 * M + 1;
  const pos = new Float32Array(n * n * 3);
  let k = 0;
  for (let j = -M; j <= M; j++) for (let i = -M; i <= M; i++) { pos[k++] = i; pos[k++] = 0; pos[k++] = j; }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  k = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b;
    idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e7);
  return g;
}

const VERT = /* glsl */`
${GLSL_COMMON}
#define MAX_ESC 9
uniform sampler2D tDisp0; uniform sampler2D tDisp1; uniform sampler2D tDisp2;
uniform vec3 uLengths;
uniform vec2 uOff0; uniform vec2 uOff1; uniform vec2 uOff2;
uniform vec2 uGridOrigin;
uniform vec4 uSiteBounds; // centre xz, half extent (0 = infinite), grid half resolution
uniform float uS0, uAlpha, uMaxR, uN;
uniform mat4 uShipInv;
uniform sampler2D tHull;
uniform vec2 uShipZ;
uniform float uShipSpeed;
uniform float uShipMask;
uniform vec4 uEscPose[MAX_ESC];   // escorts: world x, z, sin(heading), cos(heading)
uniform vec4 uEscHull[MAX_ESC];   // zMin, zMax, speed, hull-atlas row (v)
uniform int uEscCount;
uniform float uHullV0;            // hull-atlas row of the focus ship
vec3 escLocal(int i, vec2 w) { vec4 p = uEscPose[i]; vec2 d = w - p.xy; return vec3(p.w * d.x - p.z * d.y, 0.0, p.z * d.x + p.w * d.y); }
uniform sampler2D tWakeWaves;
uniform vec4 uWakeRect;
uniform mat4 uReflMatrix;
uniform mat4 uShadowMatrix;
out vec3 vWorld;
out vec2 vLagr;
out float vMask;
out vec4 vReflCoord;
out vec4 vShadowCoord;
out vec3 vShipLocal;

float bowWave(vec3 sl, float hb, float t, float spacing, float speed) {
  // standing bow wave & shoulder trough in the ship frame, Froude-scaled.
  // widened where the grid is coarse, otherwise the narrow hump aliases into a sawtooth far away
  float fr = clamp(speed / 15.0, 0.0, 1.4);
  float side = abs(sl.x) - hb;
  float w = max(3.5, spacing * 1.4);
  float bow = exp(-pow((side - 2.5) / w, 2.0)) * smoothstep(0.80, 0.95, t) * (1.0 - smoothstep(0.985, 1.05, t)) * (3.5 / w);
  float trough = -0.35 * exp(-pow((side - 4.0) / max(6.0, spacing * 1.4), 2.0)) * smoothstep(0.55, 0.75, t) * (1.0 - smoothstep(0.8, 0.88, t));
  float stern = 0.5 * exp(-pow((side - 3.0) / max(5.0, spacing * 1.4), 2.0)) * smoothstep(0.02, 0.1, t) * (1.0 - smoothstep(0.14, 0.24, t));
  return (2.6 * bow + trough + stern) * fr * fr;
}

void main() {
  vec2 q = position.xz;
  float rl = length(q);
  float rw = rl > 0.0 ? min(uS0 * (exp(uAlpha * rl) - 1.0) / uAlpha, uMaxR) : 0.0;
  vec2 x0 = uGridOrigin + (rl > 0.0 ? q / rl * rw : vec2(0.0));
  float spacing = uS0 * exp(uAlpha * rl);
  if(uSiteBounds.z>0.0){x0=uSiteBounds.xy+q/uSiteBounds.w*uSiteBounds.z;spacing=uSiteBounds.z/uSiteBounds.w;}

  // cascade sampling with prefiltering + fade of cascades the grid can't resolve
  vec3 d = vec3(0.0);
  float lod0 = max(0.0, log2(spacing / (uLengths.x / uN)));
  float lod1 = max(0.0, log2(spacing / (uLengths.y / uN)));
  float lod2 = max(0.0, log2(spacing / (uLengths.z / uN)));
  d += textureLod(tDisp0, (x0 + uOff0) / uLengths.x, lod0).xyz;
  d += textureLod(tDisp1, (x0 + uOff1) / uLengths.y, lod1).xyz * (1.0 - smoothstep(4.0, 12.0, spacing));
  d += textureLod(tDisp2, (x0 + uOff2) / uLengths.z, lod2).xyz * (1.0 - smoothstep(0.8, 2.5, spacing));

  // keep water out of the hull
  vec3 sl = (uShipInv * vec4(x0.x, 0.0, x0.y, 1.0)).xyz;
  float t = (sl.z - uShipZ.x) / (uShipZ.y - uShipZ.x);
  float mask = 0.0, hb = 0.0, extra = 0.0;
  if (t > -0.1 && t < 1.1) {
    hb = texture(tHull, vec2(clamp(t, 0.0, 1.0), uHullV0)).r;
    if (t > 0.0 && t < 1.0) mask = (1.0 - smoothstep(hb - 2.5, hb - 0.6, abs(sl.x))) * uShipMask;
    extra = bowWave(sl, hb, t, spacing,uShipSpeed);
  }
  for (int i = 0; i < MAX_ESC; i++) {
    if (i >= uEscCount) break;
    vec4 hz = uEscHull[i];
    vec3 sl2 = escLocal(i, x0);
    float t2 = (sl2.z - hz.x) / (hz.y - hz.x);
    if (t2 > -0.1 && t2 < 1.1 && abs(sl2.x) < 60.0 + spacing * 6.0) {
      float hb2 = texture(tHull, vec2(clamp(t2, 0.0, 1.0), hz.w)).r;
      if (t2 > 0.0 && t2 < 1.0) mask = max(mask, 1.0 - smoothstep(hb2 - 2.5, hb2 - 0.6, abs(sl2.x)));
      extra += bowWave(sl2, hb2, t2, spacing, hz.z);
    }
  }
  d *= 1.0 - mask;
  vec2 wuv = (x0 - uWakeRect.xy) / uWakeRect.zw;
  if (wuv.x > 0.0 && wuv.x < 1.0 && wuv.y > 0.0 && wuv.y < 1.0) extra += textureLod(tWakeWaves, wuv, 0.0).r;
  extra *= 1.0 - mask;

  if(uSiteBounds.z>0.0){extra=0.0;mask=0.0;}
  vec3 wp = vec3(x0.x + d.x, d.y + extra, x0.y + d.z);
  if(uSiteBounds.z>0.0)wp.xz=clamp(wp.xz,uSiteBounds.xy-uSiteBounds.z,uSiteBounds.xy+uSiteBounds.z);
  float dc = length(wp.xz - cameraPosition.xz);
  // the Earth's curvature seen through standard terrestrial refraction (k = 0.13): R / (1 - k) = 7320 km.
  // Ships are lowered by the same amount (main.js), so a distant ship goes hull down behind the horizon.
  if(uSiteBounds.z==0.0)wp.y -= dc * dc / (2.0 * 7320000.0);
  vWorld = wp;
  vLagr = x0;
  vMask = mask;
  vShipLocal = vec3(sl.x, t, hb);
  vReflCoord = uReflMatrix * vec4(wp.x, 0.0, wp.z, 1.0);
  vShadowCoord = uShadowMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */`
${GLSL_COMMON}
#define MAX_ESC 9
${SKY_LOOKUP_GLSL}
#include <packing>
uniform sampler2D tDisp0; uniform sampler2D tDisp1; uniform sampler2D tDisp2;
uniform sampler2D tDer0; uniform sampler2D tDer1; uniform sampler2D tDer2;
uniform vec3 uLengths;
uniform vec2 uOff0; uniform vec2 uOff1; uniform vec2 uOff2;
uniform vec3 uKeyDir;        // dominant light (sun or moon)
uniform vec3 uKeyColor;      // irradiance at sea level (rgb)
uniform float uKeyLocal;     // 1: the key burns below the cloud deck (star shell), the deck does not shade it
uniform vec3 uAmbient;       // sky irradiance (rgb)
uniform sampler2D tEnv;      // equirect sky + clouds (HDR)
uniform float uEnvMaxLod;
uniform sampler2D tCloudShadow;
uniform vec4 uCloudShadowRect;
uniform sampler2D tShadowMap;
uniform vec2 uShadowMapSize;
uniform float uShadowOn;
uniform sampler2D tReflection;
uniform float uReflOn;
uniform sampler2D tFoamTex;
uniform sampler2D tWake;
uniform sampler2D tWakeWaves;
uniform vec4 uWakeRect;
uniform float uWakeResolution;
uniform vec3 uWaterColor;
uniform vec3 uSSSColor;
uniform vec4 uFoamParams;    // x: whitecap scale, y: wake foam scale, z: foam texture scale, w: wind factor
uniform vec2 uWakeWorldOffset;
uniform float uRoughBase;
uniform vec3 uWindStreak;     // xy: direction the wind blows to, z: streak strength (Beaufort 7+)
uniform float uFoamCover;     // expected whitecap fraction of the area (Monahan & O'Muircheartaigh)
uniform vec4 uTorp[4];        // torpedo tracks: xy where it was fired, zw where it ran to (world xz)
uniform vec4 uTorpK;          // how much of a track each leaves (an oxygen Type 93: little)
uniform float uTorpCount;
uniform float uN;
uniform mat4 uShipInvF;
uniform sampler2D tHull;
uniform vec2 uShipZ;
uniform float uShipSpeed;
uniform vec2 uShipFwd;
uniform vec4 uEscPose[MAX_ESC];   // escorts: world x, z, sin(heading), cos(heading)
uniform vec4 uEscHull[MAX_ESC];   // zMin, zMax, speed, hull-atlas row (v)
uniform int uEscCount;
uniform float uHullV0;            // hull-atlas row of the focus ship
// damaged ship: compartments opened by shell and torpedo holes near the waterline (ship coordinates)
uniform mat4 uCavityInv;
uniform vec4 uCavity[16];         // centre xyz, depth into the hull
uniform vec4 uCavityN[16];        // outward normal xyz, half-size across
uniform vec4 uCavityT[16];        // tangent xyz, half-size along
uniform int uCavityCount;
vec3 escLocal(int i, vec2 w) { vec4 p = uEscPose[i]; vec2 d = w - p.xy; return vec3(p.w * d.x - p.z * d.y, 0.0, p.z * d.x + p.w * d.y); }
uniform float uRain;
uniform float uTime;
uniform float uLightning;
in vec3 vWorld;
in vec2 vLagr;
in float vMask;
in vec4 vReflCoord;
in vec4 vShadowCoord;
in vec3 vShipLocal;
out vec4 fragColor;

float shipShadow() {
  if (uShadowOn < 0.5) return 1.0;
  vec3 sc = vShadowCoord.xyz / vShadowCoord.w;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  float s = 0.0;
  vec2 texel = 1.0 / uShadowMapSize;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    float dep = unpackRGBAToDepth(texture(tShadowMap, sc.xy + vec2(x, y) * texel * 1.5));
    s += step(sc.z - 0.0015, dep);
  }
  return s / 9.0;
}

float D_GGX(float NoH, float a) { float a2 = a * a; float d = NoH * NoH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float V_Smith(float NoV, float NoL, float a) {
  float a2 = a * a;
  float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2);
  float gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2);
  return 0.5 / max(gv + gl, 1e-5);
}

// procedural rain ripples (expanding rings on a jittered grid)
float wakeNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);
}
vec2 rainRipples(vec2 p, float t) {
  vec2 n = vec2(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float sc = layer == 0 ? 1.3 : 0.7;
    vec2 pp = p * sc + float(layer) * 17.3;
    vec2 cell = floor(pp);
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
      vec2 c = cell + vec2(i, j);
      vec2 h = hash22(c);
      float tt = fract(t * (0.7 + 0.6 * h.y) + h.x);
      vec2 dp = pp - (c + h);
      float r = length(dp);
      float ring = r - tt * 0.9;
      float a = (1.0 - tt) * exp(-ring * ring * 60.0) * smoothstep(0.9, 0.2, r);
      n += normalize(dp + 1e-4) * a * sin(ring * 40.0) ;
    }
  }
  return n;
}

void main() {
  // The flooded compartment behind a hole is dark water inside the ship, not open sea under the sky:
  // the surface is left out there and the dark recess and bulkhead of the hole show instead.
  if (uCavityCount > 0) {
    vec3 cp = (uCavityInv * vec4(vWorld, 1.0)).xyz;
    for (int i = 0; i < 16; i++) {
      if (i >= uCavityCount) break;
      vec3 d = cp - uCavity[i].xyz;
      float a = dot(d, uCavityN[i].xyz);
      if (a > -0.15 || a < -uCavity[i].w) continue;
      float u = dot(d, cross(uCavityN[i].xyz, uCavityT[i].xyz)) / uCavityN[i].w, v = dot(d, uCavityT[i].xyz) / uCavityT[i].w;
      if (u * u + v * v < 1.0) discard;
    }
  }
  vec3 camToP = vWorld - cameraPosition;
  float dist = length(camToP);
  vec3 V = -camToP / dist;

  vec2 uv0 = (vLagr + uOff0) / uLengths.x;
  vec2 uv1 = (vLagr + uOff1) / uLengths.y;
  vec2 uv2 = (vLagr + uOff2) / uLengths.z;
  vec4 d0 = texture(tDer0, uv0), d1 = texture(tDer1, uv1), d2 = texture(tDer2, uv2);
  vec4 p0 = texture(tDisp0, uv0), p1 = texture(tDisp1, uv1), p2 = texture(tDisp2, uv2);
  float keep = 1.0 - vMask;
  // small cascades alias into "crinkled foil" glitter far away: fade their slopes, fold the loss into roughness.
  // The distance rule suits the usual lenses; a telephoto view resolves short waves much farther out, so a
  // cascade also stays while its texels are not much smaller than the pixel footprint on the water.
  vec2 gx = dFdx(uv0) * uN, gy = dFdy(uv0) * uN;
  float gMinor = min(length(gx), length(gy)), gMajor = max(length(gx), length(gy));
  float lodA = log2(max(sqrt(gMinor * gMajor), 1e-4));
  float f2 = max(1.0 - smoothstep(120.0, 700.0, dist), 1.0 - smoothstep(1.0, 3.0, lodA + log2(uLengths.x / uLengths.z)));
  float f1 = max(1.0 - 0.75 * smoothstep(1500.0, 7000.0, dist), 1.0 - smoothstep(1.0, 3.0, lodA + log2(uLengths.x / uLengths.y)));
  vec2 slope = d0.xy + d1.xy * f1 + d2.xy * f2;
  float jx = 1.0 + d0.z + d1.z * f1 + d2.z * f2;
  float jz = 1.0 + d0.w + d1.w * f1 + d2.w * f2;
  slope /= vec2(max(jx, 0.2), max(jz, 0.2));
  slope *= keep;

  // ---- ship-relative white water (analytic: crisp right at the hull)
  float hullFoam = 0.0, bubbles = 0.0;
  for (int vessel = -1; vessel < MAX_ESC; vessel++) {
    if (vessel >= uEscCount) break;
    // per-pixel ship frame (vertex interpolation is far too coarse for metre-wide foam bands)
    vec3 sl = vessel < 0 ? (uShipInvF * vec4(vLagr.x, 0.0, vLagr.y, 1.0)).xyz : escLocal(vessel, vLagr);
    vec4 hz = vessel < 0 ? vec4(uShipZ, uShipSpeed, uHullV0) : uEscHull[vessel];
    vec2 shipZ = hz.xy;
    float fr = clamp(hz.z / 15.0, 0.0, 1.4);
    float len = shipZ.y - shipZ.x;
    float t = (sl.z - shipZ.x) / len;
    float ax = abs(sl.x);
    if (t > -0.9 && t < 1.15 && ax < 120.0) {
      float hb = texture(tHull, vec2(clamp(t, 0.0, 1.0), hz.w)).r;
      float side = ax - hb;
      float inLen = step(0.0, t) * step(t, 1.0);
      // churned water slapping along the waterline
      float line = exp(-pow(max(side, 0.0) / (0.8 + 2.0 * fr), 1.3)) * inLen * smoothstep(-1.5, 0.2, side);
      // bow wave: the crest thrown up at the stem hugs the flare of the bow and peels away from the hull at
      // about the Kelvin angle further aft (a fixed 24-degree V from the stem lay inside a full-bodied hull
      // after a few metres and was hidden); white water rolls along the first third of the side
      float zs = (1.0 - t) * len;
      float bowEnv = exp(-max(zs, 0.0) / (20.0 + 60.0 * fr)) * smoothstep(-5.0, 1.0, zs);
      hullFoam = max(hullFoam, line * (0.12 + 0.42 * fr) * (1.0 + 1.3 * bowEnv) * smoothstep(0.0, 0.18, fr));
      float xl = max(hb + 0.6 + max(zs, 0.0) * 0.07, zs * 0.36 + 1.0);
      float crest = exp(-pow((ax - xl) / (1.6 + max(zs, 0.0) * 0.05), 2.0));
      float inside = smoothstep(xl + 2.0, xl - 4.0, ax) * smoothstep(-0.5, 1.0, side);
      hullFoam = max(hullFoam, (crest * 1.05 + inside * 0.35) * bowEnv * min(fr * 1.5, 1.2));
      // propeller wash and the quarter waves right behind the stern
      float zb = -t * len;
      float beam=2.0*max(texture(tHull,vec2(.45,hz.w)).r,texture(tHull,vec2(.6,hz.w)).r);
      float wid=max(2.0,beam*.22);
      float wash = exp(-pow(sl.x / wid, 2.0)) * smoothstep(-6.0, 2.0, zb) * (1.0-smoothstep(5.0,20.0,zb));
      hullFoam = max(hullFoam, wash * fr * .8);
      bubbles = max(bubbles,max(line * 0.6, wash) * fr);
    }
  }

  // wake: flattened turbulent water + kelvin wave normals
  vec2 wuv = (vLagr - uWakeRect.xy) / uWakeRect.zw;
  vec4 wake = vec4(0.0);
  float wakeH = 0.0, oil = 0.0;
  if (wuv.x > 0.0 && wuv.x < 1.0 && wuv.y > 0.0 && wuv.y < 1.0) {
    // white water has ragged, wandering edges: read the wake buffer through a slow warp of a few metres
    vec2 wwarp = (texture(tFoamTex, vLagr * 0.0045 + 0.37).rg - 0.5) * 9.0 + (texture(tFoamTex, vLagr * 0.021 + 0.71).gb - 0.5) * 3.0;
    wake = texture(tWake, wuv + wwarp / uWakeRect.zw);
    vec2 e = vec2(1.0 / uWakeResolution, 0.0);
    float hL = texture(tWakeWaves, wuv - e.xy).r, hR = texture(tWakeWaves, wuv + e.xy).r;
    float hD = texture(tWakeWaves, wuv - e.yx).r, hU = texture(tWakeWaves, wuv + e.yx).r;
    vec2 wslope = vec2(hR - hL, hU - hD) / (2.0 * e.x * uWakeRect.zw);
    slope = mix(slope, slope * 0.72, clamp(wake.g + bubbles, 0.0, 1.0)) + wslope;
    vec4 ww = texture(tWakeWaves, wuv);
    wakeH = ww.g;
    // A fuel-oil film (wake.js, carried in the blue channel of the wave buffer) damps the short waves,
    // capillaries up to a few metres, and only partly the longer wind sea; the swell runs on under it.
    // A slick reads as a glassy band without the ripple texture.
    oil = ww.b;
    float film = smoothstep(0.02, 0.35, oil);
    // (Marangoni damping is strong below ~1 m wavelength and weak for the metre-scale wind sea)
    slope -= (d2.xy * f2 * 0.7 + d1.xy * f1 * 0.15) / vec2(max(jx, 0.2), max(jz, 0.2)) * keep * film;
  } else {
    slope *= mix(1.0, 0.72, clamp(bubbles, 0.0, 1.0));
  }

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  if(!gl_FrontFacing){
    // Water-to-air interface: Snell's window and total internal reflection at
    // asin(1/1.333) = 48.6 degrees. Water column extinction is applied in HDR post.
    N=-N;float cosI=max(dot(N,V),0.0),sinT2=1.333*1.333*(1.0-cosI*cosI);
    vec3 transmitted=refract(-V,N,1.333);
    vec3 sky=textureLod(tEnv,dirToEquirectUV(normalize(vec3(transmitted.x,max(transmitted.y,.001),transmitted.z))).xy,.8).rgb;
    float fresnel=sinT2>=1.0?1.0:.0204+.9796*pow(1.0-cosI,5.0);
    vec3 reflected=uWaterColor*uAmbient*.5;
    fragColor=vec4(mix(sky,reflected,fresnel),1.0);return;
  }
  if (uRain > 0.0 && dist < 120.0) {
    vec2 rr = rainRipples(vWorld.xz * 0.9, uTime) * uRain * (1.0 - smoothstep(40.0, 120.0, dist));
    N = normalize(N + vec3(rr.x, 0.0, rr.y) * 0.25);
  }
  // detail fade with distance: avoid shimmering at grazing angles
  float NoV = max(dot(N, V), 1e-3);

  // beyond the cloud-shadow map, fall back to the mean deck: a closed overcast lets no direct beam through
  float cloudSh = 1.0, cloudDirect = mix(1.0 - uOvercast, 1.0, uKeyLocal);
  {
    vec2 cuv = (vWorld.xz - uCloudShadowRect.xy) / uCloudShadowRect.zw;
    // (b: the shade of the smoke plumes on the water, stamped in by smoke-shadow.js)
    if (cuv.x > 0.0 && cuv.x < 1.0 && cuv.y > 0.0 && cuv.y < 1.0) { vec4 cs = texture(tCloudShadow, cuv); cloudSh = cs.r * cs.b; cloudDirect = cs.g * cs.b; }
  }
  float shadow = shipShadow();
  vec3 L = uKeyDir;
  vec3 lightCol = uKeyColor * cloudSh * shadow;

  // ---- reflection
  vec3 R = reflect(-V, N);
  R.y = abs(R.y) + 0.002;
  R = normalize(R);
  float rough = clamp(uRoughBase + (1.0 - f2) * 0.035 + (1.0 - f1) * 0.06 + dist * 0.00002 * uFoamParams.w + (1.0 - keep) * 0.1, 0.02, 0.45);
  float film = smoothstep(0.02, 0.35, oil);
  // smoother than open water, but the wind sea still breaks up the image: never a mirror
  rough = mix(rough, max(0.05, rough * 0.45), film);
  vec3 env = textureLod(tEnv, dirToEquirectUV(R).xy, rough * uEnvMaxLod * 1.2).rgb;
  if (uReflOn > 0.5) {
    vec2 ruv = vReflCoord.xy / vReflCoord.w + N.xz * 0.16 / (1.0 + dist * 0.003);
    vec4 refl = texture(tReflection, ruv);
    env = mix(env, refl.rgb, refl.a);
  }
  // fuel oil (n ~1.5) reflects about twice as much at normal incidence as water (n 1.33)
  float F0 = mix(0.02, 0.04, film);
  float F = F0 + (1.0 - F0) * pow(1.0 - NoV, 5.0);

  // ---- sun / moon glitter
  vec3 H = normalize(L + V);
  float NoL = max(dot(N, L), 0.0);
  float NoH = max(dot(N, H), 0.0);
  float a = rough * rough + 0.0004;
  float Fh = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
  vec3 spec = uKeyColor * cloudDirect * shadow * D_GGX(NoH, a) * V_Smith(NoV, NoL, a) * Fh * NoL;

  // ---- water body: upwelling + subsurface scattering through crests
  float height = (p0.y + p1.y + p2.y) * keep;
  vec3 upwell = uWaterColor * (uAmbient + uKeyColor * cloudSh * max(L.y, 0.0)) / PI;
  float sssBack = pow(max(dot(L, -V), 0.0), 4.0) * pow(0.5 - 0.5 * dot(L, N), 3.0);
  float sss = (1.6 * max(height + 0.6, 0.0) * sssBack + 0.35 * pow(NoV, 2.0)) ;
  vec3 scatter = upwell + uSSSColor * lightCol * min(sss, 2.5) * 0.09 + uSSSColor * uAmbient * 0.012;
  // air bubbles in the wake and along the hull light the water up turquoise
  float bub = clamp(wake.g + bubbles, 0.0, 1.3);
  scatter += vec3(0.028, 0.062, 0.074) * (uAmbient + lightCol * 0.6) * bub * 0.32;

  // Waves smaller than the pixel tilt and hide one another: at grazing view angles part of each pixel is the
  // shadowed back of a wave showing the water body, not the sky. Smith masking of the unresolved slopes
  // (wind roughness and faded cascades) lowers the sky reflectance near the horizon to the values computed
  // for a wind-roughened sea (Mobley 1999: ~0.3 at 85-88 deg in 5-10 m/s instead of ~0.6 for a flat sea).
  float aMask = mix(clamp(uRoughBase + (1.0 - f2) * 0.035 + (1.0 - f1) * 0.06, 0.02, 0.3), 0.02, film);
  float G1 = 2.0 * NoV / (NoV + sqrt(aMask * aMask + (1.0 - aMask * aMask) * NoV * NoV));
  // heavy fuel oil is black: a thick film hides the light coming up from the water body; where it thins out
  // at the edges it shows the interference colours of a sheen
  scatter *= 1.0 - 0.9 * smoothstep(0.2, 0.7, oil);
  float sheen = film * (1.0 - smoothstep(0.2, 0.55, oil));
  vec3 thin = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + oil * 4.0 + dot(vLagr, vec2(0.011, 0.007))));
  env *= mix(vec3(1.0), 0.8 + 0.4 * thin, sheen * 0.5);
  vec3 col = mix(scatter, env, F * G1) + spec;

  // ---- foam (whitecaps + ship white water)
  // Foam is thresholded after filtering, so the automatic mip (anisotropy capped at 8) would average whitecaps
  // away at grazing angles and in a telephoto view. Sample it along the minor axis of the pixel footprint
  // instead; where even that is coarser than a whitecap, the expected coverage shows as a mean tint.
  float lodF = log2(max(max(gMinor, gMajor / 32.0), 1e-4));
  float lodF1 = lodF + log2(uLengths.x / uLengths.y), lodF2 = lodF + log2(uLengths.x / uLengths.z);
  float a0 = textureLod(tDisp0, uv0, max(lodF, 0.0)).a, a1 = textureLod(tDisp1, uv1, max(lodF1, 0.0)).a, a2 = textureLod(tDisp2, uv2, max(lodF2, 0.0)).a;
  float white = (a0 * 0.9 + a1 * 0.7 + a2 * 0.2) * uFoamParams.x * keep;
  float wakeFoam = (wake.r + wakeH) * uFoamParams.y;
  vec2 fuv = vLagr * uFoamParams.z;
  vec4 ft = texture(tFoamTex, fuv + vec2(uTime * 0.004, 0.0));
  vec4 ft2 = texture(tFoamTex, fuv * 0.37 + vec2(0.5, uTime * 0.003));
  float lace = ft.r * 0.65 + ft2.g * 0.6;
  // Direction travels with the deposited turbulence, including each escort's own track.
  vec2 track=length(wake.ba)>.001?normalize(wake.ba):uShipFwd;
  vec2 rgt = vec2(track.y, -track.x);
  vec2 wp=vLagr+uWakeWorldOffset;
  vec2 tp = vec2(dot(wp, rgt), dot(wp, track));
  vec2 warp=texture(tFoamTex,wp*.018).rg*2.0-1.0;
  float streak = texture(tFoamTex, tp * vec2(.065,.025)+warp*.16).r*.60
               + texture(tFoamTex,wp*.14+warp*.24).g*.40;
  float boils=wakeNoise(tp*vec2(.12,.065)+warp*.4)*.7+wakeNoise(wp*.28)*.3;
  float foamCov = clamp(white, 0.0, 1.5);
  // an active whitecap is opaque white with a fairly sharp edge; older foam stays as thin lace around it
  // Solid white only where the crest is breaking now (the strongest fold); the foam it leaves behind is not a
  // white sheet but a net torn into lace and streaks with dark water between (photographs of whitecaps: the
  // former patches read as floes of ice). The coverage measurement (ocean/fft.js) uses the same expression.
  float age = 1.0 - smoothstep(0.9, 1.3, foamCov);
  // Foam a few seconds old is a thinning, translucent raft of bubbles drawn out in streaks along the wind, not
  // crisp white lines: the even cells of the lace texture at full opacity read as crazed glass near the camera.
  vec2 rw = normalize(uWindStreak.xy + vec2(1e-4, 0.0)), rq = vec2(dot(vLagr, vec2(-rw.y, rw.x)), dot(vLagr, rw));
  float rl = texture(tFoamTex, rq * vec2(uFoamParams.z * 1.7, uFoamParams.z * 0.5) + vec2(0.21, uTime * 0.004)).r;
  // The patch is where the crest broke and its foam has not yet decayed; the lace only tears its edge (taken as
  // the patch itself, it lit a net of white lines over every part of the sea with moderate foam). Inside, fresh
  // foam is solid; older foam a translucent raft drawn into streaks along the wind.
  float fpatch = smoothstep(0.5, 0.9, foamCov + (lace - 0.6) * 0.25);
  float raft = 0.3 + 0.55 * smoothstep(0.35, 0.8, rl * 0.75 + lace * 0.35);
  // The foam a cap leaves (Monahan's stage B, a few times the caps' area) lies in patches round the caps that made
  // it, its bubble rafts torn into lace and drawn out along the wind, with dark water between. It used to be a
  // faint net wherever the field passed ~0.3 (two thirds of a gale sea): under half opaque, so not counted in W,
  // but near the camera a sheet of crazed glass over the whole surface. Same expression in ocean/fft.js.
  float rpatch = smoothstep(0.35, 0.7, texture(tFoamTex, vLagr * 0.006 + 0.63).g);
  float remnant = smoothstep(0.55, 1.0, foamCov) * rpatch * smoothstep(0.45, 0.8, rl);
  float fw = max(fpatch * mix(1.0, raft, age), remnant * 0.38);
  // cascade-0 texels (~4 m) wider than a pixel's short side by >2x: individual caps are no longer resolved
  fw = mix(fw, max(fw, uFoamCover * 0.9 * keep), smoothstep(1.0, 3.0, lodF));
  // Beaufort 7-8: foam from breaking crests is blown into streaks along the wind, drifting downwind
  if (uWindStreak.z > 0.0) {
    vec2 wd = uWindStreak.xy, wp = vec2(-wd.y, wd.x);
    vec2 q = vec2(dot(vLagr, wp), dot(vLagr, wd) - uTime * 0.45);
    // streaks follow the wind but meander with the surface drift (Langmuir-like bands, metres wide);
    // the finer second layer is weak so close up they read as foam bands, not straight hairs
    q.x += (texture(tFoamTex, vLagr * 0.0035 + 0.11).g - 0.5) * 22.0 + (texture(tFoamTex, vLagr * 0.011 + 0.57).r - 0.5) * 5.0;
    float s1 = texture(tFoamTex, vec2(q.x * 0.085, q.y * 0.006)).b;
    float s2 = texture(tFoamTex, vec2(q.x * 0.2, q.y * 0.014) + 0.43).r;
    float lines = smoothstep(0.62, 0.88, s1 * 0.82 + s2 * 0.26);
    float patchy = smoothstep(0.3, 0.75, texture(tFoamTex, vLagr * 0.0022 + 0.2).g);
    // thin streaks read as scratches when shown kilometres out, even through a telephoto: distance fade only
    fw = max(fw, lines * patchy * uWindStreak.z * 0.8 * keep * (1.0 - smoothstep(700.0, 2600.0, dist)));
  }
  // dense white right at the stern, breaking up into torn streaks as it ages downstream
  float wf = clamp(wakeFoam, 0.0, 1.4) * (1.0 - 0.4 * oil);
  fw *= 1.0 - 0.7 * oil;
  // A torpedo's track: the bubbles of its exhaust rising along the run, a few metres wide where it has just
  // passed (at the ship), spread and broken up by the sea towards where it was fired two minutes before.
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uTorpCount) break;
    vec2 ta = uTorp[i].xy, ab = uTorp[i].zw - ta;
    float L = max(length(ab), 1.0), sAlong = dot(vLagr - ta, ab / L);
    if (sAlong < 0.0 || sAlong > L) continue;
    float u = sAlong / L, across = abs(dot(vLagr - ta, vec2(-ab.y, ab.x) / L));
    float w = 2.5 + 7.0 * (1.0 - u), core = 1.0 - smoothstep(w * 0.35, w, across);
    float broken = smoothstep(0.25, 0.65, lace * 0.8 + 0.25 * sin(sAlong * 0.9 + lace * 4.0));
    fw = max(fw, core * mix(0.08, 0.55, u * u) * mix(broken, 1.0, u * 0.45) * keep * uTorpK[i]);
  }
  // even the dense race keeps darker turbulent streaks between boils
  // White water as coverage, not as a veil: where the water is densest (the race right behind the stern) the
  // surface is all white; as the foam thins, what stays white breaks into streaks along the track and round
  // boils with dark water between them, frayed at the edges (aerial photographs and film of ships' wakes).
  // Coverage from the deposited foam (wake.js: ~0.5 in the race behind the stern, ~0.3 at 250 m, ~0.16 at
  // 500 m, ~0.06 at a kilometre for a battleship at 20 knots).
  float pattern = smoothstep(0.12, 0.88, streak * 0.55 + boils * 0.45);
  // solid only in the race just astern (~60 m), mostly white with gaps to ~150 m, half at ~250 m, a few
  // streaks at ~500 m; the lighter turbulent water (wake.g) goes on for a kilometre and more
  float cover = smoothstep(0.04, 0.58, wf);
  float fwake = smoothstep(1.0 - cover - 0.06, 1.0 - cover + 0.06, pattern);
  fwake = max(fwake, smoothstep(0.45, 0.6, wf));
  // fine lace inside the white: older foam shows thin dark seams
  fwake *= 0.72 + 0.28 * smoothstep(0.2, 0.6, lace);
  // white water hugging the hull: isotropic lace (streaks alias into teeth at grazing angles)
  fwake = max(fwake, smoothstep(0.05, 0.9, clamp(hullFoam, 0.0, 1.4) * 1.05 - (1.0 - lace) * 0.75));
  float foam = clamp(max(fw, fwake), 0.0, 1.0) * (1.0 - smoothstep(2500.0, 9000.0, dist) * 0.6);
  vec3 foamCol = vec3(0.86, 0.9, 0.92) * (lightCol * max(dot(N, L) * 0.6 + 0.4, 0.0) + uAmbient) / PI;
  col = mix(col, foamCol, foam);
  col += uLightning * vec3(0.6, 0.65, 0.8) * F * 2.0;

  col = aerialPerspective(col, vWorld, cameraPosition);
  fragColor = vec4(col, 1.0);
}
`;

export function makeOceanMaterial(shared) {
  shared.uSiteBounds ??= { value:new THREE.Vector4() };
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: shared,
    side: THREE.DoubleSide,
  });
}
