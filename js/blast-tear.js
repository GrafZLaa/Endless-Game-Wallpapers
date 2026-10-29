// Plating torn off by an explosion inside the hull (sinking.js, an explosion's `tear` list): the hangar sides and
// the flight deck over the blast, broken into irregular sheets. Some are thrown clear - out and up, tumbling,
// splashing down and sinking - and some stay on their edge, torn and bent outward like the petals of a hole.
// Worked out beforehand (a cut through merged meshes takes a moment): the hull keeps its own geometry until the
// explosion, then the cut one is swapped in and the sheets are let go. Which sheets go and how far is
// illustrative; the stretches of plating are where the explosion is placed.
//
// tear spec: { box: [[x0,y0,z0],[x1,y1,z1]] (ship coordinates, +x port), tile: sheet size (m), share: part of
// the sheets torn, fly: part of the torn ones thrown clear (the rest bent out), speed: [min, max] m/s }
import * as T from 'three';
import { compactIndexed } from './geometry-compact.js';

const skipName = /crew|Экипаж|flag|PROP_|propeller|rudder|light-aa|fallen|blood|torn_limb|sinking-|tear:|interior:/i;

// The model's plating is a few long triangles (a flight deck panel can be one triangle 20 m long): sheets made
// of whole triangles came out as triangular ribbons. Inside the torn stretch every triangle is first split
// (longest edge first) until no edge is longer than maxEdge; a midpoint shared by two triangles is made once,
// so the hull left behind keeps no cracks. All vertex attributes are interpolated.
export function densify(g, W, boxes, maxEdge) {
  const pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count;
  const names = Object.keys(g.attributes), attrs = names.map((k) => g.attributes[k]);
  const vertex = (t) => (index ? index.getX(t) : t);
  const extra = attrs.map(() => []), count0 = pos.count;
  let count = count0;
  const P = (i) => (i < count0 ? new T.Vector3().fromBufferAttribute(pos, i) : new T.Vector3().fromArray(extra[0], (i - count0) * 3));
  const get = (a, k, i) => (i < count0 ? attrs[a].getComponent ? attrs[a].getComponent(i, k) : attrs[a].array[i * attrs[a].itemSize + k] : extra[a][(i - count0) * attrs[a].itemSize + k]);
  const mids = new Map(), mid = (a, b) => {
    const key = a < b ? a + ':' + b : b + ':' + a; let m = mids.get(key);
    if (m === undefined) { m = count++; mids.set(key, m); attrs.forEach((at, j) => { for (let k = 0; k < at.itemSize; k++) extra[j].push((get(j, k, a) + get(j, k, b)) / 2); }); }
    return m;
  };
  const reach = boxes.map((b) => b.clone().expandByScalar(maxEdge)), c = new T.Vector3(), w = new T.Vector3();
  const out = [], max2 = maxEdge * maxEdge;
  for (let t = 0; t < n; t += 3) {
    const tri = [vertex(t), vertex(t + 1), vertex(t + 2)];
    c.set(0, 0, 0); for (const v of tri) c.add(w.copy(P(v)).applyMatrix4(W)); c.multiplyScalar(1 / 3);
    // (a long triangle may reach into the box while its centre lies outside: test its corners too)
    const inside = reach.some((b) => b.containsPoint(c) || tri.some((v) => b.containsPoint(w.copy(P(v)).applyMatrix4(W))));
    if (!inside) { out.push(...tri); continue; }
    const stack = [tri];
    while (stack.length) {
      const [a, b, d] = stack.pop(), pa = P(a).applyMatrix4(W), pb = P(b).applyMatrix4(W), pd = P(d).applyMatrix4(W);
      const e = [pa.distanceToSquared(pb), pb.distanceToSquared(pd), pd.distanceToSquared(pa)], i = e.indexOf(Math.max(...e));
      if (e[i] <= max2 || out.length > 3e6) { out.push(a, b, d); continue; }
      if (i === 0) { const m = mid(a, b); stack.push([a, m, d], [m, b, d]); }
      else if (i === 1) { const m = mid(b, d); stack.push([a, b, m], [a, m, d]); }
      else { const m = mid(d, a); stack.push([a, b, m], [m, b, d]); }
    }
  }
  if (count === count0) return g;
  const r = new T.BufferGeometry();
  attrs.forEach((at, j) => {
    const arr = new at.array.constructor(count * at.itemSize);
    for (let i = 0; i < count0; i++) for (let k = 0; k < at.itemSize; k++) arr[i * at.itemSize + k] = get(j, k, i);
    arr.set(extra[j], count0 * at.itemSize);
    r.setAttribute(names[j], new T.BufferAttribute(arr, at.itemSize, at.normalized));
  });
  r.setIndex(new T.BufferAttribute(count > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1));
  r.name = g.name; r.userData = { ...g.userData }; r.computeBoundingBox(); r.computeBoundingSphere();
  return r;
}

