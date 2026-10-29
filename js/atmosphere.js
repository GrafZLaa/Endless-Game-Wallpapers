// Physically based atmosphere (Hillaire 2020 style): transmittance, multiple scattering and sky-view LUTs.
// All LUT radiance values are "per unit sun irradiance"; callers multiply by the light's irradiance.
import * as THREE from 'three';
import { FSPass, shaderPass, makeRT, GLSL_COMMON } from './gpu.js';

export const ATMO_PARAMS_GLSL = /* glsl */`
const float groundRadiusMM = 6.360;
const float atmosphereRadiusMM = 6.460;
const vec3 rayleighScatteringBase = vec3(5.802, 13.558, 33.1);
const float mieScatteringBase = 3.996;
const float mieAbsorptionBase = 4.4;
const vec3 ozoneAbsorptionBase = vec3(0.650, 1.881, .085);
uniform float uHaze;      // multiplies mie density near the ground
uniform vec3 uGroundAlbedo;

float getMiePhase(float cosTheta) {
  const float g = 0.8;
  const float scale = 3.0 / (8.0 * PI);
  float num = (1.0 - g * g) * (1.0 + cosTheta * cosTheta);
  float denom = (2.0 + g * g) * pow((1.0 + g * g - 2.0 * g * cosTheta), 1.5);
  return scale * num / denom;
}
float getRayleighPhase(float cosTheta) { return 3.0 / (16.0 * PI) * (1.0 + cosTheta * cosTheta); }

void getScatteringValues(vec3 pos, out vec3 rayleighScattering, out float mieScattering, out vec3 extinction) {
  float altitudeKM = (length(pos) - groundRadiusMM) * 1000.0;
  float rayleighDensity = exp(-altitudeKM / 8.0);
  float mieBase = exp(-altitudeKM / 1.2);
  // extra marine haze (sea salt, droplets) scatters but barely absorbs: no brown "smog"
  float mieDensity = mieBase * mix(1.0, uHaze, exp(-altitudeKM / 2.0));
  rayleighScattering = rayleighScatteringBase * rayleighDensity;
  mieScattering = mieScatteringBase * mieDensity;
  float mieAbsorption = mieAbsorptionBase * mieBase;
  vec3 ozoneAbsorption = ozoneAbsorptionBase * max(0.0, 1.0 - abs(altitudeKM - 25.0) / 15.0);
  extinction = rayleighScattering + mieScattering + mieAbsorption + ozoneAbsorption;
}
float safeacos(float x) { return acos(clamp(x, -1.0, 1.0)); }
float rayIntersectSphere(vec3 ro, vec3 rd, float rad) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - rad * rad;
  if (c > 0.0 && b > 0.0) return -1.0;
  float discr = b * b - c;
  if (discr < 0.0) return -1.0;
  if (discr > b * b) return (-b + sqrt(discr));
  return -b - sqrt(discr);
}
vec3 getValFromTLUT(sampler2D tex, vec3 pos, vec3 sunDir) {
  float height = length(pos);
  vec3 up = pos / height;
  float sunCosZenithAngle = dot(sunDir, up);
  vec2 uv = vec2(clamp(0.5 + 0.5 * sunCosZenithAngle, 0.0, 1.0),
                 clamp((height - groundRadiusMM) / (atmosphereRadiusMM - groundRadiusMM), 0.0, 1.0));
  return texture(tex, uv).rgb;
}
vec3 getValFromMultiScattLUT(sampler2D tex, vec3 pos, vec3 sunDir) {
  float height = length(pos);
  vec3 up = pos / height;
  float sunCosZenithAngle = dot(sunDir, up);
  vec2 uv = vec2(clamp(0.5 + 0.5 * sunCosZenithAngle, 0.0, 1.0),
                 clamp((height - groundRadiusMM) / (atmosphereRadiusMM - groundRadiusMM), 0.0, 1.0));
  return texture(tex, uv).rgb;
}
`;

