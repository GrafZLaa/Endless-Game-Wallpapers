// Bismarck wreck reconstruction; evidence and limitations in WRECK_RECONSTRUCTION_RU.md.
// 4,790 m depth; the Mearns/White 2001 overview gives a 14.5-degree south-facing slope,
// curved slide track, westward final slew and an approximately transverse stern break.
// Six 15 cm turrets and eight 10.5 cm mounts were observed, with damage; some light AA survives.
// Local plan follows the user's Jurens 1996 / Cameron sketch; its turret labels
// are retained as diagram identifications, not claimed confirmations by the 2001 survey.
// Paint and teak survive between damaged areas. Corrosion is patchy, not a uniform layer of seaweed.
import * as T from 'three';
import { compactIndexed } from './geometry-compact.js';
import { blastHole } from './wreck-tear.js';
import { detachParts } from './detach-parts.js';
import { BARBETTES, BRUNO_GAP, buildWreckDetail, buildRusticles, buildColonies } from './wreck-detail.js';
import { splitWreckPlane } from './wreck-cut.js';
import { shapeSternBreak, sternLip, sternBreakStation } from './wreck-bismarck-stern.js';
import { TAIHO_WRECK, SHINANO_WRECK } from './wreck-carriers.js';
import { wreckArmament } from './wreck-armament.js';
import { cleanWreck } from './wreck-clean.js';
import { wreckHull } from './wreck-hull.js';
import { SITE_HALF, buildSiteEdge } from './wreck-site.js';
import { YAMATO_WRECK } from './wreck-yamato.js';
import { SCHARNHORST_WRECK } from './wreck-scharnhorst.js';
import { AKAGI_WRECK, KAGA_WRECK } from './wreck-midway.js';
import { H44_WRECK, A150_WRECK } from './wreck-hypo.js';

const D = Math.PI / 180;

export const WRECKS = {
  bismarck: {
    depth: 4790,
    slope: 14.5,     // Mearns/White 2001 expedition overview; local microtopography is not surveyed here.
    downslope: 180,  // south face; approximate orientation read from the published sketch map
    heading: 283,    // bow WNW, stern ESE in the supplied north-up Jurens plan
    sternFrame: 10.5, // frame measured from the aft design waterline, not from the stern tip
    // The hull is partly embedded, NOT excavated or standing clear of the sediment.
    // The mud line is "a bit shallower than originally stated by Ballard"
    // (to the waterline); openings beneath the main belt are in view and aft "the mud line recedes
    // enough to see the screws and the remaining rudder", while the bow is "deeply entrenched" (Mearns 2001,
    // hmshood.org.uk bismarck6). So the waterline stands 7.2 m over the undisturbed slope amidships, the hull
    // trimmed a degree by the bow where it ploughed in at the end of the slide, the silt it pushed up heaped round
    // the bow. (Before, the waterline lay in the slope and a trench was dug round the hull: the stern looked dug out.)
    rise: 7.2, trim: 1,
    scar: { length: 860, width: 220, depth: 3.5, beyond: 35 },
    // pieces in the debris field: [what, along the scar (m, - upslope), across (m), lying (deg about its axis)]
    debris: [['mainmast', -365, 259, 85], ['foremast', -328, 61, 180]],
    // Marks on the Jurens 1996 / Cameron plan, read at its own scale (176 px = 500 m, hull centre at (235,396)),
    // metres south/east of the hull's centre; Caesar, Dora and the Admiral's Bridge from its detail circle (x3.1).
    // The funnel was not identified on that map; no arbitrary funnel position. Its "catapult" mark (~490 m N,
    // ~380 m E) is not taken as the catapult: Ballard (1989) saw a hole "parallel to the aircraft catapult" on the
    // deck and Mearns (2001) photographed it in place (photos 15-16).
    turrets: { MT1: [-308, 310], MT2: [153, 57], MT3: [-375, 26], MT4: [-361, 50] },
    wells: true, states: { fresh: 1941, found: 1989, now: 2026 }, title: 'Бисмарк',
    years: { fresh: '27 мая 1941 · после оседания на дно', found: '1989 · состояние по экспедиции', now: '2026 · реконструкция старения' },
    hint: 'Дно находится на глубине 4790 м: чтобы выйти к океану, камере нужно подняться почти на 4,8 км. Колесо отдаляет камеру, кнопка «Океан» переносит её над водой, сохраняя останки внизу. Условный свет помогает осмотру. Реконструкция опирается на снимки 2001–2002 годов, реконструкцию Т. Шмида (2003) и материалы Magellan; точные рельеф, места обломков и степень коррозии между снятыми участками неизвестны.',
  },
  yamato: YAMATO_WRECK,
  scharnhorst:SCHARNHORST_WRECK,
  // found in 2019, surveyed in 2023; the cuts and the places of the pieces inferred (wreck-midway.js)
  akagi: AKAGI_WRECK,
  kaga: KAGA_WRECK,
  // not found: hypotheses (wreck-carriers.js)
  taiho: TAIHO_WRECK,
  shinano: SHINANO_WRECK,
  // never built: their ends and wrecks invented (wreck-hypo.js)
  hannover: H44_WRECK,
  satsuma: A150_WRECK,
};

// value noise, for the shape of the bottom
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z, n = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < n; i++) { s += a * (noise(x * f, z * f) - .5); a *= .5; f *= 2.03; } return s; };
// Supplied Jurens 1996 plan, ~500 m per 176 image pixels, hull centre (235,396).
// North is up: impact NW -> broad SE slide -> final westward turn. The 2001
// account estimates a longer 1.5 km run; do not mix scales from the two sketches.
// The middle of the scar between its two drawn edges, every ~100 m down the slope (overlay check:
// validation/bismarck-site/overlay-code-on-jurens.png).
function scarOffset(u){
  const knots=[[-860,-230],[-760,-150],[-690,-95],[-595,-38],[-500,62],[-405,130],[-311,182],[-216,182],[-122,153],[-45,80],[0,0],[35,-60]];
  for(let i=1;i<knots.length;i++)if(u<=knots[i][0]){
    const [a,x]=knots[i-1],[b,y]=knots[i];return T.MathUtils.lerp(x,y,T.MathUtils.smoothstep(u,a,b));
  }return -60;
}

// the triangles of the merged model whose middles pass a test (model coordinates): taken out as meshes of their own
function cutOut(ship, test, skip) {
  const model = ship.model; model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert(), out = [], p = new T.Vector3(), c = new T.Vector3();
  const meshes = []; model.traverse((o) => { if(!o.isMesh||o.isInstancedMesh||skip(o))return;for(let a=o;a;a=a.parent)if(!a.visible)return;meshes.push(o); });
  for (const o of meshes) {
    const g = o.geometry, pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count, vertex = (t) => (index ? index.getX(t) : t);
    const W = new T.Matrix4().multiplyMatrices(toModel, o.matrixWorld), kept = [], taken = [];
    for (let t = 0; t < n; t += 3) {
      c.set(0, 0, 0);
      for (let j = 0; j < 3; j++) c.add(p.fromBufferAttribute(pos, vertex(t + j)).applyMatrix4(W));
      c.multiplyScalar(1 / 3);
      (test(c) ? taken : kept).push(vertex(t), vertex(t + 1), vertex(t + 2));
    }
    if (!taken.length) continue;
    o.geometry = compactIndexed(g, kept);
    const part = new T.Mesh(compactIndexed(g, taken), o.material);
    part.name = 'wreck-piece:' + o.name; part.castShadow = part.receiveShadow = true;
    part.matrixAutoUpdate = false; part.matrix.copy(W); out.push(part);
  }
  return out;
}

