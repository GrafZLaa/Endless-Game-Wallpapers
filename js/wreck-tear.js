// Torn and crushed steel made from the model's own meshes (no replacement parts):
//   tear()    - the plating at a break pulled back to a ragged line and bent out, as a hull broken by a
//               magazine explosion is, instead of the clean section a plane cut leaves
//   shatter() - parts cut off a hull broken into pieces of a few metres
//   crush()   - such a piece flattened, sheared and crumpled, as superstructure that hit the bottom is
import * as T from 'three';
import { compactIndexed } from './geometry-compact.js';

const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const noise3 = (x, y, z) => .5 * (noise(x + .71 * y, z - .53 * y) + noise(z + .37 * y + 17.3, x - .61 * y + 5.1));
const GET = ['getX', 'getY', 'getZ', 'getW'];

// Every attribute of a geometry as plain floats, vertex by vertex (normalised colours read as 0..1).
function flatten(g) {
  const keys = Object.keys(g.attributes), sizes = keys.map((k) => g.attributes[k].itemSize), stride = sizes.reduce((a, b) => a + b, 0);
  const count = g.attributes.position.count, data = new Float32Array(count * stride);
  keys.forEach((k, j) => {
    const a = g.attributes[k], off = sizes.slice(0, j).reduce((x, y) => x + y, 0), n = a.itemSize;
    // (plain float arrays read directly: a hull of 10^6 vertices is read in milliseconds, not a second)
    if (!a.isInterleavedBufferAttribute && !a.normalized && a.array instanceof Float32Array) {
      const src = a.array; for (let i = 0; i < count; i++) { const o = i * stride + off, q = i * n; for (let c = 0; c < n; c++) data[o + c] = src[q + c]; }
      return;
    }
    for (let c = 0; c < n; c++) { const get = a[GET[c]].bind(a); for (let i = 0; i < count; i++) data[i * stride + off + c] = get(i); }
  });
  return { keys, sizes, stride, data, count };
}
function rebuild(src, f, data, count, index) {
  const g = new T.BufferGeometry(); let off = 0;
  f.keys.forEach((k, j) => {
    const n = f.sizes[j], arr = new Float32Array(count * n);
    for (let i = 0; i < count; i++) for (let c = 0; c < n; c++) arr[i * n + c] = data[i * f.stride + off + c];
    g.setAttribute(k, new T.BufferAttribute(arr, n)); off += n;
  });
  g.setIndex(new T.BufferAttribute(count > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
  g.name = src.name; g.userData = { ...src.userData };
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// Triangles refined by midpoint splits to edges under `edge` metres where near(a, b, c) holds for the model
// positions of their corners. A midpoint is shared by the two triangles on its edge (keyed by the edge's ends),
// so the refined plating stays one connected sheet. Returns null if nothing needed refining.
function subdivide(g, M, edge, near) {
  const f = flatten(g), S = f.stride, me = M.elements;
  const index = g.index ? g.index.array : Array.from({ length: f.count }, (_, i) => i);
  const out = [], extra = [], mids = new Map(); let count = f.count;
  const get = (id) => id < f.count ? f.data.subarray(id * S, id * S + S) : extra[id - f.count];
  const P = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const at = (d, k) => P[k].set(d[0], d[1], d[2]).applyMatrix4(M);
  const dist2 = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; };
  const scale = new T.Vector3().setFromMatrixScale(M).x, L2 = (edge / scale) ** 2;
  const mid = (a, b) => {
    const k = a < b ? a * 8388608 + b : b * 8388608 + a;
    let m = mids.get(k);
    if (m === undefined) { const A = get(a), B = get(b), r = new Float32Array(S); for (let j = 0; j < S; j++) r[j] = (A[j] + B[j]) * .5; extra.push(r); m = count++; mids.set(k, m); }
    return m;
  };
  const split = (a, b, c, depth) => {
    const A = get(a), B = get(b), C = get(c);
    if (depth > 7 || !near(at(A, 0), at(B, 1), at(C, 2)) || Math.max(dist2(A, B), dist2(B, C), dist2(C, A)) < L2) { out.push(a, b, c); return depth > 0; }
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
    split(a, ab, ca, depth + 1); split(ab, b, bc, depth + 1); split(ca, bc, c, depth + 1); split(ab, bc, ca, depth + 1);
    return true;
  };
  let touched = 0;
  for (let t = 0; t < index.length; t += 3) if (split(index[t], index[t + 1], index[t + 2], 0)) touched++;
  const data = new Float32Array(count * S); data.set(f.data);
  extra.forEach((v, i) => data.set(v, (f.count + i) * S));
  return { f, data, count, out, touched };
}
// a geometry refined to triangles under `edge` metres only where near(a, b, c) (model positions of the corners)
export function refineWhere(geometry, M, edge, near) {
  const r = subdivide(geometry, M, edge, near);
  return r.touched ? rebuild(geometry, r.f, r.data, r.count, r.out) : geometry;
}
// a geometry with no triangle longer than `edge` (in M's units): torn apart along any line, not along the
// model's long strips
export function refine(geometry, M, edge) {
  const r = subdivide(geometry, M, edge, () => true);
  return r.touched ? rebuild(geometry, r.f, r.data, r.count, r.out) : geometry;
}

// The broken end of a hull part. M takes the mesh's coordinates to the model's; the part keeps z > cut
// (side +1) or z < cut (side -1). Over `band` metres from the break the plating is refined to ~1 m triangles,
// drawn back from the break by a torn amount that changes every metre or two (up to 0.85 of the band), and bent
// outward (some of it inward) the more the nearer the torn edge. Displacement is a function of position only,
// so plating of different meshes meeting at a seam stays joined. Returns the new geometry, or null.
export function tear(geometry, M, { cut, side, band = 12, seed = 0, edge = 1.1, centreY = -1, flare = 3.2, crumple = 0, protect = null }) {
  const g = geometry, bb = (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).clone().applyMatrix4(M);
  const lo = side > 0 ? cut - .05 : cut - band, hi = side > 0 ? cut + band : cut + .05;
  if (bb.max.z < lo || bb.min.z > hi) return null;
  const r = subdivide(g, M, edge, (a, b, c) => Math.max(a.z, b.z, c.z) >= lo && Math.min(a.z, b.z, c.z) <= hi);
  const { f, data, count, out } = r, S = f.stride, inv = M.clone().invert();
  // the tear: every vertex within the band (a vertex there belongs only to triangles that reach the band)
  const p = new T.Vector3(); let moved = 0;
  for (let i = 0; i < count; i++) {
    const o = i * S; p.set(data[o], data[o + 1], data[o + 2]).applyMatrix4(M);
    const s = side > 0 ? p.z - cut : cut - p.z;
    if (s < -.05 || s > band || protect?.(p)) continue;
    const u = p.x * .21 + seed, v = p.y * .23 - seed;
    const torn = Math.min(.85, Math.max(.04, .1 + .5 * noise(u, v) + .22 * noise(u * 3.7, v * 3.7) + .3 * Math.pow(noise(u * 1.9 + 7, v * 1.9), 5)));
    const R = band * torn, s2 = R + Math.max(0, s) * (band - R) / band, w = (1 - s2 / band) ** 2;
    const dx = p.x, dy = p.y - centreY, dl = Math.hypot(dx, dy) || 1;
    const F = flare * (noise(p.x * .13 + seed * 3, p.y * .13 + 4) - .3);
    p.x += dx / dl * w * F; p.y += dy / dl * w * F;
    p.z = side > 0 ? cut + s2 : cut - s2;
    p.z += side * 1.2 * w * (noise3(p.x * .4, p.y * .4, seed) - .5);
    // and crumpled: the plating near the edge buckled at a metre or two, not bent in one smooth sheet
    const wc = crumple * (1 - s2 / band);
    if (wc > 0) { p.x += wc * (noise3(p.x * .45, p.y * .45, p.z * .45 + seed) - .5) * 2; p.y += wc * (noise3(p.z * .45 + 3, p.x * .45, p.y * .45 + seed) - .5) * 2; p.z += wc * (noise3(p.y * .45, p.z * .45 + 9, p.x * .45 + seed) - .5) * 2; }
    p.applyMatrix4(inv); data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.z; moved++;
  }
  return moved ? rebuild(g, f, data, count, out) : null;
}

// A hole blown through the plating from inside (a magazine or boiler explosion): every triangle within an
// irregular ellipsoid round `centre` (model coordinates, radii along the model's axes) goes, the plating is
// refined to ~1 m round it first, and the torn edge is bent outward - away from the hull's centreline and from the
// hole - the more the nearer the edge. Returns the new geometry, or null where the mesh does not reach the hole.
// Several holes may be given at once ({ holes: [{ centre, radii, seed, petal }] }): one pass over the mesh.
// (out: an object that receives, as out.removed, the plating taken out by the holes flagged keepRemoved)
export function blastHole(geometry, M, { centre, radii, seed = 0, petal = 2.5, rough = .3, edge = .9, centreY = -1, holes = null, out: taken = null }) {
  const g = geometry, bb = (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).clone().applyMatrix4(M);
  const list = (holes ?? [{ centre, radii, seed, petal }]).map((h) => ({ ...h, petal: h.petal ?? petal, seed: h.seed ?? 0,
    box: new T.Box3(h.centre.clone().sub(h.radii.clone().multiplyScalar(1.9)), h.centre.clone().add(h.radii.clone().multiplyScalar(1.9))) })).filter((h) => bb.intersectsBox(h.box));
  if (!list.length) return null;
  const reach = new T.Box3(); for (const h of list) reach.union(h.box);
  const one = (h, p) => {
    const x = (p.x - h.centre.x) / h.radii.x, y = (p.y - h.centre.y) / h.radii.y, z = (p.z - h.centre.z) / h.radii.z, d = Math.hypot(x, y, z);
    const a = Math.atan2(y, x), b = Math.atan2(z, Math.hypot(x, y));
    return d - 1 - rough * (noise(a * 2.3 + h.seed, b * 2.3 + 7) - .5) * 2 - .12 * (noise(a * 9 + h.seed * 3, b * 9) - .5) * 2;
  };
  // the nearest hole's field (and which hole it is, for the bending)
  let nearest = list[0];
  const field = (p) => { let best = Infinity; for (const h of list) { if (!h.box.containsPoint(p)) continue; const v = one(h, p); if (v < best) { best = v; nearest = h; } } return best; };
  const tb = new T.Box3();
  const r = subdivide(g, M, edge, (a, b, c) => { tb.makeEmpty(); tb.expandByPoint(a); tb.expandByPoint(b); tb.expandByPoint(c); for (const h of list) if (tb.intersectsBox(h.box)) return true; return false; });
  const { f, data, count, out } = r, S = f.stride, inv = M.clone().invert(), p = new T.Vector3(), q = new T.Vector3();
  // what goes: triangles whose centre is inside
  const kept = [], near = [], gone = [];
  let removed = 0;
  for (let t = 0; t < out.length; t += 3) {
    q.set(0, 0, 0);
    for (let k = 0; k < 3; k++) { const o = out[t + k] * S; q.add(p.set(data[o], data[o + 1], data[o + 2]).applyMatrix4(M)); }
    q.multiplyScalar(1 / 3);
    const inReach = reach.containsPoint(q), fq = inReach ? field(q) : 9;
    if (fq < 0) { removed++; if (nearest.keepRemoved) gone.push(out[t], out[t + 1], out[t + 2]); continue; }
    (fq < .5 ? near : kept).push(out[t], out[t + 1], out[t + 2]);
  }
  if (!removed) return null;
  // the teeth a removal by triangle centres leaves along the edge (slivers hanging by one edge) stripped, twice
  const vk = new Array(count), kk = (i) => { if (vk[i] === undefined) { const o = i * S; vk[i] = Math.round(data[o] * 500) + ',' + Math.round(data[o + 1] * 500) + ',' + Math.round(data[o + 2] * 500); } return vk[i]; };
  // (only the triangles at the edge are looked at: the rest of a hull of 10^5-10^6 triangles stays as it is)
  let edgeTris = near;
  for (let pass = 0; pass < 2; pass++) {
    const use = new Map(), ek = (a, b) => { const x = kk(a), y = kk(b); return x < y ? x + '|' + y : y + '|' + x; };
    for (let t = 0; t < edgeTris.length; t += 3) for (let k = 0; k < 3; k++) { const e = ek(edgeTris[t + k], edgeTris[t + (k + 1) % 3]); use.set(e, (use.get(e) ?? 0) + 1); }
    const next = [];
    for (let t = 0; t < edgeTris.length; t += 3) {
      let open = 0; for (let k = 0; k < 3; k++) if (use.get(ek(edgeTris[t + k], edgeTris[t + (k + 1) % 3])) === 1) open++;
      // (a triangle of the band's outer rim has an open edge towards the untouched plating too: two needed)
      if (open < 2) next.push(edgeTris[t], edgeTris[t + 1], edgeTris[t + 2]);
    }
    edgeTris = next;
  }
  for (const i of edgeTris) kept.push(i);
  // the torn edge bent out
  for (let i = 0; i < count; i++) {
    const o = i * S; p.set(data[o], data[o + 1], data[o + 2]).applyMatrix4(M);
    if (!reach.containsPoint(p)) continue;
    const fv = field(p); if (fv < -.1 || fv > .6) continue;
    const h = nearest, w = (1 - Math.max(0, fv) / .6) ** 2, k = h.petal * w * (.35 + .65 * noise(p.x * .25 + h.seed, p.z * .25 - p.y * .15));
    q.set(p.x, p.y - centreY, 0).normalize().multiplyScalar(k * .8);
    q.add(p.clone().sub(h.centre).normalize().multiplyScalar(k * .5));
    p.add(q).applyMatrix4(inv); data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.z;
  }
  // (the removed plating built from the same data, after the bending: its edge is the same torn line)
  if (taken && gone.length) { const r = rebuild(g, f, data, count, gone); taken.removed = compactIndexed(r, r.index.array); r.dispose(); }
  return rebuild(g, f, data, count, kept);
}

// a sheet's vertices pushed about by a smooth 3-D noise: buckled plating
export function crumple(geometry, amp = 1, freq = .45, seed = 0) {
  const pos = geometry.attributes.position, p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    pos.setXYZ(i, p.x + amp * (noise3(p.x * freq, p.y * freq, p.z * freq + seed) - .5) * 2, p.y + amp * (noise3(p.z * freq + 3, p.x * freq, p.y * freq + seed) - .5) * 2,
      p.z + amp * (noise3(p.y * freq, p.z * freq + 9, p.x * freq + seed) - .5) * 2);
  }
  pos.needsUpdate = true; geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}

// Parts (meshes whose matrix is in the model's coordinates) broken into pieces: every triangle goes to the
// irregular cell its centre falls in. Each piece is a group of meshes in model coordinates (matrix baked in).
// (big(c) picks, by a triangle's centre, the region broken into the larger bigCell pieces instead)
export function shatter(parts, { cell = [8, 8, 8], seed = 0, minTriangles = 40, edge = 1.6, big = null, bigCell = null } = {}) {
  const cells = new Map(), c = new T.Vector3(), p = new T.Vector3();
  for (const part of parts) {
    const baked = part.geometry.clone(); baked.applyMatrix4(part.matrix);
    const g = refine(baked, new T.Matrix4(), edge); if (g !== baked) baked.dispose();
    const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, at = idx ? (t) => idx.getX(t) : (t) => t;
    for (let t = 0; t < n; t += 3) {
      c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(p.fromBufferAttribute(pos, at(t + k))); c.multiplyScalar(1 / 3);
      // wavy cell walls: a piece is torn out, not sawn
      const B = big?.(c), C = B ? bigCell : cell;
      const kx = Math.floor((c.x + 2.6 * noise(c.y * .19 + seed, c.z * .17)) / C[0]);
      const ky = Math.floor((c.y + 2.2 * noise(c.z * .21, c.x * .18 + seed)) / C[1]);
      const kz = Math.floor((c.z + 2.6 * noise(c.x * .2 - seed, c.y * .16)) / C[2]);
      const key = (B ? 'B' : '') + kx + ',' + ky + ',' + kz;
      let e = cells.get(key); if (!e) cells.set(key, (e = new Map()));
      let list = e.get(part); if (!list) e.set(part, (list = { g, tris: [] }));
      list.tris.push(at(t), at(t + 1), at(t + 2));
    }
    const ids = new Map(); part.userData.baked = g; part.userData.edges = { ...edgeUse(g, ids), ids };
  }
  const pieces = [];
  for (const [key, e] of cells) {
    let tris = 0; for (const { tris: l } of e.values()) tris += l.length / 3;
    if (tris < minTriangles) continue;
    const group = new T.Group(); group.name = 'piece:' + key;
    for (const [part, { g, tris: l }] of e) {
      const piece = compactIndexed(g, l); smoothBreak(piece, part.userData.edges);
      const m = new T.Mesh(piece, part.material); m.name = part.name; m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    group.userData.triangles = tris;
    pieces.push(group);
  }
  for (const part of parts) { part.userData.baked?.dispose(); part.userData.edges = null; part.geometry.dispose(); }
  return pieces;
}

// edges by the positions of their ends (uv seams and hard edges split vertices, not the steel), and how many
// triangles use each. Positions (model coordinates, 5 mm, +-163 m) map to small ids shared by a part and its
// pieces; an edge is the pair of ids.
const E = 16777216;
function vid(ids, pos, i) {
  const k = ((Math.round(pos.getX(i) * 200) + 32768) * 65536 + Math.round(pos.getY(i) * 200) + 32768) * 65536 + Math.round(pos.getZ(i) * 200) + 32768;
  let v = ids.get(k); if (v === undefined) ids.set(k, (v = ids.size)); return v;
}
function edgeUse(g, ids) {
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, at = idx ? (t) => idx.getX(t) : (t) => t, use = new Map();
  const v = new Int32Array(pos.count); for (let i = 0; i < pos.count; i++) v[i] = vid(ids, pos, i);
  for (let t = 0; t < n; t += 3) for (let k = 0; k < 3; k++) {
    const a = v[at(t + k)], b = v[at(t + (k + 1) % 3)], e = a < b ? a * E + b : b * E + a;
    use.set(e, (use.get(e) ?? 0) + 1);
  }
  return { use, v };
}
// Where a piece was broken out of the plating its edge follows the small triangles' zig-zag: the broken edge
// (an edge of the piece that was not an edge of the whole) is relaxed along itself into a ragged but smooth line.
function smoothBreak(g, whole) {
  if (!whole) return;
  const pos = g.attributes.position, { use, v } = edgeUse(g, whole.ids), nb = new Map(), at = new Map();
  for (const [e, n] of use) {
    if (n !== 1 || whole.use.get(e) === 1) continue;
    const a = Math.floor(e / E), b = e - a * E;
    if (!nb.has(a)) nb.set(a, []); if (!nb.has(b)) nb.set(b, []);
    nb.get(a).push(b); nb.get(b).push(a);
  }
  if (!nb.size) return;
  for (let i = 0; i < pos.count; i++) { const k = v[i]; if (nb.has(k)) { if (!at.has(k)) at.set(k, { p: new T.Vector3().fromBufferAttribute(pos, i), list: [] }); at.get(k).list.push(i); } }
  for (let it = 0; it < 3; it++) {
    const next = new Map();
    for (const [k, l] of nb) {
      const me = at.get(k); if (!me || l.length !== 2) continue;
      const a = at.get(l[0])?.p, b = at.get(l[1])?.p; if (!a || !b) continue;
      next.set(k, me.p.clone().multiplyScalar(.5).addScaledVector(a, .25).addScaledVector(b, .25));
    }
    for (const [k, p] of next) at.get(k).p.copy(p);
  }
  for (const { p, list } of at.values()) for (const i of list) pos.setXYZ(i, p.x, p.y, p.z);
  pos.needsUpdate = true;
}

// A piece crushed where it lies: flattened toward its base by `squash`, sheared, bent across and crumpled.
export function crush(piece, { squash = .5, shear = .3, bend = .25, crumple = .5, seed = 0 } = {}) {
  const box = new T.Box3().setFromObject(piece), size = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
  const base = box.min.y, span = Math.max(size.x, size.z, 1);
  const sx = shear * (hash(seed, 1.3) - .5) * 2, sz = shear * (hash(seed, 2.9) - .5) * 2, b = bend * (hash(seed, 4.1) - .5) * 2;
  const p = new T.Vector3();
  piece.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const h = (p.y - base) * squash;
      p.y = base + h;
      p.x += h * sx; p.z += h * sz;
      const r = (p.x - c.x) / span;
      p.y += b * span * r * r;
      p.x += crumple * (noise3(p.x * .45, p.y * .45, p.z * .45 + seed) - .5) * 2;
      p.y += crumple * (noise3(p.z * .45 + 3, p.x * .45, p.y * .45 + seed) - .5) * 2;
      p.z += crumple * (noise3(p.y * .45, p.z * .45 + 9, p.x * .45 + seed) - .5) * 2;
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    o.geometry.computeVertexNormals(); o.geometry.computeBoundingBox(); o.geometry.computeBoundingSphere();
  });
  return piece;
}
