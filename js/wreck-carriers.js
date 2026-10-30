// Taihō and Shinano on the bottom: HYPOTHESES. Neither wreck has been found (2026); no survey, no photograph.
// What is known is where they sank and how they went down; the rest is inferred and said so in the hints.
//
// The bottom: GEBCO 2020 (opentopodata.org, 15") at and about the places of the sinking:
//   Taihō  12°05'N 138°12'E: 4,725 m; 4,809 m 3.7 km north, 4,652 m south, 4,485 m east, 4,938 m west -
//          a slope of ~3.7° falling to the west-north-west (289°), the floor of the West Mariana basin.
//   Shinano 33°07'N 137°04'E: 3,780 m; 3,565 m 3.7 km north, 4,321 m south, 4,171 m east, 3,561 m west -
//          ~8° falling to the south-east (136°), the inner wall of the Nankai Trough.
// How they lie, reasoned from the way they sank and from wrecks that have been found:
//   Taihō went down "on a semi-even keel" (combinedfleet, Japanese records), "stern first" (Wikipedia, DANFS),
//   "upright, leaning to port" (Pacific Wrecks). Carriers that sank in deep water and have been found lie upright
//   (Akagi and Kaga at ~5,400 m, 2019; Lexington at 3,000 m, 2018; Yorktown at 5,000 m, 1998): she is taken upright,
//   heeled 7° to port, her stern driven into the clay first, her forward flight deck - torn at 14:32 and 16:28 -
//   broken; plates of it, girders and the burnt aircraft of her hangars spread about her. Her island stands; its
//   mast and radar are down.
//   Shinano capsized to starboard, floated keel up, then went down stern first. A hull with her low centre of
//   gravity, flooded, rights itself on a long fall (Bismarck, 4.8 km: upright; Yamato, 345 m: keel up): over
//   3.8 km she is taken nearly righted, heeled 16° to starboard. Striking stern first on the 8° wall she slid some
//   300 m down it, stern first, leaving a trough up the slope behind her bow. Her island, standing out over the
//   starboard side, was the first to strike as she went over and down: torn off, it lies on its side below her.
//   Her cargo (TROM: 50 Ohka rocket aircraft and 6 Shinyō boats) lay in the hangar: Ohka strewn about the hull.
// Every position, angle and depth of burial here is illustrative.
import * as T from 'three';
import { splitWreckPlane } from './wreck-cut.js';
import { cleanWreck } from './wreck-clean.js';
import { darkenInteriors } from './wreck-hull.js';
import { SINKINGS } from './sinking.js';
import { prepareTear, releaseTear, updateTear } from './blast-tear.js';
import { compactIndexed } from './geometry-compact.js';

const D = Math.PI / 180, UP = new T.Vector3(0, 1, 0);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z, n = 3) => { let s = 0, a = .5, f = 1; for (let i = 0; i < n; i++) { s += a * (noise(x * f, z * f) - .5); a *= .5; f *= 2.03; } return s; };
const R = (i, k = 0) => hash(i * 1.37 + k * 3.1 + .2, i * 2.71 - k * 1.3 + .7);

