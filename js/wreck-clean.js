// What the sea and the slide took off the hull, and the rule that nothing stays in the water unsupported.
// Mearns/White 2001 (hmshood.org.uk, 2001 expedition pages): the main mast and the light Signals Platform atop
// the main hangar are gone from the ship (found joined together up-slope); "the tangled beams are motor boat
// crutches/supports" - the boats themselves are gone; the light AA directors' domes and the rangefinders are
// missing; wooden debris floated away. Everything else that lost its footing when a structure was cut away
// (a yard without its mast, a lamp without its platform, a wire without its spreader) is removed by the
// support test: a piece is kept only if it touches the hull, a kept piece or the silt.
import * as T from 'three';
import { compactIndexed } from './geometry-compact.js';
import { splitWreckPlane } from './wreck-cut.js';

// connected pieces of a geometry (vertices welded by position, 5 mm)
function pieces(g) {
  const pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count, at = (t) => (index ? index.getX(t) : t);
  // (integer keys, relative to the first vertex: +-327 m at 5 mm in 51 bits)
  const key = new Map(), id = new Int32Array(pos.count), B = 65536, S = 131072;
  const ox = pos.count ? pos.getX(0) : 0, oy = pos.count ? pos.getY(0) : 0, oz = pos.count ? pos.getZ(0) : 0;
  for (let i = 0; i < pos.count; i++) {
    const k = ((Math.round((pos.getX(i) - ox) * 200) + B) * S + Math.round((pos.getY(i) - oy) * 200) + B) * S + Math.round((pos.getZ(i) - oz) * 200) + B;
    let v = key.get(k); if (v === undefined) key.set(k, v = key.size); id[i] = v;
  }
  const parent = new Int32Array(key.size).map((_, i) => i), find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let t = 0; t < n; t += 3) { const a = find(id[at(t)]); parent[find(id[at(t + 1)])] = a; parent[find(id[at(t + 2)])] = a; }
  const of = new Int32Array(n / 3), roots = new Map();
  for (let t = 0; t < n; t += 3) { const r = find(id[at(t)]); let c = roots.get(r); if (c === undefined) roots.set(r, c = roots.size); of[t / 3] = c; }
  return { count: roots.size, of, at, n };
}

// keep only some triangles of a mesh (the old geometry stays in keep.geometry for the way up)
function keepTriangles(mesh, keepTri, keep) {
  const g = mesh.geometry, index = g.index, n = index ? index.count : g.attributes.position.count, list = [];
  for (let t = 0; t < n; t += 3) if (keepTri(t / 3)) list.push(index ? index.getX(t) : t, index ? index.getX(t + 1) : t + 1, index ? index.getX(t + 2) : t + 2);
  if (list.length === n) return false;
  mesh.geometry = compactIndexed(g, list);
  if (keep.geometry.get(mesh) !== g) g.dispose();
  return true;
}

const visible = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };

// (specific: Bismarck's own cuts - her main mast, poles, jibs; another ship gets only the general rules)
export function cleanWreck(ship, abyss, keep, { specific = true } = {}) {
  const model = ship.model, report = { boats: 0, rigging: 0, debris: 0, floating: 0, mast: 0 };
  model.updateMatrixWorld(true);
  const armNodes = new Set([...(ship.turrets?.mounts ?? []), ...(ship.turrets?.directors ?? [])].map((m) => m.node));
  const armOf = (o) => { for (let p = o; p; p = p.parent) if (armNodes.has(p)) return p; return null; };
  const ours = (o) => { if (/barbette|well-|stern-/.test(o.name)) return true; for (let a = o; a && a !== model; a = a.parent) if (/^wreck-/.test(a.name)) return true; return false; };
  const hide = (o) => { keep.visible.set(o, keep.visible.get(o) ?? o.visible); o.visible = false; };

  // the rigging and the aerials: the model's rope material, all of it
  model.traverse((o) => { if (o.isMesh && /rope|wire|cable/i.test(o.material?.userData?.mapFile ?? o.material?.name ?? '')) { hide(o); report.rigging++; } });
  // loose wreckage strewn on deck in the battle, and structures left hanging by their fastenings: gone with the sea
  model.traverse((o) => { if (/^battle-debris$|^detached:battle-debris|^hanging:/.test(o.name)) { hide(o); report.debris++; } });

  // the main mast and the Signals Platform on the main hangar: a clean break at the hangar roof
  if (specific) for (const part of splitWreckPlane(ship, 'y', 13.6, (c) => Math.abs(c.x) < 9.6 && c.z > -17.5 && c.z < 1, (o) => !!armOf(o) || ours(o), keep)) { part.geometry.dispose(); report.mast++; }

  // thin poles that the capsize and the slide would not have left standing: the jackstaff on the stem, the small
  // signal mast with its yards and ladder on the after control station
  const skipArm = (o) => !!armOf(o) || ours(o);
  if (specific) {
    for (const part of splitWreckPlane(ship, 'y', 20.6, (c) => Math.abs(c.x) < 2.6 && c.z > -28.8 && c.z < -25.8, skipArm, keep)) { part.geometry.dispose(); report.mast++; }
    for (const part of splitWreckPlane(ship, 'y', 8.9, (c) => Math.abs(c.x) < .4 && c.z > ship.zMax - 1, skipArm, keep)) { part.geometry.dispose(); report.mast++; }
  }

  // the boats (the model's own boat materials: motor launches, pinnaces, dinghies) and the Arado aircraft: gone;
  // their crutches and the catapult stay (Mearns 2001, photos 15-16)
  model.traverse((o) => { if (o.isMesh && /lifeboat|airplane/i.test(o.material?.userData?.mapFile ?? '')) { hide(o); report.boats++; } });

  report.floating = removeUnsupported(ship, abyss, keep, collect(model).filter((o) => !ours(o)), armOf);
  // the pieces in the debris field: each lies on the bottom; what is not joined to it there is not kept either
  // (structure added for the wreck - handling rooms under a fallen turret - is built joined and is not tested)
  for (const holder of keep.added) if (/^debris:/.test(holder.name)) report.floating += removeUnsupported(ship, abyss, keep, collect(holder).filter((o) => !/^wreck-/.test(o.name)), () => null, holder);
  model.updateMatrixWorld(true);
  return report;
}

