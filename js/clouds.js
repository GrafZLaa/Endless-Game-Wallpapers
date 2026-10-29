// Volumetric clouds: raymarched in a spherical shell, temporally accumulated, plus an environment
// panorama (sky + clouds, used for water reflections and ship IBL) and a cloud shadow map.
import * as THREE from 'three';
import { FSPass, shaderPass, makeRT, GLSL_COMMON } from './gpu.js';
import { SKY_LOOKUP_GLSL } from './atmosphere.js';

export const CLOUD_GLSL = /* glsl */`
uniform sampler3D tShape;
uniform sampler3D tDetail;
uniform sampler2D tWeather;
uniform float uCloudBase, uCloudThick, uCoverage, uCloudType, uDensityMul, uWeatherScale;
uniform float uShapeScale, uDetailScale, uCirrus;
uniform vec2 uWindOffset;
uniform vec2 uWindDirV;
uniform vec3 uCamWorld;          // camera world position (xz used for weather lookup)
uniform vec3 uKeyDirC;           // light direction for clouds
uniform vec3 uKeyColorTop;       // light irradiance at cloud altitude
uniform vec3 uAmbTop, uAmbBottom;
uniform vec4 uLightning;         // xyz camera-relative position, w intensity
const float ER = 6360000.0;
const float SIGMA_T = 0.022;

vec2 raySphere(vec3 ro, vec3 rd, float r) {
  vec3 oc = ro - vec3(0.0, -ER, 0.0);
  float b = dot(oc, rd);
  float c = dot(oc, oc) - r * r;
  float d = b * b - c;
  if (d < 0.0) return vec2(-1.0);
  d = sqrt(d);
  return vec2(-b - d, -b + d);
}
float heightFrac(vec3 p) { return (length(p - vec3(0.0, -ER, 0.0)) - ER - uCloudBase) / uCloudThick; }

// vertical "dimensional profile": used as a threshold for the noise, so tops come out rounded and irregular
float heightGradient(float hf, float type) {
  float stratus = smoothstep(0.0, 0.06, hf) * (1.0 - smoothstep(0.1, 0.3, hf));
  float top = mix(0.45, 0.82, smoothstep(0.2, 0.9, type));
  float cumulus = smoothstep(0.0, 0.06, hf) * pow(clamp(1.0 - hf / top, 0.0, 1.0), 0.75);
  float cb = smoothstep(0.0, 0.06, hf) * pow(clamp(1.0 - hf, 0.0, 1.0), 0.45);
  return type < 0.5 ? mix(stratus, cumulus, type * 2.0) : mix(cumulus, cb, type * 2.0 - 1.0);
}
vec4 weatherAt(vec3 p) {
  vec2 xz = p.xz + uCamWorld.xz + uWindOffset;
  vec4 w = textureLod(tWeather, xz / uWeatherScale, 0.0);
  vec4 w2 = textureLod(tWeather, xz / (uWeatherScale * 0.31) + 0.37, 0.0);
  float n = w.r * 0.8 + w2.r * 0.35 - 0.12;
  // soft (non-saturating) coverage: clouds thin out towards their edges, so the height profile
  // shrinks them upwards into domes instead of vertical walls
  float lo = 0.62 - uCoverage * 0.62;
  float cov = clamp((n - lo) / 0.36, 0.0, 1.0);
  cov = cov * cov * (3.0 - 2.0 * cov) * 0.88;
  // overcast: a continuous deck that still has thicker and thinner regions
  cov = mix(cov, 0.62 + 0.38 * clamp((n - 0.15) / 0.45, 0.0, 1.0), smoothstep(0.85, 1.0, uCoverage));
  float type = clamp(uCloudType + (w.g - 0.5) * 0.35 + (w2.g - 0.5) * 0.15, 0.0, 1.0);
  // larger-scale patchiness: open sky lanes between cloud streets
  float lanes = textureLod(tWeather, xz / (uWeatherScale * 3.1) + 0.61, 0.0).r;
  cov *= mix(1.0, smoothstep(0.2, 0.6, lanes), 0.7 * (1.0 - smoothstep(0.6, 0.9, uCoverage)));
  return vec4(cov, type, w.b, 0.0);
}
float cloudDensity(vec3 p, float hf, vec4 wth, bool detail) {
  if (hf < 0.0 || hf > 1.0 || wth.r < 0.01) return 0.0;
  vec3 wp = p + vec3(uCamWorld.x + uWindOffset.x, 0.0, uCamWorld.z + uWindOffset.y);
  wp.xz -= uWindDirV * hf * hf * 600.0;   // inverse lookup: physical tops lean downwind
  float profile = heightGradient(hf, wth.g) * wth.r;
  if (profile <= 0.002) return 0.0;
  vec4 n = textureLod(tShape, wp * uShapeScale, 0.0);
  float fbm = n.g * 0.625 + n.b * 0.25 + n.a * 0.125;
  float noise = remap(n.r, -(1.0 - fbm), 1.0, 0.0, 1.0);
  float base = clamp(remap(noise, 1.0 - profile, 1.0, 0.0, 1.0), 0.0, 1.0);
  if (base <= 0.0) return 0.0;
  if (detail) {
    vec3 dn = textureLod(tDetail, wp * uDetailScale + vec3(0.0, -hf * 0.4, 0.0), 0.0).rgb;
    float dfbm = dn.r * 0.625 + dn.g * 0.25 + dn.b * 0.125;
    float m = mix(dfbm, 1.0 - dfbm, clamp(hf * 6.0, 0.0, 1.0));
    base = remap(base, m * 0.46, 1.0, 0.0, 1.0);
  }
  return max(base, 0.0) * uDensityMul * 1.6;
}
float lightOD(vec3 p) {
  float od = 0.0;
  float s = uCloudThick * 0.05;
  vec3 lp = p;
  for (int j = 0; j < 6; j++) {
    float st = s * (1.0 + float(j) * 0.9);
    lp += uKeyDirC * st;
    float hf = heightFrac(lp);
    od += cloudDensity(lp, hf, weatherAt(lp), j < 3) * st;
  }
  return od;
}
float dualPhase(float c) { return mix(hgPhase(c, 0.75), hgPhase(c, -0.2), 0.35); }

// returns rgb = in-scattered radiance, a = transmittance; tMean = transmittance weighted depth
vec4 marchClouds(vec3 ro, vec3 rd, float jitter, int maxSteps, float maxDist, out float tMean) {
  tMean = 0.0;
  if (uCoverage < 0.01) return vec4(0.0, 0.0, 0.0, 1.0);
  vec2 hb = raySphere(ro, rd, ER + uCloudBase);
  vec2 ht = raySphere(ro, rd, ER + uCloudBase + uCloudThick);
  vec2 he = raySphere(ro, rd, ER);
  // (ro is (0, height, 0)) From below the layer a ray that meets the sea first sees no cloud; from inside it the
  // march runs to its top or down to its base; from above, in through the top and out through the base (or out
  // of the top again past the limb) - the deck between an aircraft's eye and the sea.
  float t0, t1;
  if (ro.y < uCloudBase) {
    if (he.x > 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
    t0 = max(hb.y, 0.0); t1 = ht.y;
  } else if (ro.y <= uCloudBase + uCloudThick) {
    t0 = 0.0; t1 = hb.x > 0.0 ? hb.x : ht.y;
  } else {
    if (ht.x <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
    t0 = ht.x; t1 = hb.x > 0.0 ? hb.x : ht.y;
  }
  if (t1 <= t0) return vec4(0.0, 0.0, 0.0, 1.0);
  t1 = min(t1, t0 + maxDist);
  float len = t1 - t0;
  float dt = len / float(maxSteps);
  float t = t0 + dt * jitter;
  vec3 L = vec3(0.0);
  float T = 1.0;
  float cosT = dot(rd, uKeyDirC);
  float ph0 = dualPhase(cosT);
  float ph1 = mix(hgPhase(cosT, 0.37), hgPhase(cosT, -0.1), 0.35);
  float ph2 = hgPhase(cosT, 0.18);
  float wsum = 0.0;
  for (int i = 0; i < 256; i++) {
    if (i >= maxSteps || T < 0.01) break;
    vec3 p = ro + rd * t;
    float hf = heightFrac(p);
    vec4 wth = weatherAt(p);
    float dens = cloudDensity(p, hf, wth, true);
    if (dens > 0.0005) {
      float od = lightOD(p);
      float e = od * SIGMA_T;
      float powder = 1.0 - 0.6 * exp(-dens * SIGMA_T * 120.0);
      // single scattering + octaves approximating multiple scattering (clouds are mostly lit by it)
      // + diffuse transmission through thick decks (two-stream like falloff) so overcast bases keep structure
      vec3 sunL = uKeyColorTop * (exp(-e) * ph0 + 0.5 * exp(-e * 0.4) * ph1 + 0.25 * exp(-e * 0.15) * ph2
                + 0.12 * exp(-e * 0.22) + 0.07 * exp(-e * 0.06) + 0.045 / (1.0 + 0.04 * e)) * powder;
      vec3 amb = mix(uAmbBottom, uAmbTop, clamp(hf * 1.3, 0.0, 1.0)) * (0.6 + 0.4 * hf);
      vec3 S = (sunL + amb) * dens * SIGMA_T;
      if (uLightning.w > 0.0) {
        float ld = length(p - uLightning.xyz);
        S += vec3(0.75, 0.8, 1.0) * uLightning.w * dens * SIGMA_T / (1.0 + ld * ld * 2.5e-6);
      }
      float st = exp(-dens * SIGMA_T * dt);
      L += T * (S - S * st) / (dens * SIGMA_T);
      wsum += T * (1.0 - st);
      tMean += t * T * (1.0 - st);
      T *= st;
    }
    t += dt;
  }
  tMean = wsum > 0.0 ? tMean / wsum : t0;
  // the march stops once 99% of the light is gone; the rest of a real deck (optical depth 20-50) would
  // remove what is left, so the sun disk (1e5 x the sky) must not shine through as a bright spot
  if (T < 0.01) T = 0.0;
  return vec4(L, T);
}
vec4 cirrusLayer(vec3 rd) {
  if (uCirrus <= 0.0 || rd.y <= 0.01) return vec4(0.0);
  float tt = (9500.0 - uCamWorld.y) / rd.y;
  vec2 xz = uCamWorld.xz + rd.xz * tt + uWindOffset * 1.8;
  vec2 dir = uWindDirV;
  vec2 st = vec2(dot(xz, dir), dot(xz, vec2(-dir.y, dir.x)));
  float c = textureLod(tWeather, st / vec2(52000.0, 26000.0), 0.0).b;
  float c2 = textureLod(tWeather, st / vec2(17000.0, 7000.0) + 0.3, 0.0).b;
  float c3 = textureLod(tWeather, st / vec2(6000.0, 2500.0) + 0.7, 0.0).b;
  float a = smoothstep(0.62, 0.95, c * 0.8 + c2 * 0.3 + c3 * 0.12) * uCirrus;
  a *= smoothstep(0.01, 0.12, rd.y);
  float cosT = dot(rd, uKeyDirC);
  vec3 col = uKeyColorTop * (hgPhase(cosT, 0.6) * 0.7 + 0.08) + uAmbTop * 0.8;
  return vec4(col * a * 0.45, a * 0.45);
}
`;