// The bottom about a carrier's wreck: the slope, its swells, the crater she made and the sediment thrown out round
// it (heaviest where she struck first), heaped against her sides; for one that slid, the trough she cut.
export function bed(abyss, x, z) {
  const plan = abyss.app.ship && abyss.plan, o = abyss.origin;
  const r = new T.Vector3(x - o.x, 0, z - o.z), u = r.dot(abyss.down);
  let y = -abyss.tanS * u + 4 * fbm(x / 280, z / 280, 3) + .45 * fbm(x / 9, z / 9, 2);
  const s = abyss.app.ship, hl = r.clone().applyAxisAngle(UP, -abyss.heading);
  const L = s.zMax - s.zMin, zc = (s.zMax + s.zMin) / 2, t = (hl.z - zc) / (L / 2);
  const half = s.halfBeam * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(t)) ** 3)), out = Math.abs(hl.x) - half;
  const imp = plan.impact;
  // the crater: an oval dish round the hull, deepest at the end that struck first; its rim thrown out beyond it
  const endT = imp.end === 'stern' ? -1 : 1, d = Math.hypot(Math.max(0, out) / 28, Math.max(0, Math.abs(t) - 1) * L / 2 / 40);
  const near = Math.exp(-(((t - endT) / .9) ** 2));
  // (outside her outline only: under her the bottom is where her hull pressed it, she lies in her crater)
  y += -imp.depth * (.4 + .6 * near) * Math.max(0, 1 - d * d) * T.MathUtils.smoothstep(out, -1, 6) + imp.rim * (.5 + .5 * near) * Math.exp(-(((d - 1.15) / .25) ** 2));
  // sediment heaped along her sides, more on the low side (heel)
  if (out > -1.5 && Math.abs(t) < 1.1) {
    const low = Math.sign(hl.x) === Math.sign(-(plan.roll ?? 0)) ? 1.6 : 1;
    y += imp.heap * low * Math.exp(-Math.max(out, 0) / 7) * (1 - T.MathUtils.smoothstep(Math.abs(t), .9, 1.1));
  }
  // the slide: a trough from where she first struck down the slope to where she lies, levees either side (she slid
  // stern first: it runs on up the slope ahead of her bow)
  const sl = plan.slide;
  if (sl) {
    const along = imp.end === 'stern' ? hl.z - s.zMax : s.zMin - hl.z;
    if (along > -20 && along < sl.length) {
      const w = sl.width / 2 * (1 + .25 * along / sl.length), a = Math.abs(hl.x) / w;
      const fade = 1 - T.MathUtils.smoothstep(along, sl.length * .75, sl.length);
      y += (-sl.depth * (1 - T.MathUtils.smoothstep(a, .6, 1)) + 1.2 * Math.exp(-(((a - 1.05) / .15) ** 2))) * fade * T.MathUtils.smoothstep(along, -20, 10);
    }
  }
  // (world height: the bottom lies plan.depth down, through the origin)
  return o.y + y;
}

// a piece laid on the bottom where the plan puts it (metres east and north of the hull's centre), on its side
// (lie, about its own length), turned to heading, settled into the silt so no end stands off it
export function lay(abyss, keep, g, [e, n, lie = 0, heading = 0], sink = .6) {
  g.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(g), c = box.getCenter(new T.Vector3());
  if (box.isEmpty()) return null;
  const holder = new T.Group(); holder.name = g.name;
  for (const ch of [...g.children]) holder.attach(ch);
  for (const ch of holder.children) { ch.position.sub(c); ch.updateMatrix(); }
  const o = abyss.origin, pos = new T.Vector3(o.x + e, o.y, o.z - n);
  const slopeUp = new T.Vector3(abyss.tanS * abyss.down.x, 1, abyss.tanS * abyss.down.z).normalize();
  holder.quaternion.setFromUnitVectors(UP, slopeUp).multiply(new T.Quaternion().setFromAxisAngle(UP, Math.PI - heading * D)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), lie * D));
  holder.position.copy(pos); holder.updateMatrixWorld(true);
  const ds = [], v = new T.Vector3();
  holder.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 400));
    for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); ds.push(v.y - abyss.height(v.x, v.z)); } });
  ds.sort((a, b) => a - b);
  holder.position.y += -(ds[Math.floor(ds.length * .04)] ?? 0) - sink;
  abyss.app.scene.add(holder); keep.added.push(holder);
  return holder;
}

