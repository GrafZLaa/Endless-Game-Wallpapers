// Clearance field of a ship model: 0.75 m voxels in ship-root coordinates, built once from the ray proxies of
// the crew placement. Each voxel is a plate (any triangle passes through it), enclosed space (inside the hull
// and superstructure, unreachable from the open air) or open air, and the open-air voxels carry the distance to
// the nearest non-open voxel. The free camera keeps out of the plating with it, and the near plane follows the
// real distance to the nearest plate (centimetres beside a gun, metres at a cable's length).
import * as THREE from 'three';

const H = 0.75, PAD = 4;
const _q = new THREE.Vector3();

export class ShipField {
  constructor(cells) {
    const box = new THREE.Box3();
    for (const c of cells) box.union(c.b);
    const o = this.origin = box.min.clone().subScalar(PAD * H);
    const nx = this.nx = Math.ceil((box.max.x - box.min.x) / H) + 2 * PAD;
    const ny = this.ny = Math.ceil((box.max.y - box.min.y) / H) + 2 * PAD;
    const nz = this.nz = Math.ceil((box.max.z - box.min.z) / H) + 2 * PAD;
    const sxy = nx * ny, N = sxy * nz;
    // 1 plate, 2 open air, 0 enclosed
    const occ = this.occ = new Uint8Array(N);
    // plates: points on every triangle at most half a voxel apart
    for (const c of cells) {
      const a = c.o.geometry.attributes.position.array;
      for (let t = 0; t < a.length; t += 9) {
        const ax = a[t], ay = a[t + 1], az = a[t + 2];
        const ux = a[t + 3] - ax, uy = a[t + 4] - ay, uz = a[t + 5] - az, vx = a[t + 6] - ax, vy = a[t + 7] - ay, vz = a[t + 8] - az;
        const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2));
        const n = Math.max(1, Math.ceil(L / (H * 0.5)));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
          const s = i / n, r = j / n;
          const x = ((ax + ux * s + vx * r - o.x) / H) | 0, y = ((ay + uy * s + vy * r - o.y) / H) | 0, z = ((az + uz * s + vz * r - o.z) / H) | 0;
          occ[x + y * nx + z * sxy] = 1;
        }
      }
    }
    // open air: flood from the faces of the grid through every voxel that holds no plate
    const queue = new Int32Array(N);
    let head = 0, tail = 0;
    const seed = (i) => { if (occ[i] === 0) { occ[i] = 2; queue[tail++] = i; } };
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++)
      if (x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1) seed(x + y * nx + z * sxy);
    while (head < tail) {
      const i = queue[head++], x = i % nx, y = ((i / nx) | 0) % ny, z = (i / sxy) | 0;
      if (x > 0) seed(i - 1); if (x < nx - 1) seed(i + 1);
      if (y > 0) seed(i - nx); if (y < ny - 1) seed(i + nx);
      if (z > 0) seed(i - sxy); if (z < nz - 1) seed(i + sxy);
    }
    // distance (voxels) from open air to the nearest plate or enclosed voxel: two-pass chamfer, weights 1, √2, √3
    const d = this.dist = new Float32Array(N);
    for (let i = 0; i < N; i++) d[i] = occ[i] === 2 ? 1e6 : 0;
    const fwd = [];
    for (let dz = -1; dz <= 0; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (dz === 0 && (dy > 0 || (dy === 0 && dx >= 0))) continue;
      fwd.push([dx + dy * nx + dz * sxy, Math.hypot(dx, dy, dz)]);
    }
    const off = Int32Array.from(fwd, (f) => f[0]), w = Float32Array.from(fwd, (f) => f[1]), K = off.length;
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1, i = 1 + y * nx + z * sxy; x < nx - 1; x++, i++) {
      let m = d[i]; if (m === 0) continue;
      for (let k = 0; k < K; k++) { const v = d[i + off[k]] + w[k]; if (v < m) m = v; }
      d[i] = m;
    }
    for (let z = nz - 2; z >= 1; z--) for (let y = ny - 2; y >= 1; y--) for (let x = nx - 2, i = x + y * nx + z * sxy; x >= 1; x--, i--) {
      let m = d[i]; if (m === 0) continue;
      for (let k = 0; k < K; k++) { const v = d[i - off[k]] + w[k]; if (v < m) m = v; }
      d[i] = m;
    }
    this.box = new THREE.Box3(o.clone(), o.clone().add(new THREE.Vector3(nx, ny, nz).multiplyScalar(H)));
  }
  index(p) {
    const x = Math.floor((p.x - this.origin.x) / H), y = Math.floor((p.y - this.origin.y) / H), z = Math.floor((p.z - this.origin.z) / H);
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return -1;
    return x + y * this.nx + z * this.nx * this.ny;
  }
  // the lens may be here: open air, at least two voxels from any plate
  free(p) { const i = this.index(p); return i < 0 || this.dist[i] >= 2; }
  // conservative distance (m) from a point to the nearest plate: voxel-centre distance less both half-diagonals.
  // Outside the grid: the distance to the nearest grid cell plus that cell's own clearance, so the value is
  // continuous across the grid's edge (the bounding box alone dropped to a few metres at the edge and jumped
  // up again just inside: the flying camera slowed, sped up and slowed again on its way in).
  clearance(p) {
    const b = this.box, m = 1.5 * H;
    const q = _q.set(Math.min(Math.max(p.x, b.min.x + m), b.max.x - m), Math.min(Math.max(p.y, b.min.y + m), b.max.y - m), Math.min(Math.max(p.z, b.min.z + m), b.max.z - m));
    const i = this.index(q);
    return Math.max(0, (this.dist[i] - 1.75) * H) + p.distanceTo(q);
  }
  // entry and exit of the segment p + dir·t (|dir| = 1, 0 <= t <= len) through the grid, or null
  span(p, dir, len) {
    let t0 = 0, t1 = len;
    for (const ax of ['x', 'y', 'z']) {
      const lo = this.box.min[ax], hi = this.box.max[ax];
      if (Math.abs(dir[ax]) < 1e-9) { if (p[ax] < lo || p[ax] > hi) return null; continue; }
      let a = (lo - p[ax]) / dir[ax], b = (hi - p[ax]) / dir[ax];
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) return null;
    }
    return [t0, t1];
  }
}