const MAIN_FRAG = /* glsl */`
${GLSL_COMMON}
${SKY_LOOKUP_GLSL}
${CLOUD_GLSL}
uniform mat4 uInvViewProj;
uniform float uFrame;
uniform vec2 uRes;
uniform int uSteps;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 wd = uInvViewProj * ndc;
  vec3 rd = normalize(wd.xyz / wd.w - uCamWorld);
  vec3 ro = vec3(0.0, uCamWorld.y, 0.0);
  float j = ign(gl_FragCoord.xy, uFrame);
  float tMean;
  vec4 c = marchClouds(ro, rd, j, uSteps, 70000.0, tMean);
  // aerial perspective on the clouds (air between camera and the cloud)
  vec3 ext = (vec3(5.802e-6, 13.558e-6, 33.1e-6) + vec3(8.4e-6 * uFogParams.z)) * 0.55;
  vec3 Ta = exp(-ext * tMean);
  vec3 horizon = lowSkyRadiance(normalize(vec3(rd.x, max(rd.y, 0.02), rd.z)));
  vec3 Lc = c.rgb * Ta + horizon * (1.0 - Ta) * (1.0 - c.a);
  float fade = smoothstep(0.0, 0.04, rd.y);
  // Below ~2 degrees the march is faded out (its rays meet the deck 100 km and more away). Under a closed deck
  // what is there is the deck itself seen far off, merged into the air under it - not the clear sky beyond it,
  // which showed as a white band all round the horizon at dawn and in the gales (and glittered on the sea).
  // Under the deck's share uOvercast the faded rays meet more of the deck, not the sky: the clear sky shows only
  // through the share of the sky that is open (twilight sky is several times brighter than the deck's base).
  float deck = uOvercast * (1.0 - fade);
  // From inside the cloud layer or above it the march goes down to the sea as well: there it is the deck itself
  // (composited over the sea and the ships: CLOUD_OVER_FRAG), not the deck seen far off under it.
  if (uCamWorld.y > uCloudBase && rd.y < 0.04) { fragColor = vec4(c.rgb * Ta + horizon * (1.0 - Ta) * (1.0 - c.a), c.a); return; }
  fragColor = vec4(Lc * fade + horizon * deck, (1.0 - uOvercast) * mix(1.0, c.a, fade) + uOvercast * c.a * fade);
}
`;