const TRANSMITTANCE_FRAG = /* glsl */`
${GLSL_COMMON}
${ATMO_PARAMS_GLSL}
in vec2 vUv;
out vec4 fragColor;
vec3 getSunTransmittance(vec3 pos, vec3 sunDir) {
  if (rayIntersectSphere(pos, sunDir, groundRadiusMM) > 0.0) return vec3(0.0);
  float atmoDist = rayIntersectSphere(pos, sunDir, atmosphereRadiusMM);
  float t = 0.0;
  vec3 transmittance = vec3(1.0);
  for (float i = 0.0; i < 40.0; i += 1.0) {
    float newT = ((i + 0.3) / 40.0) * atmoDist;
    float dt = newT - t;
    t = newT;
    vec3 rs, ext; float ms;
    getScatteringValues(pos + t * sunDir, rs, ms, ext);
    transmittance *= exp(-dt * ext);
  }
  return transmittance;
}
void main() {
  float sunCosTheta = 2.0 * vUv.x - 1.0;
  float sunTheta = safeacos(sunCosTheta);
  float height = mix(groundRadiusMM, atmosphereRadiusMM, vUv.y);
  vec3 pos = vec3(0.0, height, 0.0);
  vec3 sunDir = normalize(vec3(0.0, sunCosTheta, -sin(sunTheta)));
  fragColor = vec4(getSunTransmittance(pos, sunDir), 1.0);
}
`;

const MULTISCAT_FRAG = /* glsl */`
${GLSL_COMMON}
${ATMO_PARAMS_GLSL}
uniform sampler2D tTransmittance;
in vec2 vUv;
out vec4 fragColor;
vec3 getSphericalDir(float theta, float phi) {
  float cosPhi = cos(phi), sinPhi = sin(phi), cosTheta = cos(theta), sinTheta = sin(theta);
  return vec3(sinPhi * sinTheta, cosPhi, sinPhi * cosTheta);
}
void main() {
  float sunCosTheta = 2.0 * vUv.x - 1.0;
  float sunTheta = safeacos(sunCosTheta);
  float height = mix(groundRadiusMM, atmosphereRadiusMM, vUv.y);
  vec3 pos = vec3(0.0, height, 0.0);
  vec3 sunDir = normalize(vec3(0.0, sunCosTheta, -sin(sunTheta)));
  vec3 lumTotal = vec3(0.0), fms = vec3(0.0);
  const int sq = 8;
  float invSamples = 1.0 / float(sq * sq);
  for (int i = 0; i < sq; i++) for (int j = 0; j < sq; j++) {
    float theta = PI * (float(i) + 0.5) / float(sq);
    float phi = safeacos(1.0 - 2.0 * (float(j) + 0.5) / float(sq));
    vec3 rayDir = getSphericalDir(theta, phi);
    float atmoDist = rayIntersectSphere(pos, rayDir, atmosphereRadiusMM);
    float groundDist = rayIntersectSphere(pos, rayDir, groundRadiusMM);
    float tMax = groundDist > 0.0 ? groundDist : atmoDist;
    float cosTheta = dot(rayDir, sunDir);
    float miePhaseValue = getMiePhase(cosTheta);
    float rayleighPhaseValue = getRayleighPhase(-cosTheta);
    vec3 lum = vec3(0.0), lumFactor = vec3(0.0), transmittance = vec3(1.0);
    float t = 0.0;
    for (float s = 0.0; s < 20.0; s += 1.0) {
      float newT = ((s + 0.3) / 20.0) * tMax;
      float dt = newT - t; t = newT;
      vec3 newPos = pos + t * rayDir;
      vec3 rs, ext; float ms;
      getScatteringValues(newPos, rs, ms, ext);
      vec3 sampleT = exp(-dt * ext);
      vec3 scatteringNoPhase = rs + ms;
      vec3 scatteringF = (scatteringNoPhase - scatteringNoPhase * sampleT) / ext;
      lumFactor += transmittance * scatteringF;
      vec3 sunT = getValFromTLUT(tTransmittance, newPos, sunDir);
      vec3 inScattering = (rs * rayleighPhaseValue + ms * miePhaseValue) * sunT;
      lum += (inScattering - inScattering * sampleT) / ext * transmittance;
      transmittance *= sampleT;
    }
    if (groundDist > 0.0) {
      vec3 hitPos = pos + groundDist * rayDir;
      if (dot(pos, sunDir) > 0.0) {
        hitPos = normalize(hitPos) * groundRadiusMM;
        lum += transmittance * uGroundAlbedo * getValFromTLUT(tTransmittance, hitPos, sunDir);
      }
    }
    fms += lumFactor * invSamples;
    lumTotal += lum * invSamples;
  }
  fragColor = vec4(lumTotal / (1.0 - fms), 1.0);
}
`;

