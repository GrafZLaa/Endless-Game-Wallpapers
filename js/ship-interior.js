// A low-poly interior behind the plating of a ship whose sides and decks are torn open (FINAL_DAMAGE[...].interior).
// The game models are a shell: through a hole one saw the inside of the far side, or the sea through it. Built
// for Taihō's two-storey hangar from the description of her structure (armouredcarriers.com, after Lengerer and
// Ahlberg): two enclosed hangars about 150 m long, the upper 18 m wide, the lower 17 m, each about 5 m high;
// the armoured flight deck on 70 cm box beams, 12.5 m above the waterline; fire curtains dividing the upper
// hangar into five sections and the lower into four; soap-foam pipes along the walls; blast-relief slits
// (1.5 x 0.7 m) in the hangar sides; the forward lift 13.6 m wide, jammed part way down with a Zero on it and
// partly collapsed after the torpedo. Between the hangar walls and the shell, the side compartments with their
// transverse bulkheads. Where the explosions "blew out the light hangar walls" the walls are left out, their
// edges torn; the burnt hangars are charred black, the paint grey elsewhere. Frame spacing, compartment lengths
// and the wrecks' places are illustrative. One merged mesh, one material: a few thousand triangles.
import * as T from 'three';

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // a quad a-b-c-d (counter-clockwise seen from its front), one colour per corner
  quad(a, b, c, d, col) {
    const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(d, a)).normalize();
    for (const v of [a, b, c, a, c, d]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); }
    for (let i = 0; i < 6; i++) this.c.push(...col(i < 3 ? [a, b, c][i] : [a, c, d][i - 3]));
  }
  // an axis-aligned box, all six faces outward (interior parts are seen from every side)
  box(min, max, col) {
    const [x0, y0, z0] = min, [x1, y1, z1] = max, V = (x, y, z) => new T.Vector3(x, y, z);
    this.quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), col);
    this.quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), col);
    this.quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), col);
    this.quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), col);
    this.quad(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), col);
    this.quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), col);
  }
  // a box turned about y by yaw and about its own long axis (x) by roll, then about z by pitch: wreckage
  turned(centre, size, yaw, roll, pitch, col) {
    const start = this.p.length, c0 = col(new T.Vector3(...centre));   // (coloured where it lies, not at the origin)
    this.box([-size[0] / 2, -size[1] / 2, -size[2] / 2], [size[0] / 2, size[1] / 2, size[2] / 2], () => c0);
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(roll, yaw, pitch, 'YXZ')).setPosition(...centre), v = new T.Vector3();
    const nm = new T.Matrix3().getNormalMatrix(m);
    for (let i = start; i < this.p.length; i += 3) {
      v.fromArray(this.p, i).applyMatrix4(m).toArray(this.p, i);
      v.fromArray(this.n, i).applyMatrix3(nm).normalize().toArray(this.n, i);
    }
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// The shell's half-breadth to port and to starboard along the ship at a height y: the cross-section of the hull
// meshes by the plane y (every triangle crossing it gives a segment), the outermost point in each 1.2 m of length.
function shellSection(ship, y, z0, z1) {
  const model = ship.model, inv = model.matrixWorld.clone().invert(), bins = Math.ceil((z1 - z0) / 1.2) + 1;
  const port = new Float32Array(bins).fill(NaN), stbd = new Float32Array(bins).fill(NaN);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), put = (x, z) => {
    const i = Math.round((z - z0) / 1.2); if (i < 0 || i >= bins) return;
    if (!(port[i] >= x)) port[i] = x; if (!(stbd[i] <= x)) stbd[i] = x;
  };
  model.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || /interior:|battle-internal|crew|Экипаж|fallen|tear:|flag|light-aa/i.test(o.name)) return;
    const g = o.geometry, pos = g.attributes.position, ix = g.index, n = ix ? ix.count : pos.count, W = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox.clone().applyMatrix4(W); if (bb.min.y > y || bb.max.y < y) return;
    for (let t = 0; t < n; t += 3) {
      a.fromBufferAttribute(pos, ix ? ix.getX(t) : t).applyMatrix4(W); b.fromBufferAttribute(pos, ix ? ix.getX(t + 1) : t + 1).applyMatrix4(W); c.fromBufferAttribute(pos, ix ? ix.getX(t + 2) : t + 2).applyMatrix4(W);
      for (const [p, q] of [[a, b], [b, c], [c, a]]) if ((p.y - y) * (q.y - y) < 0) { const k = (y - p.y) / (q.y - p.y); put(p.x + (q.x - p.x) * k, p.z + (q.z - p.z) * k); }
    }
  });
  // gaps (no edge crossing in a bin): the nearest bin that has one
  for (const arr of [port, stbd]) for (let i = 0; i < bins; i++) if (Number.isNaN(arr[i])) { for (let d = 1; d < bins; d++) { const v = arr[i - d] ?? NaN, w = arr[i + d] ?? NaN; if (!Number.isNaN(v)) { arr[i] = v; break; } if (!Number.isNaN(w)) { arr[i] = w; break; } } }
  return (side, z) => { const i = Math.max(0, Math.min(bins - 1, Math.round((z - z0) / 1.2))); return side > 0 ? port[i] : -stbd[i]; };
}

