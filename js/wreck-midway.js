// Akagi and Kaga on the bottom, NW of Midway: both found by R/V Petrel (Vulcan Inc.) in October 2019, both
// surveyed by E/V Nautilus with ROV Atalanta in September 2023 (NOAA Ocean Exploration photogrammetry, 2025).
// Sources, quotes and what stays unknown: FINAL_MOMENTS.md, "Акаги и Кага · на дне".
//
// The hulls are the game models' own meshes, cut and bent in Blender (tools/blender/midway_wreck.py ->
// assets/<id>/wreck.glb): what the surveys say is drawn from them; where each cut runs, how the decks droop and where
// the pieces lie is INFERRED and said so here and in the hints.
//   Akagi  5,490 m (AP, 2019). "Sitting upright on her keel, we can see the bow, we can see the stern clearly" (R. Kraft,
//          Petrel, 2019); "some of the flight deck is also torn up and missing"; "among a pile of debris", the ground
//          "clearly disturbed by the impact". 2023: "intact, but severely disarticulated, and embedded in seafloor
//          sediment"; "a large section aft of amidships was damaged"; "the deck on the starboard side slopes
//          downward" where the exhaust was; the island visible; a debris field off the port side.
//   Kaga   5,400 m. 2019: the bow struck the bottom "at a high rate of speed, creating a large crater and spreading
//          debris"; she "stayed mostly together"; the prow deep in the mud; the sonar mosaic (Petrel, with its north
//          arrow): bow to ~301 deg, a long piece ~110 m ~100 m off the starboard side, the main debris field ahead of
//          the bow and to starboard. 2023: "intact, but disarticulated, and embedded"; "extensive damage" on the
//          remaining deck levels; stern damage on the starboard side; off the starboard side a debris field with
//          "possible remnants" of the flight deck.
// The bottom: GEBCO 2020 (opentopodata.org) about the TROM positions of the sinking (the wrecks' own positions are
// not published): Kaga 30 deg 23.3'N 179 deg 17.2'W, 5,437 m, level within 10 m over 7 km; Akagi 30 deg 30'N 178 deg 40'W,
// 5,323 m, falling ~1.2 deg to the east. The surveyed depths are used; the slopes are the grid's, near enough.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bed, lay, plate, girder, aircraftWreck, toSite } from './wreck-carriers.js';

const D = Math.PI / 180;
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const R = (i, k = 0) => hash(i * 1.37 + k * 3.1 + .9, i * 2.71 - k * 1.3 + .4);

// the baked wreck: fetched when the scene opens (Abyss constructor), so it is there before anyone goes down
const BAKED = {};
function preload(id) {
  const b = BAKED[id] ??= { scene: null, loading: null };
  b.loading ??= new GLTFLoader().loadAsync(`assets/${id}/wreck.glb`).then((g) => { b.scene = g.scene; }, (e) => console.warn(`${id}/wreck.glb:`, e?.message ?? e));
}

// the meshes of the baked file, by its top-level objects, with the ship's own materials (by name); the shell's dark
// inner face and the floor left inside get materials of their own
function bakedParts(id, model, keep) {
  const mats = new Map();
  model.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m?.name && !mats.has(m.name)) mats.set(m.name, m); });
  const dark = Object.assign(new T.MeshStandardMaterial({ color: 0x1d1a16, roughness: 1, metalness: .15 }), { userData: { wreckInterior: true } });
  const floor = new T.MeshStandardMaterial({ color: 0x5a5650, roughness: .92, metalness: .25 });
  (keep.ownedMaterials ??= []).push(dark, floor);
  let missing = 0;
  const pick = (m) => m.name === 'wreck-interior' ? dark : m.name === 'wreck-floor' ? floor : mats.get(m.name) ?? (missing++, floor);
  const out = new Map(), scene = BAKED[id].scene;
  scene.updateMatrixWorld(true);
  for (const top of scene.children) {
    const list = [];
    top.traverse((o) => {
      if (!o.isMesh) return;
      const mesh = new T.Mesh(o.geometry, Array.isArray(o.material) ? o.material.map(pick) : pick(o.material));
      mesh.matrixAutoUpdate = false; mesh.matrix.copy(o.matrixWorld); mesh.name = 'wreck-baked:' + top.name;
      mesh.castShadow = mesh.receiveShadow = true; list.push(mesh);
    });
    out.set(top.name, list);
  }
  if (missing) console.warn(`${id}/wreck.glb: ${missing} materials not found on the model`);
  return out;
}