const RESOLVE_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D tCurrent;
uniform sampler2D tHistory;
uniform float uHistoryScale;
uniform mat4 uInvViewProj;
uniform mat4 uPrevViewProj;
uniform vec3 uCamWorld;
uniform float uCloudMid;
uniform float uBlend;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec4 cur = texture(tCurrent, vUv);
  vec4 mn = cur, mx = cur;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec4 s = texture(tCurrent, vUv + vec2(x, y) * uTexel);
    mn = min(mn, s); mx = max(mx, s);
  }
  vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec4 wd = uInvViewProj * ndc;
  vec3 rd = normalize(wd.xyz / wd.w - uCamWorld);
  float t = abs(rd.y) > 0.01 ? (uCloudMid - uCamWorld.y) / rd.y : 1e5;
  if (t <= 0.0) t = 1e5;
  vec3 P = uCamWorld + rd * min(t, 60000.0);
  vec4 pc = uPrevViewProj * vec4(P, 1.0);
  vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  vec4 hist = texture(tHistory, puv);
  hist.rgb *= uHistoryScale;
  bool valid = puv.x >= 0.0 && puv.x <= 1.0 && puv.y >= 0.0 && puv.y <= 1.0 && pc.w > 0.0;
  // widen the clamp box a little: clouds are soft, avoids flicker
  vec4 ext = (mx - mn) * 0.25;
  hist = clamp(hist, mn - ext, mx + ext);
  float b = valid ? uBlend : 1.0;
  fragColor = mix(hist, cur, b);
}
`;

const PANO_FRAG = /* glsl */`
${GLSL_COMMON}
${SKY_LOOKUP_GLSL}
${CLOUD_GLSL}
uniform float uFrame;
uniform vec3 uWaterUp;   // upwelling radiance of the sea (for the lower hemisphere)
uniform float uApplyFog;
uniform float uPanoY;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 rd = equirectUVToDir(vUv);
  vec3 col;
  if (rd.y < 0.0) {
    // lower hemisphere: sea seen from the ship (reflection of the sky near the horizon + upwelling)
    vec3 r = normalize(vec3(rd.x, -rd.y, rd.z));
    float F = 0.02 + 0.98 * pow(1.0 - abs(rd.y), 5.0);
    col = mix(uWaterUp, lowSkyRadiance(r), F);
  } else {
    vec3 sky = skyRadiance(normalize(vec3(rd.x, max(rd.y, 0.0), rd.z)));
    vec4 ci = cirrusLayer(rd);
    sky = sky * (1.0 - ci.a) + ci.rgb;
    float tMean;
    // (from the sea's height: it lights and is reflected in the sea and the ships, not the camera; a camera high
    // over the deck saw the clear sky above it lighting a sea that lies under the overcast)
    vec4 c = marchClouds(vec3(0.0, uPanoY, 0.0), rd, ign(gl_FragCoord.xy, uFrame), 36, 60000.0, tMean);
    vec3 ext = (vec3(5.802e-6, 13.558e-6, 33.1e-6) + vec3(8.4e-6 * uFogParams.z)) * 0.55;
    vec3 Ta = exp(-ext * tMean);
    vec3 horizon = lowSkyRadiance(normalize(vec3(rd.x, max(rd.y, 0.02), rd.z)));
    float fade = smoothstep(0.0, 0.04, rd.y);
    vec3 Lc = (c.rgb * Ta + horizon * (1.0 - Ta) * (1.0 - c.a)) * fade;
    // (the far deck at the horizon, as in the view: MAIN_FRAG)
    float deck = uOvercast * (1.0 - fade);
    col = sky * ((1.0 - uOvercast) * mix(1.0, c.a, fade) + uOvercast * c.a * fade) + Lc + horizon * deck;
    // fog
    if (uFogParams.x > 0.0 && uApplyFog > .5) {
      float od = uFogParams.x * uFogParams.y / max(rd.y, 0.02);
      col = mix(fogInscatter(rd), col, exp(-od));
    }
  }
  fragColor = vec4(col, 1.0);
}
`;

const SHADOW_FRAG = /* glsl */`
${GLSL_COMMON}
${CLOUD_GLSL}
uniform vec4 uRect;    // world xz origin + size
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 xz = uRect.xy + vUv * uRect.zw;
  vec3 L = normalize(vec3(uKeyDirC.x, max(uKeyDirC.y, 0.12), uKeyDirC.z));
  // march through the layer along the light, camera-relative coordinates
  vec3 p0 = vec3(xz.x - uCamWorld.x, 0.0, xz.y - uCamWorld.z);
  float ta = uCloudBase / L.y, tb = (uCloudBase + uCloudThick) / L.y;
  float od = 0.0;
  float dt = (tb - ta) / 10.0;
  for (int i = 0; i < 10; i++) {
    vec3 p = p0 + L * (ta + dt * (float(i) + 0.5));
    float hf = heightFrac(p);
    od += cloudDensity(p, hf, weatherAt(p), false) * dt;
  }
  float e = od * SIGMA_T;
  float T = exp(-e * 0.6) * 0.85 + 0.15 / (1.0 + 0.5 * e);
  // r: light reaching the ground incl. light diffused through the cloud (lighting of hulls and water body)
  // g: the direct beam alone (sun glitter on the sea needs the sun's disk, not diffuse cloud light)
  // b: light let through by the smoke of burning ships, 1 here; smoke-shadow.js multiplies its plumes in
  fragColor = vec4(clamp(T, 0.02, 1.0), exp(-e), 1.0, 1.0);
}
`;

// The view's clouds over what is drawn below the horizon (the sea, the ships), for a camera inside or above the
// layer. Where the ray meets the sea the cloud target holds the deck between eye and sea (MAIN_FRAG): the scene is
// dimmed by its transmittance and its light added (blending One, SrcAlpha). Nothing is drawn from under the base.
const OVER_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D tClouds;
uniform mat4 uInvViewProj;
uniform vec3 uCamWorld;
in vec2 vUv;
out vec4 fragColor;
const float ER = 6360000.0;
void main() {
  vec4 wd = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 rd = normalize(wd.xyz / wd.w - uCamWorld);
  vec3 oc = vec3(0.0, uCamWorld.y + ER, 0.0);
  float b = dot(oc, rd), c = dot(oc, oc) - ER * ER, d = b * b - c;
  if (d < 0.0 || -b - sqrt(d) <= 0.0) discard;   // the sky has its clouds already (sky.js)
  fragColor = texture(tClouds, vUv);
}
`;