// ---------------------------------------------------------------- the debris field, built
export function plate(w, l, seed) {
  const g = new T.BoxGeometry(w, .09, l, Math.max(2, Math.round(w)), 1, Math.max(2, Math.round(l))), p = g.attributes.position;
  // bent and buckled: torn deck plating does not lie flat
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, p.getY(i) + .6 * Math.sin(x / w * 2.4 + seed) * Math.sin(z / l * 1.7 + seed * 1.3) + .25 * (noise(x * .7 + seed, z * .7) - .5));
  }
  g.computeVertexNormals(); return g;
}
export function girder(l) { return new T.BoxGeometry(.35, .7, l); }
// a carrier aircraft burnt in the hangar and broken in the fall: the fuselage in two, a wing torn off
export function aircraftWreck(mat, seed) {
  const g = new T.Group();
  const f1 = new T.Mesh(new T.CylinderGeometry(.55, .62, 4.2, 10, 1, true).rotateX(Math.PI / 2), mat); g.add(f1);
  const f2 = new T.Mesh(new T.CylinderGeometry(.18, .5, 3.4, 8, 1, true).rotateX(Math.PI / 2), mat);
  f2.position.set(.6, 0, -4); f2.rotation.y = .5 + R(seed) * .6; g.add(f2);
  const w = new T.Mesh(plate(4.8, 1.9, seed), mat); w.position.set(2.8, -.3, .3); w.rotation.set(.1, .4 * R(seed, 1), .2); g.add(w);
  const w2 = new T.Mesh(plate(3.2, 1.7, seed + 2), mat); w2.position.set(-2.4, -.35, -.2); w2.rotation.set(-.15, -.3, -.25); g.add(w2);
  const engine = new T.Mesh(new T.CylinderGeometry(.6, .6, .9, 12).rotateX(Math.PI / 2), mat); engine.position.set(0, 0, 2.5); g.add(engine);
  return g;
}
// Yokosuka MXY7 Ohka model 11: 6.07 m long, 5.12 m span; balsa and plywood wings rot away first: the duralumin
// fuselage and its tail remain, the wing stubs and the warhead in the nose
function ohka(mat, seed) {
  const g = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(.46, .38, 4.6, 12, 1, true).rotateX(Math.PI / 2), mat); g.add(body);
  const nose = new T.Mesh(new T.SphereGeometry(.46, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 1.9), mat); nose.position.z = 2.3; g.add(nose);
  const tail = new T.Mesh(new T.BoxGeometry(2.0, .07, .7), mat); tail.position.z = -2.2; g.add(tail);
  for (const s of [-1, 1]) { const fin = new T.Mesh(new T.BoxGeometry(.06, .8, .6), mat); fin.position.set(s * .95, .35, -2.25); g.add(fin); }
  if (R(seed, 3) > .4) { const wing = new T.Mesh(plate(1.6 + 1.2 * R(seed, 4), 1.1, seed), mat); wing.position.set(1.1, 0, .2); g.add(wing); }
  return g;
}

// a point in the hull's own frame (+x port, +z bow, metres from the origin) as metres east and north
export const toSite = (abyss, x, z) => { const h = abyss.heading; return [x * Math.cos(h) + z * Math.sin(h), x * Math.sin(h) - z * Math.cos(h)]; };

function field(abyss, keep, plan, mat) {
  const f = plan.field, s = abyss.app.ship, L = s.zMax - s.zMin, zc = (s.zMax + s.zMin) / 2;
  let i = 0;
  // each piece beside the hull, never inside its outline: along her length (and a little past her ends), off one
  // side by its own distance; f.bias = [share to port (-1..1), shift towards the bow (-1..1)]
  const place = (make, n, reach, sink, kind) => {
    for (let k = 0; k < n; k++, i++) {
      const z = zc + (R(i, 2) * 2 - 1) * L * .62 + f.bias[1] * L * .18, t = Math.min(1, Math.abs(z - zc) / (L / 2));
      const half = s.halfBeam * Math.sqrt(Math.max(0, 1 - t ** 3)), side = R(i, 1) < .5 + .5 * f.bias[0] ? 1 : -1;
      const x = side * (half + 6 + (reach - 6) * R(i, 3) ** 1.7);
      const g = new T.Group(); g.name = 'debris:' + kind;
      const m = make(i); m.traverse((o) => { if (o.isMesh) o.name = 'wreck-field'; });
      g.add(m);
      lay(abyss, keep, g, [...toSite(abyss, x, z), (R(i, 5) - .5) * 30, R(i, 6) * 360], sink);
    }
  };
  place((j) => new T.Mesh(plate(3 + 6 * R(j, 7), 4 + 9 * R(j, 8), j), mat), f.plates, f.reach, .15, 'plate');
  place((j) => new T.Mesh(girder(4 + 10 * R(j, 9)), mat), f.girders, f.reach * .8, .25, 'girder');
  place((j) => aircraftWreck(mat, j), f.aircraft, f.reach, .35, 'aircraft');
  if (f.ohka) place((j) => ohka(mat, j), f.ohka, f.reach * .9, .3, 'ohka');
}