// the generic wreckage of a debris field (plates, beams, burnt aircraft from the hangars) in clusters, each an oval
// about a point in the hull's frame (+x port, +z bow, metres); never inside the hull's outline
function scatter(abyss, keep, plan, mat) {
  const s = abyss.app.ship;
  let i = 0;
  for (const c of plan.field) {
    const kinds = [['plate', c.plates ?? 0], ['girder', c.girders ?? 0], ['aircraft', c.aircraft ?? 0]];
    for (const [kind, n] of kinds) for (let k = 0; k < n; k++, i++) {
      // (more of them near the middle of the oval)
      const a = R(i, 1) * Math.PI * 2, r = Math.sqrt(R(i, 2)) * (.35 + .65 * R(i, 3));
      const x = c.at[0] + Math.cos(a) * r * c.r[0], z = c.at[1] + Math.sin(a) * r * c.r[1];
      if (Math.abs(x) < s.halfBeam + 3 && z > s.zMin - 4 && z < s.zMax + 4) continue;
      const g = new T.Group(); g.name = 'debris:' + kind;
      const m = kind === 'plate' ? new T.Mesh(plate(2 + 7 * R(i, 7), 3 + 9 * R(i, 8), i), mat)
        : kind === 'girder' ? new T.Mesh(girder(3 + 11 * R(i, 9)), mat) : aircraftWreck(mat, i);
      m.traverse((o) => { if (o.isMesh) { o.name = 'wreck-field'; o.castShadow = o.receiveShadow = true; } });
      g.add(m);
      lay(abyss, keep, g, [...toSite(abyss, x, z), (R(i, 5) - .5) * 30, R(i, 6) * 360], kind === 'plate' ? .15 : .3);
    }
  }
}

function buildMidway(abyss, ship, plan, keep) {
  abyss.plan = plan;
  const model = ship.model; model.updateMatrixWorld(true);
  const baked = BAKED[ship.id]?.scene;
  if (!baked) { console.warn(`${ship.id}: wreck.glb not loaded yet, the hull is shown as it was`); return; }
  // the ship as she floated: all of it hidden; the wreck is the baked hull in her place, in the model's own frame
  model.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.name.startsWith('wreck-baked')) { keep.visible.set(o, keep.visible.get(o) ?? o.visible); o.visible = false; } });
  const parts = bakedParts(ship.id, model, keep);
  for (const [name, meshes] of parts) {
    if (name.startsWith('debris-')) continue;
    for (const m of meshes) { model.add(m); keep.added.push(m); }
  }
  // the pieces of the flight deck, each where the plan puts it in the field (INFERRED: which piece lies where)
  for (const [name, [x, z, lie, turn, sink = .4]] of Object.entries(plan.pieces)) {
    const meshes = parts.get('debris-' + name);
    if (!meshes?.length) continue;
    const g = new T.Group(); g.name = 'debris:' + name;
    for (const m of meshes) { m.matrixAutoUpdate = true; m.matrix.decompose(m.position, m.quaternion, m.scale); g.add(m); }
    const h = lay(abyss, keep, g, [...toSite(abyss, x, z), lie, plan.heading + turn], sink);
    if (h && name === plan.focusPiece) abyss.carrierPiece = h;
  }
  const mat = new T.MeshStandardMaterial({ color: plan.debrisColor ?? 0x5d605e, roughness: .82, metalness: .35 });
  (keep.ownedMaterials ??= []).push(mat);
  scatter(abyss, keep, plan, mat);
  model.updateMatrixWorld(true);
}