export class Clouds {
  constructor(renderer, tex, shared, { scale = 0.5, panoW = 384, steps = 72 } = {}) {
    this.renderer = renderer;
    this.scale = scale;
    this.steps = steps;
    this.u = {
      tShape: { value: tex.shape }, tDetail: { value: tex.detail }, tWeather: { value: tex.weather },
      uCloudBase: { value: 1400 }, uCloudThick: { value: 2600 }, uCoverage: { value: 0.45 }, uCloudType: { value: 0.55 },
      uDensityMul: { value: 1.0 }, uWeatherScale: { value: 44000 }, uShapeScale: { value: 1 / 4400 },
      uDetailScale: { value: 1 / 430 }, uCirrus: { value: 0.4 },
      uWindOffset: { value: new THREE.Vector2() }, uWindDirV: { value: new THREE.Vector2(1, 0) },
      uCamWorld: { value: new THREE.Vector3() },
      uKeyDirC: { value: new THREE.Vector3(0, 1, 0) }, uKeyColorTop: { value: new THREE.Vector3(1, 1, 1) },
      uAmbTop: { value: new THREE.Vector3(0.3, 0.4, 0.5) }, uAmbBottom: { value: new THREE.Vector3(0.2, 0.25, 0.3) },
      uLightning: { value: new THREE.Vector4() },
    };
    this.shared = shared;
    this.mainPass = new FSPass(shaderPass(MAIN_FRAG, {
      ...shared, ...this.u,
      uInvViewProj: { value: new THREE.Matrix4() }, uFrame: { value: 0 }, uRes: { value: new THREE.Vector2() },
      uSteps: { value: steps },
    }));
    this.resolvePass = new FSPass(shaderPass(RESOLVE_FRAG, {
      tCurrent: { value: null }, tHistory: { value: null },
      uHistoryScale: {value:1},
      uInvViewProj: { value: new THREE.Matrix4() }, uPrevViewProj: { value: new THREE.Matrix4() },
      uCamWorld: this.u.uCamWorld, uCloudMid: { value: 2500 }, uBlend: { value: 0.1 }, uTexel: { value: new THREE.Vector2() },
    }));
    this.panoPass = new FSPass(shaderPass(PANO_FRAG, {
      ...shared, ...this.u, uFrame: { value: 0 }, uApplyFog:{value:1}, uPanoY: { value: 20 }, uWaterUp: { value: new THREE.Vector3(0.001, 0.003, 0.004) },
    }));
    this.shadowPass = new FSPass(shaderPass(SHADOW_FRAG, { ...this.u, uRect: { value: new THREE.Vector4(0, 0, 12000, 12000) } }));
    this.overPass = new FSPass(shaderPass(OVER_FRAG, { tClouds: { value: null }, uInvViewProj: { value: new THREE.Matrix4() }, uCamWorld: this.u.uCamWorld }, {
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendEquation: THREE.AddEquation }));

    this.pano = makeRT(panoW, panoW / 2, { mipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrap: THREE.RepeatWrapping });
    this.pano.texture.wrapT = THREE.ClampToEdgeWrapping;
    // Incident sky before local fog: using the fogged panorama to illuminate that
    // same fog creates a positive feedback loop and an ever-brighter white scene.
    this.incidentPano=makeRT(64,32,{mipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrap:THREE.RepeatWrapping});
    this.incidentPano.texture.wrapT=THREE.ClampToEdgeWrapping;
    this.panoMaxLod = Math.log2(panoW / 2);
    this.shadow = makeRT(256, 256, { type: THREE.HalfFloatType });
    this.shadowRect = new THREE.Vector4(0, 0, 14000, 14000);
    this.frame = 0;
    this.prevViewProj = new THREE.Matrix4();
    this.resetHistory = true;
  }

