// A geometry that keeps only the vertices its index uses. Parts separated out of Bismarck's merged HULL
// (light AA mounts, anchors, torn-off fittings) used to be the whole hull's vertex buffers with a short index:
// some 10^8 vertices in the damaged model, cloned, merged and uploaded for 10^6 triangles.
import * as T from 'three';

export function compactIndexed(geometry, index) {
  const src = index ?? geometry.index?.array;
  if (!src) return geometry;
  const count = geometry.attributes.position.count, map = new Int32Array(count).fill(-1);
  let used = 0;
  const idx = new (count > 65535 ? Uint32Array : Uint16Array)(src.length);
  for (let i = 0; i < src.length; i++) { const v = src[i]; if (map[v] < 0) map[v] = used++; idx[i] = map[v]; }
  const g = new T.BufferGeometry();
  const order = new Int32Array(used);
  for (let v = 0; v < count; v++) if (map[v] >= 0) order[map[v]] = v;
  for (const [key, attr] of Object.entries(geometry.attributes)) {
    const n = attr.itemSize, arr = new attr.array.constructor(used * n);
    if (attr.isInterleavedBufferAttribute) { for (let i = 0; i < used; i++) for (let c = 0; c < n; c++) arr[i * n + c] = attr.getComponent(order[i], c); }
    else { const a = attr.array; for (let i = 0; i < used; i++) { const o = order[i] * n; for (let c = 0; c < n; c++) arr[i * n + c] = a[o + c]; } }
    g.setAttribute(key, new T.BufferAttribute(arr, n, attr.normalized));
  }
  g.setIndex(new T.BufferAttribute(used > 65535 ? Uint32Array.from(idx) : idx, 1));
  g.name = geometry.name; g.userData = { ...geometry.userData };
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