function collect(root) { const out = []; root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && visible(o)) out.push(o); }); return out; }

// Support: a piece is held if it is buried in the silt, is part of the hull's big plates, or touches a held
// piece (a vertex within 12 cm of one of its vertices, or a short ray from its outermost points meets it).
function removeUnsupported(ship, abyss, keep, meshes, armOf, holder = null) {
  const EPS = .12, REACH = .35, comps = [], v = new T.Vector3();
  const faceComp = new Map();
  for (const mesh of meshes) {
    mesh.updateMatrixWorld(true);
    const g = mesh.geometry, { count, of, at, n } = pieces(g), base = comps.length, pos = g.attributes.position;
    for (let c = 0; c < count; c++) comps.push({ mesh, tris: 0, low: new T.Vector3(0, Infinity, 0), ext: null, verts: [], body: armOf(mesh) });
    const fc = new Int32Array(n / 3);
    for (let t = 0; t < n; t += 3) {
      const c = comps[base + of[t / 3]]; c.tris++; fc[t / 3] = base + of[t / 3];
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, at(t + k)).applyMatrix4(mesh.matrixWorld); c.verts.push(v.x, v.y, v.z); }
    }
    faceComp.set(mesh, fc);
  }
  const N = comps.length, parent = new Int32Array(N).map((_, i) => i), find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
  // one rigid assembly per gun mount or director (its parts are bolted together, not welded in the model)
  const bodies = new Map();
  comps.forEach((c, i) => { if (c.body) { if (bodies.has(c.body)) join(bodies.get(c.body), i); else bodies.set(c.body, i); } });
  // vertex proximity, through a spatial hash
  // (integer cell keys relative to the first vertex: +-3.9 km in 48 bits)
  const first = comps.find((c) => c.verts.length)?.verts ?? [0, 0, 0], B = 32768, S = 65536;
  const cell = (x, o) => Math.floor((x - o) / EPS) + B, key = (x, y, z) => (x * S + y) * S + z, grid = new Map();
  comps.forEach((c, i) => { for (let j = 0; j < c.verts.length; j += 3) { const k = key(cell(c.verts[j], first[0]), cell(c.verts[j + 1], first[1]), cell(c.verts[j + 2], first[2])); let l = grid.get(k); if (!l) grid.set(k, l = []); if (l[l.length - 1] !== i) l.push(i); } });
  for (const l of grid.values()) for (let a = 1; a < l.length; a++) join(l[0], l[a]);
  const around = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 1], [1, -1, 0], [1, 0, -1], [0, 1, -1], [1, -1, -1], [1, 1, -1], [1, -1, 1]].map(([dx, dy, dz]) => (dx * S + dy) * S + dz);
  for (const [k, l] of grid) for (const d of around) { const m = grid.get(k + d); if (m) join(l[0], m[0]); }
  // held: big plating, anything in the silt, and (in the debris field) the largest piece of each item
  const held = new Uint8Array(N);
  let biggest = -1;
  comps.forEach((c, i) => {
    let low = Infinity, lx = 0, lz = 0; for (let j = 0; j < c.verts.length; j += 3) if (c.verts[j + 1] < low) { low = c.verts[j + 1]; lx = c.verts[j]; lz = c.verts[j + 2]; }
    if (c.tris > 3000 || low < abyss.height(lx, lz) + .1) held[find(i)] = 1;
    if (biggest < 0 || c.tris > comps[biggest].tris) biggest = i;
  });
  if (holder && biggest >= 0) held[find(biggest)] = 1;
  // pieces not yet held: short rays from their outermost points, along the axes, onto anything else
  const ray = new T.Raycaster(), dirs = [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map((d) => new T.Vector3(...d));
  const isHeld = (i) => held[find(i)] === 1;
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    comps.forEach((c, i) => {
      if (isHeld(i)) return;
      for (let d = 0; d < 6; d++) {
        const axis = d < 2 ? 1 : d < 4 ? 0 : 2, sign = d % 2 ? (d < 2 ? 1 : -1) : (d < 2 ? -1 : 1);
        let best = -1, bv = sign > 0 ? -Infinity : Infinity;
        for (let j = 0; j < c.verts.length; j += 3) { const q = c.verts[j + axis]; if (sign > 0 ? q > bv : q < bv) { bv = q; best = j; } }
        ray.set(v.set(c.verts[best], c.verts[best + 1], c.verts[best + 2]).addScaledVector(dirs[d], -.02), dirs[d]); ray.far = REACH;
        for (const h of ray.intersectObjects(meshes, false)) {
          const other = faceComp.get(h.object)?.[h.faceIndex];
          if (other === undefined || find(other) === find(i)) continue;
          if (isHeld(other)) { held[find(i)] = 1; join(other, i); held[find(other)] = 1; changed = true; }
          else join(other, i);
          break;
        }
        if (isHeld(i)) break;
      }
    });
    if (!changed) break;
  }
  let removed = 0;
  for (const mesh of meshes) {
    const fc = faceComp.get(mesh);
    if (keepTriangles(mesh, (t) => isHeld(fc[t]), keep)) removed++;
  }
  return removed;
}