  resize(w, h) {
    const cw = Math.max(16, Math.round(w * this.scale)), ch = Math.max(16, Math.round(h * this.scale));
    if (this.cur && this.cur.width === cw && this.cur.height === ch) return;
    this.cur?.dispose(); this.histA?.dispose(); this.histB?.dispose();
    this.cur = makeRT(cw, ch);
    this.histA = makeRT(cw, ch);
    this.histB = makeRT(cw, ch);
    this.resetHistory = true;
    this.resolvePass.uniforms.uTexel.value.set(1 / cw, 1 / ch);
  }

  get output() { return this.histA.texture; }

  render(camera) {
    const r = this.renderer;
    this.frame++;
    this.u.uCamWorld.value.copy(camera.position);
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const ivp = vp.clone().invert();
    const mu = this.mainPass.uniforms;
    mu.uInvViewProj.value.copy(ivp);
    mu.uFrame.value = this.frame;
    mu.uSteps.value = this.steps;
    this.mainPass.render(r, this.cur);
    // histB <- last frame's result, histA <- written now (and exposed as output)
    [this.histA, this.histB] = [this.histB, this.histA];
    const ru = this.resolvePass.uniforms;
    const K=this.mainPass.uniforms.uPreExposure.value;
    ru.uHistoryScale.value=K/(this.historyK??K);this.historyK=K;
    ru.tCurrent.value = this.cur.texture;
    ru.tHistory.value = this.histB.texture;
    ru.uInvViewProj.value.copy(ivp);
    ru.uPrevViewProj.value.copy(this.prevViewProj);
    ru.uCloudMid.value = this.u.uCloudBase.value + this.u.uCloudThick.value * 0.35;
    ru.uBlend.value = this.resetHistory ? 1.0 : 0.12;
    this.resolvePass.render(r, this.histA);
    this.prevViewProj.copy(vp);
    this.resetHistory = false;
  }