const SKYVIEW_FRAG = /* glsl */`
${GLSL_COMMON}
${ATMO_PARAMS_GLSL}
uniform sampler2D tTransmittance;
uniform sampler2D tMultiScat;
uniform vec3 uLightDir;
uniform float uViewHeightMM;
in vec2 vUv;
out vec4 fragColor;
vec3 raymarchScattering(vec3 pos, vec3 rayDir, vec3 sunDir, float tMax, float numSteps) {
  float cosTheta = dot(rayDir, sunDir);
  float miePhaseValue = getMiePhase(cosTheta);
  float rayleighPhaseValue = getRayleighPhase(-cosTheta);
  vec3 lum = vec3(0.0);
  vec3 transmittance = vec3(1.0);
  float t = 0.0;
  for (float i = 0.0; i < numSteps; i += 1.0) {
    float newT = ((i + 0.3) / numSteps) * tMax;
    float dt = newT - t; t = newT;
    vec3 newPos = pos + t * rayDir;
    vec3 rs, ext; float ms;
    getScatteringValues(newPos, rs, ms, ext);
    vec3 sampleT = exp(-dt * ext);
    vec3 sunT = getValFromTLUT(tTransmittance, newPos, sunDir);
    vec3 psiMS = getValFromMultiScattLUT(tMultiScat, newPos, sunDir);
    vec3 inScattering = rs * (rayleighPhaseValue * sunT + psiMS) + ms * (miePhaseValue * sunT + psiMS);
    lum += (inScattering - inScattering * sampleT) / ext * transmittance;
    transmittance *= sampleT;
  }
  return lum;
}
void main() {
  vec3 viewPos = vec3(0.0, groundRadiusMM + uViewHeightMM, 0.0);
  float azimuthAngle = (vUv.x - 0.5) * 2.0 * PI;
  float adjV;
  if (vUv.y < 0.5) { float c = 1.0 - 2.0 * vUv.y; adjV = -c * c; }
  else { float c = vUv.y * 2.0 - 1.0; adjV = c * c; }
  float height = length(viewPos);
  vec3 up = viewPos / height;
  float horizonAngle = safeacos(sqrt(height * height - groundRadiusMM * groundRadiusMM) / height) - 0.5 * PI;
  float altitudeAngle = adjV * 0.5 * PI - horizonAngle;
  float cosAltitude = cos(altitudeAngle);
  vec3 rayDir = vec3(cosAltitude * sin(azimuthAngle), sin(altitudeAngle), -cosAltitude * cos(azimuthAngle));
  float sunAltitude = (0.5 * PI) - acos(clamp(dot(uLightDir, up), -1.0, 1.0));
  vec3 sunDir = vec3(0.0, sin(sunAltitude), -cos(sunAltitude));
  float atmoDist = rayIntersectSphere(viewPos, rayDir, atmosphereRadiusMM);
  float groundDist = rayIntersectSphere(viewPos, rayDir, groundRadiusMM);
  float tMax = (groundDist < 0.0) ? atmoDist : groundDist;
  fragColor = vec4(raymarchScattering(viewPos, rayDir, sunDir, tMax, 32.0), 1.0);
}
`;

