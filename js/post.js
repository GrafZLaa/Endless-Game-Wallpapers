// HDR post chain: eye adaptation, bloom, ACES tonemapping, grading, vignette, grain.
import * as THREE from 'three';
import { FSPass, shaderPass, makeRT, GLSL_COMMON } from './gpu.js';

const LUM_FRAG = /* glsl */`
uniform sampler2D tScene;
uniform sampler2D tExposure;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 c = texture(tScene, vUv).rgb;
  if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // centre weighted metering, ignore the very top of the frame (sun) a bit
  vec2 d = vUv - vec2(0.5, 0.45);
  float w = exp(-dot(d, d) * 3.0);
  // (b: the share of the frame the last exposure blows out - over ~3, where AgX reaches white: ADAPT_FRAG)
  float e = texture(tExposure, vec2(0.5)).r;
  fragColor = vec4(log(max(l, 1e-6)) * w, w, step(3.0, l * e) * w, 1.0);
}
`;

const ADAPT_FRAG = /* glsl */`
uniform sampler2D tLum;
uniform sampler2D tPrev;
uniform float uMaxLod, uDt, uKey, uMinExp, uMaxExp, uSpeed, uReset;
uniform float uPreviousExposureScale;
uniform float uHotGate, uHotShare;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 s = textureLod(tLum, vec2(0.5), uMaxLod).rgb;
  float avg = exp(s.x / max(s.y, 1e-4));
  // At night the log-average of a nearly black frame would set the gain so high that a fire in view sits ~13 EV over
  // the key and clips to white. An eye looking at flames adapts partly to them: while more than uHotShare of the
  // frame is blown out, the gain comes down (the flames yellow-orange, the dark round them darker). A fire hidden
  // behind the hull blows nothing out and changes nothing. (uHotGate: night only; by day the sun's disc would do it.)
  // (an integrator on the last gain: it steps down while too much is blown out and back up, at most 15 % a frame,
  // to the meter's value once the fire is out of the frame - so it settles where ~uHotShare is white)
  float hot = s.z / max(s.y, 1e-4);
  float prev = texture(tPrev, vec2(0.5)).r * uPreviousExposureScale;
  float meter = clamp(uKey / max(avg, 1e-6), uMinExp, uMaxExp);
  float capped = prev * clamp(uHotShare / max(hot, 1e-7), 0.7, 1.15);
  float target = uReset > 0.5 ? meter : mix(meter, clamp(min(meter, capped), uMinExp, uMaxExp), uHotGate);
  float e = uReset > 0.5 ? target : exp(mix(log(max(prev, 1e-6)), log(target), 1.0 - exp(-uDt * uSpeed)));
  fragColor = vec4(e, avg, 0.0, 1.0);
}
`;