// smooth value noise in [-.5,.5]: the line of a tear wanders instead of running straight
export function noise2(x, y, seed) {
  const h = (i, j) => { let k = Math.imul(i * 374761393 + j * 668265263 + seed * 2246822519, 1274126177); k ^= k >>> 13; return ((k >>> 0) % 1000) / 1000 - .5; };
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return (h(i, j) * (1 - sx) + h(i + 1, j) * sx) * (1 - sy) + (h(i, j + 1) * (1 - sx) + h(i + 1, j + 1) * sx) * sy;
}

// the sheets and the cut hull for one explosion; keep: Map(mesh -> its own geometry), shared with sinking.js
export function prepareTear(ship, blast, specs, rng, keep) {
  const model = ship.model; model.updateMatrixWorld(true);
  const toModel = model.matrixWorld.clone().invert(), centre = new T.Vector3(...blast);
  const boxes = specs.map((s) => new T.Box3(new T.Vector3(...s.box[0]), new T.Vector3(...s.box[1])));
  // each box is a stretch of plating: its thinnest dimension is the plating's normal, the sheets tile the others
  const axes = boxes.map((b) => { const d = b.getSize(new T.Vector3()).toArray(); const n = d.indexOf(Math.min(...d)); return [n, [0, 1, 2].filter((a) => a !== n)]; });
  // a sheet's outline: a grid bent by noise, so that its edges wander like torn plating
  const seeds = specs.map(() => Math.floor(rng() * 1e6));
  const fate = new Map();   // sheet key -> 'fly' | 'bend' | null
  // A rupture (spec.centre, spec.radius): one ragged opening blown through the plating over the blast - its
  // plating broken up and thrown, a ring of petals round it torn and peeled back from the centre, each about its
  // own outer edge; beyond that the plating holds. (The tile mode below scatters sheets over the whole box.)
  const hinges = new Map();
  const ruptureOf = (b, c) => {
    const s = specs[b], [, [u, v]] = axes[b], cu = c.getComponent(u) - s.centre[u], cv = c.getComponent(v) - s.centre[v];
    const ang = Math.atan2(cv / s.radius[1], cu / s.radius[0]), base = Math.hypot(cu / s.radius[0], cv / s.radius[1]);
    const ragged = 1 + s.rough * noise2(Math.cos(ang) * 2.2, Math.sin(ang) * 2.2, seeds[b]) * 2 + s.rough * .5 * noise2(Math.cos(ang) * 7, Math.sin(ang) * 7, seeds[b] + 3) * 2;
    const d = base / ragged, R = Math.min(...s.radius), ring = s.petal / R;
    if (d < 1) {
      // the opening: its plating in fragments about a third of the petal size, all thrown
      const t = s.petal * .8, f = 1 / t, nu = cu + t * .5 * noise2(cu * f, cv * f, seeds[b] + 11), nv = cv + t * .5 * noise2(cu * f + 9, cv * f + 4, seeds[b] + 11);
      const key = b + ':o:' + Math.floor(nu / t) + ':' + Math.floor(nv / t);
      if (!fate.has(key)) fate.set(key, rng() < (s.lost ?? .25) ? null : 'fly');   // (some of it simply gone: burnt, blown to bits)
      return fate.get(key) ? key : 'lost';
    }
    if (d < 1 + ring * (1 + .6 * noise2(Math.cos(ang) * 4, Math.sin(ang) * 4, seeds[b] + 5))) {
      // a petal: an angular sector of the ring, of about the petal's width at the rim
      const sectors = Math.max(6, Math.round(2 * Math.PI * R / s.petal)), k = Math.floor((ang / (2 * Math.PI) + .5 + .4 * noise2(d * 3, ang, seeds[b] + 1) / sectors) * sectors);
      const key = b + ':p:' + ((k % sectors) + sectors) % sectors;
      if (!fate.has(key)) {
        fate.set(key, rng() < (s.petalFly ?? .2) ? 'fly' : 'bend');
        // the hinge: on the outer edge of the ring along the sector's middle direction
        const a = ((k + .5) / sectors - .5) * 2 * Math.PI, h = new T.Vector3().fromArray(s.centre), ro = 1 + ring;
        h.setComponent(u, s.centre[u] + Math.cos(a) * s.radius[0] * ro); h.setComponent(v, s.centre[v] + Math.sin(a) * s.radius[1] * ro);
        const radial = new T.Vector3(); radial.setComponent(u, Math.cos(a) * s.radius[0]); radial.setComponent(v, Math.sin(a) * s.radius[1]); radial.normalize();
        hinges.set(key, { at: h, radial });
      }
      return key;
    }
    return null;
  };
  const sheetOf = (b, c) => {
    if (specs[b].centre) { const k = ruptureOf(b, c); return k; }
    const s = specs[b], [, [u, v]] = axes[b], f = 1 / (s.tile * .55);
    const cu = c.getComponent(u), cv = c.getComponent(v);
    const du = s.tile * .6 * noise2(cu * f, cv * f, seeds[b]) + s.tile * .15 * noise2(cu * f * 4, cv * f * 4, seeds[b] + 7);
    const dv = s.tile * .6 * noise2(cu * f + 31.7, cv * f + 17.3, seeds[b]) + s.tile * .15 * noise2(cu * f * 4 + 5, cv * f * 4 + 3, seeds[b] + 9);
    const iu = Math.floor((cu + du) / s.tile), iv = Math.floor((cv + dv) / s.tile), key = b + ':' + iu + ':' + iv;
    if (!fate.has(key)) { const torn = rng() < s.share; fate.set(key, torn ? (rng() < s.fly ? 'fly' : 'bend') : null); }
    return fate.get(key) ? key : null;
  };
  const meshes = [];
  model.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || skipName.test(o.name)) return;
    for (let p = o; p; p = p.parent) if (!p.visible || skipName.test(p.name)) return;
    meshes.push(o);
  });
  const swaps = new Map(), parts = new Map(), c = new T.Vector3(), p = new T.Vector3();
  for (const o of meshes) {
    const g0 = o.geometry;
    if (!g0.boundingBox) g0.computeBoundingBox();
    const W = new T.Matrix4().multiplyMatrices(toModel, o.matrixWorld), bb = g0.boundingBox.clone().applyMatrix4(W);
    if (!boxes.some((b) => b.intersectsBox(bb))) continue;
    const g = densify(g0, W, boxes, Math.min(...specs.map((s) => s.edge ?? .8)));
    const pos = g.attributes.position, index = g.index, n = index ? index.count : pos.count;
    const vertex = (t) => (index ? index.getX(t) : t), kept = [], taken = new Map();
    for (let t = 0; t < n; t += 3) {
      c.set(0, 0, 0);
      for (let j = 0; j < 3; j++) c.add(p.fromBufferAttribute(pos, vertex(t + j)).applyMatrix4(W));
      c.multiplyScalar(1 / 3);
      const b = boxes.findIndex((x) => x.containsPoint(c)), key = b >= 0 ? sheetOf(b, c) : null;
      if (!key) { kept.push(vertex(t), vertex(t + 1), vertex(t + 2)); continue; }
      if (key === 'lost') continue;
      if (!taken.has(key)) taken.set(key, []);
      taken.get(key).push(vertex(t), vertex(t + 1), vertex(t + 2));
    }
    if (!taken.size) continue;
    if (!keep.has(o)) keep.set(o, g0);
    swaps.set(o, compactIndexed(g, kept));
    for (const [key, list] of taken) {
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key).push({ o, W, g: compactIndexed(g, list) });
    }
  }
  // each sheet a group about its own centre, front and back (plating is drawn one-sided: the back is a mirrored
  // copy with the same material, so no new shader is compiled at the moment of the blast)
  const sheets = [];
  for (const [key, list] of parts) {
    const b = +key.split(':')[0], s = specs[b], box = new T.Box3();
    for (const { g, W } of list) box.union(g.boundingBox.clone().applyMatrix4(W));
    const mid = box.getCenter(new T.Vector3()), group = new T.Group();
    group.name = 'tear:' + key; group.position.copy(mid); group.visible = false;
    for (const { o, W, g } of list) {
      const offset = new T.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z).multiply(W);
      for (const back of [false, true]) {
        const geo = back ? mirrored(g) : g, m = new T.Mesh(geo, o.material);
        m.matrixAutoUpdate = false; m.matrix.copy(offset); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow;
        group.add(m);
      }
    }
    model.add(group);
    // outward from the blast, more up than out; a bent sheet turns about its edge nearest the blast
    const out = mid.clone().sub(centre); out.setComponent(axes[b][0], out.getComponent(axes[b][0]) * 3); out.normalize();
    const speed = s.speed[0] + rng() * (s.speed[1] - s.speed[0]);
    let hinge = hinges.get(key);
    if (hinge) {
      // the hinge on the sheet's own outer edge: the farthest of its points from the opening's centre, measured
      // along the way out through the sheet (a hinge off the sheet swung it up into the air, clear of the deck)
      const rc = new T.Vector3().fromArray(s.centre), radial = mid.clone().sub(rc); radial.setComponent(axes[b][0], 0);
      if (radial.lengthSq() < 1e-6) radial.copy(hinge.radial); radial.normalize();
      let far = -Infinity; const v = new T.Vector3();
      for (const { g, W } of list) { const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) far = Math.max(far, v.fromBufferAttribute(pos, i).applyMatrix4(W).sub(rc).dot(radial)); }
      hinge = { at: mid.clone().addScaledVector(radial, far - mid.clone().sub(rc).dot(radial)), radial };
    }
    sheets.push({ group, fate: fate.get(key), mid, out, speed, spin: new T.Vector3(rng() - .5, rng() - .5, rng() - .5).normalize(), rate: 2 + rng() * 6,
      bend: (s.bend ? s.bend[0] + rng() * (s.bend[1] - s.bend[0]) : 35 + rng() * 60) * Math.PI / 180, normalAxis: axes[b][0], size: box.getSize(new T.Vector3()).length(),
      hingeAt: hinge?.at, radial: hinge?.radial, blastSide: Math.sign(centre.getComponent(axes[b][0]) - mid.getComponent(axes[b][0])) || -1 });
  }
  return { swaps, sheets, centre };
}