// Lookup helpers for any shader that needs sky radiance / aerial perspective.
export const SKY_LOOKUP_GLSL = /* glsl */`
uniform sampler2D tSkyViewSun;
uniform sampler2D tSkyViewMoon;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uSunE;      // sun irradiance (rgb) above atmosphere, scene units
uniform vec3 uMoonE;     // moon irradiance (rgb, tinted)
uniform vec3 uFogColor;  // weather fog inscatter colour
uniform vec4 uFogParams; // x: fog density (1/m), y: fog height falloff (m), z: haze ext multiplier, w: rain mist
uniform vec3 uSunColorGround;   // sun irradiance reaching sea level (incl. clouds)
uniform vec3 uFogLightDir;
uniform float uOvercast;        // 0 clear .. 1 closed deck: share of the low air lit only by diffuse cloud light
uniform float uPreExposure;     // scale of all light sources (night precision), divided out in post
uniform float uHazeScale;       // 1: the air between eye and object as it is; 1/zoom: "zoom as if closer" (settings)

vec2 skyLutUV(vec3 rayDir, vec3 sunDir) {
  const float h = 6.360 + 0.00003;
  float horizonAngle = acos(clamp(sqrt(h * h - 6.360 * 6.360) / h, -1.0, 1.0));
  float altitudeAngle = horizonAngle - acos(clamp(rayDir.y, -1.0, 1.0));
  float azimuthAngle;
  if (abs(altitudeAngle) > (0.5 * PI - 0.0001)) azimuthAngle = 0.0;
  else {
    vec3 up = vec3(0.0, 1.0, 0.0);
    vec3 sd = normalize(vec3(sunDir.x, 0.0, sunDir.z) + vec3(1e-6, 0.0, 0.0));
    vec3 right = cross(sd, up);
    vec3 forward = cross(up, right);
    vec3 projectedDir = normalize(vec3(rayDir.x, 0.0, rayDir.z) + vec3(1e-6, 0.0, 0.0));
    float sinTheta = dot(projectedDir, right);
    float cosTheta = dot(projectedDir, forward);
    azimuthAngle = atan(sinTheta, cosTheta) + PI;
  }
  float v = 0.5 + 0.5 * sign(altitudeAngle) * sqrt(abs(altitudeAngle) * 2.0 / PI);
  return vec2(azimuthAngle / (2.0 * PI), v);
}
vec3 skyRadiance(vec3 dir) {
  vec3 s = texture(tSkyViewSun, skyLutUV(dir, uSunDir)).rgb * uSunE;
  vec3 m = texture(tSkyViewMoon, skyLutUV(dir, uMoonDir)).rgb * uMoonE;
  // Natural night sky (airglow, zodiacal light, unresolved stars): ~2.2e-4 cd/m2 at the zenith on a dark
  // site (21.6 mag/arcsec2), brighter towards the horizon where the airglow layer is seen obliquely
  // (van Rhijn effect, damped by extinction). 1 scene radiance unit = 31650 cd/m2. It also reaches the
  // ocean, the reflections and the lighting probe.
  float night=1.0-smoothstep(-.20,-.075,uSunDir.y);
  float vanRhijn=mix(2.4,1.0,smoothstep(0.0,0.45,max(dir.y,0.0)));
  return s + m + vec3(.62,.72,.80)*1.0e-8*vanRhijn*night*uPreExposure;
}
// radiance of the low sky / air near the horizon as seen from under the cloud deck
vec3 lowSkyRadiance(vec3 dir) { return mix(skyRadiance(dir), uFogColor, uOvercast); }
// fog inscatter colour for a view direction (sun forward scattering included)
vec3 fogInscatter(vec3 dir) {
  float c = dot(dir, uFogLightDir);
  float ph = 0.08 + 0.92 * (0.25 / PI) * (1.0 - 0.56) / pow(1.0 + 0.56 - 1.5 * c * 0.5, 1.5);
  return uFogColor + uSunColorGround * ph * 0.35;
}
// approximate aerial perspective for a point at sea level heights
vec3 aerialPerspective(vec3 col, vec3 wpos, vec3 cam) {
  vec3 d = wpos - cam;
  // (a shader without the uniform reads 0: the air as it is)
  float len = length(d), dist = len * (uHazeScale > 0.0 ? uHazeScale : 1.0);
  vec3 dir = d / max(len, 1e-3);
  // sea-level extinction of air (1/m): rayleigh + mie(haze)
  vec3 ext = vec3(5.802e-6, 13.558e-6, 33.1e-6) * 0.92 + vec3((3.996e-6 + 4.4e-6) * uFogParams.z);
  vec3 T = exp(-ext * dist);
  vec3 horizonDir = normalize(vec3(dir.x, max(dir.y, 0.0) * 0.6 + 0.015, dir.z));
  // the clear-sky LUT assumes direct sun on the haze; under a closed deck the low air only sees the
  // (spectrally neutral) cloud base, so the airlight becomes the diffuse fog colour
  vec3 airLight = mix(skyRadiance(horizonDir), uFogColor, uOvercast);
  col = col * T + airLight * (1.0 - T);
  // weather fog, exponential height falloff
  float fd = uFogParams.x;
  if (fd > 0.0) {
    float H = uFogParams.y;
    float y0 = max(cam.y, 0.0), y1 = max(wpos.y, 0.0);
    float dy = y1 - y0;
    float od = abs(dy) > 0.01 ? fd * H * (exp(-y0 / H) - exp(-y1 / H)) / dy * dist : fd * exp(-y0 / H) * dist;
    float tf = exp(-od);
    col = col * tf + fogInscatter(dir) * (1.0 - tf);
  }
  return col;
}
`;

