// Bismarck: model loading, War Thunder material setup, turrets, flag, buoyancy-driven motion.
import * as THREE from 'three';
import { SMOKE_SHADOW_GLSL } from './smoke-shadow.js';
import { copyMaterial } from './material-copy.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKY_LOOKUP_GLSL } from './atmosphere.js';
import { VESSELS } from './vessels.js';
import { waterplaneProperties, waterplaneSamples, waveEquilibrium, dampedResponse } from './hydrostatics.js';
import { shaftFrame } from './propellers.js';
import { repairNormals } from './geometry-compact.js';
import { Crew } from './crew.js';
import { ShipLights } from './lights.js';
import { Turrets } from './turrets.js';
import { ShipField } from './shipfield.js';
import { applyBattleDamage } from './battle-damage.js';
import { cacheGet, cachePut } from './damage-cache.js';
import { detachBowAnchors } from './detach-parts.js';
import { placeHangarAircraft } from './hangar-aircraft.js';

const KNOT = 0.514444;

// Shared between ships built from the same model (a Kagero-class GLB serves four Ten-Go destroyers).
const MODEL_CACHE = new Map();     // url -> Promise<{scene, json}>
const TEXTURE_CACHE = new Map();   // url:colour -> {texture, ready}
const MATERIAL_CACHE = new Map();  // base|material -> MeshStandardMaterial
// a loaded texture redrawn at most `size` pixels on its longer side, before it is first uploaded
export function shrinkTexture(t, size) {
  const img = t.image, w = img?.width ?? 0, h = img?.height ?? 0;
  if (!w || !h || Math.max(w, h) <= size) return;
  const k = size / Math.max(w, h), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  img.close?.();
  t.image = c; t.needsUpdate = true;
}
// load timeline (window.loadMarks): where the seconds of the loading screen go
export const mark = (name) => (globalThis.loadMarks ??= []).push([name, Math.round(performance.now())]);
const isProp = (n) => /propeller|^PROP_/i.test(n), isRudder = (n) => /rudder|^RUDDER_/i.test(n), isFlagNode = (n) => /flag(?:_|$)/i.test(n);

// Put the origin of every propeller (shaft centre) and rudder (stock, ~30% chord aft of the leading edge)
// on its own rotation axis, and for escorts merge the static parts per material to keep draw calls low.
function prepareTemplate(scene, merge) {
  repairNormals(scene);
  scene.updateMatrixWorld(true);
  const moving = [];
  scene.traverse((o) => { if (o.isMesh && (isProp(o.name) || isRudder(o.name))) moving.push(o); });
  for (const o of moving) {
    const g = o.geometry = o.geometry.clone();
    g.computeBoundingBox();
    const b = g.boundingBox, frame=isProp(o.name)?shaftFrame(g):null, c = frame?.centre??b.getCenter(new THREE.Vector3());
    if(frame){o.userData.shaftAxis=frame.axis.toArray();o.userData.hubFit=frame.fitted;}
    if (isRudder(o.name)) c.z = b.max.z - 0.3 * (b.max.z - b.min.z);
    if (c.lengthSq() > 1e-4) { g.translate(-c.x, -c.y, -c.z); o.position.add(c.clone().multiply(o.scale).applyQuaternion(o.quaternion)); }
  }
  if (!merge) return;
  const groups = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || isProp(o.name) || isRudder(o.name) || isFlagNode(o.name)) return;
    const k = o.material.name;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  });
  for (const [name, list] of groups) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if(o.matrixWorld.determinant()<0){
        if(g.index){const a=g.index.array;for(let i=0;i<a.length;i+=3)[a[i+1],a[i+2]]=[a[i+2],a[i+1]];}
        else for(const attr of Object.values(g.attributes)){const a=attr.array,n=attr.itemSize;for(let i=0;i<attr.count;i+=3)for(let k=0;k<n;k++)[a[(i+1)*n+k],a[(i+2)*n+k]]=[a[(i+2)*n+k],a[(i+1)*n+k]];}
      }
      for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material);
    m.name = 'merged:' + name;
    for (const o of list) o.removeFromParent();
    scene.add(m);
  }
}

function loadTemplate(url, merge, onProgress) {
  if (!MODEL_CACHE.has(url)) {
    MODEL_CACHE.set(url, new Promise((res, rej) => new GLTFLoader().load(url, (gltf) => {
      prepareTemplate(gltf.scene, merge);
      res(gltf.scene);
    }, (e) => { if (e.total) onProgress?.(e.loaded / e.total); }, rej)));
  }
  return MODEL_CACHE.get(url);
}

