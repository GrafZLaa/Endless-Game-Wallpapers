// Bismarck — Atlantic. Wallpaper Engine web wallpaper + small sandbox game.
import * as THREE from 'three';
import './bvh.js';   // accelerated Raycaster for the large hulls (must be installed before any ray is cast)
import { Atmosphere, cpuTransmittance } from './atmosphere.js';
import { OceanFFT, monahanWhitecapFraction } from './ocean/fft.js';
import { makeOceanGeometry, makeOceanMaterial } from './ocean/surface.js';
import { Clouds } from './clouds.js';
import { makeSky } from './sky.js';
import { Post } from './post.js';
import { Ship, KNOT, mark } from './ship.js';
import { Environment, WEATHER, SCENARIOS } from './env.js';
import { CameraRig, SHOTS } from './camera.js';
import { generateTextures } from './textures.js';
import { FSPass, shaderPass, makeRT, GLSL_COMMON } from './gpu.js';
import { readAsync, pollReadbacks } from './readback.js';
import { Wake } from './wake.js';
import { crewLod } from './crew-lod.js';
import { SmokeShadow } from './smoke-shadow.js';
import { Effects } from './effects.js';
import { Settings, QUALITY } from './settings.js';
import { Game } from './game.js';
import { AudioEngine } from './audio.js';
import { VESSELS, TENGO_RING, FINAL_FLEETS, sceneVessel, sceneLoadKey, sceneLayout, comparisonIds, comparisonOrder, comparisonGap } from './vessels.js';
import { SavedViews } from './views.js';
import { vantage } from './deck-views.js';
import { Underwater } from './underwater.js';
import { Sinking, SINKINGS } from './sinking.js';
import { Abyss, WRECKS } from './wreck.js';
import { InspectionLight } from './inspection-light.js';
import { Aircraft, AIR_PLANS } from './aircraft.js';
import { prepareCompanion, freezeCompanion, trainSnapshotTorpedoes } from './final-tableau.js';
import { Stars } from './stars.js';
import { REGIONS, regionFor } from './regions.js';
import { Pacing } from './pacing.js';
import { Starshell } from './starshell.js';
import { loaderSubtitle } from './load-presentation.js';
import { resolveSkin } from './ship-skins.js';

const SUN_E = 4.0;
// Anti-submarine zigzag of the Ten-Go force before the air attacks: legs of a few minutes on alternating sides
// of the 205° base course, every ship turning at the same moment (simultaneous turns keep the screen's
// geographic stations, so the escorts' bearings from Yamato change only at the turns). The legs and angles are a
// model in the range of wartime zigzag plans; the actual plan is not in the sources used. [course offset °, s]
const ZIGZAG_PLAN = [[0, 240], [25, 330], [0, 200], [-25, 300], [-10, 240], [20, 280], [-20, 260]];
const params = new URLSearchParams(location.search);
const _reflPlane = new THREE.Plane(), _reflClip = new THREE.Vector4(), _reflQ = new THREE.Vector4();
const IS_GAME = params.get('mode') === 'game';