function mirrored(g) {
  const m = g.clone(), ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  const nrm = m.attributes.normal; if (nrm) for (let i = 0; i < nrm.array.length; i++) nrm.array[i] = -nrm.array[i];
  return m;
}

// the moment of the blast: the cut hull in, the sheets let go
export function releaseTear(tear, ship, scene) {
  for (const [o, g] of tear.swaps) o.geometry = g;
  ship.model.updateMatrixWorld(true);
  const q = new T.Quaternion(), hullQ = ship.model.getWorldQuaternion(new T.Quaternion());
  for (const s of tear.sheets) {
    s.group.visible = true; s.age = 0;
    if (s.fate === 'fly') {
      scene.attach(s.group);
      s.v = s.out.clone().applyQuaternion(hullQ).multiplyScalar(s.speed).add(new T.Vector3(0, s.speed * .6, 0));
      s.w = s.spin.clone().applyQuaternion(hullQ);
    } else {
      // bent out about the edge nearest the blast: the hinge runs across the sheet, square to its way out
      const n = new T.Vector3().setComponent(s.normalAxis, 1);
      if (s.hingeAt) {
        // a petal of a rupture: turned about the ring's outer edge, its inner edge lifted away from the blast
        // (the plate is pushed out on the side away from the explosion and peeled back from the opening)
        s.hinge = s.hingeAt.clone(); const along = s.radial.clone().negate();   // from the hinge towards the opening
        s.axis = new T.Vector3().crossVectors(n, along).normalize(); s.sign = -s.blastSide;
      } else {
        const along = s.out.clone().projectOnPlane(n).normalize();
        s.hinge = s.mid.clone().addScaledVector(along, -s.size * .35);
        s.axis = new T.Vector3().crossVectors(n, along).normalize(); s.sign = Math.sign(s.out.dot(n)) || 1;
      }
      s.q0 = s.group.quaternion.clone(); s.p0 = s.group.position.clone();
    }
  }
  return q;
}