export function patchMaterial(mat, shared) {
  mat.onBeforeCompile = (sh) => {
    for (const k of Object.keys(shared)) sh.uniforms[k] = shared[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShipWorld; varying vec3 vShipLocal;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 shipVertex=vec4(transformed,1.0);
#ifdef USE_INSTANCING
shipVertex=instanceMatrix*shipVertex;
#endif
vShipWorld = (modelMatrix * shipVertex).xyz;vShipLocal=transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vShipWorld;varying vec3 vShipLocal;
${SKY_LOOKUP_GLSL}
uniform sampler2D tCloudShadow;
uniform vec4 uCloudShadowRect;
uniform float uLightning;
uniform float uWetness;
${SMOKE_SHADOW_GLSL}
float cloudShadowAt(vec3 p) {
  vec2 cuv = (p.xz - uCloudShadowRect.xy) / uCloudShadowRect.zw;
  // (and the shade of the smoke plumes over her, smoke-shadow.js)
  return ((cuv.x > 0.0 && cuv.x < 1.0 && cuv.y > 0.0 && cuv.y < 1.0) ? texture2D(tCloudShadow, cuv).r : 1.0) * smokeShadowAt(p);
}`)
      .replace('#include <roughnessmap_fragment>', `
float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
  vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
  roughnessFactor = clamp(0.92 - texelRoughness.r * 2.4, 0.3, 0.95);
#endif
float wetZone = (1.0 - smoothstep(0.3, 2.5, vShipWorld.y)) * step(-2.0, vShipWorld.y);
float wet = clamp(wetZone * 0.6 + uWetness, 0.0, 1.0);
roughnessFactor = mix(roughnessFactor, 0.25, wet * 0.7);
diffuseColor.rgb *= mix(1.0, 0.8, wet);`)
      // (the chunk is expanded here: at onBeforeCompile the shader still holds its #include line, and a replace of
      // the light loop's own text found nothing - the hulls never took the cloud shadow, nor the smoke's)
      // The diffuse light of the clouds comes from the environment map (the cloud panorama, main.js buildEnv): once
      // it was read the right way up, a hull under a closed deck is lit by the overcast as in the photographs.
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= cloudShadowAt(vShipWorld);'))
      .replace('#include <fog_fragment>', `
gl_FragColor.rgb += diffuseColor.rgb * uLightning * vec3(0.5, 0.55, 0.7) * 0.6;
${mat.userData.darkBack ? 'if (!gl_FrontFacing) gl_FragColor.rgb = gl_FragColor.rgb * .06 + vec3(.004, .0035, .003);' : ''}
gl_FragColor.rgb = aerialPerspective(gl_FragColor.rgb, vShipWorld, cameraPosition);`);
  };
  mat.customProgramCacheKey = () => 'bismarck-ship-cs6' + (mat.userData.darkBack ? '-db' : '');
  if(mat.userData.cabinGlass){
    const base=mat.onBeforeCompile;
    mat.onBeforeCompile=sh=>{
      base(sh);sh.uniforms.uCabinLevel=mat.userData.cabinLevel;sh.uniforms.uCabinAll=mat.userData.cabinAll;
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCabinLevel;uniform float uCabinAll;uniform float uTime;')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
vec3 room=floor(vShipLocal/vec3(6.5,2.5,6.0));
float roomSeed=fract(sin(dot(room,vec3(12.9898,78.233,37.719)))*43758.5453);
float phase=uTime/260.0+roomSeed*19.0;
float a=fract(sin(floor(phase)*31.13+roomSeed*73.7)*43758.5453);
float b=fract(sin((floor(phase)+1.0)*31.13+roomSeed*73.7)*43758.5453);
float lit=mix(step(.38,a),step(.38,b),smoothstep(.0,.035,fract(phase)));
lit=mix(lit,1.0,uCabinAll);
totalEmissiveRadiance+=vec3(1.0,.57,.23)*uCabinLevel*lit*(.85+.15*roomSeed);`);
    };
    mat.customProgramCacheKey=()=> 'naval-cabin-glass-v2';
  }
}

export class Ship {
  // textureSize: ships seen only from kilometres away (the final scenes' escorts) get their colour and alpha
  // maps reduced to this size and no normal, AO or roughness maps: some 60 MB of video memory instead of ~650 MB
  constructor(shared, id = 'bismarck', {lightweight=false,battleDamage=null,surfaceDamage=null,battlePose=null,textureSize=0}={}) {
    this.id = id; this.textureSize = textureSize; this.definition = lightweight?{...VESSELS[id],noCrew:true,escort:true}:battleDamage?{...VESSELS[id],noCrew:true}:VESSELS[id];
    this.battleDamage=battleDamage;
    this.surfaceDamage=surfaceDamage;
    this.battlePose=battlePose;   // the final scenes' steady list and trim (env.js SCENARIOS), for the men standing upright
    this.lightweight=lightweight;
    this.shared = shared;
    this.root = new THREE.Group();       // world transform (position, heading, motion)
    this.root.name = 'ShipRoot';
    this.heading = 0;                    // radians, 0 = +Z (bow direction)
    this.speed = 0;                      // m/s
    this.targetSpeed = 10 * KNOT;
    this.rudder = 0;                     // -1..1
    this.yawRate = 0;
    this.heave = 0; this.heaveV = 0;
    this.pitch = 0; this.pitchV = 0;
    this.roll = 0; this.rollV = 0;
    this.flagMat = null;
    this.flagWind = { value:10 };
    this.flags = [];
    this.flagTime = 0;
    this.flagFlow = new THREE.Vector2(0,-1);
    this.ready = false;
    this.velocity = new THREE.Vector3();
    this.bowImpact = 0;
    this.bowWaveHeight = 0;
    this.prevBowWater = 0;
    this.motionStarted = false;
    this.damageList = 0; this.damageTrim = 0; this.steeringYaw = null;
    this.cabinLevel={value:0};this.cabinAll={value:0};
  }