function buildCarrier(abyss, ship, plan, keep) {
  abyss.plan = plan;
  const model = ship.model; model.updateMatrixWorld(true);
  const hide = (o) => { if (!o) return; keep.visible.set(o, keep.visible.get(o) ?? o.visible); o.visible = false; };
  const skip = (o) => o.isInstancedMesh || /crew|fallen|torn_limb|blood|^wreck-/i.test(o.name);
  // boats, aircraft, rigging, loose battle wreckage on deck: gone in the fall
  model.traverse((o) => { if (o.isMesh && /lifeboat|airplane|rope/i.test(o.material?.userData?.mapFile ?? '')) hide(o); });
  model.traverse((o) => { if (/^battle-debris$|^detached:battle-debris|^hanging:/.test(o.name)) hide(o); });
  // what stood loose on the flight deck and the galleries - tractors, torpedo trolleys, drums, bottles, the
  // cutters - went over the side as she heeled and capsized, or was thrown off when she struck
  model.traverse((o) => { if (o.isMesh && /carrier_(towing|torpedo_trolley|fuel_tank|oil_barrell|fire_extinguisher)|cutter_|motor_boat|_boat_/i.test(o.material?.userData?.mapFile ?? '')) hide(o); });
  darkenInteriors(model, keep);
  // the plating torn by her explosions above water (sinking.js, blast-tear.js), in its last state: the petals bent
  // back stay on her, the sheets that flew lie on the bottom about her
  const ex = SINKINGS[ship.id]?.explosions ?? [];
  if (ex.some((e) => e.tear)) {
    let a = 0x9e3779b9 ^ ex.length;
    const rng = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    let k = 0;
    for (const e of ex) {
      if (!e.tear) continue;
      const tear = prepareTear(ship, e.at, e.tear, rng, keep.geometry);
      releaseTear(tear, ship, abyss.app.scene);
      for (const sh of tear.sheets) {
        if (sh.fate === 'fly') {
          const g = new T.Group(); g.name = 'debris:torn-plate'; g.add(sh.group); sh.group.position.set(0, 0, 0); sh.group.quaternion.identity(); sh.group.updateMatrix();
          sh.group.traverse((o) => { if (o.isMesh) o.name = 'wreck-torn'; });
          const z = e.at[2] + (R(k, 11) - .5) * 60, x = (R(k, 12) < .7 ? 1 : -1) * (ship.halfBeam + 8 + 70 * R(k, 13) ** 1.5);
          lay(abyss, keep, g, [...toSite(abyss, x, z), (R(k, 14) - .5) * 40, R(k, 15) * 360], .1); k++;
          sh.done = true;
        } else { sh.group.traverse((o) => { if (o.isMesh) o.name = 'wreck-torn'; }); keep.added.push(sh.group); }
      }
      // (the petals to their final bend: updateTear past their full age)
      updateTear(tear, 5, null);
    }
  }
  // what came away whole: into the field
  for (const p of plan.pieces) {
    const parts = splitWreckPlane(ship, 'y', p.cut, p.region, skip, keep);
    if (!parts.length) continue;
    const g = new T.Group(); g.name = 'debris:' + p.id;
    for (const part of parts) g.add(part);
    // (p.at: [x across, z along her, in her own frame; lie; turned from her heading])
    const [x, z, lie, turn] = p.at, h = lay(abyss, keep, g, [...toSite(abyss, x, z), lie, plan.heading + turn], p.sink ?? 1);
    if (h && p.id === plan.focusPiece) abyss.carrierPiece = h;
  }
  // the light AA, searchlights and aerials broken up by mounts
  abyss.fittingsReport = wreckFittings(abyss, ship, plan, keep);
  const mat = new T.MeshStandardMaterial({ color: plan.debrisColor ?? 0x5d605e, roughness: .82, metalness: .35 });
  (keep.ownedMaterials ??= []).push(mat);
  field(abyss, keep, plan, mat);
  // nothing left standing in the water unsupported: masts, aerials, the rigging (wreck-clean.js)
  abyss.cleanReport = cleanWreck(ship, abyss, keep, { specific: false });
}

