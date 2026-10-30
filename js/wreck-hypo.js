// H-44 and A-150 on the bottom: HYPOTHESES. Neither ship was built; their last scenes (env.js hannoverLast,
// satsumaLast) and these wrecks are invented, reasoned from how their designs were protected and how ships of their
// size have been found. Sources and reasoning: FINAL_MOMENTS.md, "H-44 и A-150".
//   H-44, Gulf of Gdańsk off Hel, 104 m. Eight torpedoes, all to port (a submarine at night, A-20 torpedo bombers at
//        dawn); her 33 cm of deck kept the bombs out of the magazines, she died of flooding. 345 m long in 104 m of
//        water, she could not lie down whole: her stern struck the bottom while her bow still stood out of the sea,
//        the hull girder broke abaft the after turret, and she turned over to port. Upside down in the soft clay of
//        the Gdańsk Deep to her deck edge, her superstructure crushed under her; the stern section apart, on its port
//        side; her turrets, which fell out as she turned over, off her port side. Below the halocline the water is
//        brackish and short of oxygen: almost nothing grows; lost nets hang on her, as on Goya and Steuben in the same
//        waters.
//   A-150 (the 8 x 51 cm variant), Okinawa Trough, ~1,620 m. The 14 and 16-inch shells of Deyo's battleships did not
//        get through her 46 cm belt but wrecked her upper works; nine destroyer torpedoes (seven to starboard)
//        capsized her to starboard and she went down bow first. Her bow struck first and broke off ahead of No.1
//        barbette; the hull lies past her beam ends to starboard on her crushed superstructure, the top of the tower
//        broken off. Her turrets fell out as she capsized (as Yamato's did) and lie hundreds of metres away, their
//        barbettes open. Cold water (~3 deg C): sparse sponges and anemones, rust.
// The hulls are the game models' own meshes, cut and bent in Blender (tools/blender/hypo_wreck.py ->
// assets/<id>/wreck.glb); what lies deeper than 2 m under the bottom in the pose below was pressed up there, so no
// part passes through the ground or hangs over it. Every place, angle and depth here is illustrative.
import * as T from 'three';
import { bed, lay, toSite } from './wreck-carriers.js';
import { BAKED, preload, bakedParts, scatter } from './wreck-midway.js';
import { wreckGrowth, wreckRusticles } from './wreck-life.js';

const D = Math.PI / 180, UP = new T.Vector3(0, 1, 0);
const R = (i) => { const n = Math.sin(i * 91.7 + 7.3) * 43758.5453; return n - Math.floor(n); };

// the bottom: the slope (bed), and the clay heaped against her to plan.mud over it along her outline (plan.foot:
// across [x0, x1] and along [z0, z1] in her heading's frame, +x port, rounded at the ends), sloping away round her
function hypoHeight(abyss, x, z) {
  const y = bed(abyss, x, z), p = abyss.plan, f = p?.foot;
  if (!f) return y;
  const o = abyss.origin, r = new T.Vector3(x - o.x, 0, z - o.z), hl = r.clone().applyAxisAngle(UP, -abyss.heading);
  const zc = (f.z[0] + f.z[1]) / 2, L = (f.z[1] - f.z[0]) / 2, t = Math.min(1, Math.abs(hl.z - zc) / L);
  const xc = (f.x[0] + f.x[1]) / 2, hw = (f.x[1] - f.x[0]) / 2 * Math.sqrt(Math.max(0, 1 - t ** 4));
  const out = Math.max(Math.abs(hl.x - xc) - hw, Math.abs(hl.z - zc) - L, 0);
  const target = o.y - abyss.tanS * r.dot(abyss.down) + p.mud + .3 * Math.sin(x * .7) * Math.sin(z * .9);
  const spread = 4 + 2.4 * Math.max(0, target - y);
  return Math.max(y, y + (target - y) * (1 - T.MathUtils.smoothstep(out, .5, .5 + spread)));
}