  async load(onProgress) {
    let [meta, mats] = await Promise.all([
      fetch(this.definition.base + 'ship_meta.json').then(r => r.json()),
      fetch(this.definition.base + 'materials.json').then(r => r.json()),
    ]);
    // scaled copies of the metadata (the War Thunder Agano is ~6% under Yahagi's real 174 m x 15.2 m)
    const S = this.definition.scale ?? 1;
    if (S !== 1) meta = {
      ...meta, bounds: { min: meta.bounds.min.map((v) => v * S), max: meta.bounds.max.map((v) => v * S) },
      waterline: { y: meta.waterline.y.map((v) => v * S), halfBeam: meta.waterline.halfBeam.map((v) => v * S) },
    };
    this.meta = meta;
    // blender coords (x, y, z) -> three (x, z, -y)
    const bmin = meta.bounds.min, bmax = meta.bounds.max;
    this.zMin = -bmax[1]; this.zMax = -bmin[1];
    this.length = this.zMax - this.zMin;
    this.halfBeam = Math.max(...meta.waterline.halfBeam);
    this.makeHullProfile();
    this.hydro=waterplaneProperties(meta,this.definition);

    mark(this.id + ':meta');
    const template = await loadTemplate(this.definition.base + this.definition.model, !!this.definition.escort, onProgress);
    mark(this.id + ':model');
    this.model = template.clone(true);
    this.model.scale.setScalar(S);
    this.root.add(this.model);

    // textures (shared between ships of one model)
    const tl = new THREE.TextureLoader();
    const pending = [];
    const size = this.textureSize;
    const tex = (file, srgb) => {
      const url = this.definition.base + 'tex/' + file, key = url + (srgb ? ':s' : ':l') + (size ? ':' + size : '');
      if (!TEXTURE_CACHE.has(key)) {
        let done;
        const ready = new Promise((res) => { done = res; });
        const t = tl.load(url, () => { if (size) shrinkTexture(t, size); done(); }, undefined, () => { console.warn('texture failed', file); done(); });
        t.flipY = false;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        // the ship in focus is seen along her decks at grazing angles: full anisotropic filtering (three.js
        // clamps it to what the GPU offers); the small textures of distant ships need little
        t.anisotropy = size ? 4 : 16;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        TEXTURE_CACHE.set(key, { texture: t, ready });
      }
      const c = TEXTURE_CACHE.get(key);
      pending.push(c.ready);
      return c.texture;
    };
    this.skinMaterials = [];
    const getMat = (name) => {
      // (a ship of a final scene, torn open: her plating also shows its inside, dark - see patchMaterial)
      const torn = !!this.battleDamage, ck = this.definition.base + '|' + name + (size ? '|' + size : '') + (torn ? '|torn' : '');
      if (MATERIAL_CACHE.has(ck)) { const m = MATERIAL_CACHE.get(ck); if (m.userData.skinMap) this.skinMaterials.push(m); return m; }
      const d = mats[name] || {};
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
      const isFlag=/^flag_/.test(d.map||'');
      const diffuse=isFlag ? (this.definition.ensign ?? 'flag_historical.jpg') : d.map;
      if (diffuse) m.map = tex(diffuse, true);
      // Optional per-ship colour atlases can be swapped without changing geometry.
      if (d.skin) { m.userData.skinMap = d.map; this.skinMaterials.push(m); }
      // War Thunder normal maps are OpenGL-style (verified: rivets/hatches read as raised with +Y)
      if (d.normal && !size) { m.normalMap = tex(d.normal, false); m.normalScale = new THREE.Vector2(1, 1); m.userData.normalFile = d.normal; }
      m.userData.baseMap = m.map; m.userData.baseNormal = m.normalMap; m.userData.mapFile = d.map ?? '';
      if (d.ao && !size) { m.aoMap = tex(d.ao, false); m.aoMapIntensity = 1; }
      if (d.spec&&!isFlag&&!size) m.roughnessMap = tex(d.spec, false);
      if (d.alpha) {
        m.alphaMap = tex(d.alpha, false);
        m.side = THREE.DoubleSide;
        if (/glass/i.test(d.map || '')) {
          // window glass: see-through, the alpha map is only a faint film of salt and grime
          m.transparent = true; m.opacity = 0.28; m.depthWrite = false; m.roughness = 0.08;
          // (one pass: three.js draws a transparent double-sided material back faces first, then front, flagging
          // it changed twice per draw - every frame its shader parameters were worked out anew, ~2 ms of CPU)
          m.forceSinglePass = true;
        } else m.alphaTest = 0.5;
      }
      if(/porthole.*glass|window.*glass|bridge.*glass/i.test(d.map??''))m.userData.cabinGlass=true;
      // The game models are a skin of outer plating, nothing behind it: where a blast or a shell tore it away (the
      // holes, Taihō's 16:28 explosion) one looked straight through the ship at the sea beyond. Torn ships draw
      // the inside of every opaque plate too, as the dark, sooted steel of a flooded and burnt interior.
      if(torn&&!d.alpha&&!isFlag){m.side=THREE.DoubleSide;m.userData.darkBack=true;}
      m.envMapIntensity = 1.0;
      if(isFlag){m.roughness=.95;m.envMapIntensity=.45;m.side=THREE.DoubleSide;}
      m.name = name;
      patchMaterial(m, this.shared);
      MATERIAL_CACHE.set(ck, m);
      return m;
    };

    this.props = []; this.rudders = [];
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      o.material = getMat(o.material.name);
      if(o.material.userData.cabinGlass){
        this.cabinMaterials??=new Map();
        const darkGlass=/aircraft/i.test(o.name),key=o.material.uuid+(darkGlass?':cockpit':'');
        if(!this.cabinMaterials.has(key)){
          const m=copyMaterial(o.material);m.userData.baseMap=o.material.userData.baseMap;m.userData.baseNormal=o.material.userData.baseNormal;
          m.userData.cabinGlass=true;m.userData.cabinLevel=darkGlass?{value:0}:this.cabinLevel;m.userData.cabinAll=this.cabinAll;
          m.opacity=.75;patchMaterial(m,this.shared);this.cabinMaterials.set(key,m);
        }o.material=this.cabinMaterials.get(key);
      }
      o.castShadow = true;
      o.receiveShadow = true;
      // the focus ship is always close to the camera; escorts 1.5 km away are culled normally
      o.frustumCulled = this.lightweight || (!!this.definition.escort && !isFlagNode(o.name));
      // (userData is JSON-copied by clone(), so the rest pose is taken here, not from the template)
      if (isProp(o.name) || isRudder(o.name)) o.userData.rest = o.quaternion.clone();
      if (isProp(o.name)) this.props.push({ node: o, axis:new THREE.Vector3(...(o.userData.shaftAxis??[0,0,1])), angle:0, dir: o.position.x < -0.5 ? 1 : o.position.x > 0.5 ? -1 : 1 });
      else if (isRudder(o.name)) this.rudders.push({ node: o });
    });

    // Deform the actual cloth mesh so reflection, lighting and depth shadows agree.
    // All three sources use u≈0 at the hoist; v spans one repeat of the flag atlas.
    this.model.traverse(o=>{
      if(!o.isMesh||!/flag(?:_|$)/i.test(o.name))return;
      const g=o.geometry=o.geometry.clone(),p=g.attributes.position,uv=g.attributes.uv;
      const u=Array.from({length:uv.count},(_,i)=>uv.getX(i)),v=Array.from({length:uv.count},(_,i)=>uv.getY(i));
      const lo=Math.min(...u),hi=Math.max(...u),v0=Math.min(...v),v1=Math.max(...v);
      const pinned=u.map((x,i)=>({x,i})).filter(q=>q.x<lo+.0001).map(q=>q.i);
      if(!pinned.length)return;
      const anchors=new Float32Array(p.count*3),flex=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const pin=pinned.reduce((a,b)=>Math.abs(v[b]-v[i])<Math.abs(v[a]-v[i])?b:a);
        anchors.set([p.getX(pin),p.getY(pin),p.getZ(pin)],i*3);flex[i]=(u[i]-lo)/(hi-lo);
      }
      const top=pinned.reduce((a,b)=>p.getY(b)>p.getY(a)?b:a),bottom=pinned.reduce((a,b)=>p.getY(b)<p.getY(a)?b:a);
      const height=new THREE.Vector3().fromBufferAttribute(p,top).distanceTo(new THREE.Vector3().fromBufferAttribute(p,bottom));
      this.flags.push({geometry:g,anchors,flex,v:v.map(y=>(y-v0)/(v1-v0)),width:height*(this.definition.ensignAspect??5/3)});
      p.setUsage(THREE.DynamicDrawUsage);g.attributes.normal?.setUsage(THREE.DynamicDrawUsage);
    });

    await Promise.race([Promise.all(pending), new Promise(r => setTimeout(r, 20000))]);
    mark(this.id + ':textures');
    this.turrets=new Turrets(this);
    if(!this.lightweight)await this.turrets.load();
    mark(this.id + ':turrets');
    // Takao's postwar scuttling: no operational seaplanes or Japanese ensign.
    // The remaining export fit is approximate; see the scene hint and card.
    if(this.battleDamage==='takaoLast')this.model.traverse(o=>{if(/aircraft|flag/i.test(o.name))o.visible=false;});
    // (the plating cut open by the battle: from the store if an earlier visit cut this same hull - damage-cache.js)
    if(this.battleDamage||this.surfaceDamage){
      const id=this.battleDamage??this.surfaceDamage,key='final:'+id,cached=await cacheGet(key);
      applyBattleDamage(this,id,patchMaterial,cached);
      // the burnt aircraft in her hangars, by their real model (hangar-aircraft.js)
      if(this.interiorSpec?.aircraftModel||this.interiorSpec?.wrecks?.some(w=>w.model))await placeHangarAircraft(this);
      // (the torn and cut plating brings its own zero normals: mend them before the cut is stored)
      repairNormals(this.root);
      if(this.damageCacheEntry){cachePut(key,this.damageCacheEntry);this.damageCacheEntry=null;}
    }
    mark(this.id+':damage');
    // after the turret parts are cut out by triangle range, before the hull is merged
    if(this.id==='bismarck')this.bowAnchors=detachBowAnchors(this);
    mark(this.id+':anchors');
    this.crew=new Crew(this,this.shared,patchMaterial);
    if(!this.lightweight)await this.crew.load();
    mark(this.id + ':crew');
    // the camera's clearance field: only the ship the camera works around
    if (this.rayCells && !this.definition.escort) { const t0 = performance.now(); this.field = new ShipField(this.rayCells); this.fieldMs = performance.now() - t0; }
    repairNormals(this.root);
    if (!this.definition.escort) this.mergeStatic();
    if(this.bowAnchors)this.bowAnchors.visible=true;   // a scene may hide them again (App.applySkin)
    mark(this.id + ':merge');
    const deck=this.crew.stations.filter(s=>s.rank==='sailor').sort((a,b)=>b.z-a.z)[0];
    this.deckView=this.definition.forecastle??(deck?[deck.x,deck.y+1.70,deck.z]:null);
    this.lights=this.lightweight||this.battleDamage?{update(){},lamps:[]}:new ShipLights(this);
    this.rayCells = null;   // the ray proxies were needed for placing men and lamps only
    this.ready = true;
  }

  // Everything that never moves against the hull goes into one mesh per material: the focus ship is otherwise
  // ~800 separate meshes, drawn again for the shadow map and the sea reflection. Propellers, rudders and flags
  // stay separate; the lights are added afterwards.
  mergeStatic() {
    // each part is merged into the nearest node that moves it: the hull (the model), a mount (training) or a
    // gun or cradle (elevation)
    const model = this.model, anchors = new Set([model]);
    for (const m of this.turrets?.mounts ?? []) { anchors.add(m.node); for (const g of m.guns) { if (g.node) anchors.add(g.node); if (g.cradle) anchors.add(g.cradle); } }
    for (const d of this.turrets?.directors ?? []) anchors.add(d.node);
    model.updateMatrixWorld(true);
    const groups = new Map();
    model.traverse((o) => {
      if (!o.isMesh || !o.visible || isProp(o.name) || isRudder(o.name) || isFlagNode(o.name) || o.userData.flexibleBlastBag || o.morphTargetInfluences || anchors.has(o)) return;
      let anchor = null;
      // (userData.noMerge: parts placed whole and kept apart - the burnt aircraft in a hangar, hangar-aircraft.js)
      for (let a = o.parent; a; a = a.parent) { if (!a.visible || a.userData.noMerge) return; if (anchors.has(a)) { anchor = a; break; } }
      if (!anchor) return;
      const g = o.geometry, key = anchor.uuid + '|' + o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + !!g.index;
      if (!groups.has(key)) groups.set(key, { anchor, list: [] });
      groups.get(key).list.push(o);
    });
    let before = 0, after = 0;
    for (const { anchor, list } of groups.values()) {
      before += list.length;
      const toAnchor = new THREE.Matrix4().copy(anchor.matrixWorld).invert();
      if (list.length < 2) { after += list.length; continue; }
      const geos = list.map((o) => {
        const m = new THREE.Matrix4().multiplyMatrices(toAnchor, o.matrixWorld), g = o.geometry.clone().applyMatrix4(m);
        // a mirrored part keeps facing outwards only if its triangles are turned round
        if (m.determinant() < 0) {
          if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.index.needsUpdate = true; }
          else for (const attr of Object.values(g.attributes)) { const a = attr.array, n = attr.itemSize; for (let i = 0; i < attr.count; i += 3) for (let k = 0; k < n; k++) { const t = a[(i + 1) * n + k]; a[(i + 1) * n + k] = a[(i + 2) * n + k]; a[(i + 2) * n + k] = t; } }
        }
        return g;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) { after += list.length; continue; }
      merged.computeBoundingSphere(); merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, list[0].material);
      mesh.name = 'static:' + list[0].material.name;
      mesh.userData.sourceNames=list.flatMap(o=>o.userData.sourceNames??[o.name]);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      for (const o of list) o.removeFromParent();
      anchor.add(mesh);
      after++;
    }
    this.mergeStats = { before, after };
  }

  // 1D texture with the waterline half-beam along the hull (for keeping waves out of the hull)
  makeHullProfile() {
    const hb = this.meta.waterline.halfBeam;
    const n = hb.length;
    const data = new Float32Array(n * 4);
    // blender y runs bow(-) -> stern(+); our t runs zMin(stern) -> zMax(bow), so reverse
    for (let i = 0; i < n; i++) {
      const v = hb[n - 1 - i];
      data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 1;
    }
    const t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.hullProfile = t;
    this.waterplane = waterplaneSamples(this.meta);
    this.bowSample=this.waterplane.length-8; // centre of the penultimate strip
  }

  // sample points (world xz) for the wave height readback: hull grid
  samplePoints() {
    const pts = [];
    const fwd = new THREE.Vector2(Math.sin(this.heading), Math.cos(this.heading));
    const right = new THREE.Vector2(fwd.y, -fwd.x);
    const p = this.root.position;
    for (const {x, z} of this.waterplane) {
      const q=new THREE.Vector2(p.x + fwd.x * z + right.x * x, p.z + fwd.y * z + right.y * x);
      // Effective section depths: bottom pressure for heave/pitch, mid-draft
      // for roll's distributed side pressure. Reduced-order approximation.
      const immersion=this.damageResponse?(this.damageImmersion??0):0;
      q.heaveDepth=this.hydro.draft+immersion;q.rollDepth=this.hydro.draft*.5+immersion;
      q.heaveAddedLength=this.hydro.heaveAddedLength;q.pitchAddedLength=this.hydro.pitchAddedLength;pts.push(q);
    }
    return pts;
  }

  // Incident-pressure forcing and raw water heights come from the same FFT.
  updateMotion(dt, heights, env, pressure=null) {
    if(this.fixedPose){
      this.root.position.copy(this.fixedPose.position);this.root.quaternion.copy(this.fixedPose.quaternion);
      this.root.updateMatrixWorld(true);
      if(this.damageWorldInverse)this.damageWorldInverse.value.copy(this.model.matrixWorld).invert();
      return;
    }
    dt = Math.min(dt, 0.1);
    // propulsion: the propellers give the thrust that would hold the ordered speed against hull resistance
    // R = k v|v|, k from the installed power (P_eff ~ 0.6 P_shaft = k v_max^3); mass with ~5% surge added
    // mass. A battleship needs 4-5 minutes to work up to full speed and coasts for kilometres when stopped.
    const vMax = this.definition.maxSpeed * KNOT, k = 0.6 * (this.definition.shp ?? 60000) * 745.7 / vMax ** 3;
    const surgeMass = this.hydro.mass * 1.05, vt = this.targetSpeed;
    const thrust = Math.sign(vt) * k * vt * vt, drag = k * this.speed * Math.abs(this.speed);
    const v1 = this.speed + (thrust - drag) / surgeMass * dt;
    // never overshoot the ordered speed within one step
    this.speed = (this.speed - vt) * (v1 - vt) < 0 ? vt : v1;
    // Approximate shaft-load scaling plus boiler/hotel demand; not a recovered machinery log.
    const speedFraction=THREE.MathUtils.clamp(Math.abs(this.speed)/(this.definition.maxSpeed*KNOT),0,1);
    const load=.08+.84*speedFraction**3+.08*THREE.MathUtils.clamp((this.targetSpeed-this.speed)/3,0,1);
    this.engineLoad ??= load;
    this.engineLoad += (load-this.engineLoad)*(1-Math.exp(-dt/8));
    if(this.battleDamage)this.engineLoad=0;
    // steering (turning circle ~ 1 km at full rudder & speed)
    // the rudder acts at the angle the steering gear has reached, not at the ordered one
    const rudderNow = this.rudderAngle !== undefined ? this.rudderAngle / ((this.definition.rudderMax ?? 35) * Math.PI / 180) : this.rudder;
    const targetYawRate = this.steeringYaw ?? rudderNow * Math.min(Math.abs(this.speed), 15) / 520 * Math.sign(this.speed || 1);
    this.yawRate += (targetYawRate - this.yawRate) * (1 - Math.exp(-dt / 6));
    this.heading += this.yawRate * dt;
    const fwd = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.velocity.copy(fwd).multiplyScalar(this.speed);
    this.flagWind.value=Math.hypot(Math.cos(env.windDir)*env.wind-this.velocity.x,Math.sin(env.windDir)*env.wind-this.velocity.z);
    this.updateFlags(dt,env);
    this.updateMachinery(dt);
    this.root.position.addScaledVector(this.velocity, dt);

    // wave forcing
    let tHeave = 0, tPitch = 0, tRoll = 0;
    if (heights?.length === this.waterplane.length && heights.every(Number.isFinite)) {
      const valid=pressure&&pressure.heave?.length===heights.length&&pressure.roll?.length===heights.length&&pressure.heave.every(Number.isFinite)&&pressure.roll.every(Number.isFinite);
      const pitchPressure=valid&&pressure.pitch?.length===heights.length&&pressure.pitch.every(Number.isFinite)?pressure.pitch:null;
      const force=waveEquilibrium(this.waterplane,valid?pressure.heave:heights,valid?pressure.roll:heights,pitchPressure??(valid?pressure.heave:heights));
      tHeave=force.heave;tPitch=force.pitch;tRoll=force.roll;
      const bowIndex=this.bowSample??this.waterplane.length-8,bowWater = heights[bowIndex];
      const k = 1 - Math.exp(-dt * 3);
      const previous = this.bowWaveHeight;
      this.bowWaveHeight += (bowWater - this.bowWaveHeight) * k;
      const closing = (this.bowWaveHeight - previous) / Math.max(dt, 0.001) - this.heaveV + this.pitchV * this.waterplane[bowIndex].z;
      const relative = this.bowWaveHeight - this.heave + this.pitch * this.waterplane[bowIndex].z;
      const hit = Math.max(0, relative - 0.8) * Math.max(0, closing) * 0.3;
      this.bowImpact += (Math.min(hit, 3) - this.bowImpact) * (1 - Math.exp(-dt * 5));
      this.motionStarted=true;
    }
    // Quasi-static outward turning heel. It must not be attenuated as a wave.
    const cgLever=this.definition.heelLever??5;
    tRoll += -Math.atan(this.yawRate*this.speed*cgLever/(9.80665*this.hydro.gm));
    const spring=dampedResponse;
    const density=env.region?.density??1025, densityScale=Math.sqrt(1025/density);
    const response=this.damageResponse,massRatio=response?.massRatio??1,stiffnessRatio=response?.rollStiffnessRatio??1;
    const periods=[this.hydro.heavePeriod*densityScale*Math.sqrt(massRatio),this.hydro.pitchPeriod*densityScale*Math.sqrt(massRatio),this.hydro.rollPeriod*Math.sqrt(massRatio/stiffnessRatio)];
    // Reduced restoring stiffness lengthens the period AND increases static
    // compliance. Flooded damping is uncertain; no arbitrary angular clamp.
    tRoll/=stiffnessRatio;
    this.motionPeriods=periods;
    // Equivalent linear damping ratios. Heave and pitch are dominated by wave radiation (~0.3-0.5 of
    // critical near resonance for warship hulls). Roll is lightly damped: hull friction, eddies and bilge
    // keels give ~0.07-0.10 at rest, lift on keels and hull adds damping with speed (Himeno 1981; Ikeda).
    // Depth attenuation is already wavelength-dependent in the pressure field.
    // Quadratic roll damping represents eddy/bilge-keel drag; its coefficient
    // is an estimate, not a fitted Bismarck roll-decay trial.
    [this.heave, this.heaveV] = spring(this.heave, this.heaveV, tHeave, periods[0], response?.heaveDamping??.45,dt);
    [this.pitch, this.pitchV] = spring(this.pitch, this.pitchV, tPitch, periods[1], response?.pitchDamping??.40,dt);
    [this.roll, this.rollV] = spring(this.roll, this.rollV, tRoll, periods[2], (response?.rollDamping??.08) + Math.abs(this.speed) * .005,dt,response?.quadraticRoll??1.2);
    // squat: stern settles slightly with speed
    const squat = -0.25 * (this.speed / 15) ** 2;
    const flotation=(this.hydro.mass/1025-this.hydro.mass/density)/this.hydro.area;
    // curveDrop (main.js): how far the curved sea surface lies below the camera's level plane at this distance
    // (sinking.js: a ship going over and under takes less and less of the sea's motion)
    const wave=this.waveScale??1;
    this.root.position.y = this.heave*wave + squat+flotation - (this.damageImmersion??0) - (this.curveDrop ?? 0);
    this.root.rotation.set(0, 0, 0);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = this.heading;
    this.root.rotation.x = this.pitch*wave + this.damageTrim - 0.0015 * (this.speed / 15);
    this.root.rotation.z = this.roll*wave + this.damageList;
    // (wreck.js: on the bottom she lies as she came to rest)
    if(this.fixedPose){this.root.position.copy(this.fixedPose.position);this.root.quaternion.copy(this.fixedPose.quaternion);}
    this.turrets?.update(dt);
    this.root.updateMatrixWorld(true);
    if(this.damageWorldInverse)this.damageWorldInverse.value.copy(this.model.matrixWorld).invert();
    this.crew?.update(dt,env);
  }

}

