// Procedural textures generated on the GPU at startup: cloud noise volumes, weather map, foam lace, smoke sprites.
import * as THREE from 'three';
import { FSPass, shaderPass, makeRT } from './gpu.js';

const NOISE_GLSL = /* glsl */`
vec3 hash33(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float perlin(vec3 p, float per) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float n[8];
  for (int k = 0; k < 8; k++) {
    vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1);
    vec3 g = normalize(hash33(mod(i + o, per)) * 2.0 - 1.0);
    n[k] = dot(g, f - o);
  }
  return mix(mix(mix(n[0], n[1], u.x), mix(n[2], n[3], u.x), u.y),
             mix(mix(n[4], n[5], u.x), mix(n[6], n[7], u.x), u.y), u.z);
}
vec2 worley2(vec3 p, float per) { // F1, F2
  vec3 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(x, y, z);
    vec3 h = hash33(mod(i + o, per));
    vec3 d = o + h - f;
    float dd = dot(d, d);
    if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd;
  }
  return sqrt(vec2(d1, d2));
}
float worley(vec3 p, float per) { return worley2(p, per).x; }
float perlinFbm(vec3 p, float freq, int oct) {
  float a = 1.0, s = 0.0, n = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    s += perlin(p * freq, freq) * a; n += a;
    freq *= 2.0; a *= 0.5;
  }
  return s / n;
}
float worleyFbm(vec3 p, float freq) {
  return (1.0 - worley(p * freq, freq)) * 0.625 + (1.0 - worley(p * freq * 2.0, freq * 2.0)) * 0.25 + (1.0 - worley(p * freq * 4.0, freq * 4.0)) * 0.125;
}
float remapN(float v, float l0, float h0, float l1, float h1) { return l1 + (v - l0) * (h1 - l1) / (h0 - l0); }
`;

const SHAPE_FRAG = /* glsl */`
${NOISE_GLSL}
uniform float uSlice;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 p = vec3(vUv, uSlice);
  float pf = perlinFbm(p, 4.0, 6) * 0.5 + 0.5;
  pf = clamp(abs(pf * 2.0 - 1.0) * 0.2 + pf * 0.9, 0.0, 1.0);
  float w4 = worleyFbm(p, 4.0);
  float pw = remapN(pf, 0.0, 1.0, w4, 1.0);
  fragColor = vec4(clamp(pw, 0.0, 1.0), w4, worleyFbm(p, 8.0), worleyFbm(p, 16.0));
}
`;

const DETAIL_FRAG = /* glsl */`
${NOISE_GLSL}
uniform float uSlice;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 p = vec3(vUv, uSlice);
  fragColor = vec4(worleyFbm(p, 2.0), worleyFbm(p, 4.0), worleyFbm(p, 8.0), 1.0);
}
`;

const WEATHER_FRAG = /* glsl */`
${NOISE_GLSL}
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 p = vec3(vUv, 0.37);
  float big = perlinFbm(p, 3.0, 5) * 0.5 + 0.5;
  float cells = 1.0 - worley(p * 9.0, 9.0);
  float cells2 = 1.0 - worley(p * 23.0, 23.0);
  float cov = clamp(big * 0.75 + cells * 0.45 + cells2 * 0.15 - 0.25, 0.0, 1.0);
  float type = clamp(perlinFbm(p + 3.1, 2.0, 3) * 0.6 + 0.5, 0.0, 1.0);
  float cirrus = perlinFbm(vec3(vUv * vec2(1.0, 1.0), 0.81), 6.0, 6) * 0.5 + 0.5;
  fragColor = vec4(cov, type, cirrus, 1.0);
}
`;

