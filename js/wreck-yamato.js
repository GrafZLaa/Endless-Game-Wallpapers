// Yamato on the bottom of the East China Sea, some 345 m down (found 1985; surveyed 1999 and, by Kure City with
// the ROV Hakuyo, in May 2016 over some 450 x 400 m). This follows the 2016 survey: its 3-D renders and the
// Yamato Museum's 1/350 model built from it, with its key of the parts (research/user-refs; the user's photos):
//   - the after part (艦尾部) upside down, its stern to the east; only some 55 m from the stern are still a hull
//     (screws, shafts, rudders uppermost); forward of the hole torn in it about 70 m from the stern (1999: "about
//     32 m in diameter in the port side") the rest of it lies opened out flat, its plating in long strips fanned
//     out on the bottom for some 70 m
//   - the bow part (艦首部), ~90 m from the bow to just aft of No.1 barbette, some 70 m south of it, bow to the west,
//     heeled heavily to starboard (1999: about 45°), its starboard side largely blown out; No.1 barbette is a round,
//     whole ring at its broken end; behind the bulbous bow a crack, the bow buckled; a long strip of plating lies
//     along its starboard side; the length round No.2 barbette is gone
//   - No.2 turret in two: its gunhouse north of the after part, its lower part at the bow part's broken end; No.3
//     against the after part's north side near the stern; No.1 far to the south-east, upside down, standing on its
//     sunk gunhouse "like a tower"; the after bridge and a propeller shaft south of the after part; part of the
//     bridge with its director by the bow part; a forward 15.5 cm turret south of the bow; wreckage all round
// Positions are read off the model's photographs (metres east and north of the after part's stern tip), not
// measured. How each fragment lies, the torn shapes and which piece of the ship each fragment was are drawn as an
// illustration. The hull remnants use the source geometry; the collapsed afterbody, torn side sheet and
// internal structure are rebuilt in wreck-yamato-damage.js. These are interpreted surfaces, not a survey scan.
import * as T from 'three';
import { wreckGrowth } from './wreck-life.js';
import { copyMaterial } from './material-copy.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { splitWreckPlane } from './wreck-cut.js';
import { detachParts } from './detach-parts.js';
import { cleanWreck } from './wreck-clean.js';
import { darkenInteriors } from './wreck-hull.js';
import { rebuildAfterbody, rebuildBow, detachedBowSide } from './wreck-yamato-damage.js';
import { tear, shatter, crush, blastHole, crumple } from './wreck-tear.js';
import { plate, girder } from './wreck-carriers.js';

const D = Math.PI / 180, UP = new T.Vector3(0, 1, 0);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z, n = 3) => { let s = 0, a = .5, f = 1; for (let i = 0; i < n; i++) { s += a * (noise(x * f, z * f) - .5); a *= .5; f *= 2.03; } return s; };
const R = (i, k = 0) => hash(i * 1.37 + k * 3.1 + .2, i * 2.71 - k * 1.3 + .7);

// [east, north] in metres from the after part's stern tip; lie (deg about the piece's own x), heading
const SITE = {
  foreBroken: [-6, -71], foreBow: [-95, -59],
  main0: [71, -129, 180, 20], main3: [-42, 46, 180, 140], main3lower: [2, -73, 150, 80], main4: [-29, 19, 180, 200],
  secondary1: [-77, -90, 180, 40], secondary2: [16, 34, 180, 120], dp5: [-122, -24, 180, 0],
  tower: [-82, -46, 95, 100], afterBridge: [-46, -25, 95, 20], propeller: [-21, -21, 88, 30],
  catapultA: [-150, 30, 0, 20], catapultB: [62, -42, 0, 45], strip: [-48, -40],
  // three mounds of wreckage some 70 m south of the two parts (2016)
  mounds: [[-30, -140], [-68, -150], [8, -152]],
};
const BREAK = { fore: 41.7, gone: 31.6 };
// the after part forward of this is opened out flat (z in the model; the stern is at -136)
// (bottom and sides are unrolled up to fold radians from the keel; the deck beyond folds back in under them)
// (the stern block ends here; forward of it the after part lies split open in two halves)
const SPLAY = { z0: -72 };
// Development switches for comparing silhouettes with the references. The active
// reconstruction uses the separately authored surfaces in wreck-yamato-damage.js.
//   open     - the after part forward of the hole split along the keel and torn into strips (broom)
//   hole     - the hole torn by the after magazine in the port side
//   stern    - the stern bent where it struck the bottom
//   bowCollapse - the bow part's deck torn into long strips lying on it, its sides fallen in; barbette, stem whole
//   bowSide  - the bow part's starboard side blown out, its plating lying beside it as the long strip
//   bowFront - the bow forward of the crack broken off and split at the waterline
//   baked    - the bow part as built in Blender (tools/blender/yamato_bow.py -> assets/yamato/wreck-bow.glb) in
//              place of the bending here (rebuildBow is what is shown until the file has come)
//   plain    - diagnostic intact fragments (disabled in the delivered reconstruction)
//   bakedAfter - the after part as built in Blender (tools/blender/yamato_wreck.py -> assets/yamato/wreck-after.glb): the
//              stern block upturned with the magazine's hole and the bent stern, forward of it the hull broken into
//              plates heaped on the bottom (the museum's diorama of the 2016 survey); the bow part from the same script
//              (wreck-bow.glb). The JS steps open/hole/stern stand in only if the files are missing.
export const STEPS = { plain: false, baked: true, bakedAfter: true, bowCollapse: true, open: false, hole: false, stern: false, bowSide: true, bowFront: true };
// where the after part ends while it is whole, or where its stern block ends once it is opened
const AFT_END = () => STEPS.open ? SPLAY.z0 : BREAK.gone;
// where fragments lie thickest (the model's photographs); the three largest go to the first three
const FIELD = [[-66, 5], [-74, -8], [-33, -117], [-92, 9], [-104, -11], [-118, 4], [-125, 21], [21, -37], [-133, -8], [-112, -29], [-146, 4], [-54, 37], [-17, 40], [42, 29], [21, 58],
  [-17, -29], [-71, -37], [50, -8], [67, -46], [-71, -104], [17, -125], [-112, -87], [42, -87], [-133, -67], [104, -79],
  [-30, -140], [-68, -150], [8, -152], [-95, 45], [80, 20]];