// lost trawl and gill nets caught on the upturned hull, hanging down her sides to the bottom (plan.nets: [x, z, width,
// length, turn] in her heading's frame); dark, silted. Places and sizes ILLUSTRATIVE.
function nets(abyss, keep, plan, solids) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.clearRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
  const tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  const mat = new T.MeshStandardMaterial({ color: 0x4f4d42, roughness: 1, alphaMap: tex, alphaTest: .5, side: T.DoubleSide });
  (keep.ownedMaterials ??= []).push(mat);
  const out = new T.Group(); out.name = 'wreck-nets';
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), q = new T.Quaternion(), o = abyss.origin;
  plan.nets.forEach(([x, z, w, l, turn], i) => {
    const geo = new T.PlaneGeometry(w, l, Math.ceil(w * 2), Math.ceil(l * 2)).rotateX(-Math.PI / 2);
    const [e, n] = toSite(abyss, x, z), ctr = new T.Vector3(o.x + e, 0, o.z - n);
    q.setFromAxisAngle(UP, abyss.heading + turn * D);
    const p = geo.attributes.position, v = new T.Vector3(), uv = geo.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyQuaternion(q).add(ctr);
      ray.set(new T.Vector3(v.x, o.y + 80, v.z), down); ray.far = 120;
      const hit = ray.intersectObjects(solids, false)[0], ground = abyss.height(v.x, v.z);
      // (taut over the hull, slack on the bottom: a little sag between the strands)
      v.y = Math.max(hit ? hit.point.y + .12 : -Infinity, ground + .06 + .1 * R(k + i * 977));
      p.setXYZ(k, v.x, v.y, v.z);
      uv.setXY(k, uv.getX(k) * w * 3, uv.getY(k) * l * 3);
    }
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat); m.name = 'wreck-net'; m.receiveShadow = true; out.add(m);
  });
  abyss.app.scene.add(out); keep.added.push(out);
  return out;
}

function buildHypo(abyss, ship, plan, keep) {
  abyss.plan = plan;
  const model = ship.model; model.updateMatrixWorld(true);
  if (!BAKED[ship.id]?.scene) { console.warn(`${ship.id}: wreck.glb not loaded yet, the hull is shown as it was`); return; }
  // the ship as she floated: all hidden; the wreck is the baked hull in her place and the pieces apart
  model.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !o.name.startsWith('wreck-baked')) { keep.visible.set(o, keep.visible.get(o) ?? o.visible); o.visible = false; } });
  const parts = bakedParts(ship.id, model, keep, true), solids = [];
  for (const m of parts.get('wreck-hull') ?? []) { model.add(m); keep.added.push(m); solids.push(m); }
  model.updateMatrixWorld(true);
  // the pieces: [x across (+port), z along, lie (deg about its own length), turn from her heading, sink, pitch (bow down)]
  abyss.hypoPieces = {};
  for (const [name, [x, z, lie, turn, sink = .6, pitch = 0]] of Object.entries(plan.pieces)) {
    const meshes = parts.get('debris-' + name);
    if (!meshes?.length) continue;
    const g = new T.Group(), qp = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pitch * D); g.name = 'debris:' + name;
    for (const m of meshes) { m.matrixAutoUpdate = true; m.matrix.decompose(m.position, m.quaternion, m.scale); m.position.applyQuaternion(qp); m.quaternion.premultiply(qp); g.add(m); }
    const h = lay(abyss, keep, g, [...toSite(abyss, x, z), lie, plan.heading + turn], sink);
    if (h) { abyss.hypoPieces[name] = h; h.traverse((m) => { if (m.isMesh) solids.push(m); }); }
  }
  const mat = new T.MeshStandardMaterial({ color: plan.debrisColor ?? 0x55574f, roughness: .85, metalness: .35 });
  (keep.ownedMaterials ??= []).push(mat);
  scatter(abyss, keep, plan, mat);
  // what has grown or caught on her since: shown for today only
  const life = abyss.colonies = new T.Group(); life.name = 'wreck-life';
  if (plan.growth) life.add(wreckGrowth(abyss, keep, plan.growth));
  if (plan.rusticles) life.add(wreckRusticles(abyss, keep, { tries: plan.rusticles, length: [.1, .6], skip: (m) => !/^wreck-baked/.test(m.name) }));
  if (plan.nets) life.add(nets(abyss, keep, plan, solids));
  abyss.app.scene.add(life); keep.added.push(life);
  life.visible = abyss.state !== 'fresh';
  model.updateMatrixWorld(true);
}

