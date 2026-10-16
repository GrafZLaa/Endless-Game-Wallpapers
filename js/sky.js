// Sky dome drawn as a fullscreen triangle at the far plane: atmosphere, sun, moon, stars, cirrus, clouds.
import * as THREE from 'three';
import { GLSL_COMMON } from './gpu.js';
import { SKY_LOOKUP_GLSL } from './atmosphere.js';
import { CLOUD_GLSL as CLOUD_GLSL_EXPORT } from './clouds.js';

const VERT = /* glsl */`
out vec2 vNdc;
void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }
`;

const FRAG = /* glsl */`
${GLSL_COMMON}
${SKY_LOOKUP_GLSL}
${CLOUD_GLSL_EXPORT}
uniform mat4 uInvViewProj;
uniform sampler2D tTransmittance;
uniform sampler2D tClouds;
uniform vec2 uResolution;
uniform float uTime;
uniform float uStars;
uniform float uMoonPhase;
uniform float uMoonDiskI;
uniform vec3 uWaterUpSky;
uniform float uLightningSky;
uniform mat3 uWorldToEquatorial;
in vec2 vNdc;
out vec4 fragColor;

vec3 transmittanceToSpace(vec3 dir) {
  float c = dir.y;
  vec2 uv = vec2(clamp(0.5 + 0.5 * c, 0.0, 1.0), 0.0003);
  return texture(tTransmittance, uv).rgb;
}
float starField(vec3 rd) {
  vec3 p = rd * 330.0;
  vec3 cell = floor(p);
  float h = hash13(cell);
  if (h < 0.9935) return 0.0;
  vec3 jitter = vec3(hash13(cell + 1.7), hash13(cell + 5.3), hash13(cell + 9.1)) - 0.5;
  float d = length(fract(p) - 0.5 - jitter * 0.6);
  float mag = pow((h - 0.9935) / 0.0065, 6.0);
  float tw = 0.75 + 0.25 * sin(uTime * (2.0 + h * 9.0) + h * 70.0);
  return smoothstep(0.09, 0.0, d) * (0.15 + mag * 3.0) * tw;
}

void main() {
  vec4 wd = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 rd = normalize(wd.xyz / wd.w - cameraPosition);
  vec2 suv = gl_FragCoord.xy / uResolution;
  vec3 col;
  if (rd.y >= 0.0) {
    col = skyRadiance(rd);
    // stars (fade with sky brightness)
    float skyLum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    // Individual stars are rendered as antialiased catalogue point sources.
    // milky band
    vec3 eq=uWorldToEquatorial*rd;
    vec3 galacticPole=vec3(-.867666,-.198076,.455984);
    float band = exp(-pow(dot(eq,galacticPole), 2.0) * 150.0);
    float night=1.0-smoothstep(-.20,-.075,uSunDir.y);
    // Milky Way: at best ~2x the natural background (skyRadiance), fading under any other sky light
    col += vec3(.58,.66,.78)*band*1.4e-8*uStars*night*exp(-skyLum/uPreExposure*2.0e7)*uPreExposure;
    // sun disk with limb darkening
    float cs = dot(rd, uSunDir);
    const float sunR = 0.0050;
    if (cs > cos(sunR)) {
      float x = acos(clamp(cs, -1.0, 1.0)) / sunR;
      float limb = 1.0 - 0.6 * (1.0 - sqrt(max(1.0 - x * x, 0.0)));
      vec3 sunRad = uSunE * transmittanceToSpace(rd) / (PI * sunR * sunR) * limb;
      col += min(sunRad, vec3(30000.0));
    }
    // moon disk with phase
    float cm = dot(rd, uMoonDir);
    const float moonR = 0.0045;
    if (cm > cos(moonR)) {
      vec3 mz = uMoonDir;
      vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), mz));
      vec3 my = cross(mz, mx);
      vec2 q = vec2(dot(rd - mz, mx), dot(rd - mz, my)) / moonR;
      float r2 = dot(q, q);
      vec3 n = normalize(q.x * mx + q.y * my - sqrt(max(1.0 - r2, 0.0)) * mz);
      float ph = uMoonPhase * 6.2831853;
      vec3 sunOnMoon = normalize(cos(ph) * (-mz) + sin(ph) * mx);
      float lit = max(dot(-n, sunOnMoon), 0.0);
      float maria=.88-.22*exp(-dot(q-vec2(-.26,.3),q-vec2(-.26,.3))*12.0)-.17*exp(-dot(q-vec2(.18,.25),q-vec2(.18,.25))*18.0)-.11*exp(-dot(q-vec2(-.35,-.1),q-vec2(-.35,-.1))*24.0);
      col += vec3(0.95, 0.93, 0.88) * (lit * maria + 0.01) * transmittanceToSpace(rd) * uMoonDiskI;
    }
    // cirrus + volumetric clouds
    vec4 ci = cirrusLayer(rd);
    col = col * (1.0 - ci.a) + ci.rgb;
    vec4 cl = texture(tClouds, suv);
    col = col * cl.a + cl.rgb;
    if (uFogParams.x > 0.0) {
      float od = uFogParams.x * uFogParams.y / max(rd.y, 0.015);
      col = mix(fogInscatter(rd), col, exp(-od));
    }
  } else {
    // sea beyond the ocean mesh
    float dist = min(max(cameraPosition.y, 1.0) / max(-rd.y, 1e-5), 60000.0);
    vec3 r = normalize(vec3(rd.x, -rd.y, rd.z));
    float F = 0.02 + 0.98 * pow(1.0 - abs(rd.y), 5.0);
    col = mix(uWaterUpSky, lowSkyRadiance(r), F);
    col = aerialPerspective(col, cameraPosition + rd * dist, cameraPosition);
  }
  col += vec3(0.55, 0.6, 0.75) * uLightningSky * smoothstep(-0.05, 0.3, rd.y);
  fragColor = vec4(col, 1.0);
}
`;

export function makeSky(uniforms) {
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms,
    depthWrite: false,
    depthTest: false,
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return mesh;
}
