// A geometry that keeps only the vertices its index uses. Parts separated out of Bismarck's merged HULL
// (light AA mounts, anchors, torn-off fittings) used to be the whole hull's vertex buffers with a short index:
// some 10^8 vertices in the damaged model, cloned, merged and uploaded for 10^6 triangles.
import * as T from 'three';

// Zero-length normals in the imported models (some 740 vertices on Akagi, Kaga and H-44, fewer elsewhere):
// normalize(0) shades the pixel as NaN, the bloom's clamp turns it into a 60000 spot and the frame flashes
// white around the ship whenever one of those small triangles hits a pixel. Each gets its faces' normal.
export function repairNormals(scene) {
  const seen = new Set();
  let fixed = 0;
  scene.traverse((o) => {
    const g = o.isMesh ? o.geometry : null, n = g?.attributes.normal;
    if (!n || seen.has(g)) return;
    seen.add(g);
    const bad = new Uint8Array(n.count);
    let any = 0;
    for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i); if (!(x * x + y * y + z * z > 1e-8)) { bad[i] = 1; any++; } }
    if (!any) return;
    const p = g.attributes.position, idx = g.index, acc = new Float32Array(n.count * 3);
    const tris = (idx ? idx.count : p.count) / 3;
    for (let t = 0; t < tris; t++) {
      const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
      if (!(bad[i0] || bad[i1] || bad[i2])) continue;
      const ax = p.getX(i1) - p.getX(i0), ay = p.getY(i1) - p.getY(i0), az = p.getZ(i1) - p.getZ(i0);
      const bx = p.getX(i2) - p.getX(i0), by = p.getY(i2) - p.getY(i0), bz = p.getZ(i2) - p.getZ(i0);
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      for (const i of [i0, i1, i2]) if (bad[i]) { acc[3 * i] += cx; acc[3 * i + 1] += cy; acc[3 * i + 2] += cz; }
    }
    for (let i = 0; i < n.count; i++) {
      if (!bad[i]) continue;
      const x = acc[3 * i], y = acc[3 * i + 1], z = acc[3 * i + 2], l = Math.hypot(x, y, z);
      if (l > 0) n.setXYZ(i, x / l, y / l, z / l); else n.setXYZ(i, 0, 1, 0);
      fixed++;
    }
    n.needsUpdate = true;
  });
  return fixed;
}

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