// The light guns, searchlights and aerials on the bottom, broken up by mounts, not torn as textures. In the fall
// through 4 km of water and the blow at the bottom the open mounts on the galleries went first: some torn off and
// lying by the side they stood on, some knocked over on their seats, some standing, silted. Searchlights, the radar
// frames and the aerials, the most fragile, mostly gone. The merged meshes of the model (Ship.mergeStatic) are split
// into their connected pieces and the pieces gathered into mounts by nearness; each mount meets its fate whole.
const FRAGILE = /searchlight|antenna|radar|binocular|rangefinder/i, LIGHT_AA = /25mm|13mm|bofors|launcher/i;
function wreckFittings(abyss, ship, plan, keep) {
  const model = ship.model; model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert(), v = new T.Vector3(), out = [];
  const meshes = []; model.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.visible) return; const f = o.material?.userData?.mapFile ?? ''; if (LIGHT_AA.test(f) || FRAGILE.test(f)) meshes.push(o); });
  for (const o of meshes) {
    const g = o.geometry, pos = g.attributes.position, idx = g.index?.array, n = (idx ? idx.length : pos.count) / 3, at = (t) => (idx ? idx[t] : t);
    const W = toModel.clone().multiply(o.matrixWorld);
    // connected pieces: triangles sharing vertex positions
    const parent = new Int32Array(pos.count).map((_, i) => i), find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
    const key = new Map();
    for (let i = 0; i < pos.count; i++) { const k = `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`; const j = key.get(k); if (j === undefined) key.set(k, i); else parent[find(i)] = find(j); }
    for (let t = 0; t < n; t++) { const a = find(at(t * 3)); parent[find(at(t * 3 + 1))] = a; parent[find(at(t * 3 + 2))] = a; }
    const comps = new Map();
    for (let t = 0; t < n; t++) { const r = find(at(t * 3)); let c = comps.get(r); if (!c) { c = { tris: [], box: new T.Box3() }; comps.set(r, c); } c.tris.push(t); for (let k = 0; k < 3; k++) c.box.expandByPoint(v.fromBufferAttribute(pos, at(t * 3 + k)).applyMatrix4(W)); }
    // mounts: the biggest pieces (bases, shields) are the mounts' bodies; every other piece goes to the nearest
    // body within 1.8 m (no chaining from piece to piece: the mounts on a gallery stand close together)
    const list = [...comps.values()].sort((a, b) => b.tris.length - a.tris.length), bodies = [];
    for (const c of list) {
      const cc = c.box.getCenter(new T.Vector3());
      let best = null, bd = 3.24; for (const b of bodies) { const d2 = b.c.distanceToSquared(cc); if (d2 < bd) { bd = d2; best = b; } }
      if (best) { best.tris.push(...c.tris); best.box.union(c.box); } else bodies.push({ c: cc, tris: [...c.tris], box: c.box.clone() });
    }
    const mounts = new Map(bodies.map((b, i) => [i, b]));
    if (mounts.size < 2) continue;
    keep.visible.set(o, keep.visible.get(o) ?? o.visible); o.visible = false;
    for (const m of mounts.values()) {
      const index = []; for (const t of m.tris) index.push(at(t * 3), at(t * 3 + 1), at(t * 3 + 2));
      const piece = new T.Mesh(compactIndexed(g, Uint32Array.from(index)), o.material); piece.name = 'wreck-fitting';
      piece.matrixAutoUpdate = false; piece.matrix.copy(W); piece.castShadow = piece.receiveShadow = true;
      model.add(piece); keep.added.push(piece);
      out.push({ piece, box: m.box, fragile: FRAGILE.test(o.material?.userData?.mapFile ?? '') });
    }
  }
  // each mount's fate (deterministic): torn off and lying by her side, knocked over on its seat, or standing
  const report = { torn: 0, over: 0, standing: 0 };
  out.forEach(({ piece, box, fragile }, i) => {
    const r = R(i, 50), c = box.getCenter(new T.Vector3());
    if (r < (fragile ? .7 : .35)) {
      const g = new T.Group(); g.name = 'debris:fitting'; model.remove(piece); keep.added.splice(keep.added.indexOf(piece), 1);
      piece.matrix.premultiply(model.matrixWorld); g.add(piece);
      const side = Math.sign(c.x) || 1, x = side * (ship.halfBeam + 4 + 30 * R(i, 51) ** 1.5), z = c.z + (R(i, 52) - .5) * 20;
      lay(abyss, keep, g, [...toSite(abyss, x, z), 40 + 140 * R(i, 53), R(i, 54) * 360], .25); report.torn++;
    } else if (r < (fragile ? 1 : .7)) {
      // over on its seat: turned about the foot of the mount by 15-40 deg, and a little down
      const foot = new T.Vector3(c.x, box.min.y, c.z), axis = new T.Vector3(R(i, 55) - .5, 0, R(i, 56) - .5).normalize();
      const turn = new T.Matrix4().makeTranslation(foot.x, foot.y - .15, foot.z).multiply(new T.Matrix4().makeRotationAxis(axis, (15 + 25 * R(i, 57)) * D)).multiply(new T.Matrix4().makeTranslation(-foot.x, -foot.y, -foot.z));
      piece.matrix.premultiply(turn); report.over++;
    } else report.standing++;
  });
  model.updateMatrixWorld(true);
  return report;
}