// ------------------------------------------------------------- CPU side model (sun colour at ground)
const RAY = [5.802, 13.558, 33.1], MIE_S = 3.996, MIE_A = 4.4, OZ = [0.650, 1.881, 0.085];
export function cpuTransmittance(cosZenith, haze = 1, heightKM = 0.0) {
  const Rg = 6.360, Ra = 6.460;
  const pos = [0, Rg + heightKM / 1000, 0];
  const s = Math.sqrt(Math.max(0, 1 - cosZenith * cosZenith));
  const dir = [0, cosZenith, -s];
  // ground hit
  const b = pos[1] * dir[1];
  const cg = pos[1] * pos[1] - Rg * Rg;
  if (!(cg > 0 && b > 0)) {
    const disc = b * b - cg;
    if (disc >= 0 && -b - Math.sqrt(disc) > 0) return [0, 0, 0];
  }
  const ca = pos[1] * pos[1] - Ra * Ra;
  const da = b * b - ca;
  const dist = -b + Math.sqrt(Math.max(0, da));
  const T = [1, 1, 1];
  const N = 40;
  let t = 0;
  for (let i = 0; i < N; i++) {
    const nt = ((i + 0.3) / N) * dist;
    const dt = nt - t; t = nt;
    const p = [0, pos[1] + t * dir[1], t * dir[2]];
    const alt = (Math.hypot(p[1], p[2]) - Rg) * 1000;
    const rd = Math.exp(-alt / 8);
    const mb = Math.exp(-alt / 1.2);
    const md = mb * (1 + (haze - 1) * Math.exp(-alt / 2));
    const oz = Math.max(0, 1 - Math.abs(alt - 25) / 15);
    for (let c = 0; c < 3; c++) T[c] *= Math.exp(-dt * (RAY[c] * rd + MIE_S * md + MIE_A * mb + OZ[c] * oz));
  }
  return T;
}

export class Atmosphere {
  constructor(renderer) {
    this.renderer = renderer;
    const lutOpts = { type: THREE.HalfFloatType };
    this.transmittance = makeRT(256, 64, lutOpts);
    this.multiScat = makeRT(32, 32, lutOpts);
    this.skySun = makeRT(192, 128, lutOpts);
    this.skyMoon = makeRT(192, 128, lutOpts);
    this.skySun.texture.wrapS = THREE.RepeatWrapping;
    this.skyMoon.texture.wrapS = THREE.RepeatWrapping;

    const common = { uHaze: { value: 1 }, uGroundAlbedo: { value: new THREE.Vector3(0.06, 0.07, 0.08) } };
    this.common = common;
    this.tPass = new FSPass(shaderPass(TRANSMITTANCE_FRAG, { ...common }));
    this.mPass = new FSPass(shaderPass(MULTISCAT_FRAG, { ...common, tTransmittance: { value: this.transmittance.texture } }));
    this.sPass = new FSPass(shaderPass(SKYVIEW_FRAG, {
      ...common,
      tTransmittance: { value: this.transmittance.texture },
      tMultiScat: { value: this.multiScat.texture },
      uLightDir: { value: new THREE.Vector3(0, 1, 0) },
      uViewHeightMM: { value: 0.00003 },
    }));
    this.lastHaze = -1;
  }

  update(sunDir, moonDir, haze) {
    const r = this.renderer;
    if (Math.abs(haze - this.lastHaze) > 0.01) {
      this.common.uHaze.value = haze;
      this.tPass.render(r, this.transmittance);
      this.mPass.render(r, this.multiScat);
      this.lastHaze = haze;
    }
    this.common.uHaze.value = haze;
    this.sPass.uniforms.uLightDir.value.copy(sunDir);
    this.sPass.render(r, this.skySun);
    this.sPass.uniforms.uLightDir.value.copy(moonDir);
    this.sPass.render(r, this.skyMoon);
  }
}
