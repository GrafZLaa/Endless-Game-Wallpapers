// Sessile life on a wreck, from the survey footage: small pale colonies (anemones, sponges) spread by area over the
// steel that faces the water, in patches, and a few feathery soft corals on edges. Positions are sampled from the real
// triangles of what lies on the bottom; species, counts and places are ILLUSTRATIVE.
import * as T from 'three';

const R = (i) => { const n = Math.sin(i * 73.153 + 19.97) * 43758.5453; return n - Math.floor(n); };
const visible = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

// opts: density (per m2), size [min, max] m, corals (count), color [r,g,b], skip (mesh -> bool)
export function wreckGrowth(abyss, keep, opts = {}) {
  const { density = .8, size = [.02, .07], corals = 0, color = [.86, .84, .78], skip = () => false } = opts;
  const roots = [abyss.app.ship.model, ...keep.added], spots = [], tufts = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), p = new T.Vector3();
  let k = 0;
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !visible(m) || skip(m)) return;
      const pos = m.geometry.attributes.position, idx = m.geometry.index, tris = (idx ? idx.count : pos.count) / 3, at = (i) => (idx ? idx.getX(i) : i);
      const area = []; let sum = 0;
      for (let t = 0; t < tris; t++) {
        a.fromBufferAttribute(pos, at(3 * t)).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, at(3 * t + 1)).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, at(3 * t + 2)).applyMatrix4(m.matrixWorld);
        sum += b.sub(a).cross(c.sub(a)).length() / 2; area.push(sum);
      }
      const count = Math.min(6000, Math.round(sum * density));
      for (let i = 0; i < count; i++, k++) {
        const r = R(k * 1.7 + 3) * sum; let lo = 0, hi = area.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (area[mid] < r) lo = mid + 1; else hi = mid; }
        a.fromBufferAttribute(pos, at(3 * lo)).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, at(3 * lo + 1)).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, at(3 * lo + 2)).applyMatrix4(m.matrixWorld);
        let u = R(k + 11), v = R(k + 13); if (u + v > 1) { u = 1 - u; v = 1 - v; }
        p.copy(a).addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v);
        n.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
        if (n.y < -.6 || p.y < abyss.height(p.x, p.z) + .1) continue;
        // (in patches: thick in places, bare in others)
        if (Math.sin(p.x * .31 + Math.sin(p.z * .17) * 2) * Math.sin(p.z * .27 + Math.cos(p.x * .13) * 2) < .1 - R(k + 17) * .6) continue;
        spots.push([p.clone().addScaledVector(n, .01), n.clone()]);
      }
    });
  }
  // the soft corals: on the highest points and edges of the spots (they stand on what sticks up into the current)
  for (let i = 0; i < corals && spots.length; i++) { const s = spots[Math.floor(R(i + 501) * spots.length)]; if (s[1].y > .2) tufts.push(s); }

  const g = new T.Group(); g.name = 'wreck-growth';
  const UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color();
  const mound = new T.InstancedMesh(new T.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), spots.length);
  spots.forEach(([pt, nn], i) => {
    q.setFromUnitVectors(UP, nn); const r = size[0] + (size[1] - size[0]) * R(i + 81) ** 2;
    M.compose(pt, q, new T.Vector3(r, r * (.4 + .6 * R(i + 93)), r)); mound.setMatrixAt(i, M);
    const v = .85 + .15 * R(i + 7); col.setRGB(color[0] * v, color[1] * v, color[2] * v); mound.setColorAt(i, col);
  });
  mound.name = 'wreck-growth-colonies'; mound.receiveShadow = true; g.add(mound);
  if (tufts.length) {
    // a feathery tuft: a few thin cones fanning up from one foot, pale with an orange cast
    const cone = new T.ConeGeometry(.05, .45, 5).translate(0, .22, 0);
    const fan = new T.InstancedMesh(cone, new T.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), tufts.length * 5);
    let j = 0;
    tufts.forEach(([pt, nn], i) => {
      for (let f = 0; f < 5; f++, j++) {
        q.setFromUnitVectors(UP, nn).multiply(new T.Quaternion().setFromEuler(new T.Euler((R(i * 5 + f) - .5) * 1.1, R(i * 7 + f) * 6.28, (R(i * 3 + f) - .5) * 1.1)));
        const s = .6 + .8 * R(i + f + 61); M.compose(pt, q, new T.Vector3(s, s, s)); fan.setMatrixAt(j, M);
        col.setRGB(.95, .8 + .15 * R(i + 3), .62 + .25 * R(i + 9)); fan.setColorAt(j, col);
      }
    });
    fan.name = 'wreck-growth-corals'; g.add(fan);
  }
  abyss.app.scene.add(g); keep.added.push(g);
  return g;
}