// the hole torn by the after 15.5 cm magazine, in the bottom and the port side (+x) ~70 m from the stern
const HOLE = { centre: [6, -8, -84], radii: [14, 11, 12] };
// the bow part: its starboard side blown out (the plating lies beside it as the long strip), a bite out of the
// port side at the break, the crack behind the bulbous bow; No.1 barbette (z 52.6, about 8 m round) is left whole
const BARBETTE = { z: 52.6, r: 8.6 };

// The bow part built in Blender: the hull forward of the break, torn, its deck in strips, its sides fallen in, in the
// model's own coordinates and with the ship's own material names. Fetched when the scene with the wreck opens, so it
// is there before anyone goes down.
const BAKED = { url: 'assets/yamato/wreck-bow.glb', scene: null, loading: null };
const BAKED_AFTER = { url: 'assets/yamato/wreck-after.glb', scene: null, loading: null };
// The model's plating is one-sided: on the baked parts the ship's materials are drawn from both faces, the inner face
// dark (wreck.js: WRECK_BACKDARK), so no opening shows the water through the far side of the hull.
function twoSided(keep) {
  const made = new Map();
  return (m) => {
    if (!m || m.userData?.wreckInterior) return m;
    if (!made.has(m)) { const c = copyMaterial(m); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.side = T.DoubleSide; c.userData.wreckBackDark = true; made.set(m, c); (keep.ownedMaterials ??= []).push(c); }
    return made.get(m);
  };
}
function bakedBow(model, keep) {
  const inner = twoSided(keep);
  const mats = new Map(), out = [], strip = [];
  model.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m?.name && !mats.has(m.name)) mats.set(m.name, m); });
  const dark = Object.assign(new T.MeshStandardMaterial({ color: 0x1d1a16, roughness: 1, metalness: .15, side: T.DoubleSide }), { userData: { wreckInterior: true } });
  BAKED.scene.updateMatrixWorld(true);
  BAKED.scene.traverse((o) => {
    if (!o.isMesh) return;
    const pick = (m) => (m.name === 'wreck-interior' ? dark : inner(mats.get(m.name)) ?? dark);
    const mesh = new T.Mesh(o.geometry, Array.isArray(o.material) ? o.material.map(pick) : pick(o.material));
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld); mesh.name = 'wreck-bow:' + o.name;
    mesh.castShadow = mesh.receiveShadow = true;
    // (the starboard side's plating, torn off and laid out flat in Blender: the long strip beside the bow part)
    (/^wreck-bow-strip/.test(o.name) ? strip : out).push(mesh);
  });
  return { fore: out, strip };
}