function midwayViews(abyss) {
  const s = abyss.app.ship, w = (p) => s.model.localToWorld(new T.Vector3(...p)), plan = abyss.plan;
  const piece = abyss.carrierPiece ? new T.Box3().setFromObject(abyss.carrierPiece).getCenter(new T.Vector3()) : w([0, 0, 0]);
  const v = {
    overview: { world: w([0, 6, 0]), dist: 380, pitch: .5, yaw: 2.0 },
    bow: { world: w([0, 8, s.zMax - 22]), dist: 75, pitch: .3, yaw: .75 },
    stern: { world: w([0, 6, s.zMin + 18]), dist: 75, pitch: .3, yaw: 2.55 },
    debris: { world: piece, dist: plan.pieceDist ?? 70, pitch: .55, yaw: 1.1 },
  };
  for (const [id, [p, dist, pitch, yaw]] of Object.entries(plan.viewPoints)) v[id] = { world: w(p), dist, pitch, yaw };
  return v;
}

const common = {
  states: { fresh: 1942, found: 2023, now: 2026 },
  // pelagic clay of the North Pacific abyssal plain, below the carbonate compensation depth: brown, fine
  floor: { base: [.46, .40, .34], churned: [.37, .32, .27] },
  // pale growth photographed on both in 2023 (sponges and anemones on the plating), sparser than on Yamato
  marine: .55,
  height: (abyss, x, z) => bed(abyss, x, z),
  preload() { preload(this.id); },
  build: buildMidway,
  views: midwayViews,
};

export const AKAGI_WRECK = {
  ...common, id: 'akagi', title: 'Акаги', depth: 5490, slope: 1, downslope: 95,
  // Bow to 035: INFERRED from the 2019 sonar picture (Papahānaumokuākea, if north is up in it: the hull lies NE-SW)
  // with the debris field NOAA saw off the port side lying to the NW of it. Upright, as Kraft saw her; the keel some
  // 4.2 m in the clay (the waterline 4.4 m over the bottom; "embedded": how deep, INFERRED); down 0.5 deg by the stern,
  // which struck first (TROM: she sank stern first).
  heading: 35, roll: 0, trim: -.5, rise: 4.4,
  years: { fresh: '5 июня 1942 · после оседания на дно', found: '2019–2023 · по обследованиям Petrel и Nautilus', now: '2026 · реконструкция старения' },
  foundTitle: 'По обследованиям 2019 и 2023 годов',
  impact: { end: 'stern', depth: 3, rim: 1.8, heap: 2.1 },
  // the plates of the flight deck from over the wrecked middle, off the port side (NOAA 2023: "Debris Field off the
  // Site's Port Side"); places and lie INFERRED: [x across (+port), z along, lie, turn from her heading, sink]
  pieces: { 'deck-0p': [58, -64, 6, 28, .5], 'deck-0s': [40, -104, -8, -38, .5], 'deck-2p': [74, -14, 9, 74, .5] },
  focusPiece: 'deck-2p', pieceDist: 60,
  // "a pile of debris" round her, heaviest off the port side amidships and aft; ~20 burnt aircraft of the 30-odd
  // in her hangars (counts INFERRED)
  field: [
    { at: [70, -40], r: [60, 110], plates: 34, girders: 18, aircraft: 9 },
    { at: [-34, -30], r: [22, 120], plates: 14, girders: 8, aircraft: 4 },
    { at: [0, 0], r: [70, 190], plates: 16, girders: 10, aircraft: 7 },
  ],
  viewPoints: {
    middle: [[0, 10, -36], 70, .62, 2.2],        // the wrecked middle and the two plates fallen into it
    island: [[17, 22, 6], 60, .3, 1.9],           // the island on the port side (NOAA: "Island Visible")
    exhaust: [[-16, 12, 14], 70, .12, -1.25],     // the starboard deck sloping down at the exhaust
    deck: [[0, 20, 70], 80, .9, 1.6],             // the forward flight deck, holed
  },
  hint: 'Останки «Акаги» нашёл R/V Petrel 20 октября 2019 года на глубине около 5490 м; 10 сентября 2023 года их впервые осмотрел ROV Atalanta с E/V Nautilus (NOAA, фотограмметрическая модель). Корабль стоит на киле (Р. Крафт, 2019), нос и корма целы, часть полётной палубы сорвана; по NOAA — «цел, но сильно разрушен» и ушёл в осадок, большой участок в корму от середины разбит, палуба по правому борту опущена там, где был дымоход, остров на месте, поле обломков с левого борта. Модель повторяет эти слова на геометрии самой игровой модели. Предположения: курс носа 35° (по сонарному снимку 2019 года, если север на нём сверху), глубина погружения в ил ~4 м, границы разрушенной середины, провал правого борта у дымохода, дыры в передней палубе, сорванный свес палубы над кормой, два листа палубы, упавшие в ангар, и места обломков. Уклон дна ~1° — по GEBCO у места гибели по TROM: точные координаты останков не опубликованы.',
};