// Shafts turn with the speed (rpm roughly proportional to speed; outboard screws turn outward, seen from
// astern) and the rudders follow the helm. A course held by the helmsman (steeringYaw) shows the rudder
// angle that yaw rate needs in this simple steering model.
Ship.prototype.updateMachinery=function(dt){
  if(!this.props)return;
  for(const q of [...this.props,...this.rudders])if(!q.node.userData.rest?.isQuaternion)q.node.userData.rest=q.node.quaternion.clone();
  const d=this.definition,v=this.speed/KNOT;
  // (a scene may hold the shafts at a slow turn though the ship has lost her way: heldShaftRpm, set by main.js)
  const rps=this.heldShaftRpm!=null?this.heldShaftRpm/60:(d.propRpm??250)/60*THREE.MathUtils.clamp(v/d.maxSpeed,-1,1.1);
  for(const p of this.props){p.angle=(p.angle+p.dir*rps*2*Math.PI*dt)%(2*Math.PI);p.node.quaternion.copy(p.node.userData.rest).multiply(new THREE.Quaternion().setFromAxisAngle(p.axis,p.angle));}
  let helm=this.rudder;
  if(Math.abs(helm)<.01&&this.steeringYaw!=null&&Math.abs(this.speed)>.5)helm=THREE.MathUtils.clamp(this.steeringYaw*520/Math.min(Math.abs(this.speed),15),-1,1);
  // steering gear: ~2.3 deg/s (35 deg to 35 deg in ~30 s)
  const target=helm*(d.rudderMax??35)*Math.PI/180;
  this.rudderAngle??=target;
  this.rudderAngle+=THREE.MathUtils.clamp(target-this.rudderAngle,-.04*dt,.04*dt);
  for(const r of this.rudders){r.node.quaternion.copy(r.node.userData.rest);r.node.rotateY(-this.rudderAngle);}
};

