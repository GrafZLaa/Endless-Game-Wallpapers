// Small helpers for fullscreen GPU passes and render targets.
import * as THREE from 'three';

const triGeo = new THREE.BufferGeometry();
triGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
triGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

export const FS_VERT = /* glsl */`
out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export function shaderPass(fragmentShader, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: extra.vertexShader || FS_VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...extra,
  });
}

export class FSPass {
  constructor(material) {
    this.material = material;
    this.mesh = new THREE.Mesh(triGeo, material);
    this.mesh.frustumCulled = false;
  }
  get uniforms() { return this.material.uniforms; }
  render(renderer, target, layer = 0) {
    renderer.setRenderTarget(target, layer);
    renderer.render(this.mesh, fsCam);
  }
}

export function makeRT(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: opts.type ?? THREE.HalfFloatType,
    format: opts.format ?? THREE.RGBAFormat,
    minFilter: opts.minFilter ?? THREE.LinearFilter,
    magFilter: opts.magFilter ?? THREE.LinearFilter,
    wrapS: opts.wrap ?? THREE.ClampToEdgeWrapping,
    wrapT: opts.wrap ?? THREE.ClampToEdgeWrapping,
    depthBuffer: opts.depth ?? false,
    generateMipmaps: opts.mipmaps ?? false,
    count: opts.count ?? 1,
    samples: opts.samples ?? 0,
    anisotropy: opts.anisotropy ?? 1,
    colorSpace: THREE.NoColorSpace,
  });
  if (opts.depthTexture) {
    rt.depthTexture = new THREE.DepthTexture(w, h);
    rt.depthTexture.type = THREE.UnsignedIntType;
  }
  return rt;
}

// Shared GLSL snippets
export const GLSL_COMMON = /* glsl */`
#ifndef PI
#define PI 3.14159265359
#endif
float saturate1(float x) { return clamp(x, 0.0, 1.0); }
vec3 saturate3(vec3 x) { return clamp(x, 0.0, 1.0); }
float remap(float v, float l0, float h0, float l1, float h1) { return l1 + (v - l0) * (h1 - l1) / (h0 - l0); }
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3) { p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
// interleaved gradient noise (Jimenez) for dithering / jitter
float ign(vec2 px, float frame) { px += 5.588238 * mod(frame, 64.0); return fract(52.9829189 * fract(0.06711056 * px.x + 0.00583715 * px.y)); }
float hgPhase(float c, float g) { float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(max(1.0 + g2 - 2.0 * g * c, 1e-4), 1.5)); }
vec3 dirToEquirectUV(vec3 d) { return vec3(atan(d.x, -d.z) / (2.0 * PI) + 0.5, acos(clamp(d.y, -1.0, 1.0)) / PI, 0.0); }
vec3 equirectUVToDir(vec2 uv) { float phi = (uv.x - 0.5) * 2.0 * PI; float th = uv.y * PI; return vec3(sin(th) * sin(phi), cos(th), -sin(th) * cos(phi)); }
`;