export const KAGA_WRECK = {
  ...common, id: 'kaga', title: 'Кага', depth: 5400, slope: .2, downslope: 270,
  // Bow to 301 (the 2019 sonar mosaic's north arrow). Upright: assumed (she sank on an even keel, TROM; nobody says
  // otherwise; the 2023 model shows her sides and stern standing). Bow down 1.5 deg, the prow "buried fairly deep",
  // the keel ~4 m in the clay amidships (a caption of the 2019 video: "3.5 m"; INFERRED).
  heading: 301, roll: 0, trim: 1.5, rise: 5.4,
  years: { fresh: '4 июня 1942 · после оседания на дно', found: '2019–2023 · по обследованиям Petrel и Nautilus', now: '2026 · реконструкция старения' },
  foundTitle: 'По обследованиям 2019 и 2023 годов',
  impact: { end: 'bow', depth: 4.2, rim: 2.6, heap: 2.3 },
  // the long piece of the sonar mosaic, ~100 m off the starboard side, nearly parallel to her, as a length of the
  // flight deck (NOAA 2023: "possible remnants" of it off the starboard side); the other lengths in the field ahead of
  // the bow to starboard. Which length lies where, INFERRED.
  pieces: { 'deck-long': [-100, 8, 3, 4, .6], 'deck-fwd': [-95, 300, -6, 128, .5], 'deck-aft-0': [-175, 420, 8, 212, .5], 'deck-aft-1': [-55, 470, -10, 300, .5] },
  focusPiece: 'deck-long', pieceDist: 110,
  // the sonar mosaic: the main field ~250-450 m ahead of the bow and to starboard, wreckage scattered all round her;
  // what fell from the hangars: ~30 aircraft were aboard at 10:22 (counts INFERRED)
  field: [
    { at: [-130, 380], r: [160, 210], plates: 60, girders: 30, aircraft: 14 },
    { at: [-60, 60], r: [70, 150], plates: 22, girders: 12, aircraft: 6 },
    { at: [20, 0], r: [80, 200], plates: 12, girders: 8, aircraft: 4 },
  ],
  viewPoints: {
    middle: [[0, 10, 10], 85, .75, 2.0],          // the hull opened to the lower hangar deck
    hole: [[-15, 5, -76], 45, .15, -1.25],        // the starboard side holed aft, a casemate blown out
    casemates: [[14, 6, -55], 50, .2, 1.9],       // the 20 cm casemate guns aft, port side
    deck: [[0, 10, 60], 120, 1.0, 1.6],
  },
  hint: 'Останки «Кага» нашёл R/V Petrel 16 октября 2019 года на глубине около 5400 м; 12 сентября 2023 года их осмотрел ROV Atalanta с E/V Nautilus (NOAA, фотограмметрическая модель). По сонару 2019 года нос ударился о дно на большой скорости, вокруг воронка и обломки, корпус в основном цел; нос глубоко в иле. На видео 2019 года от ангаров и полётной палубы на корпусе почти ничего не осталось, 20-см казематные орудия в корме на месте, один каземат правого борта вырван; по NOAA — «цел, но разрушен», «сильно повреждены оставшиеся палубы», повреждения кормы с правого борта, обломки (возможно, полётной палубы) с правого борта. Курс носа 301° и длинный обломок ~110 м в ~100 м от правого борта — по сонарной мозаике Petrel со стрелкой севера. Предположения: высота уцелевших бортов, какой каземат вырван, какие куски палубы где лежат, глубина в иле ~4 м и дифферент на нос 1,5°. Дно почти ровное — по GEBCO у места гибели по TROM.',
};