function hypoViews(abyss) {
  const s = abyss.app.ship, plan = abyss.plan, w = (p) => s.model.localToWorld(new T.Vector3(...p));
  const at = (name) => { const h = abyss.hypoPieces?.[name]; return h ? new T.Box3().setFromObject(h).getCenter(new T.Vector3()) : w([0, 0, 0]); };
  const v = {};
  for (const [id, [p, dist, pitch, yaw]] of Object.entries(plan.viewPoints)) v[id] = { world: typeof p === 'string' ? at(p) : w(p), dist, pitch, yaw };
  return v;
}

const common = {
  states: { fresh: 1945, now: 2026 },
  height: (abyss, x, z) => hypoHeight(abyss, x, z),
  preload() { preload(this.id); },
  build: buildHypo,
  views: hypoViews,
};

export const H44_WRECK = {
  ...common, id: 'hannover', title: 'H-44', depth: 104, slope: .2, downslope: 20,
  // her heading as she sank (env.js), keel up; the waterline 9 m over the bottom: her deck edge at the ends just
  // in the clay, the raised deck amidships and all above it under it
  heading: 245, roll: 180, trim: 0, rise: 9,
  foot: { x: [-26, 26], z: [-112, 173] }, mud: 1.5,
  years: { fresh: '12 апреля 1945 · гипотеза · после оседания на дно', now: '2026 · гипотеза · реконструкция старения' },
  impact: { end: 'stern', depth: .6, rim: .6, heap: .9 },
  // the clay of the Gdańsk Deep: dark olive-grey, black where it is churned (sulphide under the surface)
  floor: { base: [.33, .32, .27], churned: [.2, .2, .17] },
  marine: .05,
  pieces: {
    stern: [8, -162, -105, 16, 2.5],
    'turret-1': [46, 98, 180, 25, 1.2], 'turret-2': [58, 58, 165, -15, 1.2],
    'turret-3': [44, -62, 180, 70, 1.2], 'turret-4': [62, -100, 125, 10, 1.6],
  },
  // what the shells and bombs tore from her and what broke from the crushed superstructure (counts ILLUSTRATIVE)
  field: [{ at: [40, 0], r: [16, 120], plates: 18, girders: 12 }, { at: [-36, 20], r: [10, 100], plates: 8, girders: 6 }, { at: [16, -130], r: [20, 30], plates: 8, girders: 6 }],
  nets: [[6, 120, 22, 30, 8], [-4, 30, 26, 40, -6], [10, -60, 18, 26, 14], [4, -150, 16, 22, 70]],
  viewPoints: {
    overview: [[0, 0, 20], 430, .5, 2.1],
    keel: [[0, -12, 10], 120, .75, 1.3],               // keel up
    bow: [[0, -2, 150], 70, .3, .8],
    holes: [[22, -4, 40], 80, .2, -1.45],              // the port side's torpedo holes (keel up: to her heading's starboard)
    break: [[0, -2, -112], 60, .35, 2.7],
    stern: ['stern', 70, .35, 2.2],
    turret: ['turret-2', 38, .55, 1.0],
  },
  hint: 'Гипотеза: H-44 не строился; гибель и останки выдуманы. Гданьский залив у Хеля, глубина 104 м, 12 апреля 1945 г. Восемь торпед в левый борт — три от подлодки ночью, пять от торпедоносцев A-20 на рассвете; бомбы не прошли палубную броню (по проекту до 33 см в сумме), корабль погиб от затопления. При длине 345 м на глубине 104 м он не мог лечь целиком: корма села на грунт, когда нос ещё стоял над водой, корпус сломался за кормовой башней, и корабль перевернулся через левый борт. Лежит вверх килем, утонув в мягком иле Гданьской впадины до кромки палубы; надстройка раздавлена под ним. Корма — отдельно, на левом борту, с винтами. Башни выпали при опрокидывании и лежат у левого борта вверх дном. Ниже галоклина вода солоноватая и бедна кислородом: обрастания почти нет, на корпусе висят потерянные сети, как на «Гойе» и «Штойбене» в тех же водах. Положение, форма излома и места кусков — иллюстрация.',
};

