// Bounding-volume hierarchy for Raycaster against large meshes. The final-state scenes cast tens of thousands of
// rays (shell holes, craters, fires, debris, the men on deck) against hulls of several hundred thousand
// triangles; three.js tests every triangle of every mesh per ray. Here each geometry gets a BVH on its first ray
// (built lazily, rebuilt if its position or index attribute changes), the ray visits only the triangles of the
// leaves it crosses, and each of those is handed to three.js's own per-triangle test (through a one-triangle
// draw range), so hits, distances, faces, uvs and side handling are exactly what Mesh.raycast returns.
import * as THREE from 'three';

const LEAF = 8, MIN_TRIANGLES = 256;
const trees = new WeakMap();

function build(geometry) {
  const pos = geometry.attributes.position, index = geometry.index;
  const n = Math.floor((index ? index.count : pos.count) / 3);
  const vx = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { vx[i * 3] = pos.getX(i); vx[i * 3 + 1] = pos.getY(i); vx[i * 3 + 2] = pos.getZ(i); }
  const ix = index ? index.array : null;
  const cen = new Float32Array(n * 3), box = new Float32Array(n * 6), ids = new Uint32Array(n);
  for (let t = 0; t < n; t++) {
    ids[t] = t;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = (ix ? ix[t * 3 + k] : t * 3 + k) * 3, x = vx[v], y = vx[v + 1], z = vx[v + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    box.set([x0, y0, z0, x1, y1, z1], t * 6);
    cen[t * 3] = (x0 + x1) / 2; cen[t * 3 + 1] = (y0 + y1) / 2; cen[t * 3 + 2] = (z0 + z1) / 2;
  }
  const maxNodes = 2 * Math.ceil(n / (LEAF / 2)) + 2;
  const nb = new Float32Array(maxNodes * 6), na = new Int32Array(maxNodes), nc = new Int32Array(maxNodes);
  let nodes = 1;
  // in place nth_element of ids[lo..hi) on the centroid coordinate `axis`
  const select = (lo, hi, k, axis) => {
    hi--;
    while (hi > lo) {
      const pivot = cen[ids[(lo + hi) >> 1] * 3 + axis];
      let i = lo, j = hi;
      while (i <= j) {
        while (cen[ids[i] * 3 + axis] < pivot) i++;
        while (cen[ids[j] * 3 + axis] > pivot) j--;
        if (i <= j) { const t = ids[i]; ids[i] = ids[j]; ids[j] = t; i++; j--; }
      }
      if (k <= j) hi = j; else if (k >= i) lo = i; else return;
    }
  };
  const stack = [[0, 0, n]];
  while (stack.length) {
    const [node, start, end] = stack.pop();
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let cx0 = Infinity, cy0 = Infinity, cz0 = Infinity, cx1 = -Infinity, cy1 = -Infinity, cz1 = -Infinity;
    for (let i = start; i < end; i++) {
      const t = ids[i], b = t * 6, c = t * 3;
      if (box[b] < x0) x0 = box[b]; if (box[b + 1] < y0) y0 = box[b + 1]; if (box[b + 2] < z0) z0 = box[b + 2];
      if (box[b + 3] > x1) x1 = box[b + 3]; if (box[b + 4] > y1) y1 = box[b + 4]; if (box[b + 5] > z1) z1 = box[b + 5];
      if (cen[c] < cx0) cx0 = cen[c]; if (cen[c] > cx1) cx1 = cen[c];
      if (cen[c + 1] < cy0) cy0 = cen[c + 1]; if (cen[c + 1] > cy1) cy1 = cen[c + 1];
      if (cen[c + 2] < cz0) cz0 = cen[c + 2]; if (cen[c + 2] > cz1) cz1 = cen[c + 2];
    }
    nb.set([x0, y0, z0, x1, y1, z1], node * 6);
    const ex = cx1 - cx0, ey = cy1 - cy0, ez = cz1 - cz0;
    if (end - start <= LEAF || Math.max(ex, ey, ez) <= 0) { na[node] = start; nc[node] = -(end - start); continue; }
    const axis = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2, mid = (start + end) >> 1;
    select(start, end, mid, axis);
    const left = nodes++, right = nodes++;
    na[node] = left; nc[node] = right;
    stack.push([left, start, mid], [right, mid, end]);
  }
  return { n, ids, nb, na, nc, pos, index, pv: pos.version, iv: index?.version, stack: new Int32Array(128), out: [] };
}

function tree(geometry) {
  const pos = geometry.attributes.position, index = geometry.index;
  let t = trees.get(geometry);
  if (!t || t.pos !== pos || t.index !== index || t.pv !== pos.version || t.iv !== index?.version) { t = build(geometry); trees.set(geometry, t); }
  return t;
}

// triangle ids whose leaf boxes the local ray crosses within tMax
function candidates(t, ray, tMax) {
  const { nb, na, nc, ids, stack, out } = t;
  out.length = 0;
  const ox = ray.origin.x, oy = ray.origin.y, oz = ray.origin.z;
  // (a zero direction component becomes a tiny one: the slab test then needs no special case)
  const inv = (d) => 1 / (Math.abs(d) > 1e-12 ? d : 1e-12);
  const ix = inv(ray.direction.x), iy = inv(ray.direction.y), iz = inv(ray.direction.z);
  let sp = 0; stack[sp++] = 0;
  while (sp) {
    const node = stack[--sp], b = node * 6;
    let t0 = 0, t1 = tMax, a, c;
    a = (nb[b] - ox) * ix; c = (nb[b + 3] - ox) * ix; if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (!(t0 <= t1)) continue;
    a = (nb[b + 1] - oy) * iy; c = (nb[b + 4] - oy) * iy; if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (!(t0 <= t1)) continue;
    a = (nb[b + 2] - oz) * iz; c = (nb[b + 5] - oz) * iz; if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (!(t0 <= t1)) continue;
    if (nc[node] < 0) { for (let i = na[node], e = i - nc[node]; i < e; i++) out.push(ids[i]); continue; }
    if (sp + 2 > stack.length) { const s = new Int32Array(stack.length * 2); s.set(stack); t.stack = s; return candidatesSlow(t, ray, tMax); }
    stack[sp++] = na[node]; stack[sp++] = nc[node];
  }
  return out;
}
// (a degenerate, very deep tree: test every triangle)
function candidatesSlow(t) { t.out.length = 0; for (let i = 0; i < t.n; i++) t.out.push(i); return t.out; }

const _m = new THREE.Vector3();
const original = THREE.Mesh.prototype._computeIntersections;
THREE.Mesh.prototype._computeIntersections = function (raycaster, intersects, rayLocal) {
  const g = this.geometry, pos = g.attributes.position;
  if (!original || !pos || this.isSkinnedMesh || g.morphAttributes?.position || Math.floor((g.index ? g.index.count : pos.count) / 3) < MIN_TRIANGLES)
    return original.call(this, raycaster, intersects, rayLocal);
  const t = tree(g);
  // the world far limit, conservatively in local units (the smallest scale of the world matrix)
  const e = this.matrixWorld.elements;
  const s = Math.min(_m.set(e[0], e[1], e[2]).length(), _m.set(e[4], e[5], e[6]).length(), _m.set(e[8], e[9], e[10]).length());
  const tMax = Number.isFinite(raycaster.far) && s > 0 ? raycaster.far / s * 1.001 + 1e-6 : Infinity;
  const list = candidates(t, rayLocal, tMax);
  if (!list.length) return;
  const dr = g.drawRange, s0 = dr.start, c0 = dr.count, e0 = s0 + c0;
  try {
    for (const tri of list.slice().sort((a, b) => a - b)) {
      const start = tri * 3;
      if (start < s0 || start + 3 > e0) continue;
      dr.start = start; dr.count = 3;
      original.call(this, raycaster, intersects, rayLocal);
    }
  } finally { dr.start = s0; dr.count = c0; }
};
