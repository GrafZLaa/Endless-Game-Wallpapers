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
// The ROV's own record: the dive logs of T1002 (Akagi, 10-11 Sept. 2023, 131 annotations) and T1003 (Kaga, 12-13 Sept.,
// 124), written live by NOAA's archaeologists and kept with the full dive videos on Ocean Networks Canada's SeaTube
// (data.oceannetworks.ca/app/dive-logs/8600 and /8700). Where a placement below quotes "the log", it is from there.
// The bottom: GEBCO 2020 (opentopodata.org) about the TROM positions of the sinking (the wrecks' own positions are
// not published): Kaga 30 deg 23.3'N 179 deg 17.2'W, 5,437 m, level within 10 m over 7 km; Akagi 30 deg 30'N 178 deg 40'W,
// 5,323 m, falling ~1.2 deg to the east. The surveyed depths are used; the slopes are the grid's, near enough.
import * as T from 'three';
import { copyMaterial } from './material-copy.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bed, lay, plate, girder, aircraftWreck, toSite } from './wreck-carriers.js';
import { wreckGrowth, wreckRusticles } from './wreck-life.js';

const D = Math.PI / 180, UP = new T.Vector3(0, 1, 0);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const R = (i, k = 0) => hash(i * 1.37 + k * 3.1 + .9, i * 2.71 - k * 1.3 + .4);

// the baked wreck: fetched when the scene opens (Abyss constructor), so it is there before anyone goes down
export const BAKED = {};
export function preload(id) {
  const b = BAKED[id] ??= { scene: null, loading: null };
  b.loading ??= new GLTFLoader().loadAsync(`assets/${id}/wreck.glb`).then((g) => { b.scene = g.scene; }, (e) => console.warn(`${id}/wreck.glb:`, e?.message ?? e));
}