export const A150_WRECK = {
  ...common, id: 'satsuma', title: 'A-150', depth: 1620, slope: .4, downslope: 125,
  // she went down bow first on her course to the south-east (env.js), capsized to starboard: turned 135 deg, past
  // her beam ends, resting on her starboard deck edge and her superstructure, crushed under her; her port side and
  // bottom up. (On her beam ends her superstructure would stand out from her side 15 m over the bottom: a hull
  // that far over settles until its upper works bear.)
  heading: 152, roll: 135, trim: 0, rise: 18,
  foot: { x: [-22, 19], z: [-142, 82] }, mud: 1,
  years: { fresh: '8 апреля 1945 · гипотеза · после оседания на дно', now: '2026 · гипотеза · реконструкция старения' },
  impact: { end: 'bow', depth: 1.5, rim: 1.2, heap: .7 },
  // hemipelagic mud of the Okinawa Trough's flank: olive-grey, volcanic ash in it
  floor: { base: [.48, .45, .38], churned: [.38, .35, .29] },
  marine: .35,
  pieces: {
    bow: [4, 126, 28, -22, 2, 5],
    tower: [-36, -8, 135, 12, .8],
    'turret-1': [-170, 150, 180, 40, 1], 'turret-2': [-135, 75, 160, 10, 1],
    'turret-3': [-245, -30, 180, 75, 1], 'turret-4': [-215, -115, 200, 120, 1],
  },
  field: [{ at: [-50, -10], r: [30, 110], plates: 26, girders: 16 }, { at: [-185, 50], r: [90, 150], plates: 16, girders: 8 }, { at: [18, 108], r: [26, 34], plates: 10, girders: 6 }],
  growth: { density: .35, size: [.03, .1], corals: 0, color: [.9, .88, .82] },
  rusticles: 1800,
  viewPoints: {
    overview: [[0, 0, -20], 380, .5, 2.2],
    holes: [[20, -4, 70], 60, .9, -1.4],               // the port side's torpedo holes, facing up and to starboard
    break: [[0, 0, 80], 60, .35, .6],
    bow: ['bow', 75, .35, .8],
    barbettes: [[0, 12, 46.8], 50, .06, -1.5],         // the deck faces down to her heading's starboard
    superstructure: [[0, 16, -10], 85, .06, -1.5],
    tower: ['tower', 55, .4, -1.2],
    stern: [[0, 0, -135], 70, .3, 2.6],
    turret: ['turret-1', 40, .55, 1.0],
  },
  hint: 'Гипотеза: A-150 не строился; бой, гибель и останки выдуманы. Вариант с восемью 51-см орудиями (4×2), как в статье Wargaming. Северо-западнее Окинавы, склон Окинавского трога, ~1620 м, ночь на 8 апреля 1945 г. Снаряды 14- и 16-дюймовых линкоров Дейо не пробили 46-см пояс, но разбили надстройку, трубу и зенитки; девять торпед эсминцев, семь в правый борт, опрокинули корабль на правый борт, и он ушёл носом вперёд. Нос ударился первым и оторвался перед барбетом № 1. Корпус лежит на правом борту, повернувшись на 135°, — опирается на кромку палубы и смятую надстройку; верх башни-надстройки отломан и лежит рядом; днище и левый борт с двумя торпедными пробоинами обращены вверх. Четыре башни главного калибра выпали при опрокидывании, как у «Ямато», и лежат в сотнях метров, барбеты пусты. Вода на этой глубине около 3 °C (оценка): редкие губки и актинии, ржавые натёки. Уклон дна ~0,4° — оценка. Положение, разрушения и места кусков — иллюстрация.',
};