// Rusticles: curtains under the overhangs (the underside of a flight deck, galleries, sponsons), where open water
// hangs below the face - not under decks inside the hull. Sampled by area on faces turned down; gravity is world
// down. Counts and places ILLUSTRATIVE.
export function wreckRusticles(abyss, keep, opts = {}) {
  const { tries = 6000, minY = -Infinity, length = [.15, 1.1], skip = () => false } = opts;
  const roots = [abyss.app.ship.model, ...keep.added], cand = [], solids = [];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  let sum = 0;
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !visible(m) || skip(m)) return;
      solids.push(m);
      const pos = m.geometry.attributes.position, idx = m.geometry.index, tris = (idx ? idx.count : pos.count) / 3, at = (i) => (idx ? idx.getX(i) : i);
      for (let t = 0; t < tris; t++) {
        a.fromBufferAttribute(pos, at(3 * t)).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, at(3 * t + 1)).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, at(3 * t + 2)).applyMatrix4(m.matrixWorld);
        n.copy(b).sub(a).cross(c.clone().sub(a)); const ar = n.length() / 2; if (ar < .02) continue; n.normalize();
        if (Math.abs(n.y) < .75) continue;           // (either winding: the plating is drawn from both faces)
        if ((a.y + b.y + c.y) / 3 < minY) continue;
        sum += ar; cand.push([sum, a.clone(), b.clone(), c.clone()]);
      }
    });
  }
  const pts = [], probe = new T.Raycaster(), down = new T.Vector3(0, -1, 0), p = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3();
  for (let i = 0; i < tries && cand.length; i++) {
    const r = R(i + 1200) * sum; let lo = 0, hi = cand.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cand[mid][0] < r) lo = mid + 1; else hi = mid; }
    const [, A, B, C] = cand[lo]; let u = R(i + 1300), v = R(i + 1400); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    p.copy(A).addScaledVector(e1.copy(B).sub(A), u).addScaledVector(e2.copy(C).sub(A), v);
    if (Math.sin(p.x * .9 + p.z * .23) * Math.sin(p.z * .41 - p.y * .7) < -.15) continue;
    // open water below (not a floor inside), and the face is the underside (the ray up from just below meets it)
    probe.set(p.clone().addScaledVector(down, .06), down); probe.far = 1.8;
    if (probe.intersectObjects(solids, false).length) continue;
    if (p.y - abyss.height(p.x, p.z) < 1.2) continue;
    for (let k = 0, m = 2 + Math.floor(R(i + 1600) * 4); k < m; k++) pts.push([p.x + (R(i * 7 + k) - .5) * .9, p.y - .02, p.z + (R(i * 11 + k) - .5) * .9, R(i * 13 + k)]);
  }
  const geo = new T.ConeGeometry(1, 1, 6, 2).rotateX(Math.PI);    // point down
  const mesh = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), pts.length);
  const M = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color();
  pts.forEach(([x, y, z, r], i) => {
    const len = length[0] + (length[1] - length[0]) * r * r, w = .04 + .08 * R(i + 901);
    M.compose(new T.Vector3(x, y - len / 2, z), q, new T.Vector3(w, len, w * .8)); mesh.setMatrixAt(i, M);
    if (R(i + 11) < .35) col.setRGB(.7 + .2 * R(i + 1), .52 + .15 * R(i + 3), .2 + .1 * R(i + 7));   // orange-ochre, as filmed
    else col.setRGB(.42 + .2 * R(i + 1), .26 + .1 * R(i + 3), .14 + .08 * R(i + 7));
    mesh.setColorAt(i, col);
  });
  mesh.name = 'wreck-rusticles'; mesh.castShadow = mesh.receiveShadow = true;
  abyss.app.scene.add(mesh); keep.added.push(mesh);
  return mesh;
}