// the meshes of the baked file, by its top-level objects, with the ship's own materials (by name); the shell's dark
// inner face and the floor left inside get materials of their own (the pieces apart too, with twoSidedDebris)
export function bakedParts(id, model, keep, twoSidedDebris = false) {
  const mats = new Map();
  model.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m?.name && !mats.has(m.name)) mats.set(m.name, m); });
  const dark = Object.assign(new T.MeshStandardMaterial({ color: 0x1d1a16, roughness: 1, metalness: .15 }), { userData: { wreckInterior: true } });
  const floor = new T.MeshStandardMaterial({ color: 0x5a5650, roughness: .92, metalness: .25, side: T.DoubleSide });
  (keep.ownedMaterials ??= []).push(dark, floor);
  let missing = 0;
  // The model's plating is one-sided: through every hole, the open hangar front and the torn deck the far side of
  // the hull was invisible and the water behind it showed through. On the wreck the hull's own materials are drawn
  // from both faces, the inner face dark (wreck.js: WRECK_BACKDARK).
  const twoSided = new Map(), inner = (m) => {
    if (!twoSided.has(m)) { const c = copyMaterial(m); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.side = T.DoubleSide; c.userData.wreckBackDark = true; twoSided.set(m, c); keep.ownedMaterials.push(c); }
    return twoSided.get(m);
  };
  const base = (m) => m.name === 'wreck-interior' ? dark : m.name === 'wreck-floor' ? floor : mats.get(m.name) ?? (missing++, floor);
  let hull = false;
  const pick = (m) => { const b = base(m); return hull && b !== dark && b !== floor ? inner(b) : b; };
  const out = new Map(), scene = BAKED[id].scene;
  scene.updateMatrixWorld(true);
  for (const top of scene.children) {
    const list = []; hull = twoSidedDebris || !top.name.startsWith('debris-');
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
export function scatter(abyss, keep, plan, mat) {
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
  // white anemones on the steel ("metal, anemone habitat, metridiums", the Akagi log; white spots in both videos),
  // sparser than on Yamato at 345 m (wreck-life.js; counts and places illustrative)
  abyss.colonies = wreckGrowth(abyss, keep, { density: .9, size: [.03, .09], corals: 0, color: [.92, .9, .86] });
  abyss.colonies.visible = abyss.state !== 'fresh';
  // rusticles under the flight deck, the galleries and sponsons ("orange rusticles" hang thick from the overheads in
  // the 2023 video); only on the wreck as it is now, not the day she sank
  abyss.colonies.add(wreckRusticles(abyss, keep, { tries: plan.rusticles ?? 4000, skip: (m) => !/^wreck-baked/.test(m.name) }));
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

// the mud line along her (plan.mud: [station z, height on the model], from what the ROV saw above and below it): the
// bottom against her sides raised to it, sloping away over a few metres to the bottom round her (bed); the general
// bottom is the plane she lies in (rise and trim)
function mudAt(knots, z) {
  if (z <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) if (z <= knots[i][0]) { const [a, y0] = knots[i - 1], [b, y1] = knots[i]; return y0 + (y1 - y0) * (z - a) / (b - a); }
  return knots[knots.length - 1][1];
}
function midwayHeight(abyss, x, z) {
  const y = bed(abyss, x, z), p = abyss.plan;
  if (!p?.mud) return y;
  const s = abyss.app.ship, o = abyss.origin, r = new T.Vector3(x - o.x, 0, z - o.z), hl = r.clone().applyAxisAngle(UP, -abyss.heading);
  const zz = hl.z, L = s.zMax - s.zMin, zc = (s.zMax + s.zMin) / 2, t = (zz - zc) / (L / 2);
  const half = s.halfBeam * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(t)) ** 3)), out = Math.abs(hl.x) - half;
  const ahead = Math.max(0, zz - s.zMax, s.zMin - zz);
  const m = mudAt(p.mud, T.MathUtils.clamp(zz, s.zMin, s.zMax));
  const wl = (p.rise ?? 0) - zz * Math.tan((p.trim ?? 0) * D), plane = -abyss.tanS * r.dot(abyss.down);
  const target = o.y + plane + wl + m + .25 * (Math.sin(x * .7) * Math.sin(z * .9));
  // (a heap of mud slopes away at ~20-25 deg: the higher it stands over the bottom, the farther it reaches)
  const spread = 4 + 2.4 * Math.max(0, target - y);
  const w = (1 - T.MathUtils.smoothstep(out, .5, .5 + spread)) * (1 - T.MathUtils.smoothstep(ahead, 0, spread));
  return Math.max(y, y + (target - y) * w);
}

const common = {
  states: { fresh: 1942, found: 2023, now: 2026 },
  // pelagic clay of the North Pacific abyssal plain, below the carbonate compensation depth: brown, fine
  floor: { base: [.46, .40, .34], churned: [.37, .32, .27] },
  // pale growth photographed on both in 2023 (sponges and anemones on the plating), sparser than on Yamato
  marine: .55,
  height: (abyss, x, z) => midwayHeight(abyss, x, z),
  preload() { preload(this.id); },
  build: buildMidway,
  views: midwayViews,
};

