// Rigging cut by splinters and blast: stays, aerial wires and halyards (the model's rope material) broken
// somewhere along their length, each end hanging from what still holds it - the upper part straight down from
// the mast or yard, the lower part fallen from its deck fitting. Which wires are cut is seeded and more likely
// near the hits; which particular wire was cut is illustrative.
import * as T from 'three';

const ROPE = /rope/i;

// connected pieces of a mesh's triangles (by shared vertex positions), as lists of triangle start indices
function pieces(g) {
  const pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count, vtx = (t) => (index ? index.getX(t) : t);
  const key = (i) => `${Math.round(pos.getX(i) * 400)},${Math.round(pos.getY(i) * 400)},${Math.round(pos.getZ(i) * 400)}`;
  const parent = new Map(), find = (k) => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  const first = [];
  for (let t = 0; t < n; t += 3) {
    const ks = [key(vtx(t)), key(vtx(t + 1)), key(vtx(t + 2))];
    for (const k of ks) if (!parent.has(k)) parent.set(k, k);
    parent.set(find(ks[1]), find(ks[0])); parent.set(find(ks[2]), find(ks[0])); first.push(ks[0]);
  }
  const by = new Map();
  for (let t = 0; t < n; t += 3) { const r = find(first[t / 3]); if (!by.has(r)) by.set(r, []); by.get(r).push(t); }
  return [...by.values()];
}

export function snapRigging(ship, rng, hits, { share = 0.15, nearHit = 0.5 } = {}) {
  const model = ship.model; model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert(), report = { wires: 0, cut: 0 };
  const meshes = [];
  model.traverse((o) => { if (o.isMesh && o.visible && ROPE.test(o.material?.userData?.mapFile ?? o.material?.name ?? '')) meshes.push(o); });
  const down = new T.Vector3(0, -1, 0), p = new T.Vector3(), q = new T.Vector3();
  for (const mesh of meshes) {
    const W = new T.Matrix4().multiplyMatrices(toModel, mesh.matrixWorld), Wi = W.clone().invert();
    const g = mesh.geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const pos = g.attributes.position, keep = new Uint8Array(pos.count / 3).fill(1);
    for (const tris of pieces(g)) {
      // the wire's two ends: the vertex farthest from its middle, and the one farthest from that (model frame)
      const verts = []; for (const t of tris) for (let k = 0; k < 3; k++) verts.push(t + k);
      const mid = new T.Vector3(); for (const v of verts) mid.add(p.fromBufferAttribute(pos, v).applyMatrix4(W)); mid.divideScalar(verts.length);
      let a = null, da = -1; for (const v of verts) { const d = p.fromBufferAttribute(pos, v).applyMatrix4(W).distanceToSquared(mid); if (d > da) { da = d; a = p.clone(); } }
      let b = null, db = -1; for (const v of verts) { const d = p.fromBufferAttribute(pos, v).applyMatrix4(W).distanceToSquared(a); if (d > db) { db = d; b = p.clone(); } }
      const L = Math.sqrt(db);
      if (L < 6) continue;   // short pieces (lashings, ladders) are left
      report.wires++;
      let dh = Infinity; for (const c of hits) dh = Math.min(dh, c.centre.distanceTo(mid));
      if (rng() > share + nearHit * Math.exp(-dh / 8)) continue;
      report.cut++;
      const top = a.y >= b.y ? a : b, low = a.y >= b.y ? b : a, axis = low.clone().sub(top).divideScalar(L), cut = 0.3 + 0.4 * rng();
      // each part turned about the end that still holds it: the upper part down along the mast, the lower part
      // slack from its fitting, both with a little sideways swing
      const sway = new T.Vector3(rng() - 0.5, 0, rng() - 0.5).multiplyScalar(0.35);
      const hangTop = new T.Quaternion().setFromUnitVectors(axis, down.clone().add(sway).normalize());
      const back = top.clone().sub(low).divideScalar(L), lie = new T.Vector3(back.x, 0, back.z).normalize().multiplyScalar(0.6).add(down).normalize();
      const hangLow = new T.Quaternion().setFromUnitVectors(back, lie);
      for (const t of tris) {
        const c = new T.Vector3(); for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(pos, t + k).applyMatrix4(W)); c.divideScalar(3);
        const u = c.clone().sub(top).dot(axis) / L;
        if (Math.abs(u - cut) < 0.015) { keep[t / 3] = 0; continue; }   // the break itself
        for (let k = 0; k < 3; k++) {
          p.fromBufferAttribute(pos, t + k).applyMatrix4(W);
          if (u < cut) q.copy(p).sub(top).applyQuaternion(hangTop).add(top);
          else q.copy(p).sub(low).applyQuaternion(hangLow).add(low);
          q.applyMatrix4(Wi); pos.setXYZ(t + k, q.x, q.y, q.z);
        }
      }
    }
    // drop the triangles at the breaks
    if (keep.includes(0)) {
      const out = {}; for (const [name, attr] of Object.entries(g.attributes)) {
        const n = attr.itemSize, arr = new attr.array.constructor(keep.reduce((s, x) => s + x, 0) * 3 * n); let o = 0;
        for (let t = 0; t < keep.length; t++) if (keep[t]) for (let k = 0; k < 3 * n; k++) arr[o++] = attr.array[t * 3 * n + k];
        out[name] = new T.BufferAttribute(arr, n, attr.normalized);
      }
      for (const [name, attr] of Object.entries(out)) g.setAttribute(name, attr);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  return report;
}