// Swap the skinned atlases (and a skin's own normal map) without reloading the model. entry comes from
// assets/skins/skins.json; null restores the textures the model was loaded with.
Ship.prototype.setSkin=async function(entry){
  const id=entry?.id??null;
  if(this.skinId===id)return this.skinReady;
  this.skinId=id;
  const load=(rel,srgb)=>{
    const url='assets/'+rel,key=url+(srgb?':s':':l');
    if(!TEXTURE_CACHE.has(key)){
      let done;const ready=new Promise(r=>{done=r;});
      const t=new THREE.TextureLoader().load(url,()=>done(),undefined,()=>{console.warn('skin texture failed',rel);done();});
      t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=16;t.wrapS=t.wrapT=THREE.RepeatWrapping;
      TEXTURE_CACHE.set(key,{texture:t,ready});
    }
    return TEXTURE_CACHE.get(key);
  };
  const mats=new Set();
  this.model.traverse(o=>{if(o.isMesh)mats.add(o.material);});
  const plan=[];
  for(const m of mats){
    const mapRel=m.userData.skinMap&&entry?.maps?.[m.userData.skinMap];
    const nRel=m.userData.normalFile&&entry?.normal?.[m.userData.normalFile];
    plan.push({m,map:mapRel?load(mapRel,true):null,normal:nRel?load(nRel,false):null});
  }
  // swap only once everything is decoded, so the hull never flashes untextured
  this.skinReady=Promise.all(plan.flatMap(p=>[p.map?.ready,p.normal?.ready].filter(Boolean))).then(()=>{
    if(this.skinId!==id)return;
    for(const p of plan){
      if(p.m.userData.skinMap)p.m.map=p.map?.texture??p.m.userData.baseMap;
      if(p.m.userData.normalFile)p.m.normalMap=p.normal?.texture??p.m.userData.baseNormal;
    }
  });
  return this.skinReady;
};