export const YAMATO_WRECK = {
  // +X is port: positive Z rotation lowers the starboard (-X) deck edge. The after part's broken end to the west.
  depth: 345, slope: 1.2, downslope: 120, heading: 270, roll: 180, rise: 6.6, foreHeel: 48, hullEnd: SPLAY.z0,
  title: 'Ямато', lampView: 'no1',
  // the bottom in the survey's video: dark olive-grey mud of the East China Sea's shelf edge, not pale ooze
  floor: { base: [.40, .41, .37], churned: [.34, .35, .31] },
  states: { fresh: 1945, found: 2016, now: 2026 },
  years: { fresh: '7 апреля 1945 · после оседания на дно', found: '2016 · по обследованию', now: '2026 · реконструкция старения' },
  hint: 'Останки на глубине около 345 м по обследованию 2016 года (ROV «Хакуё», г. Курэ) и модели 1/350 музея «Ямато». Кормовая часть лежит вверх дном, корма на восток; носовая (~90 м) — в ~70 м южнее, носом на запад, с креном около 45° на правый борт; барбет № 1 цел. Верх башни № 2 к северу, её нижняя часть у излома носовой части, башня № 1 далеко на юго-востоке. Обе части собраны заново в Blender из самой игровой модели по диораме музея: кормовая часть — целый перевёрнутый кормовой блок с пробоиной погреба и загнутой кормой, а впереди него корпус разломан на большие листы, лежащие грудой; носовая часть — сорванные и вдавленные листы левого борта, разломанная на плиты палуба, вырванный правый борт и его полоса рядом, целые барбет № 1, форштевень с хризантемой и бульб. Как именно корпус разломан на листы и куда они легли — иллюстрация по диораме и рендерам, не обмер. Положения прочитаны по фотографиям модели. По видео обследования 2016 года (Музей «Ямато», части 1 и 2): обшивка ржаво-бурая под зернистой коркой, густо усеяна мелкими белыми актиниями и губками, на торчащих обломках — перистые мягкие кораллы, дно — тёмный оливково-серый ил; их число и места — иллюстрация.',

  preload() {
    if (STEPS.baked) BAKED.loading ??= new GLTFLoader().loadAsync(BAKED.url).then((g) => { BAKED.scene = g.scene; }, (e) => console.warn('wreck-bow.glb:', e?.message ?? e));
    if (STEPS.bakedAfter) BAKED_AFTER.loading ??= new GLTFLoader().loadAsync(BAKED_AFTER.url).then((g) => { BAKED_AFTER.scene = g.scene; }, (e) => console.warn('wreck-after.glb:', e?.message ?? e));
  },
  build(abyss, ship, plan, keep) {
    const model = ship.model; model.updateMatrixWorld(true);
    // (window.WRECK_TIMING: how long each step takes, to the console)
    let _t = performance.now(); const mark = (n) => { if (window.WRECK_TIMING) console.error('T ' + n + ' ' + Math.round(performance.now() - _t)); _t = performance.now(); };
    const hide = (o) => { if (!o) return; keep.visible.set(o, keep.visible.get(o) ?? o.visible); o.visible = false; };
    const skip = (o) => o.isInstancedMesh || /crew|fallen|torn_limb|blood|^wreck-/i.test(o.name);
    // boats, aircraft, rigging, loose battle wreckage: gone
    model.traverse((o) => { if (o.isMesh && /lifeboat|airplane|rope/i.test(o.material?.userData?.mapFile ?? '')) hide(o); });
    model.traverse((o) => { if (/^battle-debris$|^detached:battle-debris|^hanging:/.test(o.name)) hide(o); });
    darkenInteriors(model, keep);
    // the guns: the main and secondary turrets and one high-angle mount to the debris field; the rest of the
    // mounts and the directors lie crushed under the upturned hull
    const mounts = new Map((ship.turrets?.mounts ?? []).map((m) => [m.id, m]));
    const loose = new Map();
    for (const id of ['main0', 'main3', 'main4', 'secondary1', 'secondary2', 'dp5']) {
      const m = mounts.get(id); if (!m) continue;
      keep.parents.push([m.node, m.node.parent, m.node.matrix.clone(), m.node.position.clone(), m.node.quaternion.clone()]);
      const g = new T.Group(); g.name = 'debris:' + id; m.node.visible = true; model.attach(m.node);
      g.add(m.node);
      loose.set(id, g);
    }
    for (const [id, m] of mounts) if (!loose.has(id)) hide(m.node);
    const dirs = ship.turrets?.directors ?? [], foretop = dirs.find((d) => d.pivot.y > 30);
    for (const d of dirs) if (d !== foretop) hide(d.node);
    const profile = hullProfile(model);
    mark('profile');

    // the hull broken at the forward magazines: the bow part, and the length round No.2 barbette blown apart
    const fore = splitWreckPlane(ship, 'z', BREAK.fore, () => true, skip, keep, true);
    const gone = splitWreckPlane(ship, 'z', BREAK.gone, () => true, skip, keep, true);
    // what came away whole: the top of the tower bridge with its director, the main mast, the after bridge, the
    // catapults; the rest of the superstructure is crushed under the upturned hull or strewn in pieces
    const tower = splitWreckPlane(ship, 'y', 24, (c) => Math.abs(c.x) < 12 && c.z > -13 && c.z < 7, skip, keep);
    const mast = splitWreckPlane(ship, 'y', 22, (c) => Math.abs(c.x) < 5 && c.z > -47 && c.z < -33, skip, keep);
    const afterBridge = splitWreckPlane(ship, 'y', 11.6, (c) => Math.abs(c.x) < 9 && c.z > -50 && c.z < -24, skip, keep);
    const [catP, catS] = detachParts(ship, [new T.Box3(new T.Vector3(5, 7.5, -128), new T.Vector3(17, 13, -96)), new T.Box3(new T.Vector3(-17, 7.5, -128), new T.Vector3(-5, 13, -96))], skip, [11, 11]);
    const upper = splitWreckPlane(ship, 'y', 11.6, () => true, skip, keep);
    mark('splits');

    // the after part: forward of the hole it is split along the keel into its two halves, laid open in a V
    // (openAfterPart, below); the stern block keeps its form, its forward end torn, the hole in its port side, the
    // stern bent where it struck the bottom
    const forward = STEPS.open ? splitWreckPlane(ship, 'z', SPLAY.z0, () => true, skip, keep, true) : null;
    {
      const inv = model.matrixWorld.clone().invert(), meshes = [];
      model.traverse((o) => { if (!o.isMesh || skip(o)) return; for (let a = o; a; a = a.parent) if (!a.visible) return; meshes.push(o); });
      if (!STEPS.plain && !(STEPS.bakedAfter && BAKED_AFTER.scene)) for (const o of meshes) {
        const g = tear(o.geometry, inv.clone().multiply(o.matrixWorld), { cut: AFT_END(), side: -1, seed: 2.1, band: 8, flare: 3, crumple: 1.2 });
        if (!g) continue; if (keep.geometry.get(o) !== o.geometry) o.geometry.dispose(); o.geometry = g;
      }
    }
    if (STEPS.stern) bendStern(model, keep, skip, ship.zMin);
    if (STEPS.hole) portHole(model, keep, skip, profile);
    // the after part baked: what is left of the model's after hull hidden (its screws and rudders stay, upturned with
    // her), the Blender-built part in its place, in the model's own frame
    if (STEPS.bakedAfter && BAKED_AFTER.scene) {
      const own = new Set(); for (const r of [...(ship.props ?? []), ...(ship.rudders ?? [])]) r.node?.traverse((o) => own.add(o));
      model.traverse((o) => { if (o.isMesh && !own.has(o) && !/^wreck-/.test(o.name)) hide(o); });
      const inner = twoSided(keep), mats = new Map();
      model.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m?.name && !mats.has(m.name)) mats.set(m.name, m); });
      const dark = Object.assign(new T.MeshStandardMaterial({ color: 0x1d1a16, roughness: 1, metalness: .15, side: T.DoubleSide }), { userData: { wreckInterior: true } });
      (keep.ownedMaterials ??= []).push(dark);
      BAKED_AFTER.scene.updateMatrixWorld(true);
      BAKED_AFTER.scene.traverse((o) => {
        if (!o.isMesh) return;
        const pick = (m) => (m.name === 'wreck-interior' ? dark : inner(mats.get(m.name)) ?? dark);
        const mesh = new T.Mesh(o.geometry, Array.isArray(o.material) ? o.material.map(pick) : pick(o.material));
        mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld); mesh.name = 'wreck-after:' + o.name; mesh.castShadow = mesh.receiveShadow = true;
        model.add(mesh); keep.added.push(mesh);
      });
    }
    mark('hole');

    // the bow part: the break just aft of No.1 barbette (the barbette left round), the starboard side blown out,
    // a bite out of the port side, the crack behind the bulbous bow and the bow bent down
    const barbette = (p) => Math.hypot(p.x, p.z - BARBETTE.z) < BARBETTE.r && p.y > -6;
    let bakedStrip = null;
    if (STEPS.baked && BAKED.scene) { for (const p of fore) p.geometry.dispose(); fore.length = 0; const b = bakedBow(model, keep); fore.push(...b.fore); bakedStrip = b.strip; }
    else if (!STEPS.plain) {
      for (const p of fore) {
        let g = tear(p.geometry, p.matrix, { cut: BREAK.fore, side: 1, seed: 5.3, band: 6, flare: 2, crumple: .8, protect: barbette });
        if (g) { p.geometry.dispose(); p.geometry = g; }
      }
      rebuildBow(fore, profile, keep);
    }
    mark('bow');

    // the after part: the ship herself, upturned (abyss.place); the bow part heeled to starboard, bow west
    const site = (e, n) => abyss.siteToWorld(e, n);
    const foreHolder = new T.Group(); foreHolder.name = 'debris:fore-part';
    {
      for (const p of fore) foreHolder.add(p);
      const a = site(...SITE.foreBroken), b = site(...SITE.foreBow), mid = a.clone().add(b).multiplyScalar(.5);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const pivot = (BREAK.fore + ship.zMax) / 2, ground = abyss.groundBase(mid.x, mid.z);
      foreHolder.matrixAutoUpdate = false;
      foreHolder.matrix.makeTranslation(mid.x, ground + 3.5, mid.z)
        .multiply(new T.Matrix4().makeRotationY(yaw)).multiply(new T.Matrix4().makeRotationZ(plan.foreHeel * D))
        .multiply(new T.Matrix4().makeTranslation(0, 0, -pivot));
      abyss.app.scene.add(foreHolder); foreHolder.updateMatrixWorld(true); keep.added.push(foreHolder);
      abyss.foreFrame = { centre: mid, yaw, half: (ship.zMax - BREAK.fore) / 2, mud: ground + 3.5 - 3 };
    }
    if (forward) rebuildAfterbody(abyss, ship, keep, forward);
    mark('after part');
    // the long strip of the starboard side's plating, laid flat along the bow part's starboard side, a little bent
    if (!STEPS.plain) {
      let g;
      if (bakedStrip?.length) { g = new T.Group(); g.name = 'debris:side-plating'; for (const m of bakedStrip) g.add(m); }
      else g = detachedBowSide(keep);
      const a = site(...SITE.foreBroken), b = site(...SITE.foreBow), bearing = Math.atan2(b.x - a.x, -(b.z - a.z)) / D;
      lay(abyss, keep, g, [SITE.strip[0], SITE.strip[1], 0, bearing], false, false, .25);
    }
    // the pieces that came away whole, each where the model has it
    const pieces = [['tower', tower, SITE.tower], ['afterBridge', afterBridge, SITE.afterBridge], ['catapultA', catP, SITE.catapultA], ['catapultB', catS, SITE.catapultB]];
    restOnBarbette(abyss, keep, mast, foreHolder, ship);
    for (const [name, parts, s] of pieces) {
      if (!parts?.length) continue;
      const g = new T.Group(); g.name = 'debris:' + name; for (const p of parts) g.add(p);
      if (name === 'tower' && foretop) {
        keep.parents.push([foretop.node, foretop.node.parent, foretop.node.matrix.clone(), foretop.node.position.clone(), foretop.node.quaternion.clone()]);
        const local = model.matrixWorld.clone().invert().multiply(foretop.node.matrixWorld);
        g.add(foretop.node); foretop.node.matrix.copy(local); foretop.node.matrix.decompose(foretop.node.position, foretop.node.quaternion, foretop.node.scale);
      }
      lay(abyss, keep, g, s, false);
    }
    for (const [id, g] of loose) {
      if (id === 'main3') {
        // No.2 in two: its handling rooms, torn off below the gunhouse, by the bow part's broken end
        const low = new T.Group(); low.name = 'debris:main3-lower';
        addHandlingRooms(low, mounts.get(id), keep, .35, g);
        lay(abyss, keep, low, SITE.main3lower, false, false, 1.5);
        g.userData.gunhouseH = new T.Box3().setFromObject(g).getSize(new T.Vector3()).y; g.userData.bury = .45;
      } else if (id.startsWith('main')) addHandlingRooms(g, mounts.get(id), keep, { main0: .9, main4: .55 }[id]);
      lay(abyss, keep, g, SITE[id], true);
    }
    // the starboard outer screw, broken off and stuck in the bottom (the other three are on their shafts)
    const prop = [...(ship.props ?? [])].sort((a, b) => a.node.position.x - b.node.position.x)[0]?.node;
    if (prop) {
      keep.parents.push([prop, prop.parent, prop.matrix.clone(), prop.position.clone(), prop.quaternion.clone()]);
      const g = new T.Group(); g.name = 'debris:propeller'; model.attach(prop); g.attach(prop); lay(abyss, keep, g, SITE.propeller, false, false, 1.2);
    }
    wreckage(abyss, keep, ship, gone, upper, foreHolder);
    mark('wreckage');
    // nothing left in the water unsupported
    abyss.cleanReport = cleanWreck(ship, abyss, keep, { specific: false });
    // what lives on her: the Kure survey's video (2016, Yamato Museum, parts 1 and 2) shows the plating rust-brown
    // under a granular crust, dotted thick with small white anemones and sponges, feathery soft corals on the
    // wreckage that stands up (wreck-life.js; counts and places illustrative)
    abyss.colonies = wreckGrowth(abyss, keep, { density: 3.5, size: [.03, .1], corals: 220, color: [.9, .88, .82] });
    abyss.colonies.visible = abyss.state !== 'fresh';
    mark('clean');
  },

  // the bottom: a gentle slope; silt heaped against the after part where it is still a hull and round the bow
  // part; the three mounds to the south
  height(abyss, x, z) {
    const o = abyss.origin, r = new T.Vector3(x - o.x, 0, z - o.z), u = r.dot(abyss.down);
    let y = abyss.groundBase(x, z) - o.y;
    const s = abyss.app.ship, hl = r.clone().applyAxisAngle(UP, -abyss.heading), plane = -abyss.tanS * u;
    const end = AFT_END();
    if (hl.z > s.zMin - 25 && hl.z < end + 20) {
      const t = (hl.z - (s.zMin + s.zMax) / 2) / ((s.zMax - s.zMin) / 2), half = s.halfBeam * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(t)) ** 3));
      const out = Math.abs(hl.x) - half, target = plane + 1.8 * Math.exp(-Math.max(out, 0) / 7) + .3 * fbm(x * .9, z * .9, 2);
      const f = (1 - T.MathUtils.smoothstep(out, 3, 22)) * (1 - T.MathUtils.smoothstep(hl.z, end - 4, end + 16)) * (1 - T.MathUtils.smoothstep(-hl.z, -s.zMin, -s.zMin + 25));
      y = T.MathUtils.lerp(y, target, f);
    }
    const F = abyss.foreFrame;
    if (F) {
      const q = new T.Vector3(x - F.centre.x, 0, z - F.centre.z).applyAxisAngle(UP, -F.yaw);
      const out = Math.max(Math.abs(q.x) - 14, Math.abs(q.z) - F.half);
      if (out < 24) {
        const target = F.mud - o.y + 1.6 * Math.exp(-Math.max(out, 0) / 7) + .3 * fbm(x * .9, z * .9, 2);
        y = T.MathUtils.lerp(y, target, 1 - T.MathUtils.smoothstep(out, 2, 24));
      }
    }
    for (const [e, n] of SITE.mounds) {
      const c = abyss.siteToWorld(e, n), d2 = ((x - c.x) ** 2 + (z - c.z) ** 2) / (16 * 16);
      if (d2 < 9) y += 3.5 * Math.exp(-d2) * (.85 + .3 * noise(x * .2, z * .2));
    }
    return o.y + y;
  },

  // (yaw from a world direction: the orbit's yaw is taken from the ship's heading; with the lamps, close in)
  views(abyss) {
    const ship0 = abyss.app.ship, m = ship0.model, find = (n) => abyss.keep.added.find((o) => o.name === n), centre = (o) => o ? new T.Box3().setFromObject(o).getCenter(new T.Vector3()) : null;
    const yawFrom = (d) => Math.atan2(d.x, d.z) - abyss.heading, lamps = abyss.lighting === 'lamps', near = (d) => lamps ? Math.min(d, 22) : d;
    const ground = (p) => { p.y = abyss.height(p.x, p.z); return p; };
    const axis = new T.Vector3(0, 0, 1).transformDirection(m.matrixWorld).setY(0).normalize();
    const turn = (v, a) => v.clone().applyAxisAngle(UP, a);
    const fore = find('debris:fore-part'), F = abyss.foreFrame;
    const north = new T.Vector3(0, 0, -1), south = new T.Vector3(0, 0, 1);
    const v = {
      overview: { world: ground(abyss.siteToWorld(-45, -40)), dist: near(230), pitch: .7, yaw: yawFrom(south.clone().applyAxisAngle(UP, .35)) },
      main: { world: m.localToWorld(new T.Vector3(0, -4, -80)), dist: near(110), pitch: .4, yaw: yawFrom(north.clone().applyAxisAngle(UP, -.6)) },
      props: { world: m.localToWorld(new T.Vector3(0, -10, -118)), dist: near(42), pitch: .45, yaw: yawFrom(axis.clone().negate().applyAxisAngle(UP, .7)) },
      broken: STEPS.open ? { world: ground(m.localToWorld(new T.Vector3(0, 0, SPLAY.z0 + 40))), dist: near(80), pitch: .55, yaw: yawFrom(north.clone().applyAxisAngle(UP, .9)) }
        : { world: m.localToWorld(new T.Vector3(0, 0, BREAK.gone - 6)), dist: near(55), pitch: .3, yaw: yawFrom(axis.clone().applyAxisAngle(UP, .7)) },
      gash: !STEPS.hole ? null : { world: m.localToWorld(new T.Vector3(...HOLE.centre)), dist: near(55), pitch: .75, yaw: yawFrom(new T.Vector3(1, 0, 0).transformDirection(m.matrixWorld).setY(0).normalize().applyAxisAngle(UP, -.35)) },
      bow: { world: centre(fore), dist: near(95), pitch: .45, yaw: yawFrom(north.clone().applyAxisAngle(UP, .3)) },
      forebreak: fore ? { world: fore.localToWorld(new T.Vector3(0, 6, BARBETTE.z)), dist: near(45), pitch: .65, yaw: yawFrom(north.clone().applyAxisAngle(UP, -.5)) } : null,
      no1: { world: centre(find('debris:main0')), dist: near(36), pitch: .35, yaw: 1.4 },
      no2: { world: centre(find('debris:main3')), dist: near(34), pitch: .35, yaw: 2.2 },
      no3: { world: centre(find('debris:main4')), dist: near(36), pitch: .35, yaw: yawFrom(north.clone()) },
      mast: { world: centre(find('debris:mainmast')), dist: near(30), pitch: .55, yaw: yawFrom(north.clone()) },
      stern: { world: m.localToWorld(new T.Vector3(0, -6, ship0.zMin + 12)), dist: near(45), pitch: .2, yaw: yawFrom(axis.clone().negate().applyAxisAngle(UP, .9)) },
      tower: (() => { const t = centre(find('debris:tower')); return t && { world: t, dist: near(32), pitch: .4, yaw: yawFrom(north.clone().applyAxisAngle(UP, .3)) }; })(),
      debris: { world: ground(abyss.siteToWorld(-40, -120)), dist: near(80), pitch: .6, yaw: 1.7 },
    };
    return v;
  },
};