const DOWN_FRAG = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uKaris;
uniform sampler2D tExposure;
in vec2 vUv;
out vec4 fragColor;
vec3 s(vec2 o) {
  vec3 c=texture(tSrc, vUv + o * uTexel).rgb;
  // a NaN or infinite pixel of the scene adds nothing: min() below would make it a 60000 spot, a white flash
  if(any(isnan(c)) || any(isinf(c)) || !(c.r + c.g + c.b < 1e30)) c = vec3(0.0);
  if(uKaris>.5){float limit=8.0/max(texture(tExposure,vec2(.5)).r,1e-6);c*=min(1.0,limit/max(max(c.r,c.g),max(c.b,1e-8)));}
  return c;
}
float kw(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722)) * texture(tExposure,vec2(.5)).r * 0.25); }
void main() {
  vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2));
  vec3 d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
  vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
  vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
  vec3 col;
  if (uKaris > 0.5) {
    vec3 g0 = (a + b + d + e) * 0.25, g1 = (b + c + e + f) * 0.25, g2 = (d + e + g + h) * 0.25, g3 = (e + f + h + i) * 0.25, g4 = (j + k + l + m) * 0.25;
    float w0 = kw(g0), w1 = kw(g1), w2 = kw(g2), w3 = kw(g3), w4 = kw(g4);
    col = (g0 * w0 * 0.125 + g1 * w1 * 0.125 + g2 * w2 * 0.125 + g3 * w3 * 0.125 + g4 * w4 * 0.5) /
          (w0 * 0.125 + w1 * 0.125 + w2 * 0.125 + w3 * 0.125 + w4 * 0.5);
  } else {
    col = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  }
  fragColor = vec4(min(col, vec3(60000.0)), 1.0);
}
`;

const UP_FRAG = /* glsl */`
uniform sampler2D tSrc;     // lower (smaller) level, already accumulated
uniform sampler2D tBase;    // this level from the down chain
uniform vec2 uTexel;        // texel of tSrc
uniform float uRadius;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 r = uTexel * uRadius;
  vec3 c = texture(tSrc, vUv + vec2(-r.x, r.y)).rgb + texture(tSrc, vUv + vec2(0, r.y)).rgb * 2.0 + texture(tSrc, vUv + r).rgb
         + texture(tSrc, vUv + vec2(-r.x, 0)).rgb * 2.0 + texture(tSrc, vUv).rgb * 4.0 + texture(tSrc, vUv + vec2(r.x, 0)).rgb * 2.0
         + texture(tSrc, vUv - r).rgb + texture(tSrc, vUv + vec2(0, -r.y)).rgb * 2.0 + texture(tSrc, vUv + vec2(r.x, -r.y)).rgb;
  fragColor = vec4(texture(tBase, vUv).rgb + c / 16.0, 1.0);
}
`;

const FINAL_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tExposure;
uniform float uBloom;
uniform float uExposureBias;
uniform float uSaturation;
uniform float uContrast;
uniform vec3 uTint;
uniform float uVignette;
uniform float uGrain;
uniform float uTime;
uniform float uFade;
uniform float uLetterbox;
uniform vec2 uRes;
uniform float uCdPerUnit;   // luminance (cd/m2) of one scene radiance unit
in vec2 vUv;
// Rod (scotopic) vision. Below a few cd/m2 the cones lose colour; at moonlight levels (~1e-2 cd/m2) vision is
// nearly colourless with a blue cast, and reds darken first (Purkinje shift). Scotopic luminance after
// Larson, Rushmeier & Piatko (1997); the blend follows the adaptation level of the eye, while bright sources
// (lamps, the moon) keep their colour.
vec3 mesopic(vec3 hdr, float adaptLum) {
  const mat3 RGB2XYZ = mat3(0.4124, 0.2126, 0.0193, 0.3576, 0.7152, 0.1192, 0.1805, 0.0722, 0.9505);
  vec3 X = RGB2XYZ * max(hdr, 0.0);
  float V = X.y * (1.33 * (1.0 + (X.y + X.z) / max(X.x, 1e-12)) - 1.68) / 2.58;   // white-normalised
  float lumCd = X.y * uCdPerUnit, adaptCd = adaptLum * uCdPerUnit;
  float cones = max(smoothstep(-2.3, 0.7, log(max(adaptCd, 1e-9)) / log(10.0)),
                    smoothstep(-0.5, 1.5, log(max(lumCd, 1e-9)) / log(10.0)));
  // moonlit vision is not a grey picture: rods read the scene with a clear blue cast (the blue shift of
  // night vision, Khan & Pattanaik 2004), and some hue survives in the mesopic range
  cones = max(cones, 0.18);
  vec3 rod = max(V, 0.0) * vec3(0.74, 0.92, 1.38);
  return mix(rod, hdr, cones);
}
out vec4 fragColor;
// ACES fit (Stephen Hill)
const mat3 ACESIn = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const mat3 ACESOut = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
vec3 RRTAndODTFit(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) { c = ACESIn * c; c = RRTAndODTFit(c); return clamp(ACESOut * c, 0.0, 1.0); }
// AgX (Troy Sobotka / Blender), approximation as used by three.js: natural highlight roll-off, no hue skews
const mat3 LIN_REC2020_TO_SRGB = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
const mat3 LIN_SRGB_TO_REC2020 = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
vec3 agxContrast(vec3 x) {
  vec3 x2 = x * x; vec3 x4 = x2 * x2;
  return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 agx(vec3 color) {
  const mat3 inset = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
  const float minEv = -12.47393, maxEv = 4.026069;
  color = LIN_SRGB_TO_REC2020 * color;
  color = inset * color;
  color = max(color, 1e-10);
  color = clamp((log2(color) - minEv) / (maxEv - minEv), 0.0, 1.0);
  color = agxContrast(color);
  color = outset * color;
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LIN_REC2020_TO_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec3 hdr = texture(tScene, vUv).rgb;
  if (any(isnan(hdr)) || any(isinf(hdr))) hdr = vec3(0.0);
  vec3 bloom = texture(tBloom, vUv).rgb;
  hdr = mix(hdr, bloom, uBloom);
  vec2 adapt = texture(tExposure, vec2(0.5)).rg;
  hdr = mesopic(hdr, adapt.g);
  float exposure = adapt.r * exp2(uExposureBias);
  vec3 c = hdr * exposure * uTint;
  c = agx(c * 1.1);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation);
  c = clamp((c - 0.5) * uContrast + 0.5, 0.0, 1.0);
  vec2 d = vUv - 0.5;
  d.x *= uRes.x / uRes.y;
  c *= mix(1.0, smoothstep(1.25, 0.25, length(d)), uVignette);
  c = toSRGB(c);
  float n = hash12(gl_FragCoord.xy + fract(uTime * 13.7) * 311.0) - 0.5;
  c += n * uGrain;
  c += (ign(gl_FragCoord.xy, 0.0) - 0.5) / 255.0;
  if (abs(vUv.y - 0.5) > 0.5 - uLetterbox) c = vec3(0.0);
  c *= 1.0 - uFade;
  fragColor = vec4(c, 1.0);
}
`;

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.lumRT = makeRT(128, 128, { mipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType });
    this.expA = makeRT(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.expB = makeRT(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.lumPass = new FSPass(shaderPass(LUM_FRAG, { tScene: { value: null }, tExposure: { value: null } }));
    this.adaptPass = new FSPass(shaderPass(ADAPT_FRAG, {
      tLum: { value: this.lumRT.texture }, tPrev: { value: null }, uMaxLod: { value: 7 }, uDt: { value: 0.016 },
      uKey: { value: 0.16 }, uMinExp: { value: 0.05 }, uMaxExp: { value: 400 }, uSpeed: { value: 1.2 }, uReset: { value: 1 },
      uPreviousExposureScale:{value:1}, uHotGate:{value:0}, uHotShare:{value:.0015},
    }));
    this.downPass = new FSPass(shaderPass(DOWN_FRAG, { tSrc: { value: null }, tExposure:{value:null}, uTexel: { value: new THREE.Vector2() }, uKaris: { value: 0 } }));
    this.upPass = new FSPass(shaderPass(UP_FRAG, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uRadius: { value: 1 } }));
    this.finalPass = new FSPass(shaderPass(FINAL_FRAG, {
      tScene: { value: null }, tBloom: { value: null }, tExposure: { value: null },
      uBloom: { value: 0.05 }, uExposureBias: { value: 0 }, uSaturation: { value: 1.05 }, uContrast: { value: 1.04 },
      uTint: { value: new THREE.Vector3(1, 1, 1) }, uVignette: { value: 0.35 }, uGrain: { value: 0.025 },
      uTime: { value: 0 }, uFade: { value: 0 }, uLetterbox: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
      // SUN_E = 4 stands for ~126,600 lux of sunlight above the atmosphere: 1 radiance unit = 31,650 cd/m2
      uCdPerUnit: { value: 31650 },
    }));
    this.down = []; this.up = [];
    this.levels = 6;
    this.resetExposure = true;
  }

  resize(w, h) {
    this.down.forEach(r => r.dispose()); this.up.forEach(r => r.dispose());
    this.down = []; this.up = [];
    let cw = w, ch = h;
    for (let i = 0; i < this.levels; i++) {
      cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1);
      this.down.push(makeRT(cw, ch));
      this.up.push(makeRT(cw, ch));
    }
    this.finalPass.uniforms.uRes.value.set(w, h);
  }

  render(sceneTex, dt, time) {
    const r = this.renderer;
    // exposure
    this.lumPass.uniforms.tScene.value = sceneTex;
    this.lumPass.uniforms.tExposure.value = this.expB.texture;
    this.lumPass.render(r, this.lumRT);
    const au = this.adaptPass.uniforms;
    au.tPrev.value = this.expB.texture;
    au.uDt.value = dt;
    au.uReset.value = this.resetExposure ? 1 : 0;
    this.adaptPass.render(r, this.expA);
    [this.expA, this.expB] = [this.expB, this.expA];
    this.resetExposure = false;

    // bloom
    const du = this.downPass.uniforms;
    du.tExposure.value=this.expB.texture;
    let src = sceneTex, sw = this.down[0].width * 2, sh = this.down[0].height * 2;
    for (let i = 0; i < this.levels; i++) {
      du.tSrc.value = src;
      du.uTexel.value.set(1 / sw, 1 / sh);
      du.uKaris.value = i === 0 ? 1 : 0;
      this.downPass.render(r, this.down[i]);
      src = this.down[i].texture; sw = this.down[i].width; sh = this.down[i].height;
    }
    const uu = this.upPass.uniforms;
    let acc = this.down[this.levels - 1];
    for (let i = this.levels - 2; i >= 0; i--) {
      uu.tSrc.value = acc.texture;
      uu.tBase.value = this.down[i].texture;
      uu.uTexel.value.set(1 / acc.width, 1 / acc.height);
      this.upPass.render(r, this.up[i]);
      acc = this.up[i];
    }
    const fu = this.finalPass.uniforms;
    fu.tScene.value = sceneTex;
    fu.tBloom.value = acc.texture;
    fu.tExposure.value = this.expB.texture;
    fu.uTime.value = time;
    this.finalPass.render(r, null);
  }
}