// The low-resolution flag geometry is updated on the CPU, preserving its real attachment edge.
Ship.prototype.updateFlags=function(dt,env){
  this.flagTime+=dt;
  const wx=Math.cos(env.windDir)*env.wind-this.velocity.x,wz=Math.sin(env.windDir)*env.wind-this.velocity.z;
  const flow=new THREE.Vector2(Math.cos(this.heading)*wx-Math.sin(this.heading)*wz,Math.sin(this.heading)*wx+Math.cos(this.heading)*wz);
  const speed=flow.length(),tension=1-Math.exp(-speed/4);
  if(speed>.1)this.flagFlow.lerp(flow.normalize(),1-Math.exp(-dt/1.2)).normalize();
  const d=this.flagFlow,t=this.flagTime;
  for(const f of this.flags){
    const p=f.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=f.flex[i],v=f.v[i],a=i*3;
      const wave=(Math.sin(u*8-t*(3+speed*.22)+v*.8)+.32*Math.sin(u*15-t*(5+speed*.27)-v*2))
        *u*u*f.width*(.035+.035*tension);
      const reach=f.width*u*(.28+.72*tension),droop=f.width*u*u*(.48*(1-tension)+.018);
      p.setXYZ(i,f.anchors[a]+d.x*reach-d.y*wave,f.anchors[a+1]-droop+wave*.18,f.anchors[a+2]+d.y*reach+d.x*wave);
    }
    p.needsUpdate=true;f.geometry.computeVertexNormals();
  }
};

export { KNOT };