// the hull's half-breadth at a height and station, from the hull plating's own vertices (taken before any cut;
// a little inside it, for structure that must stay within the shell)
function hullProfile(model) {
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert(), bins = new Map(), v = new T.Vector3();
  model.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const g = o.geometry, M = inv.clone().multiply(o.matrixWorld), bb = (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).clone().applyMatrix4(M);
    if (bb.max.z - bb.min.z < 200 || bb.min.y > -8) return;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M); if (v.y > 9.5) continue;
      const k = Math.round(v.y / 2) + ',' + Math.round(v.z / 6); bins.set(k, Math.max(bins.get(k) ?? 0, Math.abs(v.x)));
    }
  });
  return (y, z) => {
    let w = Infinity;
    for (const dy of [0, 1, -1]) { const b = bins.get(Math.round(y / 2 + dy * .5) + ',' + Math.round(z / 6)); if (b !== undefined) w = Math.min(w, b); }
    return (Number.isFinite(w) ? w : 17) * .96 - .5;
  };
}

// a sheet of steel in model coordinates: rows x cols quads, at(u, v) its points; shade by depth into the hull
function sheet(rows, cols, at, shade) {
  const pos = [], uv = [], col = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const p = at(i / rows, j / cols); pos.push(...p); uv.push(p[0] * .25, (p[1] + p[2]) * .25);
    const s = shade(p); col.push(s, s * .97, s * .93);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const darkSteel = () => Object.assign(new T.MeshStandardMaterial({ color: 0x3a342d, roughness: 1, metalness: .15, side: T.DoubleSide, vertexColors: true }), { userData: { wreckInterior: true } });

// The hole torn in the port side of the after part by the after 15.5 cm magazine: "about 32 m in diameter in the
// port side of the rear part of the hull" (1999 Asahi TV / Ocean Voyager expedition); from the bottom up the port
// side and past the centreline, 70 m from the stern, propeller shafts and boilers seen inside (Japanese surveys;
// the site plan's 32 m arrow spans 71-103 m from the stern). Upturned, it faces up and to port. Its edge is the
// model's own plating torn and bent out (wreck-tear.js). Inside, what the surveys saw - boilers, shafts, torn decks
// - as dark, simple shapes: the model has no interior. Their arrangement is drawn, not surveyed.
function portHole(model, keep, skip, profile) {
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert(), centre = new T.Vector3(...HOLE.centre), radii = new T.Vector3(...HOLE.radii), meshes = [];
  model.traverse((o) => { if (!o.isMesh || skip(o)) return; for (let a = o; a; a = a.parent) if (!a.visible) return; meshes.push(o); });
  const holes = [{ centre, radii, seed: 4.4, petal: 3.2 }];
  for (const o of meshes) {
    const g = blastHole(o.geometry, inv.clone().multiply(o.matrixWorld), { holes });
    if (!g) continue; if (keep.geometry.get(o) !== o.geometry) o.geometry.dispose(); o.geometry = g;
  }
  const root = new T.Group(); root.name = 'wreck-hole-interior';
  const mat = darkSteel(), I = new T.Matrix4();
  const shade = (g, s) => { g.setAttribute('color', new T.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(s), 3)); return g; };
  const put = (g, x, y, z, s, rot = [0, 0, 0]) => { const m = new T.Mesh(shade(g, s), mat); m.position.set(x, y, z); m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const z0 = HOLE.centre[2] - 12, z1 = Math.min(SPLAY.z0, HOLE.centre[2] + 12);
  // No guessed boiler boxes in the after magazine. Only recessed shafting and
  // broken deck structure are represented until identifiable machinery is mapped.
  // the propeller shafts in their tunnels, running aft
  for (const x of [3.5, 9.5]) put(new T.CylinderGeometry(.48, .48, z1 - z0, 16), x, -8, (z0 + z1) / 2, .16, [Math.PI / 2, 0, 0]);
  // decks and the inboard bulkhead, torn through where the blast went: the plating of the hole's edge, inside
  const decks = [[-4.6], [-.6], [3.2]];
  for (const [y] of decks) {
    let g = sheet(44, 28, (u, v) => { const z = z0 + u * (z1 - z0); return [-2 + v * (profile(y, z) + 2), y, z]; }, () => .08);
    const t = blastHole(g, I, { centre, radii: radii.clone().multiplyScalar(.72), seed: 8.1 + y, petal: 1.6 }); if (t) { g.dispose(); g = t; }
    crumple(g, .7, .35, y);
    root.add(Object.assign(new T.Mesh(g, mat), { castShadow: true, receiveShadow: true }));
  }
  put(new T.BoxGeometry(.12, 18, z1 - z0), -2, -1, (z0 + z1) / 2, .05);
  model.add(root); keep.added.push(root);
}

// The stern: "a sharp bend ... probably caused by knocking the stern deck on the sea bottom" (1999 expedition
// photograph). Upturned, the last ~25 m are bent up off the bottom, kinked at a frame; the angle is drawn.
function bendStern(model, keep, skip, zMin) {
  const z0 = zMin + 25, k = Math.tan(9 * D), inv = model.matrixWorld.clone().invert(), p = new T.Vector3();
  model.traverse((o) => {
    if (!o.isMesh || skip(o)) return; for (let a = o; a; a = a.parent) if (!a.visible) return;
    const M = inv.clone().multiply(o.matrixWorld), Mi = M.clone().invert(), bb = (o.geometry.boundingBox ?? (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).clone().applyMatrix4(M);
    if (bb.min.z > z0) return;
    if (keep.geometry.get(o) === o.geometry) o.geometry = o.geometry.clone();
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(M); if (p.z > z0) continue;
      const d = z0 - p.z;
      // (keel up, the model's -y is up off the bottom)
      p.y -= d * k + .6 * Math.exp(-d * d / 8) * (noise(p.x * .4, p.y * .4) - .5);
      p.applyMatrix4(Mi); pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true; o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
}

// The fragments: the plating round No.2 barbette and the superstructure, broken up and crushed. The largest go
// to the larger outlines of the plan, some of the hull plating lies at both broken ends, the rest is strewn
// over the field west of the main part; most of the superstructure stays crushed beneath the upturned hull.
function wreckage(abyss, keep, ship, gone, upper, foreHolder) {
  const model = ship.model;
  const plating = shatter(gone, { cell: [8, 7, 6], seed: 3.1, minTriangles: 30, edge: .8 });
  // (the forward block of the superstructure in a few large crushed sections: the plan's largest outlines,
  // 20-30 m across, lie in the field)
  const superstructure = shatter(upper, { cell: [8, 8, 8], seed: 7.7, minTriangles: 80, edge: .8, big: (c) => c.z > -22 && c.z < 26 && c.y < 24, bigCell: [22, 40, 17] });
  const all = [];
  superstructure.forEach((p, i) => { if (/^piece:B/.test(p.name) || R(i, 1) < .6) all.push([p, 'sup', i]); else p.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); });
  plating.forEach((p, i) => all.push([p, 'hull', i]));
  for (const [p, kind, i] of all) crush(p, kind === 'sup'
    ? { squash: .3 + .3 * R(i, 2), shear: .45, bend: .25, crumple: .6, seed: i }
    : { squash: .5 + .35 * R(i, 2), shear: .3, bend: .6, crumple: .7, seed: i + 50 });
  const dims = (p) => new T.Box3().setFromObject(p).getSize(new T.Vector3());
  for (const a of all) { const d = dims(a[0]); a.push(d.length(), d); }
  all.sort((a, b) => b[3] - a[3]);
  // where a fragment may not go: into either part of the hull, or onto a turret
  model.updateMatrixWorld(true);
  const F = abyss.foreFrame, turrets = ['main0', 'main3', 'main4', 'secondary1', 'secondary2', 'dp5'].map((id) => [abyss.siteToWorld(SITE[id][0], SITE[id][1]), /main/.test(id) ? 11 : 6]);
  const clear = (w, r) => {
    const l = model.worldToLocal(new T.Vector3(w.x, abyss.height(w.x, w.z), w.z));
    if (l.z > ship.zMin - 3 - r && l.z < AFT_END() + 3 + r && Math.abs(l.x) < ship.halfBeam + 3 + r) return false;
    const q = new T.Vector3(w.x - F.centre.x, 0, w.z - F.centre.z).applyAxisAngle(UP, -F.yaw);
    if (Math.abs(q.x) < 24 + r && Math.abs(q.z) < F.half + 3 + r) return false;
    for (const [t, rr] of turrets) if (Math.hypot(w.x - t.x, w.z - t.z) < rr + r) return false;
    return true;
  };
  const toSite = (w) => { const h = abyss.heading, o = abyss.origin; return [w.x - o.x - Math.sin(h) * ship.zMin, o.z + Math.cos(h) * ship.zMin - w.z]; };
  const ends = [(x, d) => model.localToWorld(new T.Vector3(x, 0, BREAK.gone + d)), (x, d) => foreHolder.localToWorld(new T.Vector3(x, 0, BREAK.fore - d))];
  let n = 0, field = 0, atEnd = [0, 0];
  for (const [p, kind, i, s, d] of all) {
    const g = new T.Group(); g.name = 'debris:wreckage-' + n++; g.add(p);
    // a sheet of plating lies flat (its thinnest extent upright), a crushed block anyhow
    const thin = Math.min(d.x, d.y, d.z), flat = thin < .4 * Math.max(d.x, d.y, d.z);
    const pre = !flat ? null : thin === d.x ? new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2) : thin === d.z ? new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2) : null;
    const r = s * .3, heading = 360 * R(i, 8);
    const lie = flat ? (R(i, 7) < .5 ? 0 : 180) + (R(i, 9) - .5) * 40 : [0, 180, 90, -90][Math.floor(R(i, 7) * 4)] + (R(i, 9) - .5) * 30;
    let at = null;
    // hull plating: four pieces before each broken end, off to either side of the opening
    const e = kind === 'hull' ? (atEnd[0] < 7 ? 0 : atEnd[1] < 7 ? 1 : -1) : -1;
    if (e >= 0) {
      for (let k = 0; k < 8 && !at; k++) { const side = (atEnd[e] + k) % 2 ? 1 : -1, w = ends[e](side * (3 + 11 * R(i, 20 + k)), 3.5 + 8 * R(i, 30 + k)); if (clear(w, 0)) at = toSite(w); }
      atEnd[e]++;
    }
    if (!at) {
      for (let k = 0; k < 10 && !at; k++) {
        const a = field < FIELD.length && k === 0 ? FIELD[field] : FIELD[Math.floor(R(i, 40 + k) * FIELD.length)];
        const rad = field < FIELD.length && k === 0 ? 0 : 4 + 11 * R(i, 50 + k), ang = 2 * Math.PI * R(i, 60 + k);
        const w = abyss.siteToWorld(a[0] + Math.cos(ang) * rad, a[1] + Math.sin(ang) * rad);
        if (clear(w, r)) at = toSite(w);
      }
      field++;
    }
    if (!at) { p.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); continue; }
    lay(abyss, keep, g, [at[0], at[1], lie, heading], false, false, (flat ? .2 : .4) + .7 * R(i, 70), pre);
  }
  // the small wreckage all over the site: in the museum's diorama of the 2016 survey hundreds of pieces a few
  // metres across lie everywhere within ~200 m, thickest about the two parts and to the south (count, sizes and
  // places ILLUSTRATIVE): bent sheets of plating and lengths of frame
  const mat = new T.MeshStandardMaterial({ color: 0x5b5249, roughness: .9, metalness: .3 });
  (keep.ownedMaterials ??= []).push(mat);
  const near = [[-30, -40], [-60, -60], [0, 0], [-40, -140], [40, -60]];
  for (let i = 0, placed = 0; i < 700 && placed < 320; i++) {
    const a = near[Math.floor(R(i, 101) * near.length)], rad = 15 + 110 * Math.sqrt(R(i, 102)), ang = 2 * Math.PI * R(i, 103);
    const w = abyss.siteToWorld(a[0] + Math.cos(ang) * rad, a[1] + Math.sin(ang) * rad * .8);
    const big = R(i, 104) < .15, isGirder = R(i, 105) < .25;
    if (!clear(w, big ? 3 : 1.5)) continue;
    const m = new T.Mesh(isGirder ? girder(2 + 6 * R(i, 106)) : plate((big ? 3 : .8) + (big ? 4 : 2.2) * R(i, 107), (big ? 4 : 1) + (big ? 6 : 3) * R(i, 108), i), mat);
    m.name = 'wreck-field'; m.castShadow = m.receiveShadow = true;
    const g = new T.Group(); g.name = 'debris:small-' + placed++; g.add(m);
    const at = toSite(w);
    lay(abyss, keep, g, [at[0], at[1], (R(i, 109) - .5) * 30, 360 * R(i, 110)], false, true, .15 + .3 * R(i, 111));
  }
}