// each frame after the blast. effects: splashes where a sheet comes down
export function updateTear(tear, dt, effects) {
  const q = new T.Quaternion();
  for (const s of tear.sheets) {
    if (s.age === undefined || s.done) continue;
    s.age += dt;
    if (s.fate === 'fly') {
      const g = s.group;
      if (!s.wet) {
        s.v.y -= 9.81 * dt; s.v.multiplyScalar(Math.exp(-dt * .25));
        g.position.addScaledVector(s.v, dt);
        g.quaternion.premultiply(q.setFromAxisAngle(s.w, s.rate * dt));
        if (g.position.y < 0) { s.wet = true; effects?.burst?.(g.position.clone().setY(.3), { n: 30, up: 10, spread: 3, size: 2.5 }); s.v.multiplyScalar(.15); s.v.y = -1.5; }
      } else {
        // steel plate goes down edge first, rocking
        g.position.addScaledVector(s.v, dt); g.quaternion.premultiply(q.setFromAxisAngle(s.w, s.rate * .1 * dt));
        if (g.position.y < -40 || s.age > 90) { g.visible = false; s.done = true; }
      }
    } else {
      const k = 1 - Math.exp(-s.age / .12), a = -s.bend * k * s.sign;   // (negative about axis: towards +sign*normal, outward)
      q.setFromAxisAngle(s.axis, a);
      s.group.quaternion.copy(q).multiply(s.q0);
      s.group.position.copy(s.p0).sub(s.hinge).applyQuaternion(q).add(s.hinge);
      if (s.age > 2) s.done = true;
    }
  }
}

export function disposeTear(tear) {
  for (const s of tear.sheets) {
    s.group.removeFromParent();
    s.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
  }
  for (const g of tear.swaps.values()) g.dispose?.();
}