const $ = (id) => document.getElementById(id);
// loading screen subtitle: the historical moment, or in the free mode the sea the ship is placed in
function setLoad(p, text) {
  $('loader-fill').style.width = `${Math.round(p * 100)}%`;
  if (text) $('loader-text').textContent = text;
}
function showError(e) {
  console.error(e);
  const el = $('error');
  el.textContent = 'Ошибка: ' + (e?.message || e) + '\n\n' + (e?.stack || '');
  el.classList.remove('hidden');
}
window.addEventListener('error', (e) => showError(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => showError(e.reason));

// Per-channel von Kries gains that move the illuminant towards white by `degree` (0 none, 1 full),
// normalised to keep luminance (exposure is handled by eye adaptation separately).
function whiteBalanceGains(illum, degree) {
  const Y = 0.2126 * illum.x + 0.7152 * illum.y + 0.0722 * illum.z;
  if (!(Y > 1e-8)) return new THREE.Vector3(1, 1, 1);
  const g = new THREE.Vector3(
    THREE.MathUtils.lerp(1, Y / Math.max(illum.x, 1e-8), degree),
    THREE.MathUtils.lerp(1, Y / Math.max(illum.y, 1e-8), degree),
    THREE.MathUtils.lerp(1, Y / Math.max(illum.z, 1e-8), degree),
  );
  g.clampScalar(0.72, 1.4);
  const n = (0.2126 * g.x * illum.x + 0.7152 * g.y * illum.y + 0.0722 * g.z * illum.z) / Y;
  return g.divideScalar(n);
}

// The cloud panorama is laid out in this project's own equirectangular convention (gpu.js: v = 0 straight up,
// u from -Z); three.js's PMREM reads its input in its own (equirectUv: v = 1 straight up, u from +X towards +Z).
// Handed the panorama as it was, the hulls' image-based light stood on its head: the dark sea above them, the
// bright sky and clouds below - shaded sides and decks almost black, the bottoms lit up. Resampled first.
const ENV_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D tPano;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float phi = (vUv.x - 0.5) * 2.0 * PI, lat = (vUv.y - 0.5) * PI;
  vec3 d = vec3(cos(phi) * cos(lat), sin(lat), sin(phi) * cos(lat));
  fragColor = vec4(textureLod(tPano, dirToEquirectUV(d).xy, 0.0).rgb, 1.0);
}
`;

const PROBE_FRAG = /* glsl */`
${GLSL_COMMON}
uniform sampler2D tEnv;
uniform sampler2D tIncident;
in vec2 vUv;
out vec4 fragColor;
void main() {
  int which = int(gl_FragCoord.x);
  bool incident=which>=4;
  if(incident)which-=4;
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 24; i++) for (int j = 0; j < 12; j++) {
    float u = (float(i) + 0.5) / 24.0;
    float v = (float(j) + 0.5) / 12.0;
    vec3 d;
    if (which == 0) { v *= 0.5; }                  // upper hemisphere
    else if (which == 1) { v = 0.47 + v * 0.025; } // horizon band
    else if (which == 2) { v = 0.5 + v * 0.5; }    // lower hemisphere
    else { v *= 0.08; }                            // zenith cap
    d = equirectUVToDir(vec2(u, v));
    vec3 L = incident?textureLod(tIncident,vec2(u,v),0.0).rgb:textureLod(tEnv, vec2(u, v), 2.0).rgb;
    float w = sin(v * PI);
    if (which == 0) { acc += L * max(d.y, 0.0) * w; wsum += w; }
    else if (which == 2) { acc += L * max(-d.y, 0.0) * w; wsum += w; }
    else { acc += L * w; wsum += w; }
  }
  // irradiance = 2*pi * <L cos> over hemisphere (uniform-in-solid-angle weights)
  vec3 r = acc / wsum;
  if (which == 0 || which == 2) r *= 2.0 * PI;
  fragColor = vec4(r, 1.0);
}
`;

class App {
  async init() {
    mark('init');
    this.settings = new Settings(IS_GAME);
    this.loadKey=sceneLoadKey(this.settings);
    const vesselName=VESSELS[sceneVessel(this.settings)].name;
    document.title=vesselName+' — Naval Voyages';
    document.querySelector('.loader-title').textContent=vesselName.toUpperCase();
    document.querySelector('.loader-sub').textContent=loaderSubtitle(this.settings);
    const q = QUALITY[this.settings.quality];
    const canvas = $('view');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    this.pacing = new Pacing(renderer);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.localClippingEnabled = false;
    this.renderer = renderer;
    if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 не поддерживается');
    if (!renderer.extensions.has('EXT_color_buffer_float')) throw new Error('Нет EXT_color_buffer_float');

    setLoad(0.03, 'Генерация шумов облаков…');
    await new Promise(r => setTimeout(r, 30));
    this.tex = generateTextures(renderer, q.level);
    mark('noise');

    this.env = new Environment();
    this.env.setWeather(this.settings.weather === 'auto' ? 'fair' : this.settings.weather, true);
    this.env.weatherAuto = this.settings.weather === 'auto';
    this.env.setTimePreset(this.settings.time);

    setLoad(0.1, 'Атмосфера…');
    this.atmo = new Atmosphere(renderer);

    const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    blackTex.needsUpdate = true;
    const whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    whiteTex.needsUpdate = true;
    this.blackTex = blackTex;

    // ---------------------------------------------------------------- shared uniforms
    const U = this.U = {
      tSkyViewSun: { value: this.atmo.skySun.texture }, tSkyViewMoon: { value: this.atmo.skyMoon.texture },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uSunE: { value: new THREE.Vector3(SUN_E, SUN_E, SUN_E) }, uMoonE: { value: new THREE.Vector3() },
      uFogColor: { value: new THREE.Vector3() }, uFogParams: { value: new THREE.Vector4(0, 120, 1, 0) },
      uSunColorGround: { value: new THREE.Vector3() }, uOvercast: { value: 0 },
      uFogLightDir:{value:new THREE.Vector3(0,1,0)},
      tCloudShadow: { value: whiteTex }, uCloudShadowRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uLightning: { value: 0 }, uWetness: { value: 0 }, uTime: { value: 0 }, uFlagWind: { value: 10 },
      uPreExposure: { value: 1 },   // scale applied to every light source; post divides it back out
      uHazeScale: { value: 1 },     // the air's path scaled by 1/zoom when the zoom is to act as coming closer
    };

    // ---------------------------------------------------------------- ocean
    setLoad(0.14, 'Океан…');
    this.ocean = new OceanFFT(renderer, { size: q.fft });
    // the shadow of the smoke plumes (smoke-shadow.js): its uniforms join U before the materials take it
    this.smokeShadow = new SmokeShadow(renderer, U);
    const oceanU = this.oceanU = {
      ...U,
      tDisp0: { value: null }, tDisp1: { value: null }, tDisp2: { value: null },
      tDer0: { value: null }, tDer1: { value: null }, tDer2: { value: null },
      uLengths: { value: this.ocean.lengths }, uN: { value: q.fft },
      uOff0: { value: new THREE.Vector2() }, uOff1: { value: new THREE.Vector2() }, uOff2: { value: new THREE.Vector2() },
      uGridOrigin: { value: new THREE.Vector2() }, uS0: { value: 0.35 }, uAlpha: { value: q.gridAlpha }, uMaxR: { value: 45000 },
      uShipInv: { value: new THREE.Matrix4() }, tHull: { value: blackTex }, uShipZ: { value: new THREE.Vector2(-120, 135) },
      uShipSpeed: { value: 0 }, uShipMask: { value: 1 }, uShipFwd: { value: new THREE.Vector2(0, 1) },
      // escorts: pose (x, z, sin h, cos h) and hull (zMin, zMax, speed, hull-atlas row)
      uEscPose: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) }, uEscHull: { value: Array.from({ length: 9 }, () => new THREE.Vector4()) },
      uEscCount: { value: 0 }, uHullV0: { value: 0.5 },
      uCavityInv: { value: new THREE.Matrix4() }, uCavityCount: { value: 0 },
      uCavity: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uCavityN: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uCavityT: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
      tWake: { value: blackTex }, tWakeWaves: { value: blackTex }, uWakeRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uReflMatrix: { value: new THREE.Matrix4() }, tReflection: { value: blackTex }, uReflOn: { value: 0 },
      uShadowMatrix: { value: new THREE.Matrix4() }, tShadowMap: { value: whiteTex }, uShadowMapSize: { value: new THREE.Vector2(2048, 2048) }, uShadowOn: { value: 0 },
      uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKeyColor: { value: new THREE.Vector3() }, uAmbient: { value: new THREE.Vector3() }, uKeyLocal: { value: 0 },
      tEnv: { value: null }, uEnvMaxLod: { value: 7 },
      tFoamTex: { value: this.tex.foam },
      // North Atlantic: deep blue with a green cast, not tropical turquoise
      uWaterColor: { value: new THREE.Vector3(0.0045, 0.021, 0.042) },
      uSSSColor: { value: new THREE.Vector3(0.016, 0.105, 0.14) },
      uFoamParams: { value: new THREE.Vector4(1.0, 1.0, 0.11, 1.0) },
      uWakeWorldOffset:{value:new THREE.Vector2()},
      uRoughBase: { value: 0.06 }, uRain: { value: 0 }, uWindStreak: { value: new THREE.Vector3(1, 0, 0) },
      uFoamCover: { value: 0 },   // expected whitecap coverage (Monahan), shown as a mean tint where caps are unresolved
      uTorp: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uTorpK: { value: new THREE.Vector4(1, 1, 1, 1) }, uTorpCount: { value: 0 },
    };
    oceanU.uShipInvF = oceanU.uShipInv;   // same uniform objects, fragment-side names
    this.oceanMesh = new THREE.Mesh(makeOceanGeometry(q.grid), makeOceanMaterial(oceanU));
    this.oceanMesh.frustumCulled = false;
    this.oceanMesh.renderOrder = 0;

    // ---------------------------------------------------------------- clouds & sky
    setLoad(0.2, 'Облака…');
    this.clouds = new Clouds(renderer, this.tex, U, { scale: q.cloudScale, steps: q.cloudSteps, panoW: q.panoW });
    oceanU.tEnv.value = this.clouds.pano.texture;
    oceanU.uEnvMaxLod.value = this.clouds.panoMaxLod;
    U.tCloudShadow.value = this.clouds.shadow.texture;
    this.skyU = {
      ...U, ...this.clouds.u,
      uInvViewProj: { value: new THREE.Matrix4() }, tTransmittance: { value: this.atmo.transmittance.texture },
      tClouds: { value: blackTex }, uResolution: { value: new THREE.Vector2(1, 1) },
      uStars: { value: 1 }, uMoonPhase: { value: 0.45 }, uMoonDiskI: { value: 20 }, uWaterUpSky: { value: new THREE.Vector3() },
      uLightningSky: { value: 0 },
      uWorldToEquatorial:{value:new THREE.Matrix3()},
    };
    this.sky = makeSky(this.skyU);

    // ---------------------------------------------------------------- scene
    const scene = this.scene = new THREE.Scene();
    scene.add(this.sky);
    scene.add(this.oceanMesh);
    this.stars=new Stars(this);await this.stars.load();mark('stars');
    const camera = this.camera = new THREE.PerspectiveCamera(40, 1, 0.5, 120000);
    this.reflCam = new THREE.PerspectiveCamera();
    this.reflCam.layers.set(1);

    const key = this.keyLight = new THREE.DirectionalLight(0xffffff, 1);
    key.castShadow = true;
    key.shadow.mapSize.set(q.shadow, q.shadow);
    const sc = key.shadow.camera;
    sc.left = -150; sc.right = 150; sc.top = 150; sc.bottom = -150; sc.near = 10; sc.far = 1200;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.04;
    key.layers.enable(1);
    scene.add(key, key.target);
    this.inspectionLighting=new InspectionLight(this);
    oceanU.uShadowMatrix.value = key.shadow.matrix;
    oceanU.uShadowMapSize.value.set(q.shadow, q.shadow);

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = null;

    // ---------------------------------------------------------------- ship
    const focus=sceneVessel(this.settings);
    setLoad(0.25, `Загрузка ${VESSELS[focus].name}…`);
    this.sinking = null;this.abyss?.exit();this.abyss = null;
    this.ship = new Ship(U,focus,{lightweight:!!VESSELS[focus].aircraft,textureSize:VESSELS[focus].aircraft?64:0,battleDamage:SCENARIOS[this.settings.scenario]?.damage??null,surfaceDamage:SCENARIOS[this.settings.scenario]?.surfaceDamage??null,battlePose:SCENARIOS[this.settings.scenario]?.damage?SCENARIOS[this.settings.scenario]:null});
    await this.ship.load((p) => setLoad(0.25 + p * 0.6, `Загрузка ${VESSELS[focus].name}… ${Math.round(p * 100)}%`));
    scene.add(this.ship.root);
    this.ship.root.traverse((o) => o.layers.enable(1));
    // the men already in the water round a sinking ship ride the sea, not the ship (survivors.js)
    if (this.ship.crew?.swimmers) scene.add(this.ship.crew.swimmers.group);
    // the Re.2005 scene: the hidden destroyer keeps the ship-centred code working; the aircraft is the subject
    this.flying=!!VESSELS[focus].aircraft;
    if(this.flying){
      this.ship.root.visible=false;
      setLoad(.8,`Загрузка ${VESSELS[focus].name}…`);
      this.planeAir=new Aircraft(U,[{type:VESSELS[focus].aircraft,radius:3000,height:600,speed:125,bearing:0,turn:1,wingmen:0,centre:[0,0],straight:true,course:0}],{full:true});
      await this.planeAir.load();scene.add(this.planeAir.group);
    }
    oceanU.tHull.value = this.ship.hullProfile;
    oceanU.uShipZ.value.set(this.ship.zMin, this.ship.zMax);
    this.ship.speed = this.ship.targetSpeed = Math.min(this.settings.shipSpeed,this.ship.definition.maxSpeed) * KNOT;
    this.ship.heading = 2.2;
    this.fleet=[this.ship];
    this.layout=sceneLayout(this.settings);
    // ships of the scene on the horizon (FINAL_FLEETS: Hood and Prince of Wales at 05:45 on 24 May, King George V,
    // Rodney and Norfolk at 08:43 on 27 May), loaded after the escort so that the formation code keeps finding her
    // at fleet[1]
    const loadFar=async()=>{
      const far=FINAL_FLEETS[this.settings.scenario]??[];
      if(!far.length)return;
      setLoad(.84,`На горизонте: ${far.map(st=>st.name).join(', ')}…`);
      const others=far.map(st=>{const other=new Ship(U,st.model,{lightweight:true,textureSize:512});other.callsign=st.name;other.finalStation=st;other.stationTime=0;return other;});
      await Promise.all(others.map(o=>o.load()));
      for(const other of others){prepareCompanion(other,this.settings.scenario);scene.add(other.root);other.root.traverse(o=>o.layers.enable(1));this.fleet.push(other);}
    };
    if(this.layout==='pair') {
      const escort=new Ship(U,focus==='eugen'?'bismarck':'eugen');
      setLoad(.8,`Загрузка ${escort.definition.name}…`);await escort.load();
      scene.add(escort.root);escort.root.traverse(o=>o.layers.enable(1));this.fleet.push(escort);
      await loadFar();
    } else if(this.layout==='solo'&&!this.flying&&SCENARIOS[this.settings.scenario]&&!SCENARIOS[this.settings.scenario].damage){
      await loadFar();
      // aircraft of a scene that is not a final one (26 May: Ark Royal's shadowing Swordfish)
      const plan=AIR_PLANS[this.settings.scenario];
      if(plan){const air=new Aircraft(U,plan);await air.load();this.aircraft=air;scene.add(air.group);}
    } else if(this.layout==='compare'){
      for(const id of comparisonIds(this.settings)){
        const other=new Ship(U,id,{lightweight:true});
        setLoad(.82,`Сравнение: ${other.definition.name}…`);await other.load();
        scene.add(other.root);other.root.traverse(o=>o.layers.enable(1));this.fleet.push(other);
      }
    } else if(this.layout==='ring') {
      // Ten-Go screen: one model file serves several sister ships, so later loads are instant clones
      for(const [i,st] of TENGO_RING.ships.entries()) {
        const escort=new Ship(U,st.model);
        escort.callsign=st.name;escort.station={bearing:THREE.MathUtils.degToRad(st.bearing),radius:TENGO_RING.radius};
        setLoad(.85+.03*i/TENGO_RING.ships.length,`Эскорт: ${st.name}…`);await escort.load();
        scene.add(escort.root);escort.root.traverse(o=>o.layers.enable(1));this.fleet.push(escort);
      }
    } else if(this.layout==='final') {
      // the last minutes: the ships about the sinking one (FINAL_FLEETS), kilometres off, with small textures
      // loaded side by side (the downloads and decoding overlap); the fleet keeps the order of FINAL_FLEETS
      const list=FINAL_FLEETS[this.settings.scenario]??[];
      setLoad(.82,`Рядом: ${list.map(st=>st.name).join(', ')}…`);
      const others=list.map(st=>{const other=new Ship(U,st.model,{lightweight:true,textureSize:512});other.callsign=st.name;other.finalStation=st;other.stationTime=0;return other;});
      const air=AIR_PLANS[this.settings.scenario]?new Aircraft(U,AIR_PLANS[this.settings.scenario]):null;
      await Promise.all([...others.map(o=>o.load()),air?.load()]);
      // (a ship tens of kilometres off - Akagi from Kaga's waters - is hull down, a silhouette: no shadow of her or
      // on her, no reflection of her in the sea at her feet, and none of her fittings under a few metres, which at
      // that range are under a pixel; only her outline and her smoke matter)
      for(const other of others){prepareCompanion(other,this.settings.scenario);scene.add(other.root);
        if(other.finalStation.range>10000)other.root.traverse(o=>{o.castShadow=o.receiveShadow=false;
          if(o.isMesh){const g=o.geometry;g.boundingSphere??g.computeBoundingSphere();if(g.boundingSphere.radius*o.getWorldScale(new THREE.Vector3()).x<3)o.visible=false;}});
        else other.root.traverse(o=>o.layers.enable(1));
        this.fleet.push(other);}
      if(air){this.aircraft=air;scene.add(air.group);}
    }
    // All waterplanes in one atlas (one row per hull) keep the ocean's fragment sampler count unchanged.
    const rows=Math.max(2,this.fleet.length);
    const atlas=new Float32Array(128*rows*4);
    this.fleet.forEach((s,row)=>{const data=s.hullProfile.image.data;for(let i=0;i<128;i++)atlas.set(data.subarray(i*4,i*4+4),(row*128+i)*4);s.hullAtlasV=(row+.5)/rows;});
    if(this.fleet.length===1)atlas.set(atlas.subarray(0,128*4),128*4);
    this.hullAtlas=new THREE.DataTexture(atlas,128,rows,THREE.RGBAFormat,THREE.FloatType);
    this.hullAtlas.minFilter=this.hullAtlas.magFilter=THREE.LinearFilter;this.hullAtlas.needsUpdate=true;
    oceanU.tHull.value=this.hullAtlas;

    // ---------------------------------------------------------------- wake, effects, post
    setLoad(0.88, 'Кильватер и эффекты…');
    this.wake = new Wake(renderer, this.ship,{layout:this.layout});
    oceanU.uWakeResolution={value:this.wake.res};
    this.wake.pass.uniforms.tHull.value=this.hullAtlas;
    oceanU.tWake.value = this.wake.texture;
    oceanU.tWakeWaves.value = this.wake.wavesTexture;
    oceanU.uWakeRect.value = this.wake.rect;
    this.effects = new Effects(this, this.tex);
    scene.add(this.effects.group);
    this.post = new Post(renderer);
    this.underwater = new Underwater(renderer);
    this.probePass = new FSPass(shaderPass(PROBE_FRAG, { tEnv: { value: this.clouds.pano.texture },tIncident:{value:this.clouds.incidentPano.texture} }));
    this.probeRT = makeRT(6, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.probeBuf = new Float32Array(24);
    this.probe = { sky: new THREE.Vector3(0.6, 0.7, 0.9), horizon: new THREE.Vector3(0.1, 0.12, 0.15), sea: new THREE.Vector3(0.02, 0.03, 0.04), zenith: new THREE.Vector3(0.1, 0.15, 0.3) };
    this.probe.incidentSky=this.probe.sky.clone();this.probe.incidentHorizon=this.probe.horizon.clone();
    this.probeBusy = false;

    this.rig = new CameraRig(camera, canvas);
    this.oceanOffset = new THREE.Vector2();
    this.time = 0;
    this.frame = 0;
    this.envTimer = 0;

    try { this.skinList = await fetch('assets/skins/skins.json').then((r) => r.json()); } catch { this.skinList = []; }
    this.views = new SavedViews();
    await this.views.load();
    // free camera: double click picks a new pivot on a hull, or on the sea surface, the camera stays put
    this.rig.onPickPivot = (x, y) => {
      const rc = new THREE.Raycaster();
      rc.setFromCamera(new THREE.Vector2(x, y), this.camera);
      let hit = null;
      for (const s of this.fleet) {
        const h = rc.intersectObject(s.model, true).find((i) => i.object.visible && i.object.material?.visible !== false);
        if (h && (!hit || h.distance < hit.distance)) hit = h;
      }
      let p = hit?.point;
      if (!p) {
        const t = (this.rig.waterHeight - rc.ray.origin.y) / rc.ray.direction.y;
        if (!(t > 0)) return;
        p = rc.ray.at(Math.min(t, 20000), new THREE.Vector3());
      }
      this.rig.setPivotKeepEye(this.ship, p, this.camera.position.clone());
      this.settings.onFreeChange?.();
    };
    // engine order (knots, signed), rudder order (degrees, + = left / to port) and an optional course to hold
    this.helm = { speedKn: Math.min(this.settings.shipSpeed, this.ship.definition.maxSpeed), rudder: 0, course: null, courseRudder: 0.43, order: null };
    this.audio = new AudioEngine();
    this.sunLighting = true;
    // undefined forces the initial free scene through setScenario(null), too:
    // otherwise every newly loaded companion remains at the origin.
    this.scenario = undefined;
    if (IS_GAME) this.game = new Game(this);
    this.settings.attach(this);
    await this.skinReady;

    window.addEventListener('resize', () => this.resize());
    this.resize();
    // Compile the scene's shaders in parallel while the loading screen is up (KHR_parallel_shader_compile);
    // the browser keeps the compiled programs on disk, so later starts skip most of this.
    setLoad(0.97, 'Подготовка шейдеров…');
    // (a program depends on the target it draws into: compile into the same HDR and reflection targets)
    // The environment map changes every material's program (envmap defines): give the scene one of the right
    // size now, or the first frame compiles every ship material a second time (~10 s with the final scenes).
    this.buildEnv();
    try {
      renderer.setRenderTarget(this.hdr);
      await renderer.compileAsync(this.scene, this.camera);
    } catch (e) { console.warn('shader precompile', e); }
    renderer.setRenderTarget(null);
    // textures go to the GPU now rather than in the first frame
    this.scene.traverse((o) => { const m = o.material; if (!m) return; for (const mm of Array.isArray(m) ? m : [m]) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) if (mm[k]?.isTexture) renderer.initTexture(mm[k]); });
    mark('shaders');
    mark('ready');
    setLoad(1, 'Готово');
    this.last = this.due = performance.now();
    this.paused = this.paused ?? false;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    setTimeout(() => $('loader').classList.add('done'), 600);
  }

  resize() {
    const q = QUALITY[this.settings.quality];
    const scale = this.settings.renderScale * (this.pacing?.scale ?? 1);
    const w = Math.max(64, Math.round(window.innerWidth * (window.devicePixelRatio || 1) * scale));
    const h = Math.max(64, Math.round(window.innerHeight * (window.devicePixelRatio || 1) * scale));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.hdr?.dispose();
    this.hdr = makeRT(w, h, { samples: q.msaa, depth: true, depthTexture: true });
    this.refl?.dispose();
    this.refl = makeRT(Math.round(w * 0.5), Math.round(h * 0.5), { depth: true, samples: 0 });
    this.oceanU.tReflection.value = this.refl.texture;
    this.clouds.resize(w, h);
    this.post.resize(w, h);
    this.underwater.resize(w,h);
    this.skyU.uResolution.value.set(w, h);
    this.effects.resize(w, h);
    this.size = { w, h };
  }

  // ---------------------------------------------------------------- lighting/env per frame
  updateLighting(dt) {
    const env = this.env, U = this.U, w = env.cur;
    // Pre-exposure. Night radiance is absolute (starlit sky ~7e-9 scene units, a moonlit hull ~3e-7) and
    // would fall below the precision of the half-float render targets (normal numbers start at 6e-5).
    // Every light source is multiplied by K and the exposure / rod-vision thresholds are divided by it,
    // so the physics stays absolute while the buffers keep their precision. K = 1 in daylight.
    const previousK=this.preExposure??1;
    const K = this.preExposure = Math.exp(Math.log(1e5) * (1 - THREE.MathUtils.smoothstep(env.sunDir.y, -0.2, 0.05)));
    this.post.adaptPass.uniforms.uPreviousExposureScale.value=previousK/K;
    for(const v of Object.values(this.probe))v.multiplyScalar(K/previousK);
    if(this.lightingCut){
      this.lightingCut=false;this.lightingEpoch=(this.lightingEpoch??0)+1;this.lightSettle=12;
      for(const v of Object.values(this.probe))v.setScalar(0);
      this.clouds.resetHistory=true;this.envTimer=0;this.wbGain=null;
    }
    if(this.lightSettle>0){this.post.resetExposure=true;this.lightSettle--;}
    U.uPreExposure.value = K;
    U.uSunE.value.setScalar(SUN_E * K);
    U.uSunDir.value.copy(env.sunDir);
    U.uMoonDir.value.copy(env.moonDir);
    // Full moon ~0.25 lux, 2.5e-6 of sunlight above the atmosphere; no artificial night key.
    // The phase law is far steeper than the lit fraction (shadowing, opposition surge): Allen's
    // m(a) = -12.73 + 0.026|a| + 4e-9 a^4 makes a quarter moon ~1/11 of a full moon, not 1/2.
    const moonK = env.moonIllumination ?? 0.5;
    const moonAlpha = Math.acos(THREE.MathUtils.clamp(2 * moonK - 1, -1, 1)) * 180 / Math.PI;
    const moonPhaseLaw = Math.pow(10, -0.4 * (0.026 * moonAlpha + 4e-9 * moonAlpha ** 4));
    const moonI = SUN_E * 0.0000025 * moonPhaseLaw;
    // Moonlight is sunlight reflected by a reddish surface (~4100 K). The bluish look of a moonlit night
    // belongs to rod vision and is applied in post (mesopic), not to the light itself.
    this.moonTint = [1.0, 0.93, 0.84];
    U.uMoonE.value.set(moonI * K * this.moonTint[0], moonI * K * this.moonTint[1], moonI * K * this.moonTint[2]);
    // lunar surface brightness per lit area also falls with the phase angle (full moon ~3,800 cd/m2)
    this.skyU.uMoonDiskI.value = .12 * moonPhaseLaw / Math.max(moonK, 0.02) * K;
    this.skyU.uMoonPhase.value = env.moonPhase;

    const sunEl = env.sunDir.y, moonEl = env.moonDir.y;
    const sunT = cpuTransmittance(sunEl, w.haze);
    const moonT = cpuTransmittance(moonEl, w.haze);
    const sunGround = new THREE.Vector3(SUN_E * sunT[0], SUN_E * sunT[1], SUN_E * sunT[2]).multiplyScalar(K);
    const moonGround = new THREE.Vector3(U.uMoonE.value.x * moonT[0], U.uMoonE.value.y * moonT[1], U.uMoonE.value.z * moonT[2]);
    // horizon fade (planet shadow, refraction ignored)
    sunGround.multiplyScalar(THREE.MathUtils.smoothstep(sunEl, -0.02, 0.03));
    moonGround.multiplyScalar(THREE.MathUtils.smoothstep(moonEl, -0.02, 0.05));
    const useSun = sunGround.length() > moonGround.length();
    this.keyIsSun = useSun;
    const skyDir = useSun ? env.sunDir : env.moonDir;
    let keyDir = skyDir;
    let keyCol = useSun ? sunGround : moonGround;
    const airExtinction = 13.558e-6*.92 + 8.396e-6*w.haze;
    const fogBoost = Math.max(0,-Math.log(.05)/env.visibilityMetres-airExtinction);
    const fogHeight=fogBoost>.001?220:600;
    U.uFogParams.value.set(fogBoost,fogHeight,w.haze,env.rain);
    keyCol.multiplyScalar(Math.exp(-fogBoost*fogHeight/Math.max(keyDir.y,.04)));
    const skyKeyCol = keyCol.clone();
    // direct light reaching the air near the sea (for fog/haze inscatter): blocked by an overcast deck
    const overcast = THREE.MathUtils.smoothstep(env.cloudCoverage, 0.55, 1.0);
    let sunVis = 1 - 0.92 * overcast;
    const lumOf = (v) => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;
    // Star shell burning under the cloud deck (starshell.js) outshines a moonless overcast night: the flares take
    // the key light, unshaded by the clouds above them. Their glow in the haze is drawn about each flare, so the
    // air at large takes only a share of their light.
    const flare = this.starshell?.light(this.ship.root.position.clone().setY(10), K);
    const flareKey = this.keyBelowClouds = !!flare && lumOf(flare.col) > lumOf(keyCol);
    if (flareKey) { keyDir = flare.dir; keyCol = flare.col; sunVis = 1; }
    U.uSunColorGround.value.copy(keyCol).multiplyScalar(flareKey ? .06 : sunVis);
    U.uFogLightDir.value.copy(keyDir);
    // horizontal illuminance at sea level (lux): diffuse sky + direct sun/moon (HUD)
    this.illuminanceLux = (lumOf(this.probe.sky) + lumOf(keyCol) * Math.max(keyDir.y, 0) * sunVis) / K * 31650;
    U.uOvercast.value = overcast;

    // key light (ship): follow ship for a tight shadow frustum
    const k = this.keyLight;
    const shipP = this.ship.root.position;
    k.position.copy(shipP).addScaledVector(keyDir, 500);
    k.target.position.copy(shipP);
    k.target.updateMatrixWorld();
    k.color.setRGB(keyCol.x, keyCol.y, keyCol.z);
    k.intensity = 1.0;
    k.castShadow = keyDir.y > 0.02;

    const oU = this.oceanU;
    if(env.region){oU.uWaterColor.value.fromArray(env.region.color);if(env.region.sss)oU.uSSSColor.value.fromArray(env.region.sss);}
    oU.uKeyDir.value.copy(keyDir);
    oU.uKeyColor.value.copy(keyCol);
    oU.uAmbient.value.copy(this.probe.sky);
    oU.uKeyLocal.value = flareKey ? 1 : 0;
    if (flareKey) oU.uAmbient.value.addScaledVector(flare.col, .1);
    oU.uShadowOn.value = k.castShadow && k.shadow.map ? 1 : 0;
    if (k.shadow.map) oU.tShadowMap.value = k.shadow.map.texture;
    oU.uRain.value = env.rain;
    oU.uFoamParams.value.set(w.foam, 1.0, 0.11, 0.6 + env.wind / 15);
    oU.uRoughBase.value = 0.06 + env.wind * 0.003;
    // foam streaks need a developed sea: driven by the wind the waves have, from Beaufort 7 (~14 m/s)
    oU.uWindStreak.value.set(Math.cos(env.windDir), Math.sin(env.windDir), THREE.MathUtils.smoothstep(env.waveWind, 13, 21));
    oU.uFoamCover.value = monahanWhitecapFraction(env.waveWind);

    // clouds lighting at altitude
    const cu = this.clouds.u;
    const tTop = cpuTransmittance(skyDir.y, w.haze, 2.0);
    const keyTop = (useSun ? SUN_E : moonI) * K;
    const lightTint = useSun ? [1, 1, 1] : this.moonTint;
    const horizonFade = THREE.MathUtils.smoothstep(skyDir.y, -0.06, 0.02);
    cu.uKeyColorTop.value.set(keyTop * tTop[0] * lightTint[0], keyTop * tTop[1] * lightTint[1], keyTop * tTop[2] * lightTint[2]).multiplyScalar(horizonFade);
    cu.uKeyDirC.value.copy(skyDir);
    // ambient for clouds from the clear-sky part (probe includes clouds, use zenith radiance)
    // ambient for clouds: sky light, desaturated (clouds are also lit by other clouds and the sea)
    const sky = this.probe.incidentSky;
    const amb = new THREE.Vector3(sky.x, sky.y, sky.z).multiplyScalar(1 / Math.PI);
    const ambL = (amb.x + amb.y + amb.z) / 3;
    amb.lerp(new THREE.Vector3(ambL, ambL, ambL), 0.55).multiplyScalar(1.15);
    // The tops of a cloud deck are lit from above by the clear sky over it, which is blue, not by the cloud
    // panorama the probe sees from below. Taking that panorama's colour fed the clouds' own tint back into
    // them: under a closed deck at a low sun (24 May, 08:00) the low orange sun reddened the clouds, the clouds
    // the probe, the probe the clouds, and the whole scene went sepia. The brightness is kept; under cloud the
    // hue moves to the clear sky's, so the deck below is near grey as a thick water cloud makes it.
    if (useSun) { const blue = new THREE.Vector3(.62, .78, 1).multiplyScalar(ambL * 3 / 2.4); amb.lerp(blue.multiplyScalar(1.15), .65 * overcast); }
    cu.uAmbTop.value.copy(amb);
    cu.uAmbBottom.value.copy(amb).multiplyScalar(0.62);
    cu.uCoverage.value = env.cloudCoverage;
    cu.uCloudType.value = w.type;
    cu.uDensityMul.value = env.cloudDensity;
    cu.uCloudBase.value = w.base;
    cu.uCloudThick.value = w.thick;
    cu.uCirrus.value = w.cirrus;
    cu.uWindOffset.value.copy(env.windOffset);
    cu.uWindDirV.value.set(Math.cos(env.windDir), Math.sin(env.windDir));
    const L = env.lightning;
    cu.uLightning.value.set(L.pos.x, L.pos.y, L.pos.z, L.intensity * 30 * (useSun ? 0.3 : 1) * K);
    U.uLightning.value = L.intensity * 0.04 * K;
    this.skyU.uLightningSky.value = L.intensity * 0.01 * (useSun ? 0.4 : 1) * K;

    // haze & fog
    // MOR uses 5% transmission. Remove air extinction already applied in aerialPerspective.
    U.uFogColor.value.copy(this.probe.incidentSky).multiplyScalar(.8/Math.PI).addScaledVector(this.probe.incidentHorizon,.2);
    // (under a closed deck the low air is lit by the cloud base alone: spectrally near neutral)
    {const f=U.uFogColor.value,l=(f.x+f.y+f.z)/3,k=.6*THREE.MathUtils.smoothstep(env.cloudCoverage,.55,1);f.lerp(new THREE.Vector3(l,l,l),k);}
    // Rain, and from about Beaufort 6 spray blown over the ship (in a gale green water as well), keep the decks
    // wet. A scene opens in its weather as it has been for hours: the first frames take the settled value.
    const wetTarget=THREE.MathUtils.clamp(Math.max(env.rainMmHour*.28,THREE.MathUtils.smoothstep(env.wind,11,20)*.7),0,.85);
    if(this.frame<5||this.lightSettle>0)U.uWetness.value=wetTarget;
    else U.uWetness.value += (wetTarget-U.uWetness.value)*(1-Math.exp(-dt/(wetTarget>U.uWetness.value?35:480)));
    U.uFlagWind.value = env.wind + this.ship.speed;
    this.skyU.uStars.value = 1 - w.coverage * 0.9;
    // sea upwelling for lower hemisphere/far sea
    const up = oU.uWaterColor.value.clone().multiply(this.probe.sky.clone().add(skyKeyCol.clone().multiplyScalar(Math.max(skyDir.y, 0)))).multiplyScalar(1 / Math.PI);
    this.skyU.uWaterUpSky.value.copy(up);
    this.clouds.panoPass.uniforms.uWaterUp.value.copy(up);

    // ocean spectrum follows the wind (amplitudes morph smoothly; phases stay)
    const op = this.ocean.params;
    const wind = env.waveWind;
    const swellDir=this.scenario?.swellDir ?? env.windDir+.45;
    const swellPeriod = w.swellPeriod ?? 12;
    if (Math.abs(op.windSpeed - wind) > 0.05 || Math.abs(op.swellAmp - env.waveSwell) > 0.01 || Math.abs(op.windDir - env.windDir) > 0.002 || Math.abs(op.swellDir-swellDir)>.002 || Math.abs(op.fetch-env.waveFetch)>250 || Math.abs(op.swellPeriod-swellPeriod)>.05) {
      const fetch = env.waveFetch;
      this.ocean.setParams({ windSpeed: wind, fetch, swellAmp: env.waveSwell, swellPeriod, windDir: env.windDir, swellDir, choppiness: [0.78 + wind * 0.009, 0.85, 0.65] });
    }
    // whitecaps: only strongly compressed crests break in moderate wind, much more in a gale
    // The breaking threshold is servo-controlled so that the rendered foam fraction follows the observed
    // whitecap coverage law (Monahan & O'Muircheartaigh 1980): ~2% at 10 m/s, ~9% at 19 m/s, ~17% at 23 m/s.
    const fu0 = this.ocean.asmPass.uniforms.uFoam.value;
    // calibrate-foam.cjs: the loop settles at ~0.93-0.95 for 6-26 m/s, i.e. a near-constant breaking steepness
    if (this.foamBias === undefined) this.foamBias = 0.935;
    fu0.set(0.32, this.foamBias, 4.0, 1.6);
    this.foamTimer = (this.foamTimer ?? 6) - dt;   // foam needs a few seconds to build up after loading
    if (this.foamTimer <= 0) {
      this.foamTimer = 1.0;
      const target = monahanWhitecapFraction(wind);
      this.ocean.measureFoamCoverage(this.tex.foam, oU.uFoamParams.value.x, oU.uWindStreak.value, this.time,
        [oU.uOff0.value, oU.uOff1.value, oU.uOff2.value], oU.uFoamParams.value.z)?.then((c) => {
        if (!c) return;
        this.foamCoverage = { ...c, target };
        // slow, bounded integral step: foam builds and fades over seconds, a fast loop would oscillate.
        // Lowering the threshold is slower than raising it (accumulating foam lags), and the band is
        // kept around the calibrated value so a transient can never flood the sea with foam.
        // A step needs two consecutive readings that agree, so a single bad sample (e.g. while assets load) is ignored.
        // W counts white water on breaking crests; wind-blown streaks (Beaufort 7+) come on top of it.
        // Median of the last three readings: a single bad GPU read-back must not swing the threshold.
        // A reading several times the law's value is not sea foam but a failed read-back (seen intermittently
        // after page reloads): whitecaps on a 4.5 m/s sea cannot cover a quarter of it.
        if (c.caps > 3 * target + 0.03) return;
        const hist = this.foamCapsHistory = [...(this.foamCapsHistory ?? []), c.caps].slice(-3);
        const caps = [...hist].sort((x, y) => x - y)[Math.floor(hist.length / 2)];
        const rel = THREE.MathUtils.clamp((target - caps) / Math.max(target, 0.01), -1, 1);
        if (Math.sign(rel) === Math.sign(this.foamLastRel ?? 0))
          this.foamBias = THREE.MathUtils.clamp(this.foamBias + rel * (rel > 0 ? 0.006 : 0.02), 0.89, 0.985);
        this.foamLastRel = rel;
      });
    }
    // grade
    const fu = this.post.finalPass.uniforms;
    const storminess = THREE.MathUtils.clamp((w.coverage - 0.6) / 0.4, 0, 1);
    // night colour loss and the blue (Purkinje) shift come from rod vision in post, per pixel
    fu.uSaturation.value = 1;
    fu.uContrast.value = 1;
    // Chromatic adaptation (von Kries): the eye and a camera white-balance to the illuminant.
    // Under diffuse light (overcast, fog) adaptation is almost complete, so grey looks grey; with a low
    // direct sun it stays partial, so golden hour remains golden. Night: scotopic blue shift instead.
    // Civil twilight still has enough diffuse sky light for colour adaptation.
    // Choosing the moon as the (very weak) direct key must not switch that off
    // and turn grey ships pink. Fade out continuously into the night regime.
    const twilightWB = THREE.MathUtils.smoothstep(sunEl, -.14, -.07);
    if (useSun || twilightWB > 0) {
      const direct = keyCol.clone().multiplyScalar(Math.max(keyDir.y, 0) * sunVis);
      const illum = this.probe.sky.clone().add(direct);
      const directShare = direct.length() / Math.max(illum.length(), 1e-6);
      const degree = THREE.MathUtils.lerp(0.75, 0.45, THREE.MathUtils.smoothstep(directShare, 0.3, 0.8)) * (useSun ? 1 : twilightWB);
      const wb = whiteBalanceGains(illum, degree);
      const k = 1 - Math.exp(-dt / 3);   // adaptation takes a few seconds
      this.wbGain = this.wbGain ? this.wbGain.lerp(wb, k) : wb;
      fu.uTint.value.copy(this.wbGain);
    } else {
      this.wbGain = null;
      fu.uTint.value.set(1, 1, 1);
    }
    // Twilight is continuous: crossing the horizon must not change the exposure key abruptly.
    const daylight=THREE.MathUtils.smoothstep(sunEl,-.18,.08);
    this.post.adaptPass.uniforms.uKey.value = THREE.MathUtils.lerp(.028,THREE.MathUtils.lerp(.17,.12,storminess),daylight);
    // Dark adaptation: the eye gains ~6 decades from daylight to starlight. The ceiling lets a moonlit
    // scene (~1e-2 cd/m2) reach the night key and leaves a moonless sea (~2e-4 cd/m2) very dark but with a
    // readable horizon; an overcast moonless night (~1e-5 cd/m2) stays black.
    const dark = THREE.MathUtils.smoothstep(sunEl, -.2, .05);
    this.post.adaptPass.uniforms.uMaxExp.value = Math.exp(THREE.MathUtils.lerp(Math.log(5e5), Math.log(600), dark)) / K;
    // A polar-night fire scene cannot retain full dark adaptation while looking at bright flames.
    // The logarithmic sky meter alone gives almost black pixels too much weight. Cap camera gain while
    // an above-water fire is visible; this changes exposure, never the historical sun or ambient light.
    // (Every night scene besides: the gain comes down while fire blows out part of the frame - post.js ADAPT_FRAG.)
    this.post.adaptPass.uniforms.uHotGate.value = 1 - dark;
    const fireCap=this.scenario?.fireExposureMax;
    if(fireCap&&env.sunDir.y<-.18&&this.effects?.battle?.enabled&&this.ship.battleFireSites?.some(s=>s.pulse>0))
      this.post.adaptPass.uniforms.uMaxExp.value=Math.min(this.post.adaptPass.uniforms.uMaxExp.value,fireCap/K);
    this.post.adaptPass.uniforms.uMinExp.value = 0.05 / K;
    fu.uCdPerUnit.value = 31650 / K;
    this.inspectionLighting.update();
  }

  // The hulls' image-based light from the cloud panorama, turned into three.js's equirectangular layout (ENV_FRAG)
  buildEnv() {
    const pano = this.clouds.pano;
    if (!this.envEq || this.envEq.width !== pano.width) {
      this.envEq?.dispose();
      this.envEq = makeRT(pano.width, pano.height, { wrap: THREE.RepeatWrapping });
      this.envEq.texture.wrapT = THREE.ClampToEdgeWrapping;
      this.envPass ??= new FSPass(shaderPass(ENV_FRAG, { tPano: { value: null } }));
    }
    const old = this.renderer.getRenderTarget();
    this.envPass.uniforms.tPano.value = pano.texture;
    this.envPass.render(this.renderer, this.envEq);
    this.renderer.setRenderTarget(old);
    this.envRT = this.pmrem.fromEquirectangular(this.envEq.texture, this.envRT);
    this.scene.environment = this.envRT.texture;
  }

  readProbe() {
    if (this.probeBusy) return;
    this.probePass.render(this.renderer, this.probeRT);
    this.probeBusy = true;
    const sampleK=this.clouds.panoK??this.preExposure, epoch=this.lightingEpoch;
    readAsync(this.renderer, this.probeRT, 6, 1, this.probeBuf).then(() => {
      if(epoch!==this.lightingEpoch){this.probeBusy=false;return;}
      const b = this.probeBuf;
      const ok = (i) => Number.isFinite(b[i]) && Number.isFinite(b[i + 1]) && Number.isFinite(b[i + 2]);
      if (ok(0)) this.probe.sky.set(b[0], b[1], b[2]);
      if (ok(4)) this.probe.horizon.set(b[4], b[5], b[6]);
      if (ok(8)) this.probe.sea.set(b[8], b[9], b[10]);
      if (ok(12)) this.probe.zenith.set(b[12], b[13], b[14]);
      if (ok(16)) this.probe.incidentSky.set(b[16],b[17],b[18]);
      if (ok(20)) this.probe.incidentHorizon.set(b[20],b[21],b[22]);
      for(const v of Object.values(this.probe))v.multiplyScalar(this.preExposure/sampleK);
      this.probeBusy = false;
    }).catch(() => { this.probeBusy = false; });
  }

  // keep coordinates small: shift the world when the ship wanders far from the origin
  recenter() {
    if(this.deep)return; // The seabed and its fixed hull share absolute coordinates while surveying.
    const p = this.ship.root.position;
    if (Math.abs(p.x) < 4000 && Math.abs(p.z) < 4000) return;
    const dx = p.x, dz = p.z;
    for(const s of this.fleet){s.root.position.x-=dx;s.root.position.z-=dz;}
    this.oceanOffset.x += dx; this.oceanOffset.y += dz;
    this.camera.position.x -= dx; this.camera.position.z -= dz;
    this.env.windOffset.x += dx; this.env.windOffset.y += dz;
    this.wake.shift(dx, dz);
    this.effects.shift(dx, dz);
    this.ship.crew?.swimmers?.shift?.(dx, dz);
    this.rig.orbit.target.x -= dx; this.rig.orbit.target.z -= dz;
    this.rig.shift(dx, dz);
    this.clouds.resetHistory = true;
  }

  renderReflection() {
    const cam = this.camera, rc = this.reflCam;
    rc.copy(cam, false);
    rc.layers.set(1);
    const n = new THREE.Vector3(0, 1, 0);
    const cp = cam.position;
    rc.position.set(cp.x, -cp.y, cp.z);
    const rot = new THREE.Matrix4().extractRotation(cam.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(cp);
    look.y = -look.y;
    rc.up.set(0, 1, 0).applyMatrix4(rot).reflect(n);
    rc.lookAt(look);
    rc.projectionMatrix.copy(cam.projectionMatrix);
    rc.updateMatrixWorld();
    // Clip what lies below the sea (0.3 m under the mean level) with an oblique near plane on the water
    // (Lengyel) instead of a clipping plane: a clipping plane gives every material a second shader variant,
    // seconds of compiling on the first frame. Only the depth row of the projection changes, so the
    // reflection's texture coordinates (uReflMatrix) are the same.
    {
      const plane = _reflPlane.set(n, 0.3).applyMatrix4(rc.matrixWorldInverse), e = rc.projectionMatrix.elements;
      const c = _reflClip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const q = _reflQ.set((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      c.multiplyScalar(2 / c.dot(q));
      e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    }
    rc.projectionMatrixInverse.copy(rc.projectionMatrix).invert();
    const tm = this.oceanU.uReflMatrix.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    tm.multiply(rc.projectionMatrix).multiply(rc.matrixWorldInverse);
    const r = this.renderer;
    r.setRenderTarget(this.refl);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, false);
    this.sky.visible = false; this.oceanMesh.visible = false;
    // Reflect battle smoke and flame with the hull. Rain/spray remain a camera
    // overlay; render them only in the main view.
    const hiddenFx=[this.effects.smoke.mesh,this.effects.spray.mesh,this.effects.rain,this.effects.bolt];
    const fx=hiddenFx.map(o=>o.visible);hiddenFx.forEach(o=>{o.visible=false;});
    r.render(this.scene, rc);
    this.sky.visible = true; this.oceanMesh.visible = true;hiddenFx.forEach((o,i)=>{o.visible=fx[i];});
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    this.pacing.tick(now);
    if (this.paused) { this.audio.setPaused(true); this.last = now; return; }
    this.audio.setPaused(!!this.deep);
    // Frame cap (60 by default): a 144 Hz laptop panel would otherwise draw 144 frames a second, more than twice
    // the work for no visible gain at sea. The cap is kept as a whole number of the display's refreshes, the one
    // nearest the chosen rate (144 Hz: 60 -> every 2nd refresh, 72 a second): frames shown for 2 and 3 refreshes
    // in turn made the sea and a turning camera judder (pacing.js).
    if (!this.pacing.due(now, this.settings.frameCap)) return;
    const frameMs=now-this.last;
    this.fpsWindowMs=(this.fpsWindowMs??0)+frameMs;this.fpsWindowFrames=(this.fpsWindowFrames??0)+1;
    if(this.fpsWindowMs>=500){this.measuredFps=1000*this.fpsWindowFrames/this.fpsWindowMs;this.measuredFrameMs=this.fpsWindowMs/this.fpsWindowFrames;this.fpsWindowMs=this.fpsWindowFrames=0;}
    let dt = Math.min(frameMs / 1000, 0.1);
    this.last = now;
    if (dt <= 0) dt = 1 / 60;
    if (this.frame === 0) mark('frame0start');
    this.pacing.begin();
    try { this.step(dt); } catch (e) { this.paused = true; showError(e); }
    this.pacing.end();
    // the picture drawn at a lower resolution while the frames do not fit their interval (pacing.js)
    if (this.frame > 120 && this.pacing.adapt(now, dt, this.settings.dynamicResolution !== false)) this.resize();
    if (this.frame <= 3) mark('frame' + this.frame);
  }

  step(dt) {
    const r = this.renderer;
    pollReadbacks();
    this.time += dt;
    this.frame++;
    const U = this.U;
    U.uTime.value = this.time;
    this.oceanU.uTime = U.uTime;

    this.env.update(dt);
    this.game?.update(dt);
    this.updateHelm(dt);

    // ocean simulation
    this.ocean.update(this.time, dt);
    const tx = this.ocean.textures;
    const oU = this.oceanU;
    oU.tDisp0.value = tx.disp[0]; oU.tDisp1.value = tx.disp[1]; oU.tDisp2.value = tx.disp[2];
    oU.tDer0.value = tx.deriv[0]; oU.tDer1.value = tx.deriv[1]; oU.tDer2.value = tx.deriv[2];
    const L = this.ocean.lengths;
    const off = this.oceanOffset;
    oU.uWakeWorldOffset.value.copy(off);
    oU.uOff0.value.set(off.x % L.x, off.y % L.x);
    oU.uOff1.value.set(off.x % L.y, off.y % L.y);
    oU.uOff2.value.set(off.x % L.z, off.y % L.z);
    const su = this.ocean.samplePass.uniforms;
    su.uOff0.value.copy(oU.uOff0.value); su.uOff1.value.copy(oU.uOff1.value); su.uOff2.value.copy(oU.uOff2.value);

    // wave heights for buoyancy and camera
    const pts = this.fleet.flatMap(s=>s.samplePoints());
    const swimmers = this.ship.crew?.swimmers, swimFrom = pts.length;
    if (swimmers) pts.push(...swimmers.samplePoints());
    pts.push(new THREE.Vector2(this.camera.position.x, this.camera.position.z));
    const res = this.ocean.sampleResult;
    const heights = [];
    const sampleCount = pts.length-1;
    for (let i = 0; i < sampleCount; i++) heights.push(res[i * 4]);
    this.ocean.requestSamples(pts);
    const pressure={heave:[],roll:[],pitch:[]};
    for(let i=0;i<sampleCount;i++){pressure.heave.push(res[i*4+1]);pressure.roll.push(res[i*4+2]);pressure.pitch.push(res[i*4+3]);}
    // the final scene played on to the end (sinking.js): the ship's list, trim and depth of the moment
    if(!this.sinking&&this.ship.battleDamage&&this.ship.ready&&this.ship.turrets&&SINKINGS[this.ship.id])this.sinking=new Sinking(this,this.ship,SINKINGS[this.ship.id]);
    if(!this.deep)this.sinking?.update(dt);
    // a man on deck goes into the sea with the others: past 50 degrees the onboard views give way to the overview
    if(this.sinking?.active&&(this.ship.sinkingList??0)>50&&SHOTS.find(x=>x.id===this.settings.camera)?.onboard){this.settings.camera='finalOverview';this.settings.applyAll();}
    // Scharnhorst at 19:40: almost stopped, her screws still turning as she went; still on the seabed
    this.ship.heldShaftRpm=this.deep?(this.scenario?.shaftRpm!=null?0:null):this.scenario?.shaftRpm??null;
    this.updateFleet(dt,this.frame>10?heights:null,this.frame>10?pressure:null);
    swimmers?.update(dt, this.frame > 10 ? heights.slice(swimFrom) : null, this.ship.crew.enabled && !this.deep);
    // (the final scenes: the aircraft hang where they are in the held moment, propellers still; where the ship is
    // still under way - Yamato at 14:20 - the moment is not held and they fly on, circling her)
    this.aircraft?.update(this.layout==='final'&&!this.scenario?.coast?0:dt,this.ship,this.camera);
    this.planeAir?.update(dt,this.ship,this.camera);
    if(this.flying){
      const p=this.planeAir.plan[0];p.turb=THREE.MathUtils.clamp(.25+this.env.wind/14,.25,2.5);
      // straight flight: the aircraft stays over the origin, the sea and the clouds move past it
      if(p.straight){const v=this.planeAir.velocity;this.oceanOffset.x+=v.x*dt;this.oceanOffset.y+=v.z*dt;this.env.windOffset.x+=v.x*dt;this.env.windOffset.y+=v.z*dt;}
      this.effects.smokeAmount=0;
    }
    this.rig.waterHeight = Number.isFinite(res[sampleCount * 4])?res[sampleCount * 4]:0;
    // Sea state as measured in the simulation at the camera's spot on the sea: Hs = 4 sigma of the surface
    // elevation over ~2 minutes (shown on the HUD next to the Beaufort force)
    {
      // exponential moving averages started from zero, corrected for that start (as in Adam)
      const wh = this.rig.waterHeight, ka = 1 - Math.exp(-dt / 120), st = this.seaStats ??= { m: 0, m2: 0, t: 0 };
      st.m += (wh - st.m) * ka; st.m2 += (wh * wh - st.m2) * ka; st.t += dt;
      const corr = 1 - Math.exp(-st.t / 120), mean = st.m / corr;
      this.seaHs = st.t > 30 ? 4 * Math.sqrt(Math.max(st.m2 / corr - mean * mean, 0)) : null;
    }
    this.recenter();

    // camera
    this.rig.update(dt, this.ship, this.time);
    // "zoom as if closer" (settings): the air's path divided by the magnification (the free flight's lens included)
    { const r = this.rig, z = r.zoom * (r.flyMode ? Math.tan(25 * Math.PI / 180) / Math.tan(Math.max(.5, r.freeFov) * Math.PI / 360) : 1);
      this.U.uHazeScale.value = this.settings.clearZoom ? 1 / Math.max(1, z) : 1; }
    this.effects.jolt?.(this.camera);
    if (this.rig.cut) { this.clouds.resetHistory = true; this.effects.onCut?.(); this.pacing?.quiet(performance.now(), 3000); }
    this.post.finalPass.uniforms.uFade.value = this.rig.fade;
    this.post.finalPass.uniforms.uLetterbox.value = this.settings.letterbox && !this.game ? 0.06 : 0;

    // ship-relative uniforms for the ocean
    const sm = new THREE.Matrix4().makeRotationY(this.ship.heading).setPosition(this.ship.root.position.x, 0, this.ship.root.position.z);
    oU.uShipInv.value.copy(sm).invert();
    oU.uShipSpeed.value = this.ship.speed;
    oU.uShipMask.value=this.ship.battleDamage||this.flying?0:1;
    // (the flooded recesses behind the holes are left out of the sea only while the hull stands in it as at rest)
    const cavities=(this.ship.sinkingList??0)>35?[]:this.ship.battleCavities??[];oU.uCavityCount.value=cavities.length;
    if(cavities.length){oU.uCavityInv.value.copy(this.ship.damageWorldInverse.value);cavities.forEach(([c,n,t],i)=>{oU.uCavity.value[i].copy(c);oU.uCavityN.value[i].copy(n);oU.uCavityT.value[i].copy(t);});}
    oU.uShipFwd.value.set(Math.sin(this.ship.heading), Math.cos(this.ship.heading));
    const escorts=this.fleet.slice(1,10);
    oU.uEscCount.value=escorts.length;
    escorts.forEach((e,i)=>{oU.uEscPose.value[i].set(e.root.position.x,e.root.position.z,Math.sin(e.heading),Math.cos(e.heading));oU.uEscHull.value[i].set(e.zMin,e.zMax,e.speed,e.hullAtlasV);});
    oU.uHullV0.value=this.ship.hullAtlasV;
    // A frozen post-attack scene: no continuously regenerated torpedo wake without
    // an approaching weapon and a timed impact. The sinking has its own timeline: Dorsetshire's last torpedo
    // running in from 10:33:40 and striking at 10:36 (sinking.js).
    oU.uTorpCount.value=(!this.deep&&this.sinking?.torpedoTrack(oU))||0;
    // The sea's grid (0.35 m at the camera, 45 km out) is spread wider as the camera climbs: from a few
    // kilometres up the horizon is 200-300 km away, and past the grid's edge the sky shader's plain sea showed as a
    // square. Same number of vertices: low down nothing changes.
    { const k = THREE.MathUtils.clamp(Math.max(0, this.camera.position.y) / 400, 1, 40); oU.uS0.value = .35 * k; oU.uMaxR.value = 45000 * k; }
    const s0 = oU.uS0.value * 2;
    oU.uGridOrigin.value.set(Math.floor(this.camera.position.x / s0) * s0, Math.floor(this.camera.position.z / s0) * s0);

    this.starshell?.update(dt);
    this.updateLighting(dt);
    for(const s of this.fleet)s.lights.update(this.env,this.camera,this.scenario,this.preExposure);
    this.atmo.update(this.env.sunDir, this.env.moonDir, this.env.cur.haze);

    // wake & particles
    // Bismarck after the Denmark Strait: fuel oil from the holed forward compartments XX-XXI
    const leak = this.scenario?.oilSlick && ['bismarck', 'taiho', 'scharnhorst'].includes(this.ship.id) ? 1 : 0;
    // Bismarck and Yamato in their last minutes: survivors of both swam in thick fuel oil
    const seep = !!this.ship.battleDamage, slick = seep ? 1 : leak;
    if (slick !== this.wake.oilLeak || seep !== !!this.wake.oilSeep) this.wake.setOil(slick, undefined, seep);
    this.wake.update(dt, this.ship, this.env, this.oceanOffset,this.fleet.slice(1));
    oU.tWake.value = this.wake.texture;

    this.effects.update(dt);
    this.smokeShadow.update([this.effects.battle?.smoke, this.effects.smoke], this.ship.root.position, this.env.sunDir);
    if(!this.deep||this.deep.surfaceLive)this.audio.update(dt, this);

    // clouds
    this.clouds.renderShadow(this.camera.position);
    this.smokeShadow.stampClouds(this.clouds);
    U.uCloudShadowRect.value.copy(this.clouds.shadowRect);
    // (a key light below the deck - star shell - is not shaded by it: the map is moved out of reach)
    if (this.keyBelowClouds) U.uCloudShadowRect.value.set(1e9, 1e9, 1, 1);
    if (this.frame % 2 === 0 || this.frame < 5 || this.lightSettle>0 || Math.abs(Math.log(this.preExposure/(this.clouds.panoK??1)))>.01) this.clouds.renderPano();
    this.clouds.render(this.camera);
    this.skyU.tClouds.value = this.clouds.output;
    this.stars.update();
    const vp = new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.skyU.uInvViewProj.value.copy(vp).invert();
    if (this.frame % 12 === 0 || this.frame < 4 || this.lightSettle>0) this.readProbe();

    // ship IBL from the sky/cloud panorama
    this.envTimer -= dt;
    if (this.envTimer <= 0 || this.frame < 4 || this.lightSettle>0) {
      this.envTimer = 1.0;
      this.buildEnv();
      this.iblK=this.clouds.panoK;
    }
    this.scene.environmentIntensity=this.preExposure/(this.iblK??this.preExposure);

    // the men drawn by the model their size on the screen needs (crew-lod.js), once the camera has moved
    crewLod.update(this.scene,this.camera,this.hdr.height,this.time);

    // reflection of the ship
    // the bottom (wreck.js): lamps or survey light instead of the sky; no sea surface (or none wanted)
    if(!this.abyss&&WRECKS[this.ship.id]&&this.ship.battleDamage)this.abyss=new Abyss(this);
    this.abyss?.update(dt);
    const q = QUALITY[this.settings.quality];
    const seeSurface=!this.deep||this.camera.position.y>-180;
    if (q.reflection&&!this.deep&&seeSurface&&this.camera.position.y>0&&!this.waterOff) { this.renderReflection(); oU.uReflOn.value = 1; } else oU.uReflOn.value = 0;
    this.oceanMesh.visible=(!!this.deep||seeSurface)&&!this.waterOff;this.sky.visible=seeSurface&&(!this.deep||(!this.waterOff&&this.camera.position.y>this.rig.waterHeight));

    // main pass
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.hdr);
    r.setClearColor(this.deep?0x080d14:0x000000, 1);
    r.clear(true, true, false);
    this.effects.beginOverlay();
    try { r.render(this.scene, this.camera); }
    finally { this.effects.restoreOverlay(); }
    this.effects.renderOverlay(this.hdr);
    // seen from inside or above the cloud layer: the deck between the eye and the sea (clouds.js)
    if (!this.deep) this.clouds.renderOver(this.hdr, this.camera);

    // post
    this.post.render(this.underwater.render(this), dt, this.time);
    // the HUD text changes slowly: four times a second is enough (each update re-lays the DOM)
    if ((this.hudClock = (this.hudClock ?? 0) + dt) > .25) { this.hudClock = 0; this.game?.updateHud(); this.sinkingCaption(); }
  }

  // the scene's caption follows the clock while the sinking plays
  sinkingCaption(){
    const k=this.sinking,cap=document.getElementById('caption');
    if(!cap||cap.classList.contains('hidden'))return;
    if(this.deep){
      const a=this.deep,plan=WRECKS[this.ship.id],year=plan.years?.[a.state]??'';
      cap.innerHTML=`<div class="cap-1">${plan.title??''} · ${year}</div><div class="cap-2">Участок 2 × 2 км · глубина ${plan.depth} м · камера: ${Math.max(0,-this.camera.position.y).toFixed(0)} м · ${this.waterOff?'вода скрыта · свет для осмотра':this.inspectionLight?'вода включена · условный свет':'вода включена · прожекторы в глубине'} · рельеф и места обломков приблизительны</div>`;return;
    }
    if(!k)return;
    if(!k.active){
      const c=this.scenario?.caption;if(c)cap.innerHTML=`<div class="cap-1">${c[0]}</div><div class="cap-2">${c[1]}${this.inspectionLight?' · УСЛОВНЫЙ СВЕТ ДЛЯ ОСМОТРА':''}</div>`;
      return;
    }
    const text=`<div class="cap-1">${k.plan.date??''} · ${k.clock()}</div><div class="cap-2">${k.phase()}${this.inspectionLight?' · УСЛОВНЫЙ СВЕТ ДЛЯ ОСМОТРА':''}</div>`;
    if(cap.innerHTML!==text)cap.innerHTML=text;
  }

  updateFleet(dt,heights=null,pressure=null){
    // Earth curvature with standard refraction (R/(1-0.13) = 7320 km), as in the ocean shader: a ship 15 km
    // from the camera sits 15 m below the camera's level plane, its hull behind the horizon from low down
    const c=this.camera.position;
    for(const s of this.fleet){const dx=s.root.position.x-c.x,dz=s.root.position.z-c.z;s.curveDrop=(dx*dx+dz*dz)/(2*7320000);}
    const previous=this.ship.root.position.clone();
    let sampleOffset=0;
    const move=s=>{const end=sampleOffset+s.waterplane.length;
      s.updateMotion(dt,heights?.slice(sampleOffset,end),this.env,pressure?{heave:pressure.heave.slice(sampleOffset,end),roll:pressure.roll.slice(sampleOffset,end),pitch:pressure.pitch.slice(sampleOffset,end)}:null);sampleOffset=end;};
    move(this.ship);
    const translation=this.ship.root.position.clone().sub(previous);
    this.fleet.slice(1).forEach((s,i)=>{
      if(s.finalStation){
        if(s.tableauFrozen){
          // Consume the matching wave samples without advancing this ship's pose.
          // The surrounding action is a held instant, including heave and roll.
          // (still lowered by the Earth's curvature as the camera moves: Akagi 28 km off Kaga is hull down)
          sampleOffset+=s.waterplane.length;s.root.position.y=s.frozenY-(s.curveDrop??0);s.root.updateMatrixWorld(true);return;
        }
        // A ship steaming in a held moment (`live`: Hood and Prince of Wales at 05:45 on 24 May) keeps her bearing
        // and range from the focus ship while she steams on her own course and speed (her bow wave, wake and
        // smoke): the scene holds 05:45 as its clock does, the two forces never close and never fight.
        if(s.finalStation.live&&!this.scenario?.coast){
          move(s);const st=s.finalStation,b=THREE.MathUtils.degToRad(st.bearing),f=this.ship.root.position;
          s.root.position.x=f.x+Math.sin(b)*st.range;s.root.position.z=f.z-Math.cos(b)*st.range;s.root.updateMatrixWorld(true);
          return;
        }
        // a ship of the final scenes keeps her own course and speed; one steaming away is put back on her
        // place while the screen is dark between two shots (or, with no cuts, after four times as long)
        move(s);s.stationTime+=dt;
        const hold=s.finalStation.hold;
        if(hold&&s.stationTime>hold&&(this.rig.fade>.97||s.stationTime>4*hold))this.placeOnStation(s);
        return;
      }
      const position=s.root.position.clone();
      // Parallel turns preserve world offsets rather than rotating a 3 km screen.
      // the escort turns with the flagship: same yaw rate, so it heels and shows its rudder in the turn
      s.heading=this.ship.heading;s.speed=s.targetSpeed=this.ship.speed;s.yawRate=s.steeringYaw=this.ship.yawRate;
      move(s);
      s.root.position.x=position.x+translation.x;s.root.position.z=position.z+translation.z;
      s.velocity.copy(this.ship.velocity);s.root.updateMatrixWorld(true);
    });
  }

  // A ship of the final scenes on her place: true bearing and range from the sinking ship (north is -Z, east +X;
  // heading = 180 deg - course). One standing by turns round her at the rate that keeps the range.
  placeOnStation(other){
    const st=other.finalStation,f=this.ship.root.position,b=THREE.MathUtils.degToRad(st.bearing);
    const course=st.circle?st.bearing-90*st.circle:st.course;
    other.root.position.set(f.x+Math.sin(b)*st.range,0,f.z-Math.cos(b)*st.range);
    other.heading=Math.PI-THREE.MathUtils.degToRad(course);
    // The final scenes hold one moment: the ships about the sinking one stay where they were, on the heading of
    // their course or circle, and only rise and roll with the sea (their way through the water is not shown).
    // Where the sinking ship is herself still under way (Yamato, env.js coast) nothing is held: the destroyers
    // steam on at their speeds, those standing by circling her at their range (+1 turning to port).
    const live=!!this.scenario?.coast||!!st.live,v=live?(st.speed??0)*KNOT:0;
    other.speed=other.targetSpeed=v;
    other.steeringYaw=live&&st.circle?st.circle*v/st.range:0;other.yawRate=other.steeringYaw;other.rudder=0;
    other.damageList=-THREE.MathUtils.degToRad(st.list??0);other.damageImmersion=st.immersion??0;
    other.stationTime=0;other.root.updateMatrixWorld(true);
  }

  // Another ship ('ship:<fleet index>') or aircraft ('air:<index>') of the scene, for the chart and the camera:
  // its name, its position and heading (frame), and a man's eye there looking at the focus ship (eye).
  vesselTarget(id) {
    this._vantageAt ??= new THREE.Vector3();
    const [kind, n] = String(id ?? '').split(':'), i = +n;
    if (kind === 'ship') {
      const s = this.fleet[i]; if (!s || s === this.ship || !s.root.visible) return null;
      return { id, kind, name: s.callsign ?? s.definition.name, object: s,
        frame: () => ({ x: s.root.position.x, y: s.root.position.y, z: s.root.position.z, heading: s.heading }),
        eye: (out) => out.set(...vantage(s, this._vantageAt.copy(this.ship.root.position).setY(6))).applyMatrix4(s.root.matrixWorld) };
    }
    if (kind === 'air') {
      const a = this.aircraft?.planes[i]; if (!a?.frame || !this.aircraft.group.visible) return null;
      const label = { tbf1c: 'Avenger', sb2c4: 'Helldiver', f6f5: 'Hellcat', f4u1d: 'Corsair', swordfish1: 'Swordfish' }[a.plan.type] ?? a.plan.type;
      // a little above and behind the aircraft, off to one side of the line to the ship: the aircraft in a corner
      // of the view, the ship clear of it
      return { id, kind, name: `${label} ${i + 1}`, object: a,
        frame: () => a.frame,
        eye: (out) => {
          const p = a.node.getWorldPosition(out), sp = this.ship.root.position, dx = p.x - sp.x, dz = p.z - sp.z, d = Math.hypot(dx, dz) || 1;
          return p.set(p.x + dx / d * 14 - dz / d * 9, p.y + 5, p.z + dz / d * 14 + dx / d * 9);
        } };
    }
    return null;
  }

  // Whether the focus ship can be watched from there. King George V and Rodney (9-10 km off at 10:36, steaming
  // away) and Norfolk (7 km) saw no more of Bismarck than a low smudge under her smoke, often lost in the rain:
  // no view is offered from a ship more than 6 km off. Aircraft circle close enough.
  seenFrom(t) {
    // (the ships on the horizon of 24 and 27 May: their bridges see her at 23-27 km, as they did, in 7x glasses)
    return t.kind !== 'ship' || t.object.root.position.distanceTo(this.ship.root.position) < (t.object.finalStation?.live ? 30000 : 6000);
  }

  // Per-ship paint overrides are independent of the scene's damage and lighting.
  applySkin(choice, scenario) {
    const pending=[];
    for(const s of this.fleet){
      const entry=resolveSkin(this.skinList??[],s.id,s===this.ship?choice:this.settings.skinChoice(s.id),scenario);
      if(s===this.ship)this.skinId=entry?.id??null;
      if(entry)pending.push(s.setSkin(entry));
    }
    this.skinReady=Promise.all(pending);
    // Draminski (2018): the bower anchors had been jettisoned before the last battle
    for (const s of this.fleet) if (s.bowAnchors) s.bowAnchors.visible = !['may26', 'may27', 'bismarckLast'].includes(scenario);
  }

  // Switch between the free mode and a historical scenario (fixed course, place and time).
  arrangeComparison() {
    if(this.layout!=='compare'||this.scenario)return;
    const ordered=comparisonOrder(this.settings).map(id=>this.fleet.find(s=>s.id===id)).filter(Boolean);
    if(!ordered.length)return;
    const key=ordered.map(s=>`${s.id}:${comparisonGap(this.settings,s.id)}`).join('/');
    if(this.comparisonArrangement===key)return;
    this.comparisonArrangement=key;
    let z=0;ordered[0].columnZ=z;
    for(let i=1;i<ordered.length;i++){
      const previous=ordered[i-1],current=ordered[i];
      z+=previous.zMin-current.zMax-comparisonGap(this.settings,current.id);current.columnZ=z;
    }
    const focus=this.ship;
    for(const member of ordered){
      member.comparisonOffset={x:0,z:member.columnZ-focus.columnZ};
      if(member===focus)continue;
      const offset=member.comparisonOffset.z;
      member.root.position.x=focus.root.position.x+Math.sin(focus.heading)*offset;
      member.root.position.z=focus.root.position.z+Math.cos(focus.heading)*offset;
      member.root.updateMatrixWorld(true);
    }
    this.wake.clear();
    if(this.rig.fixedShot==='formation')this.rig.cut=true;
  }

  setScenario(sc) {
    this.scenario = sc;
    this.starshell?.dispose();
    this.starshell = sc?.starshell ? new Starshell(this, sc.starshell) : null;
    this.scenarioElapsed = 0;
    const s = this.ship;
    if (sc) {
      s.heading = sc.heading;
      s.speed = s.targetSpeed = sc.speedKnots * KNOT;
      // guns as they were: trained fore and aft, no laying from the gun tool
      for (const sh of this.fleet) if(!sh.battleDamage)for (const m of sh.turrets?.mounts ?? []) sh.turrets.park(m);
    }
    this.comparisonArrangement=null;
    this.arrangeComparison();
    for(const other of this.fleet.slice(1)) {
      if(other.finalStation){this.placeOnStation(other);if(!sc?.coast&&!other.finalStation.live)freezeCompanion(other,this.env);trainSnapshotTorpedoes(other,s);continue;}
      other.heading=s.heading;other.speed=other.targetSpeed=s.speed;
      if(this.layout==='compare'){
        const z=other.comparisonOffset?.z??0;
        other.root.position.set(s.root.position.x+Math.sin(s.heading)*z,0,s.root.position.z+Math.cos(s.heading)*z);
        continue;
      }
      if(other.station) {
        // ring station: bearing clockwise from the bow; +X is port in the ship frame
        const {bearing,radius}=other.station, lx=-Math.sin(bearing)*radius, lz=Math.cos(bearing)*radius;
        other.root.position.set(s.root.position.x+Math.cos(s.heading)*lx+Math.sin(s.heading)*lz,0,s.root.position.z-Math.sin(s.heading)*lx+Math.cos(s.heading)*lz);
        continue;
      }
      const offset=(s.id==='bismarck'?1:-1)*(sc?.formationSpacing??800);
      other.root.position.set(s.root.position.x+Math.sin(s.heading)*offset,0,s.root.position.z+Math.cos(s.heading)*offset);
    }
    s.yawRate = 0; s.rudder = 0;
    s.steeringYaw = null;
    s.damageList = sc ? -THREE.MathUtils.degToRad(sc.listDegrees) : 0; // lower +X (port)
    s.damageTrim = sc ? Math.atan(sc.trimMetres / s.length) : 0;
    s.damageImmersion=sc?.immersionMetres??0;
    this.wake.clear();
    this.effects.smoke.list = [];
    this.effects.spray.list = [];
    this.clouds.resetHistory = true;
    if (this.frame > 3) this.rig.shotTime = 0;   // fade in on the new scene
    this.rig.snapCourse = true;
  }

  // Heading: in a fixed/auto shot, turn the ship so the key light falls on the side the camera sees.
  updateHelm(dt) {
    const s = this.ship, rig = this.rig;
    if (this.flying) { s.speed = s.targetSpeed = 0; s.rudder = 0; s.steeringYaw = 0; return; }
    // a historical scene is a reconstruction: the ship keeps its recorded course and speed, no helm
    const movement = this.scenario ? 'historical' : this.settings.movement;
    s.steeringYaw = null;
    // engine telegraph and helm (controls.js): the ordered speed, and either a rudder order or a course that
    // the helmsman holds with moderate rudder. Works in the historical scenes too, which then leave the
    // recorded track while keeping their place, time and weather.
    if (movement === 'manual') {
      const h = this.helm;
      s.targetSpeed = h.speedKn * KNOT;
      if (this.scenario) this.scenarioElapsed += dt;
      if (h.course !== null) {
        const target = Math.PI - THREE.MathUtils.degToRad(h.course);
        const error = Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading));
        s.rudder = THREE.MathUtils.clamp(error * 4 - s.yawRate * 40, -h.courseRudder, h.courseRudder);
        h.rudder = s.rudder * (s.definition.rudderMax ?? 35);
      } else s.rudder = THREE.MathUtils.clamp(h.rudder / (s.definition.rudderMax ?? 35), -1, 1);
      return;
    }
    s.targetSpeed = Math.min(this.settings.shipSpeed,s.definition.maxSpeed) * KNOT;
    if (this.scenario) {
      this.scenarioElapsed += dt;
      s.targetSpeed = this.scenario.speedKnots * KNOT;
      if(this.scenario.motion==='disabled'){
        const c=this.scenario.coast,k=this.sinking;
        if(c){
          // Still under way, turning to port with the auxiliary rudder jammed hard over (env.js, yamatoLast). The
          // held moment keeps her way; once the capsize plays it dies as she lies over: v0 (1 - (list-20)/90)^1.5,
          // ~5 kn at 40 deg, ~2 kn at 70 deg, nothing past 110 deg. Radius 600 m: she circles within 1.2 km of where
          // the scene began, so the destroyers and aircraft held about her keep their bearings and ranges.
          const list=k?.started?k.list(k.t):c.listDegrees;
          const way=Math.pow(THREE.MathUtils.clamp((110-list)/(110-c.listDegrees),0,1),1.5);
          s.speed=s.targetSpeed=c.speedKnots*KNOT*way;s.steeringYaw=s.speed/c.radius;s.rudder=0;return;
        }
        s.speed=0;s.targetSpeed=0;s.steeringYaw=0;s.rudder=0;return;
      }
      if(this.scenario.motion==='circle'){
        // rudders jammed (env.js may26): a steady turn of the scene's radius, the rudder blades held over
        const c=this.scenario.circle;
        s.steeringYaw=c.turn*s.speed/c.radius;s.rudder=c.turn*c.rudderDeg/(s.definition.rudderMax??35);return;
      }
      if (movement === 'port' || movement === 'starboard') {
        // A user-selected model of circulation, not a claimed historical track or measured radius.
        s.steeringYaw = (movement === 'port' ? 1 : -1) * s.speed / 650;
      } else if (movement === 'straight') s.steeringYaw = 0;
      else if(this.scenario.motion==='straight') s.steeringYaw=0;
      else if(this.scenario.motion==='zigzag') {
        const cycle=ZIGZAG_PLAN.reduce((a,[,d])=>a+d,0);
        let t=this.scenarioElapsed%cycle,offset=0;
        for(const [o,d] of ZIGZAG_PLAN){if(t<d){offset=o;break;}t-=d;}
        // heading = 180° - course: a course offset to starboard lowers the heading
        const target=this.scenario.heading-THREE.MathUtils.degToRad(offset);
        const error=Math.atan2(Math.sin(target-s.heading),Math.cos(target-s.heading));
        // helm: about 16° of rudder for the turn, eased off as the new course is reached
        s.rudder=THREE.MathUtils.clamp(error*4-s.yawRate*40,-.45,.45);
        this.zigzagLeg=offset;
        return;
      }
      else {
        // Illustrative irregular yaw under impaired steering, centred on the last reported aspect.
        const t = this.scenarioElapsed;
        const target = this.scenario.heading + (this.scenario.motion==='zigzag'?.20:.12) * Math.sin(t / 85) + .055 * Math.sin(t / 37);
        const error = Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading));
        s.steeringYaw = THREE.MathUtils.clamp(error / 28, -0.004, 0.004);
      }
      s.rudder = this.scenario.motion==='damaged'?.34:0;
      return;
    }
    if (movement === 'port' || movement === 'starboard') {
      s.steeringYaw = (movement === 'port' ? 1 : -1) * s.speed / 650;
      s.rudder = movement === 'port' ? 0.8 : -0.8;
      return;
    }
    let target = null;
    const shot = rig.mode === 'director' ? rig.shot : null;
    if (this.sunLighting && shot && shot.light !== undefined) {
      const loc = shot.fit ? [shot.side * 300, 0]
        : shot.orbit ? [Math.sin((shot.orbit.a0 + shot.orbit.a1) / 2), Math.cos((shot.orbit.a0 + shot.orbit.a1) / 2)]
          : [shot.from[0], shot.from[2]];
      const kd = this.keyIsSun === false ? this.env.moonDir : this.env.sunDir;
      const az = Math.atan2(kd.x, kd.z);
      target = az + shot.light - Math.atan2(loc[0], loc[1]);
    }
    if (target === null) {
      // hold course
      s.rudder += THREE.MathUtils.clamp(-s.rudder, -0.3 * dt, 0.3 * dt);
      return;
    }
    let diff = Math.atan2(Math.sin(target - s.heading), Math.cos(target - s.heading));
    if (Math.abs(diff) > 0.5 || this.frame < 3 || rig.cut) {
      // big change: re-orient instantly behind a short fade and restart the wake
      s.heading = target;
      s.yawRate = 0;
      rig.snapCourse = true;
      this.wake.clear();
      this.effects.smoke.list = [];
      this.effects.spray.list = [];
      if (this.frame > 3 && !rig.cut) rig.shotTime = 0;
      diff = 0;
    }
    s.rudder = THREE.MathUtils.clamp(diff * 6 - s.yawRate * 60, -0.6, 0.6);
  }
}

const app = new App();
window.app = app;
app.init().catch(showError);