// age on the hull: silt settled on everything facing up, the paint gone to rust and grey, rusticles hanging
// from the plating. uWreckAge 0 = the day she sank (only the landslide's silt), 1 = today.
const WRECK_DECL = /* glsl */`
varying vec3 vWreckW;
uniform float uWreckAge, uWreckSilt;
uniform float uWreckMarine;
uniform vec3 uWreckOrigin;
float wkH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float wkN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(wkH(i),wkH(i+vec3(1,0,0)),f.x),mix(wkH(i+vec3(0,1,0)),wkH(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(wkH(i+vec3(0,0,1)),wkH(i+vec3(1,0,1)),f.x),mix(wkH(i+vec3(0,1,1)),wkH(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const WRECK_FRAG = /* glsl */`
{
  // (noise in hull coordinates: world positions 4.8 km down are too large for the GPU's sin-hash)
  vec3 hp = vWreckW - uWreckOrigin;
  // (crushed or flattened steel can leave a triangle without a normal: never let it shade as NaN)
  if (dot(normal, normal) < 1e-8 || any(isnan(normal))) normal = vec3(0.0, 0.0, 1.0);
  vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  float up = smoothstep(.3, .8, wN.y);
  float big = wkN(hp * .045), mid = wkN(hp * .35), fine = wkN(hp * 3.1);
  // Paint is "remarkably intact" (Mearns 2001): dulled and darkened, not rusted all over. The bare steel rusts
  // where fire or blast took the paint off - the sooted, charred areas of the battle - and in small blooms.
  float lum = dot(diffuseColor.rgb, vec3(.299, .587, .114));
  vec3 rust = mix(vec3(.23, .13, .07), vec3(.40, .26, .16), fine);
  vec3 aged = diffuseColor.rgb * vec3(.82, .80, .77);
  // (not inside the hull: the dark of a torn-open interior is shadow, not rust - seen through the torn deck from
  // above it read as rust-red seams; and on what faces up the silt lies over the blooms)
  float rustK = 1.0 - .7 * up;
#ifdef WRECK_INTERIOR
  rustK = 0.0;
#endif
  aged = mix(aged, rust, smoothstep(.14, .04, lum) * (.55 + .45 * mid) * .85 * rustK);
  aged = mix(aged, rust, smoothstep(.8, .95, mid * .65 + fine * .35) * .45 * rustK);
  diffuseColor.rgb = mix(diffuseColor.rgb, aged, uWreckAge);
  // Pale, irregular marine encrustation visible on the Yamato survey photos (not green vegetation).
  // (fine and soft: a crust of sponges and growth in small patches, not large camouflage-like blotches)
  float marine=smoothstep(.35,.85,wkN(hp*1.1)*.55+fine*.45)*uWreckAge*uWreckMarine;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.44,.38)*(.8+.3*fine),marine*.45);
  // rusticles: streaks down vertical plating, more of them low on the hull and on the barbettes
  float streak = smoothstep(.7, .93, wkN(vec3(hp.x * 2.3, hp.y * .15, hp.z * 2.3))) * (1.0 - up) * (1.0 - smoothstep(4.0, 16.0, hp.y) * .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .17, .08), streak * uWreckAge * .55);
  // silt: an even veil on what faces up, heavier in broad hollows; teak and markings still show through it
  float silt = up * (.42 + .3 * (big - .5) + .16 * (mid - .5)) * uWreckSilt;
#ifdef WRECK_INTERIOR
  // inside the flooded hull: what silt there is lies in the dark, out of the lamps' and the survey's light
  silt *= .15; diffuseColor.rgb *= .5;
#endif
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.53, .49, .43) * (.93 + .14 * fine), clamp(silt, 0.0, .62));
  // a fine crust (centimetre scale) on old surfaces: roughness and a slight relief, not colour
  float crust = wkN(hp * 23.0);
  vec3 grad = vec3(wkN(hp * 23.0 + vec3(.2, 0, 0)), wkN(hp * 23.0 + vec3(0, .2, 0)), wkN(hp * 23.0 + vec3(0, 0, .2))) - crust;
  grad -= wN * dot(grad, wN);
  normal = normalize(normal - (viewMatrix * vec4(grad, 0.)).xyz * uWreckAge * .9);
  roughnessFactor = mix(roughnessFactor, .97, max(uWreckAge * .85, silt));