  // over the drawn scene (the HDR target), when the camera is in or above the cloud layer
  renderOver(target, camera) {
    if (camera.position.y <= this.u.uCloudBase.value || this.u.uCoverage.value < .01) return;
    const ou = this.overPass.uniforms;
    ou.tClouds.value = this.output;
    ou.uInvViewProj.value.copy(camera.projectionMatrixInverse).premultiply(camera.matrixWorld);
    const auto = this.renderer.autoClear; this.renderer.autoClear = false;
    this.overPass.render(this.renderer, target);
    this.renderer.autoClear = auto;
  }

  renderPano() {
    this.panoK=this.panoPass.uniforms.uPreExposure.value;
    this.panoPass.uniforms.uPanoY.value = Math.min(60, Math.max(2, this.u.uCamWorld.value.y));
    this.panoPass.uniforms.uFrame.value = this.frame;
    this.panoPass.uniforms.uApplyFog.value=0;
    this.panoPass.render(this.renderer,this.incidentPano);
    this.panoPass.uniforms.uApplyFog.value=1;
    this.panoPass.render(this.renderer, this.pano);
  }

  renderShadow(center) {
    // 14 km about the camera, wider as it climbs (256 texels: ~55 m each low down, ~0.5 km from 8 km up)
    const size = this.shadowRect.z = Math.min(160000, 14000 * Math.max(1, center.y / 700));
    const snap = size / 256;
    this.shadowRect.x = Math.floor((center.x - size / 2) / snap) * snap;
    this.shadowRect.y = Math.floor((center.z - size / 2) / snap) * snap;
    this.shadowPass.uniforms.uRect.value.copy(this.shadowRect);
    this.shadowPass.render(this.renderer, this.shadow);
  }
}