// Fragments of the main mast "stayed on the No.1 barbette" of the fore part (1999 expedition: the two parts of the
// hull probably locked together as she sank, tearing off the mast and part of the tower bridge). Laid across the
// barbette in the fore part's own deck plane and set down on what is there, found by a ray along the deck normal.
function restOnBarbette(abyss, keep, parts, foreHolder, ship) {
  if (!parts?.length) return;
  const g = new T.Group(); g.name = 'debris:mainmast'; for (const p of parts) g.add(p);
  g.updateMatrixWorld(true);
  const c = new T.Box3().setFromObject(g).getCenter(new T.Vector3()), holder = new T.Group(); holder.name = g.name;
  for (const ch of [...g.children]) holder.attach(ch);
  for (const ch of holder.children) { ch.position.sub(c); ch.updateMatrix(); }
  foreHolder.updateMatrixWorld(true);
  const deck = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(foreHolder.matrixWorld)), normal = UP.clone().applyQuaternion(deck);
  // fallen over (its height along the deck), lying along the bow part: on a deck heeled ~48 deg, a mast turned
  // across it would stand up out of the wreck like a pole; along her length it lies level on the barbette
  holder.quaternion.copy(deck).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2 + .12));
  const mount = ship.turrets?.mounts?.find((m) => m.id === 'main0'), z = mount?.pivot?.z ?? 52.6;
  const top = foreHolder.localToWorld(new T.Vector3(1.5, 8, z)), meshes = [];
  foreHolder.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const hit = new T.Raycaster(top.clone().addScaledVector(normal, 30), normal.clone().negate(), 0, 60).intersectObjects(meshes, false)[0];
  const ground = hit?.point ?? top;
  holder.position.copy(ground); holder.updateMatrixWorld(true);
  // the lowest point along the deck normal on the surface found, a little sunk in
  let low = Infinity; const v = new T.Vector3();
  holder.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 300));
    for (let i = 0; i < p.count; i += step) low = Math.min(low, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).sub(ground).dot(normal)); });
  holder.position.addScaledVector(normal, -low - .25);
  abyss.app.scene.add(holder); keep.added.push(holder);
}