function carrierViews(abyss) {
  const s = abyss.app.ship, w = (p) => s.model.localToWorld(new T.Vector3(...p));
  const piece = abyss.carrierPiece ? new T.Box3().setFromObject(abyss.carrierPiece).getCenter(new T.Vector3()) : w([0, 0, 0]);
  return {
    overview: { world: w([0, 6, 0]), dist: 360, pitch: .48, yaw: 2.0 },
    bow: { world: w([0, 7, s.zMax - 18]), dist: 70, pitch: .3, yaw: .7 },
    stern: { world: w([0, 3, s.zMin + 16]), dist: 70, pitch: .32, yaw: 2.5 },
    island: { world: w(abyss.plan.islandAt), dist: 60, pitch: .32, yaw: -1.3 },
    deck: { world: w([0, 12, 40]), dist: 85, pitch: .75, yaw: 1.6 },
    debris: { world: piece, dist: abyss.plan.pieceDist ?? 45, pitch: .5, yaw: 1.1 },
  };
}

export const TAIHO_WRECK = {
  title: 'Тайхо', depth: 4725, slope: 3.7, downslope: 289, heading: 40,
  // heeled 7° to port (+X is port: a negative roll lowers the port side), down 2.5° by the stern, keel ~4.4 m in
  // the clay amidships (waterline 5.2 m over the bottom; draught 9.6 m)
  roll: -7, trim: -2.5, rise: 5.2,
  states: { fresh: 1944, now: 2026 },
  years: { fresh: '19 июня 1944 · гипотеза · после оседания на дно', now: '2026 · гипотеза · реконструкция старения' },
  impact: { end: 'stern', depth: 3, rim: 1.6, heap: 1.8 },
  islandAt: [-17, 22, 18], pieceDist: 45,
  // below the carbonate compensation depth of the western Pacific (~4,200-4,500 m): brown pelagic clay with
  // volcanic ash from the Mariana arc, not the pale ooze of the shallower Atlantic floor under Bismarck
  floor: { base: [.44, .36, .29], churned: [.35, .29, .24] },
  // the mast and the radar over the island: down beside her
  pieces: [{ id: 'mast', cut: 31, region: (c) => c.x < -11 && c.z > -6 && c.z < 40, at: [-38, 12, 90, 70], sink: .5 }],
  focusPiece: 'mast',
  // the forward flight deck and the hangar sides, torn at 14:32 and 16:28: plates and girders mostly off the port
  // bow; the burnt aircraft of the hangars (~13 still aboard is a guess)
  field: { reach: 140, plates: 46, girders: 24, aircraft: 13, bias: [.4, .45] },
  hint: 'Гипотеза: останки «Тайхо» не найдены. Глубина 4725 м и уклон дна ~3,7° к западу-северо-западу — по батиметрии GEBCO 2020 в точке гибели 12°05′ с. ш. 138°12′ в. д. Корабль ушёл почти на ровном киле, кормой вперёд, с креном на левый борт; найденные на такой глубине авианосцы («Акаги», «Кага», «Лексингтон», «Йорктаун») лежат на киле — поэтому он поставлен прямо, с креном 7° на левый борт, корма в воронке удара. Вокруг — листы полётной палубы, сорванные взрывом 16:28, балки, сгоревшие самолёты из ангаров; лёгкие зенитки частью сорваны, частью завалены. Затопленный корпус падает со скоростью порядка 10–15 м/с (оценка): до дна около шести минут, удар — кормой. Расположение и степень разрушения — иллюстрация, не обследование.',
  height: (abyss, x, z) => bed(abyss, x, z),
  build: buildCarrier,
  views: carrierViews,
};

