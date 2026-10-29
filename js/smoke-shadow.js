// The shadow of the smoke. A burning ship's own plume stands between her and the sun whenever the wind carries it
// towards the sun (Taihō at 16:25: the sun at 24 deg on her port beam, the trade wind carrying the smoke the same
// way): the parts under it lie in its shade, the sea along it too. The cloud-shadow map (55 m texels over 14 km)
// cannot hold a plume; this one covers 1.6 km round the ship at 6 m. Each puff of smoke is projected along the
// sunlight onto the sea plane as a soft ellipse (stretched by 1 / the sun's height) and its optical depth added;
// a point is looked up where its own sun ray meets the sea (ship.js and the ocean: smokeShadowAt), the light
// reaching it is exp(-depth). A puff below a point on the side away from the sun shades it too (one plane, no
// heights): rare, the smoke rising above what it shades. Flames are light, not smoke: left out.
import * as T from 'three';
import { makeRT } from './gpu.js';

const MAX = 8000, SIZE = 1600, RES = 256;

export const SMOKE_SHADOW_GLSL = /* glsl */`
uniform sampler2D tSmokeShadow;
uniform vec4 uSmokeShadowRect;
uniform vec4 uSmokeSun;   // xyz towards the sun, w on/off
float smokeShadowAt(vec3 p) {
  if (uSmokeSun.w < 0.5) return 1.0;
  vec2 q = p.xz - uSmokeSun.xz * (p.y / max(uSmokeSun.y, 0.05));
  vec2 uv = (q - uSmokeShadowRect.xy) / uSmokeShadowRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  return exp(-texture(tSmokeShadow, uv).r);
}`;

export class SmokeShadow {
  constructor(renderer, U) {
    this.renderer = renderer;
    this.rt = makeRT(RES, RES, { type: T.HalfFloatType });
    this.rect = new T.Vector4(0, 0, SIZE, SIZE);
    U.tSmokeShadow = { value: this.rt.texture };
    U.uSmokeShadowRect = { value: this.rect };
    U.uSmokeSun = { value: new T.Vector4(0, 1, 0, 0) };
    this.sun = U.uSmokeSun.value;
    const g = new T.InstancedBufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aC = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.aC.setUsage(T.DynamicDrawUsage);
    g.setAttribute('iC', this.aC); g.instanceCount = 0;
    this.material = new T.ShaderMaterial({
      uniforms: { uRect: { value: this.rect }, uSunH: { value: new T.Vector2(1, 0) }, uElong: { value: 1 } },
      vertexShader: /* glsl */`
        attribute vec4 iC;   // x, z of the puff's shadow centre, its radius, its optical depth through the middle
        uniform vec4 uRect; uniform vec2 uSunH; uniform float uElong;
        varying vec2 vQ; varying float vDepth;
        void main() {
          vQ = position.xy; vDepth = iC.w;
          vec2 along = uSunH, across = vec2(-uSunH.y, uSunH.x);
          vec2 p = iC.xy + (across * position.x + along * position.y * uElong) * iC.z;
          gl_Position = vec4((p - uRect.xy) / uRect.zw * 2.0 - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying float vDepth;
        void main() { gl_FragColor = vec4(vDepth * exp(-dot(vQ, vQ) * 2.5), 0.0, 0.0, 1.0); }`,
      // (the across/along basis mirrors the quad: drawn from both sides)
      side: T.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending,
      blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation,
    });
    // the same puffs stamped onto the cloud-shadow map for the sea (its b channel, multiplied: exp(-sum) = the
    // product of each puff's exp(-depth)), projected to sea level; the ocean shader has no texture unit left
    this.stamp = this.material.clone();
    this.stamp.uniforms = { uRect: { value: new T.Vector4() }, uSunH: this.material.uniforms.uSunH, uElong: this.material.uniforms.uElong };
    this.stamp.fragmentShader = /* glsl */`
        varying vec2 vQ; varying float vDepth;
        void main() { gl_FragColor = vec4(1.0, 1.0, exp(-vDepth * exp(-dot(vQ, vQ) * 2.5)), 1.0); }`;
    Object.assign(this.stamp, { blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor });
    this.mesh = new T.Mesh(g, this.material); this.mesh.frustumCulled = false;
    this.scene = new T.Scene(); this.scene.add(this.mesh);
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.frame = 0;
  }

  // after the cloud-shadow map is drawn (main.js): the plumes onto its b channel, for the sea
  stampClouds(clouds) {
    if (!this.sun.w || !this.mesh.geometry.instanceCount) return;
    const r = this.renderer, old = r.getRenderTarget(), auto = r.autoClear;
    this.stamp.uniforms.uRect.value.copy(clouds.shadowRect);
    this.mesh.material = this.stamp;
    r.setRenderTarget(clouds.shadow); r.autoClear = false; r.render(this.scene, this.camera); r.autoClear = auto;
    r.setRenderTarget(old); this.mesh.material = this.material;
  }

  // systems: the particle systems whose smoke casts shadow; at: the focus ship; sunDir: towards the sun
  update(systems, at, sunDir) {
    const r = this.renderer, on = !this.disabled && sunDir.y > .03 && systems.some((s) => s?.list?.length);
    this.sun.set(sunDir.x, sunDir.y, sunDir.z, on ? 1 : 0);
    if (!on) return;
    // (every second frame: the plume moves slowly; the map is a few metres a texel)
    if ((this.frame++ & 1) && this.mesh.geometry.instanceCount) return;
    const snap = SIZE / RES;
    this.rect.x = Math.floor((at.x - SIZE / 2) / snap) * snap; this.rect.y = Math.floor((at.z - SIZE / 2) / snap) * snap;
    const h = Math.hypot(sunDir.x, sunDir.z) || 1, sy = Math.max(sunDir.y, .05);
    this.material.uniforms.uSunH.value.set(sunDir.x / h, sunDir.z / h);
    this.material.uniforms.uElong.value = Math.min(6, 1 / sy);
    const C = this.aC.array; let n = 0;
    for (const s of systems) {
      if (!s?.list?.length) continue;
      const P = s.aPos.array, D = s.aData.array, count = s.mesh.geometry.instanceCount;
      for (let i = 0; i < count && n < MAX; i++) {
        if (D[i * 4 + 3] > 3.5) continue;                         // a flame
        const a = D[i * 4 + 2]; if (a < .02) continue;
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = y / sy;
        const qx = x - sunDir.x * k, qz = z - sunDir.z * k;
        if (qx < this.rect.x - 200 || qz < this.rect.y - 200 || qx > this.rect.x + SIZE + 200 || qz > this.rect.y + SIZE + 200) continue;
        // the puff's optical depth back from its drawn opacity (effects.js: alpha = 1 - exp(-depth))
        C[n * 4] = qx; C[n * 4 + 1] = qz; C[n * 4 + 2] = D[i * 4] * .5; C[n * 4 + 3] = -Math.log(Math.max(1e-3, 1 - Math.min(a, .98)));
        n++;
      }
    }
    this.mesh.geometry.instanceCount = n;
    this.aC.clearUpdateRanges(); this.aC.addUpdateRange(0, n * 4); this.aC.needsUpdate = true;
    const old = r.getRenderTarget(), clear = r.getClearColor(new T.Color()), alpha = r.getClearAlpha(), auto = r.autoClear;
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(true, false, false);
    r.autoClear = false; r.render(this.scene, this.camera); r.autoClear = auto;
    r.setRenderTarget(old); r.setClearColor(clear, alpha);
  }
}