// a piece of the debris field laid where the plan has it: centred, on its side or roof, turned to its heading,
// parallel to the bottom, settled into the silt by its bulk (a turret roof-first, deep)
function lay(abyss, keep, g, s, turret, small = false, sink = .8, pre = null) {
  g.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3());
  if (box.isEmpty()) return;
  const holder = new T.Group(); holder.name = g.name;
  for (const ch of [...g.children]) holder.attach(ch);
  for (const ch of holder.children) { ch.position.sub(c); ch.updateMatrix(); }
  const [e, n, lie = 0, heading = 0] = s, pos = abyss.siteToWorld(e, n);
  const slopeUp = new T.Vector3(abyss.tanS * abyss.down.x, 1, abyss.tanS * abyss.down.z).normalize();
  holder.quaternion.setFromUnitVectors(UP, slopeUp).multiply(new T.Quaternion().setFromAxisAngle(UP, Math.PI - heading * D)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), lie * D));
  if (pre) holder.quaternion.multiply(pre);
  holder.position.copy(pos); holder.updateMatrixWorld(true);
  const ds = [], v = new T.Vector3();
  holder.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 400));
    for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); ds.push(v.y - abyss.height(v.x, v.z)); } });
  ds.sort((a, b) => a - b);
  const low = ds[Math.floor(ds.length * (turret ? 0 : .04))] ?? 0, high = ds[ds.length - 1] ?? 0;
  // (a main turret with its handling rooms: its gunhouse sunk into the silt, the rooms standing up out of it)
  const gh = g.userData.gunhouseH;
  holder.position.y += -low - (turret ? (gh ? gh * g.userData.bury : (high - low) * .55) : small ? .3 : sink);
  abyss.app.scene.add(holder); keep.added.push(holder);
}