export const SHINANO_WRECK = {
  title: 'Синано', depth: 3780, slope: 8, downslope: 136,
  // bow up the slope (316°): she slid down it stern first; heeled 16° to starboard (positive roll), down 1.5° by
  // the stern, waterline 7.6 m over the bottom (draught 10.3 m)
  heading: 316, roll: 16, trim: -1.5, rise: 7.6,
  states: { fresh: 1944, now: 2026 },
  years: { fresh: '29 ноября 1944 · гипотеза · после оседания на дно', now: '2026 · гипотеза · реконструкция старения' },
  impact: { end: 'stern', depth: 2.5, rim: 2, heap: 2.4 },
  slide: { length: 300, width: 60, depth: 2.2 },
  islandAt: [-22, 16, 0], pieceDist: 60,
  // the Nankai Trough's inner wall: hemipelagic, terrigenous olive-grey mud from Honshū
  floor: { base: [.47, .45, .40], churned: [.39, .37, .33] },
  // the island torn off above the flight deck when her stern first struck the slope: it lies on its side by
  // that place, beside the head of the trough up the slope ahead of her bow (her stern struck ~170 m up the slope
  // from where her middle now lies), clear of the way her hull slid
  pieces: [{ id: 'island', cut: 14.6, region: (c) => c.x < -19.5 && c.z > -17 && c.z < 16, at: [-48, 175, -85, 35], sink: 1.6 }],
  focusPiece: 'island',
  // plates and girders of the flight deck and the hangar's light sides; few aircraft (she carried none of her
  // own), the Ohka of her cargo strewn below her on the slope
  field: { reach: 120, plates: 34, girders: 18, aircraft: 0, ohka: 34, bias: [-.45, -.2] },
  hint: 'Гипотеза: останки «Синано» не найдены. Глубина 3780 м и склон ~8° к юго-востоку (внутренний склон Нанкайского жёлоба) — по батиметрии GEBCO 2020 в точке гибели 33°07′ с. ш. 137°04′ в. д. Корабль перевернулся на правый борт и ушёл кормой; корпус с низким центром тяжести за 3,8 км падения, вероятно, выпрямился (как «Бисмарк» на 4,8 км), поэтому он поставлен почти на киль, с креном 16° на правый борт. Ударившись кормой о склон, он съехал по нему метров на триста — след выше по склону за носом. Остров сорван и лежит на боку ниже по склону. Вокруг — листы палубы, балки и ракетные самолёты «Ока» из груза (по TROM, 50 штук); лёгкие зенитки на галереях частью сорваны, частью завалены. Падение до дна при 10–15 м/с (оценка) — около пяти минут. Всё расположение — иллюстрация, не обследование.',
  height: (abyss, x, z) => bed(abyss, x, z),
  build: buildCarrier,
  views: carrierViews,
};