#ifdef WRECK_BACKDARK
  // the inner face of one-sided plating (a baked wreck drawn from both faces): the dark of the flooded hull
  if (!gl_FrontFacing) { diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .045, .04), vec3(.2, .11, .06), smoothstep(.35, .75, mid * .6 + fine * .4)), .92); roughnessFactor = 1.0; }
  // and the undersides (the flight deck's, the galleries'): no silt, rust, in shadow - not the deck's paint
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .1, .065) * (.8 + .4 * mid), smoothstep(.3, .8, -wN.y) * .75 * uWreckAge);
#endif
}`;

export class Abyss {
  constructor(app) {
    this.app = app; this.active = false; this.state = 'now'; this.lighting = 'survey';
    this.uniforms = { uWreckAge: { value: 1 }, uWreckSilt: { value: 1 }, uWreckMarine:{value:WRECKS[app.ship.id]?.marine??(app.ship.id==='yamato'?1:0)}, uWreckOrigin: { value: new T.Vector3() } };
    WRECKS[app.ship.id]?.preload?.();   // what the wreck is built from that is fetched, ahead of going down
  }

  // ---------------------------------------------------------------- entering and leaving
  enter(state = 'now') {
    const app = this.app, ship = app.ship, plan = WRECKS[ship.id];
    if (!plan) return;
    this.state = state;
    this.uniforms.uWreckAge.value = state === 'fresh' ? 0 : state === 'found' ? .68 : 1;
    this.uniforms.uWreckSilt.value = state === 'fresh' ? .32 : state === 'found' ? .78 : .88;
    if (this.rusticles) this.rusticles.visible = state !== 'fresh';
    if (this.colonies) this.colonies.visible = state !== 'fresh';
    if (this.active) return;
    this.active = true; app.deep = this;
    // (a sinking that was played is put back first: its broken hull and fallen turrets restored)
    app.sinking?.reset(); app.effects.battle.setEnabled(false);
    // what is changed, to be put back on the way up
    const keep = this.keep = { geometry: new Map(), visible: new Map(), added: [], parents: [], materials: new Map(),
      root: { p: ship.root.position.clone(), q: ship.root.quaternion.clone() }, sinkDrop: ship.sinkDrop, heading: ship.heading, settings: { camera:app.settings.camera, followId:app.settings.followId, zoom:app.settings.zoom }, waterOff:app.waterOff,inspectionLight:app.inspectionLight };
    // Water visibility and lighting are independent controls. Showing water must not silently extinguish
    // the survey light or leave the camera 300 m outside the ROV lamps' reach.
    app.waterOff=true;app.inspectionLight=true; this.lighting='survey';
    ship.model.traverse((o) => { if (o.isMesh) keep.geometry.set(o, o.geometry); });
    const hide = (o) => { if (!o) return; keep.visible.set(o, o.visible); o.visible = false; };
    ship.root.visible = true;
    this.surfaceObjects=app.fleet.slice(1).map(s=>[s.root,s.root.visible]);
    hide(app.aircraft?.group); hide(ship.crew?.group); hide(ship.crew?.swimmers?.group); hide(app.effects.group);
    ship.model.traverse((o) => { if (/^FLAG|flag/.test(o.name)) hide(o); });
    this.place(plan);
    if (plan.build) plan.build(this, ship, plan, keep);   // another ship's own wreck (wreck-yamato.js)
    else {
      this.wreckShip(plan);wreckArmament(ship,keep);
      // nothing left in the water unsupported: the mast, the boats, the rigging, loose pieces (wreck-clean.js)
      this.cleanReport=cleanWreck(ship,this,keep);
      // the plating torn away beneath the belt by the torpedoes, the impact and the slide (wreck-hull.js)
      wreckHull(ship,keep);
      this.detail = buildWreckDetail(ship, this.sternCut,keep.fractureEdges); keep.added.push(this.detail);
      this.rusticles = buildRusticles(ship); keep.added.push(this.rusticles); this.rusticles.visible=state!=='fresh';
      this.colonies=buildColonies(ship);keep.added.push(this.colonies);this.colonies.visible=state!=='fresh';
    }
    this.ageMaterials(true);
    this.group ??= this.build(plan);
    app.scene.add(this.group);
    this.lights(true);
    this.view('overview');
  }

  view(id = 'overview') {
    if (!this.active) return;
    const app=this.app, ship=app.ship, rig=app.rig;
    const views={overview:[[0,7,0],255,.58,1.75], bow:[[0,6,107],25,.28,.7],
      anton:[[0,6.8,80.4],19,.65,1.2], bruno:[[0,10.2,62],20,.65,-1.2],
      caesar:[[0,10.5,-49.3],22,.65,1.4], dora:[[0,7.5,-67.7],20,.65,-1.2],
      stern:[[0,0,ship.zMin+12],24,.28,2.6], bridge:[[0,18,26],32,.36,1.8]};
    let [point,dist,pitch,yaw]=views[id]??views.overview;
    let target=ship.model.localToWorld(new T.Vector3(...point));
    const plan=WRECKS[ship.id];
    this.lighting=app.waterOff||app.inspectionLight?'survey':'lamps';
    if(plan.views){const v=plan.views(this),w=v[id]?.world?v[id]:v.overview;target=w.world.clone();dist=w.dist;pitch=w.pitch;yaw=w.yaw;}
    // Same world, same hull: the surface is genuinely 4.79 km above the wreck.
    if(id==='waterColumn'){target=this.origin.clone();target.y=-Math.min(1200,plan.depth*.5);dist=100;pitch=.1;yaw=1.75;}
    if(id==='surface'){target=this.origin.clone();target.y=0;dist=650;pitch=.65;yaw=1.75;}
    if(id==='site'){target=this.origin.clone();target.y=-plan.depth*.5;dist=Math.max(3300,plan.depth*1.3);pitch=.38;yaw=1.3;}
    if(id==='top'){target=this.origin.clone();dist=plan.depth+700;pitch=Math.PI/2-.001;yaw=0;}
    if(id==='debris'){
      const debris=this.keep.added.find(o=>o.name==='debris:MT3');
      if(debris){target=new T.Box3().setFromObject(debris).getCenter(new T.Vector3());dist=30;pitch=.6;yaw=1;}
    }
    app.settings.camera='orbit'; app.settings.followId=null; app.settings.zoom=1;
    app.settings.applyAll(); rig.flyMode=false;rig.flyFrame=null;rig.followTarget=null;
    rig.snapCourse=true;rig.updateFrames(ship,0);rig.zoom=rig.targetZoom=1;
    const o=rig.orbit;rig.pivotLocal(ship,target,o.tPivot);
    o.tDist=dist;o.tPitch=pitch;o.tYaw=yaw;
    rig.settleOrbit();rig.fade=0;app.lightingCut=true;this.viewId=id;
  }

  exit() {
    if (!this.active) return;
    const app = this.app, ship = app.ship, keep = this.keep;
    this.active = false; app.deep = null; app.oceanU.uSiteBounds.value.z=0;
    this.ageMaterials(false); this.lights(false);
    app.scene.remove(this.group);
    const originals=new Set(keep.geometry.values()), temporary=new Set();
    const collect=o=>{if(o.isMesh&&o.geometry&&!originals.has(o.geometry))temporary.add(o.geometry);};
    ship.model.traverse(collect);for(const o of keep.added)o.traverse(collect);
    for (const o of keep.added) o.removeFromParent();
    for(const g of temporary)g.dispose();
    for(const m of keep.ownedMaterials??[])m.dispose();
    for(const o of [this.detail,this.rusticles,this.colonies,this.group])o?.traverse(n=>{if(n.isMesh||n.isPoints||n.isLine){if(o===this.group)n.geometry.dispose();for(const m of [n.material].flat())m.dispose();}});
    this.group=null;this.rusticles=null;this.detail=null;this.colonies=null;
    for (const [o, parent, matrix, p, q] of keep.parents) { parent.add(o); o.matrix.copy(matrix); o.position.copy(p); o.quaternion.copy(q); }
    ship.model.traverse((o) => { if (keep.geometry.has(o)) o.geometry = keep.geometry.get(o); });
    for (const [o, v] of keep.visible) o.visible = v;
    for(const [o,q] of keep.armPoses??[])o.quaternion.copy(q);
    for(const [o,m] of keep.swaps??[]){for(const x of [o.material].flat())x.dispose();o.material=m;}
    for(const [o,v] of this.surfaceObjects)o.visible=v;
    ship.heading=keep.heading; app.waterOff=keep.waterOff;app.inspectionLight=keep.inspectionLight;
    ship.fixedPose = null; ship.sinkDrop = keep.sinkDrop; ship.root.position.copy(keep.root.p); ship.root.quaternion.copy(keep.root.q);
    // the sinking, if it had played, starts again from 10:36: its turrets went down with the wreck
    app.sinking?.reset();
    Object.assign(app.settings,keep.settings);app.rig.snapCourse=true;app.settings.applyAll();app.lightingCut=true;
  }

  // ---------------------------------------------------------------- the hull on the slope
  place(plan) {
    const ship = this.app.ship, p0 = this.keep.root.p;
    const az = plan.downslope * D, d = this.down = new T.Vector3(Math.sin(az), 0, -Math.cos(az)), tanS = this.tanS = Math.tan(plan.slope * D);
    this.across = new T.Vector3(d.z, 0, -d.x);
    this.origin = new T.Vector3(p0.x, -plan.depth, p0.z);
    // the ship's heading (world): her +z (bow) is (sin h, cos h); upright on the slope, her waterline plane in it
    const h = this.heading = Math.PI - plan.heading * D;
    ship.heading=h;
    const n = new T.Vector3(tanS * d.x, 1, tanS * d.z).normalize();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), h));
    // (keel up: turned over about her own length, and resting so much higher on her deck edge)
    if (plan.roll) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), plan.roll * D));
    // (trimmed by the bow: about her own beam axis, bow down)
    if (plan.trim) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), plan.trim * D));
    ship.fixedPose = { position: this.origin.clone().add(new T.Vector3(0, plan.rise ?? 0, 0)), quaternion: q };
    ship.sinkDrop = 0;
    ship.root.position.copy(ship.fixedPose.position); ship.root.quaternion.copy(q); ship.root.updateMatrixWorld(true);
    this.uniforms.uWreckOrigin.value.copy(this.origin);
  }

  // height of the bottom at a world point (the hull's waterline plane through the origin is 0)
  // a point given on a site plan, metres east and north of the wreck's stern, in the world
  siteToWorld(e, n) {
    const s = this.app.ship, h = this.heading;
    return new T.Vector3(this.origin.x + Math.sin(h) * s.zMin + e, this.origin.y, this.origin.z + Math.cos(h) * s.zMin - n);
  }
  // the undisturbed bottom: the slope and its swells, without what the wreck did to it
  groundBase(x, z) {
    const u = (x - this.origin.x) * this.down.x + (z - this.origin.z) * this.down.z;
    return this.origin.y - this.tanS * u + 1.4 * fbm(x / 90, z / 90, 3) + .35 * fbm(x / 7, z / 7, 2);
  }

  height(x, z) {
    if (WRECKS[this.app.ship.id].height) return WRECKS[this.app.ship.id].height(this, x, z);
    const r = new T.Vector3(x - this.origin.x, 0, z - this.origin.z), u = r.dot(this.down), v = r.dot(this.across), plan = WRECKS[this.app.ship.id], sc = plan.scar;
    let y = -this.tanS * u + 7 * fbm(x / 260, z / 260, 3) + .6 * fbm(x / 9, z / 9, 2);
    // the slide scar: a trough from the place she first struck down to the wreck, hummocky, and the lobe of
    // churned sediment pushed out ahead of her
    if (u > -sc.length - 60 && u < sc.beyond) {
      const widen = T.MathUtils.smoothstep(u, -760, -330)*(1-.65*T.MathUtils.smoothstep(u,-150,20));
      const w = (48+(sc.width-48)*widen)/2, a = Math.abs(v-scarOffset(u)) / w;
      if (a < 1.4) {
        const along = T.MathUtils.smoothstep(u, -sc.length - 60, -sc.length + 80);
        const trough = (1 - T.MathUtils.smoothstep(a, .7, 1.05)) * along * (u < 0 ? 1 : 1 - u / sc.beyond);
        const levee = Math.exp(-(((a - 1.05) / .12) ** 2)) * along * 1.2;
        const lobe = u > -60 ? Math.exp(-(((u - 60) / 90) ** 2)) * (1 - T.MathUtils.smoothstep(a, .6, 1.2)) * 4 : 0;
        y += -sc.depth * trough + levee + lobe + 1.4 * trough * fbm(x / 6, z / 6, 2);
      }
      // the crater where the hull first struck, bow first (Cameron 2002)
      const cu = u + sc.length - 40, cr = Math.hypot(cu, v-scarOffset(-sc.length)) / 95;
      if (cr < 1.6) y += -6 * Math.max(0, 1 - cr * cr) + 2.5 * Math.exp(-(((cr - 1.15) / .2) ** 2));
    }
    // The sediment avalanche continues south beyond the stopped hull. It is a
    // broad irregular depositional lobe, not an extra ship track or another crater.
    if(u>35&&u<570){
      const t=(u-35)/535,centre=95+25*Math.sin(t*Math.PI),width=160*Math.sin(Math.PI*t)**.55;
      const a=Math.abs(v-centre)/Math.max(width,1);
      if(a<1.2)y+=(1-T.MathUtils.smoothstep(a,.75,1.15))*Math.sin(Math.PI*t)*(2.3+1.1*fbm(x/24,z/24,2));
    }
    // sediment heaped against the sides of the hull
    const s = this.app.ship, hl = new T.Vector3(x - this.origin.x, 0, z - this.origin.z).applyAxisAngle(new T.Vector3(0, 1, 0), -this.heading);
    const L = s.zMax - s.zMin, zc = (s.zMax + s.zMin) / 2, t = (hl.z - zc) / (L / 2);
    if (Math.abs(t) < 1.15) {
      const half = s.halfBeam * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(t)) ** 3)), out = Math.abs(hl.x) - half;
      // Sediment is piled at the ploughing bow; no fabricated continuous berm
      // around both sides of the hull that would make the stern look excavated.
      if (out > -2) y += 1.6 * T.MathUtils.smoothstep(hl.z-zc,35,95) * Math.exp(-Math.max(out, 0) / 9) * (1 - T.MathUtils.smoothstep(Math.abs(t), .95, 1.15));
      // The mud line along the hull (Mearns 2001; Schmid 2003): the bow "deeply entrenched"; from the bow turrets
      // aft it falls below the boot-topping; amidships the openings beneath the main belt abreast the bridge are
      // in view; aft it "recedes enough to see the screws and the remaining rudder". Metres from the design
      // waterline: +3 at the stem (the 24 May hit near the waterline and the painted bow wave above it are
      // photographed), -1 by Anton, -7.2 amidships, -8.4 at the screws. Amidships and aft that is the undisturbed
      // slope itself (the waterline stands plan.rise over it, trimmed plan.trim by the bow); forward of the bridge
      // it is silt she ploughed up, heaped against the bow and spread out ahead of it.
      const plane=-this.tanS*u, zz=hl.z-zc, wl=(plan.rise??0)-zz*Math.tan((plan.trim??0)*D);
      const embed=zz>40?(zz<95?T.MathUtils.lerp(-7.2,-1,T.MathUtils.smoothstep(zz,40,95)):T.MathUtils.lerp(-1,3,T.MathUtils.smoothstep(zz,95,126)))
        :T.MathUtils.lerp(-7.2,-8.4,T.MathUtils.smoothstep(-zz,68,101));
      // (the heap at the bow runs on some 40 m ahead of the stem, lower and wider as it goes)
      const reachT=zz>0?1.35:1.15,footprint=(1-T.MathUtils.smoothstep(Math.abs(hl.x),half+7,half+30+Math.max(0,zz-100)*.4))*(1-T.MathUtils.smoothstep(Math.abs(t),1,reachT));
      const ahead=Math.max(0,hl.z-s.zMax),mud=Math.max(0,wl+embed)*Math.exp(-ahead/22)+Math.min(0,wl+embed);
      y=T.MathUtils.lerp(y,plane+mud+.22*fbm(x*1.2,z*1.2,2)+.6*fbm(x/14,z/14,2)*T.MathUtils.smoothstep(zz,60,110),footprint);
    }
    // The hull slid bow first and stopped with the bow "deeply entrenched": the silt it ploughed up lies heaped
    // ahead of the stem and along the bow's flanks (shape illustrative; the stem's hits near the waterline stay
    // in view, as photographed).
    {
      const ahead = hl.z - s.zMax, reach = 14 + Math.max(0, ahead) * .45;
      if (ahead > -40 && ahead < 48 && Math.abs(hl.x) < reach + 12) {
        const plane = -this.tanS * u;
        const ridge = 2.2 * Math.exp(-(((ahead - 9) / 8) ** 2)) + .5 * Math.exp(-(((ahead + 16) / 12) ** 2));
        const target = plane - .5 + ridge * (1 - T.MathUtils.smoothstep(Math.abs(hl.x), reach * .45, reach)) + .3 * fbm(x * .9, z * .9, 2);
        const f = (1 - T.MathUtils.smoothstep(ahead, 20, 48)) * (1 - T.MathUtils.smoothstep(Math.abs(hl.x), reach, reach + 12));
        y = Math.max(y, T.MathUtils.lerp(y, target, f));
      }
    }
    return this.origin.y+y;
  }

  // ---------------------------------------------------------------- what the sea did to her
  wreckShip(plan) {
    const app = this.app, ship = this.app.ship, keep = this.keep, model = ship.model;
    const armNodes=new Set([...(ship.turrets?.mounts??[]),...(ship.turrets?.directors??[])].map(m=>m.node));
    const armed = (o) => { for (let p = o; p; p = p.parent) if (armNodes.has(p)) return true; return false; };
    const skip = (o) => armed(o) || /flag|crew|fallen|torn_limb|blood/i.test(o.name);
    model.updateMatrixWorld(true);
    // the stern aft of frame 10.5: gone, never found
    const zCut = this.sternCut = sternBreakStation(ship,plan.sternFrame);
    for(const part of cutOut(ship,c=>BARBETTES.some(b=>Math.hypot(c.x-b.x,c.z-b.z)<b.r-.36&&c.y>b.y-6.55&&c.y<b.y+.12),skip))part.geometry.dispose();
    // Bruno's rim torn open (wreck-detail.js BRUNO_GAP: Magellan 2024-25; the bearing inferred): the ring above the
    // deck gone over the gap, its ends ragged (the ring's armour stands out to ~2 m beyond the well's radius)
    {const b=BARBETTES.find(x=>x.id===BRUNO_GAP.id),a0=BRUNO_GAP.az*D,half=BRUNO_GAP.width*D/2;
     for(const part of cutOut(ship,c=>{const dx=c.x-b.x,dz=c.z-b.z,rr=Math.hypot(dx,dz);if(rr<b.r-.6||rr>b.r+2.3||c.y<b.y-3.6)return false;
       const d=Math.abs(((Math.atan2(-dz,dx)-a0)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI);
       return d<half*(.75+.25*Math.sin(c.y*4.1+rr))&&c.y>b.y-3.4*(1-(d/half)**2)+.3*Math.sin(d*23);},skip))part.geometry.dispose();}
    for (const part of splitWreckPlane(ship,'z',zCut,()=>true,(o)=>/crew|fallen|torn_limb|blood/i.test(o.name),keep))part.geometry.dispose();
    // Mearns' stern photo: broad transverse deck edge. It was a structural failure,
    // not an explosion chewing seven metres of shell plating into a flared cone.
    {
      const inv = model.matrixWorld.clone().invert(), meshes = [];
      model.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !armed(o) && !/crew|fallen|torn_limb|blood|flag/i.test(o.name)) meshes.push(o); });
      for (const o of meshes) {
        const g = shapeSternBreak(o.geometry, inv.clone().multiply(o.matrixWorld), zCut);
        if (!g) continue; if (keep.geometry.get(o) !== o.geometry) o.geometry.dispose(); o.geometry = g;
      }
      // Internal plating must meet the displaced edge, not the old cutting plane.
      for (const edge of keep.fractureEdges??[]) for (const p of edge) {
        const v=sternLip(new T.Vector3(...p),zCut);p.splice(0,3,...v.toArray());
      }
    }
    // 2001 photographs show a remaining rudder and the screws. Do not remove both rudders wholesale.
    for(const r of ship.rudders){
      const centre=new T.Box3().setFromObject(r.node).getCenter(new T.Vector3());model.worldToLocal(centre);
      if(centre.x>0){keep.visible.set(r.node,r.node.visible);r.node.visible=false;} // port lost; starboard imaged in 2001
    }
    // the funnel sheared at its base, the main mast and the bridge tower: into the debris field (clean breaks)
    const pieces = {
      funnel: splitWreckPlane(ship,'y',13.6,c=>Math.abs(c.x)<6.7&&c.y<38&&c.z>1&&c.z<15.8,skip,keep),
      mainmast: cutOut(ship, (c) => Math.abs(c.x) < 7 && ((c.y > 21 && c.z > -25 && c.z < -9) || (c.y > 17 && Math.hypot(c.x, c.z + 14) < 1.4)), skip),
      // The tower broke away aft of the conning tower, above the forward half of the Lower Mast Deck, and lies
      // inverted up-slope, "remarkably intact" (Mearns 2001: foretop, gunnery control station, searchlight decks,
      // Admiral's Bridge, Upper Mast Deck).
      foremast: splitWreckPlane(ship,'y',16.8,c=>Math.abs(c.x)<10&&c.z>16&&c.z<32.5,skip,keep),
    };
    // The bridge as Magellan filmed it in 2024-25 (Etim2mVyKW8, with Drachinifel and J. Lavender's commentary): a big
    // shell hole on the centreline high in the front of the enclosed command bridge (Schutzstand) over the open
    // bridge; a hit that nicked the coaming and went into the conning tower; the tower's port door blown off its
    // hinges; a 16-in shell from Rodney that ploughed a trench through the deck to starboard. Heights from the
    // model's own forward superstructure (measured in game: the forward face at z ~42 for y 18-20, the conning
    // tower behind it, z 37-41, to y ~20.5); sizes and the trench's line INFERRED from the frames.
    {
      const holes=[
        {centre:new T.Vector3(0,19.2,42.0),radii:new T.Vector3(1.4,1.0,1.0),seed:3.1,petal:1.2,n:[0,0,1]},   // Schutzstand front
        {centre:new T.Vector3(-.4,20.2,40.9),radii:new T.Vector3(.8,.7,.8),seed:5.7,petal:.8,n:[0,0,1]},     // into the conning tower
        {centre:new T.Vector3(2.9,19.3,36.5),radii:new T.Vector3(.6,.9,.7),seed:7.3,petal:.4,n:[1,0,0]},     // its port door
        {centre:new T.Vector3(-4.2,16.9,38.5),radii:new T.Vector3(3.0,.6,1.0),seed:9.9,petal:1.8,n:[0,1,0]}, // the trench, starboard
      ];
      model.updateMatrixWorld(true);
      const inv=model.matrixWorld.clone().invert(),meshes=[];
      model.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||skip(o))return;for(let a=o;a;a=a.parent)if(!a.visible)return;meshes.push(o);});
      for(const o of meshes){const g=blastHole(o.geometry,inv.clone().multiply(o.matrixWorld),{holes});if(!g)continue;if(keep.geometry.get(o)!==o.geometry)o.geometry.dispose();o.geometry=g;}
    }
    // Directors (Mearns 2001): the conning tower's director and 7 m rangefinder are missing; the four AA
    // directors' SL-8 sights and domes are missing (their cylindrical bases are part of the hull); the after
    // gunnery control station is intact but for its 10.5 m rangefinder; the foretop station went with the
    // tower, its 10.5 m rangefinder "found nearby". The 15 cm directors on the bridge wings stay.
    const dirs = ship.turrets?.directors ?? [], mains = dirs.filter((d) => d.group === 'main').sort((a, b) => b.pivot.y - a.pivot.y);
    const foretop = mains[0], conning = mains.find((d) => d.pivot.z > 30 && d !== foretop), after = mains.find((d) => d.pivot.z < 0);
    const hideNode = (n) => { if (!n) return; keep.visible.set(n, n.visible); n.visible = false; };
    // (the model files the two forward SL-8 'Wackeltopf' domes beside the tower as its secondary directors: they
    // are AA directors, and missing on both sides - Mearns 2001, superstructure photo 11)
    for (const d of dirs) if (d.group === 'aa' || (d.group === 'secondary' && Math.abs(d.pivot.x) > 4 && d.pivot.z > 15)) hideNode(d.node);
    hideNode(conning?.node);
    // a director's rangefinder: the arms reaching out sideways beyond its hood, in the director's own frame
    const armsOf = (d) => {
      if (!d) return [];
      model.updateMatrixWorld(true);
      const inv = d.node.matrixWorld.clone().invert(), toModel = model.matrixWorld.clone().invert(), out = [], meshes = [], section = new T.Box3();
      d.node.traverse((o) => { if (o.isMesh) meshes.push(o); });
      for (const m of meshes) {
        const g = m.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, at = (t) => (idx ? idx.getX(t) : t);
        const L = inv.clone().multiply(m.matrixWorld), kept = [], taken = [], c = new T.Vector3(), p = new T.Vector3();
        for (let t = 0; t < n; t += 3) {
          c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(pos, at(t + k)).applyMatrix4(L)); c.multiplyScalar(1 / 3);
          const arm = Math.abs(c.x) > 2.6; (arm ? taken : kept).push(at(t), at(t + 1), at(t + 2));
          if (arm) for (let k = 0; k < 3; k++) section.expandByPoint(p.fromBufferAttribute(pos, at(t + k)).applyMatrix4(L));
        }
        if (!taken.length) continue;
        m.geometry = compactIndexed(g, kept);
        const part = new T.Mesh(compactIndexed(g, taken), m.material); part.name = 'wreck-piece:rangefinder';
        part.matrixAutoUpdate = false; part.matrix.copy(toModel.clone().multiply(m.matrixWorld)); out.push(part);
      }
      // the tube between the arms, inside the hood on the ship: the rangefinder came away in one piece
      if (out.length && !section.isEmpty()) {
        const sz = section.getSize(new T.Vector3()), mid = section.getCenter(new T.Vector3()), r = Math.min(sz.y, sz.z) * .42;
        const tube = new T.Mesh(new T.CylinderGeometry(r, r, 5.4, 20).rotateZ(Math.PI / 2).translate(0, mid.y, mid.z), out[0].material);
        tube.name = 'wreck-piece:rangefinder-tube'; tube.matrixAutoUpdate = false; tube.matrix.copy(toModel.clone().multiply(d.node.matrixWorld)); out.push(tube);
      }
      return out;
    };
    for (const part of armsOf(after)) part.geometry.dispose();
    const rangefinder = armsOf(foretop);
    const groups = [];
    for (const [what, along, across, lie] of plan.debris) {
      const g = new T.Group(); g.name = 'debris:' + what;
      for (const part of pieces[what] ?? []) g.add(part);
      if (what === 'foremast' && foretop) {
        // the foretop station rides with the tower (in model coordinates, as the cut pieces are)
        keep.parents.push([foretop.node, foretop.node.parent, foretop.node.matrix.clone(), foretop.node.position.clone(), foretop.node.quaternion.clone()]);
        model.updateMatrixWorld(true);
        const local = model.matrixWorld.clone().invert().multiply(foretop.node.matrixWorld);
        g.add(foretop.node); foretop.node.matrix.copy(local); foretop.node.matrix.decompose(foretop.node.position, foretop.node.quaternion, foretop.node.scale);
      }
      groups.push([g, along, across, lie]);
      if (what === 'foremast' && rangefinder.length) {
        const r = new T.Group(); r.name = 'debris:rangefinder'; for (const p of rangefinder) r.add(p);
        // the tube between the two arms (inside the hood on the ship): the same tube, closing the gap
        groups.push([r, along + 22, across - 14, 15]);
      }
    }
    // the main turrets, upside down where they came down (those that fell in the sinking are taken from there)
    for (const m of ship.turrets?.mounts ?? []) {
      if(!Object.hasOwn(plan.turrets,m.id))continue;
      const at = plan.turrets[m.id];
      const node = m.node, g = new T.Group(); g.name = 'debris:' + m.id;
      const fall = app.sinking?.turrets.find((x) => x.node === node);
      keep.parents.push([node, fall?.parent ?? node.parent, node.matrix.clone(), fall?.at ?? node.position.clone(), fall?.q ?? node.quaternion.clone()]);
      node.visible = true; ship.model.attach(node);
      g.attach(node);
      if(at)groups.push([g, at[0], at[1], 180, true]);
      else {g.name='unlocated:'+m.id;g.visible=false;keep.added.push(g);}
    }
    // Each piece: centred on itself, laid on its side or roof, turned anyhow, laid down parallel to the 14.5°
    // slope and settled into the silt so that no end of it stands off the bottom.
    const slopeUp = new T.Vector3(this.tanS * this.down.x, 1, this.tanS * this.down.z).normalize();
    for (const [g, along, across, lie, turret] of groups) {
      g.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3());
      const holder = new T.Group(); holder.name = g.name;
      for (const ch of [...g.children]) { holder.attach(ch); }
      for (const ch of holder.children) { ch.position.sub(c); ch.updateMatrix(); }
      const spin = hash(along, across) * Math.PI * 2;
      holder.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), slopeUp)
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), spin))
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), lie * D));
      const pos = this.origin.clone().addScaledVector(this.down, along).addScaledVector(this.across, across);
      holder.position.copy(pos); holder.updateMatrixWorld(true);
      // height of each vertex over the bottom beneath it: the lowest is pressed in (a gunhouse roof-first, deep)
      // (by the bulk of the piece, not its lowest point: a topmast or a yard sticking out goes into the silt
      // rather than holding the piece up off it)
      const ds = [], v = new T.Vector3();
      holder.traverse((o) => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 400));
        for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); ds.push(v.y - this.height(v.x, v.z)); }
      });
      ds.sort((a, b) => a - b);
      const low = ds[Math.floor(ds.length * (turret ? 0 : .04))] ?? 0, high = ds[ds.length - 1] ?? 0;
      holder.position.y += -low - (turret ? (high - low) * .82 : .9);
      this.app.scene.add(holder); keep.added.push(holder);
    }
    // The two aircraft crane jibs: gone from their pedestals amidships (Schmid 2003 shows the bare pedestals);
    // one lies "intact" across the forward edge of Caesar's barbette (Mearns 2001, upper deck photo 16). The
    // model's port jib is laid there: heel on the forward end of the after superstructure, the jib sloping down
    // across the lip, its head on the deck beyond. Which jib it was and its exact lie are illustrative.
    {
      const armed2 = (o) => armed(o) || /recessed|torn|battle|exposed/.test(o.name);
      const [portJib, stbdJib] = detachParts(ship, [new T.Box3(new T.Vector3(5, 7.5, 2.4), new T.Vector3(16.2, 20.2, 15.8)), new T.Box3(new T.Vector3(-16, 7.6, 2.3), new T.Vector3(-4.4, 22.2, 17.4))], armed2, [9, 9]);
      for (const p of stbdJib) p.geometry.dispose();
      if (portJib.length) {
        // its axis: the two vertices farthest apart; the heel is the outboard (pedestal) end
        const pts = []; const v = new T.Vector3();
        for (const p of portJib) { const pos = p.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 300)); for (let i = 0; i < pos.count; i += step) pts.push(v.fromBufferAttribute(pos, i).applyMatrix4(p.matrix).clone()); }
        let a = pts[0], b = pts[0], far = 0; for (const p of pts) { const d = p.distanceTo(pts[0]); if (d > far) { far = d; a = p; } } far = 0; for (const p of pts) { const d = p.distanceTo(a); if (d > far) { far = d; b = p; } }
        const heel = Math.abs(a.x) > Math.abs(b.x) ? a : b, head = heel === a ? b : a, len = heel.distanceTo(head);
        const H = new T.Vector3(6, 13.7, -38.2), dir = new T.Vector3(-12, -5.7, -12.8).normalize();
        const q = new T.Quaternion().setFromUnitVectors(head.clone().sub(heel).normalize(), dir);
        const move = new T.Matrix4().makeTranslation(H.x, H.y, H.z).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(-heel.x, -heel.y, -heel.z));
        const holder = new T.Group(); holder.name = 'wreck-fallen-crane';
        for (const p of portJib) { p.matrix.premultiply(move); holder.add(p); }
        model.add(holder); keep.added.push(holder);
        holder.userData.length = len;
      }
    }
    // Loose boats were swept away; keep their crutches rather than intact motor launches on the wreck.
    model.traverse(o=>{if(/^hanging:.*(?:boat|launch|pinnace)/i.test(o.name)){keep.visible.set(o,o.visible);o.visible=false;}});
    // the men's bodies and everything loose went with the sea; in the wreck no human remains have been seen
    model.updateMatrixWorld(true);
  }

  // the material patch for age and silt on every material of the wreck (put back on the way up)
  ageMaterials(on) {
    const mats = new Set(), u = this.uniforms;
    const collect = (root) => root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial) mats.add(m); });
    collect(this.app.ship.root); for (const o of this.keep.added) collect(o);
    for (const m of mats) {
      if (on) {
        this.keep.materials.set(m, [m.onBeforeCompile, m.customProgramCacheKey]);
        const base = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), interior = !!m.userData?.wreckInterior, backDark = !!m.userData?.wreckBackDark;
        m.onBeforeCompile = (sh, r) => {
          base?.call(m, sh, r);
          Object.assign(sh.uniforms, u);
          sh.fragmentShader=sh.fragmentShader
            .replace('gl_FragColor.rgb = aerialPerspective(gl_FragColor.rgb, vShipWorld, cameraPosition);','')
            .replace('directLight.color *= cloudShadowAt(vShipWorld);','')
            .replace('float wetZone = (1.0 - smoothstep(0.3, 2.5, vShipWorld.y)) * step(-2.0, vShipWorld.y);','float wetZone = 0.0;');
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWreckW;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvWreckW=(modelMatrix*vec4(transformed,1.0)).xyz;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (interior ? '#define WRECK_INTERIOR\n' : '') + (backDark ? '#define WRECK_BACKDARK\n' : '') + WRECK_DECL)
            .replace('#include <lights_physical_fragment>', WRECK_FRAG+'\n#include <lights_physical_fragment>');
        };
        m.customProgramCacheKey = () => key() + '|wreck-v6' + (interior ? 'i' : '') + (backDark ? 'b' : '');
      } else {
        const k = this.keep.materials.get(m); if (!k) continue;
        m.onBeforeCompile = k[0]; m.customProgramCacheKey = k[1];
      }
      m.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- the bottom, the lamps, the marine snow
  build(plan) {
    const group = new T.Group(); group.name = 'Дно';
    // the bottom: a grid fine round the wreck and coarse far out (x = R(a t + (1-a) t^3)), reaching up the slide
    const N = 320, R = SITE_HALF, a = .18, map = (t) => R * (a * t + (1 - a) * t * t * t);
    const shift = new T.Vector3();
    const pos = new Float32Array((N + 1) * (N + 1) * 3), col = new Float32Array((N + 1) * (N + 1) * 3), idx = [];
    const sc = plan.scar;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const k = j * (N + 1) + i, x = this.origin.x + shift.x + map(i / N * 2 - 1), z = this.origin.z + shift.z + map(j / N * 2 - 1);
      const y = this.height(x, z);
      pos.set([x, y, z], k * 3);
      // pale foraminiferal ooze; the slide's churned, darker sediment from deeper down; old surface beyond
      const r = new T.Vector3(x - this.origin.x, 0, z - this.origin.z), u = r.dot(this.down), v = sc ? Math.abs(r.dot(this.across)-scarOffset(u)) : 0;
      const inScar = sc && u > -sc.length && u < sc.beyond && v < sc.width * .5 ? 1 - T.MathUtils.smoothstep(v, sc.width * .3, sc.width * .5) : 0;
      const n = .9 + .2 * noise(x / 4, z / 4) + .12 * fbm(x / 40, z / 40, 2);
      const base = plan.floor?.base ?? [.60, .56, .49], churned = plan.floor?.churned ?? [.50, .47, .43];
      for (let c = 0; c < 3; c++) col[k * 3 + c] = (base[c] + (churned[c] - base[c]) * inScar) * n;
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .97, metalness: 0 });
    // bioturbation: the small mounds and burrows that cover the abyssal floor (normal and tone, by world position)
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWreckInverse={value:this.app.ship.model.matrixWorld.clone().invert()};
      sh.uniforms.uWreckProfile={value:this.app.ship.hullProfile};
      sh.uniforms.uWreckEnds={value:new T.Vector2(this.app.ship.zMin,this.app.ship.zMax)};
      // (where a hull broke in two, its outline ends at the break)
      sh.uniforms.uWreckCut={value:plan.hullEnd??1e4};
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeaW;').replace('#include <project_vertex>', '#include <project_vertex>\nvSeaW=(modelMatrix*vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 uWreckInverse; uniform sampler2D uWreckProfile; uniform vec2 uWreckEnds; uniform float uWreckCut;\nvarying vec3 vSeaW;\n' + WRECK_DECL.replace(/varying vec3 vWreckW;|uniform float uWreckAge, uWreckSilt;|uniform vec3 uWreckOrigin;/g, ''))
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
vec3 hullP=(uWreckInverse*vec4(vSeaW,1.)).xyz;
float hullT=(hullP.z-uWreckEnds.x)/(uWreckEnds.y-uWreckEnds.x);
float halfHull=texture2D(uWreckProfile,vec2(clamp(hullT,0.,1.),.5)).r;
// Keep real sediment under the hull and screws. Only the open barbette wells need a local cutout.
${plan.wells?`if(length(hullP.xz-vec2(-.019,80.374))<4.89||length(hullP.xz-vec2(.004,62.027))<4.82||
   length(hullP.xz-vec2(.001,-49.318))<5.37||length(hullP.xz-vec2(.009,-67.7))<4.88)discard;`:''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
// Silt inside the hull's outline (seen through holes, the stern break, the barbette wells) lies in the dark of the
// flooded hull, not in the lamps' or survey light.
{ vec3 hp=(uWreckInverse*vec4(vSeaW,1.)).xyz; float t=(hp.z-uWreckEnds.x)/(uWreckEnds.y-uWreckEnds.x);
  float hb=texture2D(uWreckProfile,vec2(clamp(t,0.,1.),.5)).r;
  float inside=step(0.,t)*step(t,1.)*step(hp.z,uWreckCut)*(1.-smoothstep(hb-1.2,hb-.2,abs(hp.x)));
  diffuseColor.rgb*=mix(1.,.07,inside); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec2 q=vSeaW.xz; float e=.15; float h0=wkN(vec3(q*1.7,0.)),hx=wkN(vec3((q+vec2(e,0.))*1.7,0.)),hz=wkN(vec3((q+vec2(0.,e))*1.7,0.));
  vec3 bump=vec3(h0-hx,0.,h0-hz)*1.4; normal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz); }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.86+.28*wkN(vec3(vSeaW.xz*.9,1.));');
    };
    mat.customProgramCacheKey = () => 'abyss-floor-v3-' + (plan.wells ? 'w' : 'n');
    const floor = new T.Mesh(g, mat); floor.name = 'seabed'; floor.receiveShadow = true;
    group.add(floor);buildSiteEdge(this,group);
    // marine snow round the eye, lit where the lamps reach
    const S = 3200, sg = new T.BufferGeometry(), off = new Float32Array(S * 3);
    for (let i = 0; i < off.length; i++) off[i] = Math.random();
    sg.setAttribute('position', new T.BufferAttribute(off, 3));
    this.snowU = { uCam: { value: new T.Vector3() }, uFwd: { value: new T.Vector3() }, uTime: { value: 0 }, uLamps: { value: 1 }, uBright: { value: 1 }, uViewH: { value: 800 } };
    const snow = new T.Points(sg, new T.ShaderMaterial({
      uniforms: this.snowU, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
uniform vec3 uCam, uFwd; uniform float uTime, uLamps, uBright, uViewH; varying float vL;
void main(){
  vec3 box=vec3(40.0), drift=vec3(.05,-.12,.03)*uTime+vec3(sin(position.y*40.0+uTime*.3),0.0,cos(position.x*40.0+uTime*.25))*.4;
  vec3 p=mod(position*box+drift-uCam+box*.5,box)-box*.5+uCam;
  vec3 r=p-uCam; float d=length(r);
  float cone=smoothstep(.72,.93,dot(r/d,uFwd));
  vL=uBright*mix(.35,cone/(1.0+d*d*.02),uLamps)*smoothstep(.8,2.0,d)*smoothstep(20.0,12.0,d);
  vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
  gl_PointSize=max(1.0,(.02+.02*fract(position.z*91.0))*uViewH/-mv.z);
}`,
      fragmentShader: /* glsl */`
varying float vL;
void main(){ vec2 c=gl_PointCoord*2.0-1.0; float a=max(0.0,1.0-dot(c,c)); gl_FragColor=vec4(vec3(.85,.9,.95)*vL*a,1.0); }`,
    }));
    snow.frustumCulled = false; snow.renderOrder = 15; snow.name = 'marine-snow';
    group.add(snow);
    return group;
  }

  lights(on) {
    const app = this.app;
    if (!on) { for (const l of this.lamps ?? []) {l.removeFromParent();l.target?.removeFromParent();l.dispose?.();} this.lamps = null; return; }
    // two lamps on the vehicle a metre either side of the camera, as on the submersibles and ROVs that filmed
    // her (HMI lamps of some 20,000 lm each), and the soft light of the survey view
    const lamp = (x) => { const l = new T.SpotLight(0xf2f4ff, 1, 90, 34 * D, .55, 2); l.position.set(x, -.6, 0); l.castShadow = x > 0; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0005; return l; };
    this.lamps = [lamp(1.4), lamp(-1.4), new T.HemisphereLight(0x8fa6c0, 0x2a2622, 0), new T.DirectionalLight(0xc8d4e6, 0)];
    for (const l of this.lamps) app.scene.add(l), l.target && app.scene.add(l.target);
  }

  // every frame: the lamps with the eye, the sun and sky put out, the snow round the camera
  update(dt) {
    if (!this.active) return;
    const app = this.app, cam = app.camera, U = app.U, K = app.preExposure ?? 1;
    this.lighting=app.waterOff||app.inspectionLight?'survey':'lamps';
    const inspection=app.waterOff||app.inspectionLight, depth=Math.max(0,-cam.position.y), dark=inspection?1:T.MathUtils.smoothstep(depth,20,180);
    // With the water shown it is the real sea: the surface to the horizon under the sky, the weather and the hour
    // of the sinking above it (the scene's own environment, untouched), the daylight dying away below; only with
    // the water hidden is the site a cut-out square for survey.
    const live=!app.waterOff,above=cam.position.y>app.rig.waterHeight+.25;
    this.surfaceLive=live&&above;
    const bounds=app.oceanU.uSiteBounds.value;
    const grid=app.oceanMesh.geometry.attributes.position;
    bounds.set(this.origin.x,this.origin.z,live?0:SITE_HALF,Math.abs(grid.getX(0)));
    app.oceanU.uShipMask.value=0;app.oceanU.uEscCount.value=0;app.oceanU.uTorpCount.value=0;
    if(!this.surfaceLive)U.uFogParams.value.x=0;
    const edge=this.group.getObjectByName('site-boundary');if(edge)edge.visible=!live;
    this.submerged=cam.position.y<app.rig.waterHeight+.3;
    app.keyLight.intensity *= 1-dark; app.scene.environmentIntensity *= 1-dark;
    if(dark>.999){U.uFogParams.value.x=0;U.uOvercast.value=1;U.uFogColor.value.setScalar(0);U.uLightning.value=0;U.uWetness.value=0;}
    const fwd = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), right = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const lamps = this.lighting === 'lamps', [a, b, hemi, dir] = this.lamps;
    // A fixed vehicle-camera exposure. Autoexposing the black abyss would turn backscatter into a grey wall.
    const exposure=(lamps?180:18)/K, au=app.post.adaptPass.uniforms;
    // The cropped site has no sky in the exposure meter. Do not brighten the small water tile to white.
    const siteExposure=T.MathUtils.lerp(.9/K,exposure,dark);
    // (above the open sea and in its upper, daylit water the eye adapts to the day as at the surface, main.js:
    // the water bright and blue under the waves, dimming as the camera goes down into the twilight; below
    // ~170 m the vehicle camera's fixed exposure for the lamps takes over)
    if(inspection||dark>.97){au.uMinExp.value=siteExposure;au.uMaxExp.value=siteExposure;}
    if(dark>.999)app.post.finalPass.uniforms.uTint.value.set(1,1,1);
    for(const [o] of this.keep.visible)o.visible=false;
    // The 1941 tableau is illustrative; WWII ships do not appear in a 2026 survey.
    for(const [o] of this.surfaceObjects)o.visible=false;
    app.effects.battle.setEnabled(false);
    // the sea, the wind and the rain heard above the water; nothing from the surface at the bottom
    app.audio.setPaused?.(!this.surfaceLive);
    const floor=this.height(cam.position.x,cam.position.z)+.8;
    const inSite=Math.abs(cam.position.x-this.origin.x)<SITE_HALF&&Math.abs(cam.position.z-this.origin.z)<SITE_HALF;
    if(inSite&&cam.position.y<floor){cam.position.y=floor;cam.lookAt(app.rig.orbit.target);cam.updateMatrixWorld();}
    cam.near=Math.max(.12,Math.min(5,app.rig.orbit.dist*.002,Math.max(.24,cam.position.y-floor)*.25));cam.updateProjectionMatrix();
    for (const [l, side] of [[a, 1], [b, -1]]) {
      // ~25,000 cd each: 1 scene unit of irradiance is ~31,650 lux
      l.intensity = lamps ? 1.4 * K*dark : 0;
      l.position.copy(cam.position).addScaledVector(right, side * 1.4).addScaledVector(up, -.6);
      l.target.position.copy(l.position).addScaledVector(fwd, 10).addScaledVector(right, -side * .6); l.target.updateMatrixWorld();
    }
    // Broad inspection fill and an oblique key make folds and torn edges legible.
    hemi.intensity = lamps ? 0 : .025 * K*dark; dir.intensity = lamps ? 0 : .09 * K*dark;
    dir.position.copy(cam.position).add(new T.Vector3(70, 65, 20)); dir.target.position.copy(cam.position); dir.target.updateMatrixWorld();
    this.group.getObjectByName('marine-snow').visible=!inspection&&inSite&&depth>2;
    const su = this.snowU; su.uCam.value.copy(cam.position); su.uFwd.value.copy(fwd); su.uTime.value += dt; su.uLamps.value = lamps ? 1 : 0;
    su.uBright.value = (lamps ? .0001 : .00006) * K *dark* (this.state === 'fresh' ? 3 : 1); su.uViewH.value = app.renderer.domElement.height;
  }

  // the water itself (underwater.js): no daylight at this depth, the lamps' light lost to absorption and
  // backscatter within ~20 m, or the clear, conventional survey view
  water(u) {
    const lamps = this.lighting === 'lamps', K = this.app.preExposure ?? 1, fresh = this.state === 'fresh';
    u.uSurface.value = this.app.rig.waterHeight;
    u.uSiteMin.value.set(this.origin.x-SITE_HALF,this.siteBottom,this.origin.z-SITE_HALF);
    u.uSiteMax.value.set(this.origin.x+SITE_HALF,u.uSurface.value,this.origin.z+SITE_HALF);
    const depth=Math.max(0,-this.app.camera.position.y);
    const blend=T.MathUtils.smoothstep(depth,140,220);
    u.uDiffuse.value.multiplyScalar(1-blend);
    u.uAttenuation.value.lerp(new T.Vector3(.115,.065,.045),blend);
    u.uVisibility.value=T.MathUtils.lerp(u.uVisibility.value,lamps?(fresh?15:30):1800,blend);
    u.uInscatter.value.lerp(new T.Vector3(.000004,.000007,.000009).multiplyScalar(K*(fresh?2:1)),blend);
    if(this.app.waterOff||this.app.inspectionLight){u.uAttenuation.value.setScalar(0);u.uInscatter.value.setScalar(0);}
  }
}