export const AKAGI_WRECK = {
  ...common, id: 'akagi', title: 'Акаги', depth: 5490, slope: 1, downslope: 95,
  // Bow to 035: INFERRED from the 2019 sonar picture (Papahānaumokuākea, if north is up in it: the hull lies NE-SW)
  // with debris off the port side to the NW of it. Upright, as Kraft saw her. Deep in the clay by the stern, which
  // struck first (TROM): the log has the "mudline almost to stern deck level", the two after 20 cm casemates "just
  // above the mudline", the stern name boards just over it in the video, while forward the ROV passed over the
  // forecastle with its anchors and crest clear: down 2.5 deg by the stern, the waterline 0.7 m over the bottom
  // amidships (INFERRED from those heights).
  heading: 35, roll: 0, trim: -2.5, rise: .7,
  // the mud line on her sides: [station z, height over her waterline] (the log and its frames; between them, INFERRED)
  mud: [[-132, 7.6], [-112, 6.6], [-82, 4.0], [-40, 1.4], [0, .3], [60, -1.6], [100, -3.4], [133, -4.8]],
  years: { fresh: '5 июня 1942 · после оседания на дно', found: '2019–2023 · по обследованиям Petrel и Nautilus', now: '2026 · реконструкция старения' },
  foundTitle: 'По обследованиям 2019 и 2023 годов',
  impact: { end: 'stern', depth: 1.5, rim: 1.4, heap: .6 },
  // places and lie INFERRED: [x across (+port), z along, lie, turn from her heading, sink]. Off the starboard side
  // "a larger piece ... 85 meters from the starboard side" (the log); off the port bow the fallen flight deck supports
  // ("flight deck supports off port bow"); the bow end of the flight deck by them
  pieces: { 'deck-elev-s': [-85, -18, -6, 62, .5], 'deck-elev-p': [56, -30, 7, 24, .5], 'deck-bow': [38, 126, 9, 18, .5], 'bow-supports': [26, 108, 80, 75, .4] },
  focusPiece: 'deck-elev-s', pieceDist: 60,
  // "a pile of debris" round her (Kraft); off the port side (NOAA's model) and "60-70 meters directly outboard" of the
  // starboard side (the log: plating, frame fragments, a lattice support, a "weapons dolly", a ladder, wire rope);
  // ~20 burnt aircraft of the 30-odd in her hangars (counts INFERRED)
  field: [
    { at: [-68, -10], r: [22, 90], plates: 26, girders: 16, aircraft: 7 },
    { at: [64, -40], r: [40, 100], plates: 24, girders: 12, aircraft: 7 },
    { at: [0, 0], r: [60, 180], plates: 12, girders: 8, aircraft: 5 },
  ],
  viewPoints: {
    middle: [[0, 9, -52], 80, .55, 2.25],         // the hangars pancaked aft, Best's hole at the middle lift
    island: [[17, 22, 6], 60, .3, 1.9],           // the island's remnants on the port side
    exhaust: [[-16, 12, 14], 70, .12, -1.25],     // the starboard deck sloping down at the exhaust
    fold: [[-2, 20, 66], 55, .7, -1.0],           // the flight deck folded back along the starboard side forward
    deck: [[0, 20, 50], 95, .95, 1.6],
  },
  hint: 'Останки «Акаги» нашёл R/V Petrel 20 октября 2019 года на глубине около 5490 м; 10–11 сентября 2023 года их осмотрел ROV Atalanta с E/V Nautilus. Корпус и раскладка повреждений — по журналу погружения NOAA (131 запись, Ocean Networks Canada SeaTube) и кадрам видео. Корабль стоит на киле, глубоко в иле кормой: ил почти до кормовой палубы, кормовые 20-см казематы «чуть выше линии ила». Полётная палуба на месте, но «смята»; в корме ангары «сплющены» под ней; у кормового края среднего подъёмника — пробоина от бомбы Беста; впереди ангара край палубы смят, её опоры лежат у левой скулы, бак открыт и цел. Полоса палубы по правому борту в носу вывернута изнанкой вверх, кусок палубы свисает с левого борта, от острова остались обломки, передняя стенка мостика вдавлена внутрь. Палуба над дымоходом по правому борту опущена (NOAA). Обломки — с обоих бортов, большой кусок в 85 м от правого борта. Предположения: курс носа 35° (по сонарному снимку 2019 года, если север на нём сверху), дифферент 2,5° на корму, насколько осела палуба, форма сложенных кусков и места обломков. Уклон дна ~1° — по GEBCO у места гибели по TROM.',
};

