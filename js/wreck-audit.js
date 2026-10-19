// Checks for the wreck on the bottom (tools only, not loaded by the app): every separate piece of geometry
// must rest on something (the hull, the bottom, another piece), and the hull must lie in the silt along its
// whole length. Reports what does not, in the hull's own coordinates (+x port, +z bow, y up from the waterline).
import * as T from 'three';

// connected pieces of a mesh (vertices welded by position): their triangle lists
function pieces(geometry) {
  const pos = geometry.attributes.position, index = geometry.index, n = index ? index.count : pos.count, at = (t) => (index ? index.getX(t) : t);
  const key = new Map(), id = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;
    if (!key.has(k)) key.set(k, key.size);
    id[i] = key.get(k);
  }
  const parent = new Int32Array(key.size).map((_, i) => i), find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  for (let t = 0; t < n; t += 3) { const a = find(id[at(t)]), b = find(id[at(t + 1)]), c = find(id[at(t + 2)]); parent[b] = a; parent[find(c)] = a; }
  const groups = new Map();
  for (let t = 0; t < n; t += 3) { const r = find(id[at(t)]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(t); }
  return { groups: [...groups.values()], at };
}

export function auditWreck(app, { gap = 0.4, maxSize = 60, minSize = 0.3 } = {}) {
  const abyss = app.abyss, ship = app.ship, model = ship.model;
  model.updateMatrixWorld(true); abyss.group?.updateMatrixWorld(true);
  const targets = [], meshes = [];
  const visible = (o) => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
  const take = (root) => root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && visible(o)) { targets.push(o); meshes.push(o); } });
  take(model); for (const o of abyss.keep?.added ?? []) if (o !== abyss.detail) take(o);
  abyss.group?.traverse((o) => { if (o.isMesh) targets.push(o); });
  const toHull = model.matrixWorld.clone().invert(), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), v = new T.Vector3();
  const floating = [];
  for (const mesh of meshes) {
    const g = mesh.geometry, pos = g.attributes.position, { groups, at } = pieces(g);
    for (const tris of groups) {
      if (groups.length === 1 && tris.length > 20000) continue;   // the hull itself (checked by the keel test)
      const box = new T.Box3(), verts = [];
      for (const t of tris) for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, at(t + k)).applyMatrix4(mesh.matrixWorld); box.expandByPoint(v); verts.push(v.clone()); }
      const size = box.getSize(new T.Vector3());
      if (size.length() > maxSize || size.length() < minSize) continue;
      // the three lowest points: in the silt, or anything close under them?
      verts.sort((a, b) => a.y - b.y);
      if (verts[0].y < abyss.height(verts[0].x, verts[0].z) + 0.05) continue;
      let best = Infinity;
      for (const p of verts.slice(0, 3)) {
        ray.set(p.clone().addScaledVector(down, -0.05), down); ray.far = 30;
        const hit = ray.intersectObjects(targets, false).find((h) => !(h.object === mesh && tris.includes(h.faceIndex * 3)));
        best = Math.min(best, hit ? hit.distance - 0.05 : 30);
      }
      if (best > gap) {
        const c = box.getCenter(new T.Vector3()).applyMatrix4(toHull);
        floating.push({ mesh: mesh.name, parent: mesh.parent?.name, gap: +best.toFixed(2), size: size.toArray().map((x) => +x.toFixed(2)), hull: c.toArray().map((x) => +x.toFixed(1)), tris: tris.length });
      }
    }
  }
  // the hull in the silt: the keel and both bilges every 5 m, the depth of silt over them (negative: a gap)
  const keel = [];
  for (let z = ship.zMin + 12; z < ship.zMax - 4; z += 5) for (const x of [0, -0.8, 0.8]) {
    const local = new T.Vector3(x * ship.halfBeam, x ? -6 : -9.6, z), w = local.clone().applyMatrix4(model.matrixWorld);
    keel.push({ x: x ? (x > 0 ? 'port' : 'stbd') : 'keel', z, silt: +(abyss.height(w.x, w.z) - w.y).toFixed(2) });
  }
  return { floating: floating.sort((a, b) => b.gap - a.gap), keel };
}