export function buildInterior(ship, spec, patch) {
  const rnd = (() => { let a = spec.seed ?? 19440619; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const b = new Builder(), V = (x, y, z) => new T.Vector3(x, y, z);
  // colour: grey paint, sooted towards black in the burnt zones, a little noise; darker low and deep inside
  const paint = new T.Color(spec.paint ?? 0x6d6f6c).convertSRGBToLinear(), soot = new T.Color(0x2b2724).convertSRGBToLinear();   // (burnt steel: dark grey-brown, not black)
  const charAt = (p) => { let k = 0; for (const z of spec.char ?? []) { const d = Math.hypot((p.x - z.c[0]) / z.r[0], (p.y - z.c[1]) / z.r[1], (p.z - z.c[2]) / z.r[2]); k = Math.max(k, z.s * (1 - T.MathUtils.smoothstep(d, .6, 1.15))); } return k; };
  const col = (extra = 1) => (p) => { const k = charAt(p), n = .85 + .3 * ((Math.sin(p.x * 3.1 + p.z * 1.7) * Math.sin(p.y * 2.3 + p.z * .9) + 1) / 2); const c = paint.clone().lerp(soot, k).multiplyScalar(n * extra); if (k > .5) { const r = .5 + .5 * Math.sin(p.x * 1.3 + p.z * .7 + p.y); c.r *= 1 + .25 * r * k; c.b *= 1 - .15 * r * k; } return [c.r, c.g, c.b]; };
  const [z0, z1] = spec.z, deckU = spec.flightDeckUnder, upper = spec.upperFloor, lower = spec.lowerFloor, cx = spec.centreX ?? 0;
  // the x-interval of a deck torn open at a length z: ellipses with ragged edges, or rectangles (a lift well).
  // levels: 'deck' (the flight deck over the upper hangar), 'mid' (between the hangars), 'bottom' (the lower
  // hangar's floor)
  const openingAt = (lv, z) => {
    let lo = Infinity, hi = -Infinity;
    for (const o of spec.openings ?? []) {
      if (!o.levels.includes(lv)) continue;
      if (o.rect) { if (z > o.rect[2] && z < o.rect[3]) { lo = Math.min(lo, o.rect[0]); hi = Math.max(hi, o.rect[1]); } continue; }
      const dz = (z - o.c[1]) / o.r[1]; if (Math.abs(dz) >= 1) continue;
      const k = Math.sqrt(1 - dz * dz) * (1 + (o.rough ?? .3) * (Math.sin(z * 1.7 + o.c[0]) * .6 + Math.sin(z * 4.3) * .4));
      lo = Math.min(lo, o.c[0] - o.r[0] * k * (1 + .15 * Math.sin(z * 2.9))); hi = Math.max(hi, o.c[0] + o.r[0] * k * (1 + .15 * Math.cos(z * 3.7)));
    }
    return lo < hi ? [lo, hi] : null;
  };
  const gap = (side, y, z) => (spec.wallGaps ?? []).some((g) => g.side === side && z > g.z[0] && z < g.z[1] && y > (g.y?.[0] ?? -9) && y < (g.y?.[1] ?? 99));

  for (const [floor, ceil, half] of [[upper, deckU, spec.upperHalfWidth], [lower, upper - spec.deckThickness, spec.lowerHalfWidth]]) {
    // the shell at this level, a little inside it (the decks and bulkheads stop at the plating, never through it)
    const sec = shellSection(ship, floor + 1, z0 - 2, z1 + 2), sh = (side, z) => Math.max(1, sec(side, z) - .25);
    for (let z = z0; z < z1 - 1e-3; z += spec.beamSpacing) {
      const za = z, zb = Math.min(z1, z + spec.beamSpacing), zm = (za + zb) / 2;
      const pa = sh(1, za), pb = sh(1, zb), sa = sh(-1, za), sb = sh(-1, zb);
      // floor and ceiling of this bay, out to the shell (the side compartments share the decks), broken where
      // a deck is torn open (spec.openings) - the span across the opening left out, its torn edges hanging
      const lvFloor = floor === upper ? 'mid' : 'bottom', lvCeil = floor === upper ? 'deck' : 'mid';
      const across = (lv, x0, x1, emit) => {
        const cut = openingAt(lv, zm);
        if (!cut || cut[1] <= x0 || cut[0] >= x1) { emit(x0, x1); return; }
        if (cut[0] > x0) emit(x0, cut[0]);
        if (cut[1] < x1) emit(cut[1], x1);
        return cut;
      };
      const floorCut = across(lvFloor, -Math.min(sa, sb), Math.min(pa, pb), (x0, x1) => b.quad(V(x0, floor, za), V(x1, floor, za), V(x1, floor, zb), V(x0, floor, zb), col(.9)));
      const ceilCut = across(lvCeil, -Math.min(sa, sb), Math.min(pa, pb), (x0, x1) => b.quad(V(x0, ceil, zb), V(x1, ceil, zb), V(x1, ceil, za), V(x0, ceil, za), col(.75)));
      // a box beam across under the deck above; where the deck is open, cut through, its ends bent down
      across(lvCeil, -Math.min(sa, sb), Math.min(pa, pb), (x0, x1) => b.box([x0, ceil - spec.beamDepth, zm - .18], [x1, ceil, zm + .18], col(.8)));
      if (ceilCut) for (const [x, dir] of [[ceilCut[0], 1], [ceilCut[1], -1]]) {
        const len = .8 + rnd() * 1.8, droop = .4 + rnd() * .7;
        b.turned([x + dir * len * .45 * Math.cos(droop), ceil - spec.beamDepth / 2 - len * .45 * Math.sin(droop), zm], [len, spec.beamDepth * .8, .3], 0, 0, -dir * droop, col(.6));
      }
      // torn deck plating hanging into the opening from its edges (both the deck above and the floor)
      for (const [cut, y] of [[floorCut, floor], [ceilCut, ceil]]) if (cut) for (const [x, dir] of [[cut[0], 1], [cut[1], -1]]) {
        if (rnd() < .35) continue;
        const len = .6 + rnd() * 1.6, a = .5 + rnd() * .9, x2 = x + dir * Math.cos(a) * len, y2 = y - Math.sin(a) * len;
        b.quad(V(x, y, za + rnd() * .3), V(x, y, zb - rnd() * .3), V(x2, y2, zb - rnd() * .8), V(x2 + dir * rnd() * .3, y2 + rnd() * .4, za + rnd() * .8), col(.6));
      }
      // the light hangar walls, framed, with blast-relief slits; left out where the blast blew them away, a torn
      // stub at the floor and under the beams where they stop
      for (const side of [1, -1]) {
        const shell = Math.min(side > 0 ? pa : sa, side > 0 ? pb : sb), wx = side > 0 ? Math.min(cx + half, shell - .6) : Math.max(cx - half, -(shell - .6));
        const top = ceil - spec.beamDepth;
        if (gap(side, floor + (top - floor) / 2, zm)) {
          const s0 = .3 + rnd() * 1.2, s1 = .2 + rnd() * .9;
          b.quad(V(wx, floor, za), V(wx, floor, zb), V(wx, floor + s0, zb - rnd()), V(wx, floor + s0 * rnd(), za), col(.7));
          b.quad(V(wx, top - s1, za), V(wx, top - s1 * rnd(), zb), V(wx, top, zb), V(wx, top, za), col(.7));
          continue;
        }
        if (Math.round((za - z0) / spec.beamSpacing) % 2 === 0) {
          const y0 = floor + 2.4, y1 = y0 + .7, m0 = za + .45, m1 = Math.min(zb - .2, m0 + 1.5);
          b.quad(V(wx, floor, za), V(wx, floor, zb), V(wx, y0, zb), V(wx, y0, za), col());
          b.quad(V(wx, y1, za), V(wx, y1, zb), V(wx, top, zb), V(wx, top, za), col());
          b.quad(V(wx, y0, za), V(wx, y0, m0), V(wx, y1, m0), V(wx, y1, za), col());
          b.quad(V(wx, y0, m1), V(wx, y0, zb), V(wx, y1, zb), V(wx, y1, m1), col());
        } else b.quad(V(wx, floor, za), V(wx, floor, zb), V(wx, top, zb), V(wx, top, za), col());
        b.box([wx - .12, floor, za - .1], [wx + .12, top, za + .1], col(.85));
        // soap-foam pipe along the wall, under the beams
        b.box([wx - side * .25 - .07, top - .45, za], [wx - side * .25 + .07, top - .31, zb], col(.9));
        // a transverse bulkhead of the side compartment every four bays, from the hangar wall out to the shell
        if (Math.round((za - z0) / spec.beamSpacing) % 4 === 2) b.quad(V(wx, floor, zm), V(side * shell, floor, zm), V(side * shell, ceil, zm), V(wx, ceil, zm), col(.8));
      }
    }
    // the longitudinal girder under the deck above on the centre line
    b.box([cx - .2, ceil - spec.beamDepth - .15, z0], [cx + .2, ceil, z1], col(.8));
    // the fire curtains, rolled up under the beams at the section boundaries
    const sections = floor === upper ? spec.curtains[0] : spec.curtains[1];
    for (let i = 1; i < sections; i++) {
      const z = z0 + (z1 - z0) * i / sections;
      b.box([Math.max(cx - half, -sh(-1, z) + .6), ceil - spec.beamDepth - .55, z - .3], [Math.min(cx + half, sh(1, z) - .6), ceil - spec.beamDepth - .05, z + .3], col(.6));
    }
  }

  // the forward lift well (13.6 m wide), from the flight deck down past the lower hangar, its platform jammed
  // about a metre down and tilted, partly collapsed (the torpedo; the jammed Zero on it)
  if (spec.lift) {
    const L = spec.lift, [la, lb] = L.z, w = L.width / 2, bottom = L.bottom;
    for (const x of [L.x - w, L.x + w]) b.quad(V(x, bottom, la), V(x, bottom, lb), V(x, deckU, lb), V(x, deckU, la), col(.7));
    for (const z of [la, lb]) b.quad(V(L.x - w, bottom, z), V(L.x + w, bottom, z), V(L.x + w, deckU, z), V(L.x - w, deckU, z), col(.7));
    // (platform: null - it is not in the well: thrown up out of it, battle-damage-data.js hanging)
    if (L.platform != null) b.turned([L.x, L.platform, (la + lb) / 2], [L.width - .4, .5, lb - la - .4], 0, L.tilt[0], L.tilt[1], col(.8));
  }

  // burnt aircraft: a fuselage, a wing, the tail; some collapsed, broken, on their noses (illustrative)
  // (with a model of the type to hand - hangar-aircraft.js - the shapes are left out; their strewn bits stay)
  for (const a of spec.wrecks ?? []) {
    const yaw = a.yaw ?? rnd() * Math.PI * 2, ca = Math.cos(yaw), sa = Math.sin(yaw), at = (f, s, u) => [a.at[0] + sa * f + ca * s, a.at[1] + u, a.at[2] + ca * f - sa * s];
    const sag = a.broken ? .35 : 0, k = col(.55);
    if (!(a.model ?? spec.aircraftModel)) {
      b.turned(at(0, 0, .9 - sag), [1.1, 1.1, 9.5], yaw, (rnd() - .5) * .2, a.broken ? .12 : 0, k);
      b.turned(at(.6, 0, .55 - sag), [a.folded ? 4 : 11, .18, 2.1], yaw, (rnd() - .5) * .25, (rnd() - .5) * .3, k);
      if (!a.broken) b.turned(at(-4.4, 0, 1.6), [.15, 1.6, 1.4], yaw, 0, 0, k);
    }
    for (let i = 0; i < 4; i++) b.turned(at((rnd() - .5) * 8, (rnd() - .5) * 6, .1), [.4 + rnd() * 1.4, .08, .3 + rnd() * 1.2], rnd() * 6.28, (rnd() - .5) * .4, 0, k);
  }
  // wreckage strewn on the decks in the burnt zones
  for (const d of spec.debris ?? []) for (let i = 0; i < d.n; i++) {
    const p = [d.c[0] + (rnd() * 2 - 1) * d.r[0], d.y + .08, d.c[1] + (rnd() * 2 - 1) * d.r[1]];
    b.turned(p, [.3 + rnd() * 1.6, .06 + rnd() * .2, .3 + rnd() * 1.4], rnd() * 6.28, (rnd() - .5) * .5, (rnd() - .5) * .5, col(.6));
  }

  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, side: T.DoubleSide, envMapIntensity: spec.envLight ?? .3 });
  patch?.(mat);
  const mesh = new T.Mesh(b.geometry(), mat);
  mesh.name = 'interior:' + (spec.name ?? 'hangars'); mesh.castShadow = true; mesh.receiveShadow = true;
  ship.model.add(mesh);
  return { mesh, triangles: b.p.length / 9 };
}
