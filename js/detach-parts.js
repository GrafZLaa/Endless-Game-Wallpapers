// Separate parts of a merged model into their own meshes: a part is a connected piece of geometry (by shared
// vertex positions) lying wholly inside a box in model coordinates (+X port, +Z bow). Used for Bismarck's
// bower anchors and for structures torn loose in the final-state scenes.
import * as T from 'three';

// minSize (per box, optional): only parts at least that long are taken, e.g. a crane jib out of its
// bounding box without the small fittings that also lie inside it.
export function detachParts(ship, boxes, skip = () => false, minSize = []) {
  const model = ship.model;
  model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert(), reach = boxes.map((b) => b.clone().expandByScalar(1));
  const groups = boxes.map(() => []), meshes = [];
  model.traverse((o) => { if (o.isMesh && !skip(o)) meshes.push(o); });
  for (const o of meshes) {
    const g = o.geometry, pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count;
    const W = new T.Matrix4().multiplyMatrices(toModel, o.matrixWorld);
    const box = new T.Box3().setFromBufferAttribute(pos).applyMatrix4(W);
    if (!reach.some((b) => b.intersectsBox(box))) continue;
    const p = new T.Vector3(), c = new T.Vector3(), vertex = (t) => (index ? index.getX(t) : t);
    const key = (i) => { p.fromBufferAttribute(pos, i).applyMatrix4(W); return `${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`; };
    const parent = new Map(), find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
    const near = [];
    for (let t = 0; t < n; t += 3) {
      c.set(0, 0, 0);
      for (let j = 0; j < 3; j++) c.add(p.fromBufferAttribute(pos, vertex(t + j)).applyMatrix4(W));
      c.multiplyScalar(1 / 3);
      if (!reach.some((b) => b.containsPoint(c))) continue;
      const ks = [0, 1, 2].map((j) => key(vertex(t + j)));
      for (const k of ks) if (!parent.has(k)) parent.set(k, k);
      parent.set(find(ks[1]), find(ks[0])); parent.set(find(ks[2]), find(ks[0]));
      near.push({ t, root: ks[0], box: boxes.findIndex((b) => b.containsPoint(c)), c: c.clone() });
    }
    // a part belongs to box i only if every one of its triangles lies in box i (and it is long enough)
    const owner = new Map(), extent = new Map();
    for (const e of near) { const r = find(e.root), o2 = owner.get(r); owner.set(r, o2 === undefined ? e.box : o2 === e.box ? o2 : -1); if (!extent.has(r)) extent.set(r, new T.Box3()); extent.get(r).expandByPoint(e.c); }
    for (const [r, b] of owner) if (b >= 0 && minSize[b] && extent.get(r).getSize(new T.Vector3()).length() < minSize[b]) owner.set(r, -1);
    const take = new Map();
    for (const e of near) { const b = owner.get(find(e.root)); if (b >= 0) take.set(e.t, b); }
    if (!take.size) continue;
    const kept = [], taken = boxes.map(() => []);
    for (let t = 0; t < n; t += 3) (take.has(t) ? taken[take.get(t)] : kept).push(vertex(t), vertex(t + 1), vertex(t + 2));
    // the model template is shared by every ship loaded from it: change a copy only
    const own = g.clone(); own.setIndex(kept); o.geometry = own;
    taken.forEach((list, i) => {
      if (!list.length) return;
      const part = new T.Mesh(g.clone(), o.material); part.geometry.setIndex(list);
      part.name = 'detached:' + o.name; part.castShadow = o.castShadow; part.receiveShadow = o.receiveShadow;
      part.matrixAutoUpdate = false; part.matrix.copy(W); groups[i].push(part);
    });
  }
  return groups;
}

// A beam (a crane jib, a yard) joined to its fittings: every triangle within r of the segment a-b is taken,
// whatever it is connected to. Returns meshes in model coordinates.
export function detachCapsule(ship, a, b, r, skip = () => false) {
  const model = ship.model;
  model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert(), out = [], ab = b.clone().sub(a), L2 = ab.lengthSq();
  const near = (c) => { const t = Math.min(1, Math.max(0, c.clone().sub(a).dot(ab) / L2)); return c.distanceTo(a.clone().addScaledVector(ab, t)) < r; };
  const box = new T.Box3().setFromPoints([a, b]).expandByScalar(r), meshes = [];
  model.traverse((o) => { if (o.isMesh && !skip(o)) meshes.push(o); });
  const p = new T.Vector3(), c = new T.Vector3();
  for (const o of meshes) {
    const g = o.geometry, pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count, vertex = (t) => (index ? index.getX(t) : t);
    const W = new T.Matrix4().multiplyMatrices(toModel, o.matrixWorld);
    if (!new T.Box3().setFromBufferAttribute(pos).applyMatrix4(W).intersectsBox(box)) continue;
    const kept = [], taken = [];
    for (let t = 0; t < n; t += 3) {
      c.set(0, 0, 0);
      for (let j = 0; j < 3; j++) c.add(p.fromBufferAttribute(pos, vertex(t + j)).applyMatrix4(W));
      c.multiplyScalar(1 / 3);
      (box.containsPoint(c) && near(c) ? taken : kept).push(vertex(t), vertex(t + 1), vertex(t + 2));
    }
    if (!taken.length) continue;
    const own = g.clone(); own.setIndex(kept); o.geometry = own;
    const part = new T.Mesh(g.clone(), o.material); part.geometry.setIndex(taken);
    part.name = 'detached:' + o.name; part.castShadow = o.castShadow; part.receiveShadow = o.receiveShadow;
    part.matrixAutoUpdate = false; part.matrix.copy(W); out.push(part);
  }
  return out;
}

// Bismarck's two bower anchors, housed in the deck-edge pockets of the forecastle. Draminski (The Battleship
// Bismarck, 2018, Primary Views) shows them absent, jettisoned, on 27 May 1941; cables, stoppers and hawses stay.
const HOUSINGS = [new T.Box3(new T.Vector3(1.5, 6.1, 119.5), new T.Vector3(4.6, 7.7, 123.8)),
  new T.Box3(new T.Vector3(-4.6, 6.1, 119.5), new T.Vector3(-1.5, 7.7, 123.8))];

export function detachBowAnchors(ship) {
  const group = new T.Group();
  group.name = 'bow-anchors';
  for (const part of detachParts(ship, HOUSINGS).flat()) group.add(part);
  // hidden while the hull is merged, so that it stays a separate, switchable mesh
  group.visible = false;
  ship.model.add(group);
  return group;
}