export const KAGA_WRECK = {
  ...common, id: 'kaga', title: 'Кага', depth: 5400, slope: .2, downslope: 270,
  // Bow to 301 (the 2019 sonar mosaic's north arrow). Upright: the log walks her decks and both sides. Both ends deep
  // in the clay: "Kaga likely plowed into bottom bow first, massive mud pile up"; "stern embedded completely";
  // amidships the "portholes on armor belt" stand clear under the "deck on top of port holes". Level, the waterline
  // 1.5 m under the bottom amidships (INFERRED from those).
  heading: 301, roll: 0, trim: 0, rise: -1.5,
  mud: [[-126, 8.6], [-110, 7.6], [-90, 5.0], [-50, 2.6], [0, 2.0], [60, 2.6], [100, 5.2], [118, 8.2], [128, 10.0]],
  years: { fresh: '4 июня 1942 · после оседания на дно', found: '2019–2023 · по обследованиям Petrel и Nautilus', now: '2026 · реконструкция старения' },
  foundTitle: 'По обследованиям 2019 и 2023 годов',
  impact: { end: 'bow', depth: 2.5, rim: 2.2, heap: .6 },
  // the long piece of the sonar mosaic off the starboard side: "likely a piece of forward hanger deck upper level
  // (according to Jon Parshall), between 80-90 meters in length" (the log); the other lengths in the main field ahead
  // of the bow to starboard; the aftmost Type 89 "guntub upside down" by the port quarter. Which length lies where and
  // the gun's place, INFERRED.
  pieces: { 'deck-long': [-100, 30, 3, 4, .6], 'deck-fwd': [-95, 300, -6, 128, .5], 'deck-aft-0': [-175, 420, 8, 212, .5], 'deck-aft-1': [-55, 470, -10, 300, .5], gun8: [23, -42, 180, 20, .9] },
  focusPiece: 'deck-long', pieceDist: 110,
  // the sonar mosaic: the main field ~250-450 m ahead of the bow and to starboard; "endless small material on the
  // seafloor" (the log) all round her; ~30 aircraft were aboard at 10:22 (counts INFERRED)
  field: [
    { at: [-130, 380], r: [160, 210], plates: 60, girders: 30, aircraft: 14 },
    { at: [-60, 60], r: [70, 150], plates: 22, girders: 12, aircraft: 6 },
    { at: [20, 0], r: [80, 200], plates: 12, girders: 8, aircraft: 4 },
  ],
  viewPoints: {
    middle: [[0, 8, 10], 85, .75, 2.0],           // the hull opened to her old cruiser deck
    hole: [[-15, 5, -67], 45, .15, -1.25],        // the starboard side holed aft, a casemate gone
    casemates: [[14, 6, -55], 50, .2, 1.9],       // the 20 cm casemate guns aft, port side
    deck: [[0, 10, 60], 120, 1.0, 1.6],
  },
  hint: 'Останки «Кага» нашёл R/V Petrel 16 октября 2019 года на глубине около 5400 м; 12–13 сентября 2023 года их осмотрел ROV Atalanta с E/V Nautilus. Состояние — по журналу погружения NOAA (124 записи, Ocean Networks Canada SeaTube) и кадрам видео. Нос «врезался в дно, огромный вал ила», корма «полностью ушла в ил»; посередине над илом видны иллюминаторы над броневым поясом. Ангары и полётная палуба сорваны до старой «крейсерской» палубы, сквозь неё видны машинные отделения. 20-см казематы в корме на месте, второй от кормы по правому борту вырван — остался только барбет; самая кормовая 12,7-см установка лежит вверх дном. Длинный обломок в ~100 м от правого борта — по Дж. Паршаллу верхний ярус носового ангара, 80–90 м. Курс носа 301° — по сонарной мозаике Petrel со стрелкой севера; поле обломков впереди носа и правее. Предположения: высота уцелевших бортов, места кусков палубы и установки, крен и высота ила между точками, где его отметили. Дно почти ровное — по GEBCO у места гибели по TROM.',
};