// Rotating handling rooms came away with the gunhouse; these are not the fixed hull barbette.
// Tiered silhouette follows the supplied expedition photographs. Heights/internal detail are approximate.
function addHandlingRooms(group, mount, keep, bury = .8, from = group) {
  // The rotating structure that came away with each gunhouse (not the hull's fixed barbette): the gun pit under
  // the gunhouse, the upper and lower shell-handling rooms with their floors, and the trunk of the powder hoists,
  // its end torn off. The 2016 survey saw No.1 upside down "standing like a tower", both handling rooms intact;
  // the 1999 photographs, 46 cm shells in the broken lower part. Overall height and diameters are drawn to the
  // barbette (about 12 m inside) and those photographs; the internal detail is not surveyed.
  group.updateMatrixWorld(true);
  from.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(from), pivot = mount.node.position, top = box.min.y + .4;
  group.userData.gunhouseH = box.max.y - box.min.y; group.userData.bury = bury;
  const mat = new T.MeshStandardMaterial({ color: 0x5d5a53, roughness: .93, metalness: .12, side: T.DoubleSide });
  const dark = new T.MeshStandardMaterial({ color: 0x2b2824, roughness: 1, metalness: .1, side: T.DoubleSide }); dark.userData.wreckInterior = true;
  (keep.ownedMaterials ??= []).push(mat, dark);
  const add = (geometry, y, name, m = mat) => {
    const mesh = new T.Mesh(geometry, m); mesh.name = name; mesh.position.set(pivot.x, y, pivot.z);
    mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return mesh;
  };
  const ring = (r, y) => { const o = add(new T.TorusGeometry(r, .16, 5, 48), y, 'wreck-handling-room-ring'); o.rotation.x = Math.PI / 2; };
  const floor = (r, y, hole) => { const o = add(new T.RingGeometry(hole, r, 40, 1), y, 'wreck-handling-room-floor', dark); o.rotation.x = Math.PI / 2; };
  // [radius, height] from the gunhouse down
  const tiers = [[6, 4.5], [5.4, 5], [3.2, 5.5]];
  let y = top;
  tiers.forEach(([r, h], i) => {
    add(crumple(new T.CylinderGeometry(r, r, h, 48, 6, true), .06, 1.1, i + pivot.z), y - h / 2, i === 1 ? 'wreck-lower-handling-room' : 'wreck-upper-handling-room');
    ring(r, y - .1); floor(r, y - .05, i === 2 ? 0 : 1.3);
    // vertical stiffeners outside
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, rib = add(new T.BoxGeometry(.14, h, .26), y - h / 2, 'wreck-handling-room-rib'); rib.position.x += Math.cos(a) * (r + .1); rib.position.z += Math.sin(a) * (r + .1); rib.rotation.y = -a; }
    y -= h;
  });
  ring(3.2, y + .1);
  // the end torn off: a few 46 cm shells standing in what is left of the lower part
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * Math.PI * 2 + .3, r = 1.9 + .6 * Math.sin(k * 2.7);
    const s = add(new T.CylinderGeometry(.23, .23, 1.95, 12), y + 1.2, 'wreck-shell', mat);
    s.position.x += Math.cos(a) * r; s.position.z += Math.sin(a) * r; s.rotation.z = (Math.sin(k * 5.1)) * .25;
  }
}