const FOAM_FRAG = /* glsl */`
${NOISE_GLSL}
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 p = vec3(vUv, 0.5);
  float fb = perlinFbm(p, 6.0, 5) * 0.5 + 0.5;
  // Decaying foam is a net of bubble films round holes of every size, torn and drawn out by the surface
  // flow, not a honeycomb of equal cells: the cell lookups are warped by (tileable) noise, the films thin
  // and break where the noise is low, and three cell sizes are mixed.
  vec3 warp = vec3(perlinFbm(p + 0.31, 4.0, 4), perlinFbm(p + 5.17, 4.0, 4), 0.0);
  vec3 q = p + warp * 0.055;
  vec2 w1 = worley2(q * 12.0, 12.0);
  vec2 w3 = worley2((p + warp * 0.03) * 19.0 + 7.0, 19.0);
  vec2 w2 = worley2((p + warp * 0.02) * 29.0 + 3.0, 29.0);
  float film = 0.05 + 0.16 * smoothstep(0.25, 0.8, fb);
  float net1 = (1.0 - smoothstep(0.0, film, w1.y - w1.x)) * smoothstep(0.3, 0.6, fb + 0.25 * warp.x);
  float net3 = 1.0 - smoothstep(0.0, 0.14, w3.y - w3.x);
  float net2 = 1.0 - smoothstep(0.0, 0.2, w2.y - w2.x);
  float lace = clamp(net1 * 0.45 + net3 * 0.35 + net2 * 0.45 + fb * 0.6 - 0.25, 0.0, 1.0);
  float blot = clamp(perlinFbm(p + 1.7, 3.0, 6) * 0.9 + 0.55, 0.0, 1.0);
  fragColor = vec4(lace, blot * (0.6 + 0.4 * net2), fb, 1.0);
}
`;

const SMOKE_FRAG = /* glsl */`
${NOISE_GLSL}
in vec2 vUv;
out vec4 fragColor;
// 2x2 atlas of soft billowy puffs: rgb = pseudo normal (for lighting), a = density
void main() {
  vec2 cell = floor(vUv * 2.0);
  vec2 uv = fract(vUv * 2.0) * 2.0 - 1.0;
  float id = cell.x + cell.y * 2.0;
  vec3 p = vec3(uv * 0.5 + 0.5, id * 0.23);
  float r = length(uv);
  float n = perlinFbm(p + id, 4.0, 6) * 0.5 + 0.5;
  float n2 = perlinFbm(p * 2.0 + id * 3.1, 4.0, 5) * 0.5 + 0.5;
  float w = 1.0 - worley(p * 5.0 + id, 64.0);
  float shape = max(1.0 - r, 0.0);
  // wispy, irregular puff: radial falloff eroded by noise
  float dens = smoothstep(0.0, 0.55, shape * 1.35 - (1.0 - n) * 0.85 + (n2 - 0.5) * 0.35 + w * 0.12);
  dens = pow(dens, 1.5) * smoothstep(1.0, 0.75, r);
  // fake sphere normal + noise
  vec3 nrm = normalize(vec3(uv * 0.9 + (vec2(n, w) - 0.5) * 0.6, sqrt(max(0.0, 1.0 - r * r)) + 0.3));
  fragColor = vec4(nrm * 0.5 + 0.5, dens);
}
`;

function render3D(renderer, size, frag) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, {
    type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false,
  });
  const tex = rt.texture;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const pass = new FSPass(shaderPass(frag, { uSlice: { value: 0 } }));
  for (let z = 0; z < size; z++) {
    pass.uniforms.uSlice.value = (z + 0.5) / size;
    pass.render(renderer, rt, z);
  }
  pass.material.dispose();
  return rt;
}

function render2D(renderer, size, frag, opts = {}) {
  const rt = makeRT(size, size, {
    type: THREE.UnsignedByteType, wrap: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, mipmaps: true, anisotropy: opts.anisotropy ?? 4,
  });
  const pass = new FSPass(shaderPass(frag, {}));
  pass.render(renderer, rt);
  pass.material.dispose();
  return rt;
}

export function generateTextures(renderer, quality) {
  const shapeSize = quality >= 2 ? 128 : 96;
  const out = {};
  out.shape = render3D(renderer, shapeSize, SHAPE_FRAG).texture;
  out.detail = render3D(renderer, 32, DETAIL_FRAG).texture;
  out.weather = render2D(renderer, 512, WEATHER_FRAG).texture;
  out.foam = render2D(renderer, 512, FOAM_FRAG, { anisotropy: 8 }).texture;
  const smoke = render2D(renderer, 512, SMOKE_FRAG);
  smoke.texture.wrapS = smoke.texture.wrapT = THREE.ClampToEdgeWrapping;
  out.smoke = smoke.texture;
  renderer.setRenderTarget(null);
  return out;
}
