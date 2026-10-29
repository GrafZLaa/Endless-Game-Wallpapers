// The men aboard as the ship goes over (sinking.js -> Crew.sinkUpdate), after the accounts of both sinkings:
//   - the living at the low side, where the sea is already over the deck edge, let go and go into the sea as the
//     list grows (Bismarck: most of the last aboard went over the low port side);
//   - the others make their way up the canted deck to the high side - over the deck itself, as far as the first
//     thing in the way: a barbette, a deckhouse, a mount, where they hold on - and from the rail over onto the
//     side plating once the side is no steeper than the deck was ("the whole starboard side of her hull, all the
//     way to the keel, was out of the water" - Müllenheim-Rechberg); as she rolls they keep to the top of the hull,
//     the side, the bilge, the bottom ("men on the bottom" as she floated keel up) until the sea reaches them, and
//     those who cannot keep their footing on the steepening plating slide down it into the sea;
//   - the dead and the badly wounded on the open decks lie until the slope beats the friction (some 25-40 degrees),
//     then slide down the deck to the low side, against the first bulkhead or the bulwark, and over it with the
//     sea; those on the upper decks are thrown out as she goes past the vertical;
//   - officers who stayed on the bridges (Yamato: Aruga lashed to the binnacle, Ito in his cabin) go down with her;
//   - nobody stands square to a canted deck: a man on his feet keeps his body upright against gravity while the
//     slope lets him (shoes on wet teak or steel hold to some 25-30 degrees); past that he can no longer stand
//     free and hangs on to whatever is at hand, crouched and leaning back against the slope. The way up to the
//     high side is a climb on hands and feet that few finish once the deck passes ~30 degrees: most lose their
//     hold, slide back down to where they started and hang on there until the sea takes them.
// Each man who reaches the water appears among the men in the water (survivors.js) where he went in: alive, or
// for the dead, a body afloat or none (many sank). Who does what, and at what list, is drawn per man from a seeded
// draw; the angles and speeds are reconstructions. The ways over the deck and the hull's girth are cast against
// the model (crew.js), so nobody walks through steel or stands on air.
import * as THREE from 'three';

const G = 9.81, D = Math.PI / 180;
const rand = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

export class CrewSinking {
  constructor(crew) {
    this.crew = crew; this.ship = crew.ship;
    const men = crew.casualties ?? [], sec = crew.section;
    this.sec = sec;
    // the high side: starboard (-x, -1) for a ship listing to port, port (+1) for one listing to starboard
    // (Shinano); the girth is cast on the high side (crew.js) and kept as if on the starboard side, mirrored here
    // for the port
    this.hs = (this.ship.battlePose?.listDegrees ?? 0) < 0 ? 1 : -1;
    this.base = this.ship.battlePose?.listDegrees ?? 0;
    // A scene that opens far over (Shinano at 37 deg) has the first of the abandoning behind it: whoever could not
    // hold on is in the water, and the men still aboard are those holding on there. The angles drawn below for the
    // start of a sinking (when a man goes, when a climber loses his hold, when a body starts to slide) are then
    // counted from the list she has, so that nobody goes the moment the sinking is played.
    const b0 = Math.abs(this.base), late = b0 > 20;
    // the instanced figures of each rank (one mesh per body part) and the men in their instance order
    this.ranks = ['sailor', 'officer'].map((rank) => ({ rank, men: men.filter((m) => m.rank === rank), meshes: [] }));
    crew.group.traverse((o) => { const r = /^fallen_(\w+)/.exec(o.name)?.[1]; if (o.isInstancedMesh && r) this.ranks.find((x) => x.rank === r)?.meshes.push(o); });
    for (const r of this.ranks) r.saved = r.meshes.map((m) => m.instanceMatrix.array.slice());
    // what else lies on the decks (blood, torn limbs): gone with the sea, as before
    this.others = [];
    crew.group.traverse((o) => {
      if (!o.isInstancedMesh || /^fallen_/.test(o.name) || crew.instances.some((x) => x.mesh === o)) return;
      const m4 = new THREE.Matrix4(), at = [];
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); at.push(new THREE.Vector3().setFromMatrixPosition(m4)); }
      this.others.push({ mesh: o, saved: o.instanceMatrix.array.slice(), at, blood: /blood/.test(o.name) });
    });
    const m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
    let n = 0;
    for (const r of this.ranks) r.state = r.men.map((m, i) => {
      const id = n++, p = new THREE.Vector3(), q = new THREE.Quaternion();
      if (r.meshes[0]) { r.meshes[0].getMatrixAt(i, m4); m4.decompose(p, q, sc); }
      const T = this.deck(p.z), lane = m.lane ?? { pts: new Float32Array([m.p.x, m.p.y]), end: 'block' };
      const st = { id, m, lane, p0: p.clone(), q0: q.clone(), p: p.clone(), q: q.clone(), mode: 'still', v: 0, u: 0, k: 0, pose: m.pose,
        off: (rand(id, 8) - .5) * .12, grip: Math.cos((48 + 16 * rand(id, 10)) * D), wave: rand(id, 9) < .25 };
      if (m.kind === 'living') {
        const high = m.p.y > T + 3.5;
        // officers who stayed on the bridges go down with her; the others on the upper decks hold on where they
        // are until she is past the vertical and they are thrown out; on the main deck, at the low side over it
        // into the sea (where the sea is at the deck edge, there is no climbing up the whole width of her),
        // elsewhere up to the high side
        if (high && m.rank === 'officer' && rand(id, 1) < .6) st.plan = 'stay';
        else if (high) { st.plan = 'hold'; st.go = 80 + 30 * rand(id, 4); }
        // (on the low half of the deck, where the water already comes over, nearly all go over the side; from the
        // middle and the high side some make for the rail)
        else st.plan = -this.hs * p.x > -.25 * this.half(p.z) ? (rand(id, 2) < .85 ? 'jump' : 'climb') : rand(id, 2) < .35 ? 'jump' : 'climb';
        st.go ??= st.plan === 'jump' ? (late ? b0 + 1 + 18 * rand(id, 3) : 22 + 16 * rand(id, 3)) : late ? b0 + 1 + 8 * rand(id, 4) : 21 + 12 * rand(id, 4);
        st.stand = 24 + 6 * rand(id, 30); st.slip = (late ? b0 + 6 : 26) + 10 * rand(id, 31);
        // from the rail onto the side plating once the side is walkable (list 55-70); thrown off a fitting he
        // was holding on to past 85-110
        st.over = 55 + 15 * rand(id, 18); st.letGo = 85 + 25 * rand(id, 19);
      } else {
        st.plan = Math.abs(p.y - T) < 1.8 && Math.abs(p.x) < this.half(p.z) + .2 && m.pose < 5.95 ? 'slide' : 'stuck';
        st.mu = Math.tan(((late ? b0 + 3 : 25) + 15 * rand(id, 5)) * D);       // bodies on wet teak and steel: they go at 25-40 degrees
        st.afloat = rand(id, 6) < (m.kind === 'wounded' ? .5 : .35);
        st.letGo = 95 + 25 * rand(id, 7);
      }
      return st;
    });
    this.w = { mat: new THREE.Matrix4(), inv: new THREE.Matrix4(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), up: new THREE.Vector3() };
    this.tmp = { a: new THREE.Vector3(), n: new THREE.Vector3() };
  }

  // the hull's section (Crew.section), along her length
  index(z) { const s = this.sec, f = Math.min(s.T.length - 1.001, Math.max(0, (z - s.z0) / s.dz)), i = Math.floor(f); return [i, f - i]; }
  sample(arr, z) {
    const s = this.sec; if (!s) return arr === 'B' ? this.ship.halfBeam : 8;
    const [i, f] = this.index(z), a = s[arr];
    return a[i] + (a[i + 1] - a[i]) * f;
  }
  half(z) { return this.sample('B', z); }
  deck(z) { return this.sample('T', z); }
  // a point of the high (starboard, -x) side's girth at u (0 the deck edge, 1 the keel), with the plating's outward
  // normal: from the girth cast against the model at every 3 m
  girth(z, u, out, normal) {
    const s = this.sec, [i, f] = this.index(z), M = s.M, k = Math.min(M - 1.001, Math.max(0, u * (M - 1))), j = Math.floor(k), g = k - j;
    const A = s.G[i], B = s.G[i + 1], at = (a, c) => (A[a * 2 + c] * (1 - f) + B[a * 2 + c] * f);
    const x0 = at(j, 0), y0 = at(j, 1), x1 = at(j + 1, 0), y1 = at(j + 1, 1);
    const m = -this.hs;   // (+1 for the starboard girth as cast, -1 mirrored to port)
    out.set(m * (x0 + (x1 - x0) * g), y0 + (y1 - y0) * g, z);
    // (the tangent over a wider span: the cast girth has small steps at the belt and the bilge keel)
    const ja = Math.max(0, j - 1), jb = Math.min(M - 1, j + 2), tx = at(jb, 0) - at(ja, 0), ty = at(jb, 1) - at(ja, 1), l = Math.hypot(tx, ty) || 1;
    normal?.set(m * ty / l, -tx / l, 0);
    return out;
  }
  span(z) { const [i, f] = this.index(z); return this.sec.S[i] * (1 - f) + this.sec.S[i + 1] * f; }
  // where on the girth the top of the hull is for the world's up (in the ship's frame)
  top(z, up) {
    const a = this.tmp.a; let best = 0, h = -Infinity;
    for (let j = 0; j < this.sec.M; j++) { const u = j / (this.sec.M - 1), y = this.girth(z, u, a).dot(up); if (y > h + 1e-3) { h = y; best = u; } }
    return best;
  }

  reset() {
    for (const r of this.ranks) {
      r.meshes.forEach((mesh, k) => { mesh.instanceMatrix.array.set(r.saved[k]); mesh.instanceMatrix.needsUpdate = true; });
      for (const st of r.state) { st.mode = 'still'; st.p.copy(st.p0); st.q.copy(st.q0); st.v = 0; st.u = 0; st.k = 0; st.pose = st.m.pose; }
      for (const mesh of r.meshes) {
        const a = mesh.geometry.attributes.iCrew; if (!a) continue;
        r.state.forEach((st, i) => { if (st.m.kind === 'living') a.setZ(i, st.m.pose); }); a.needsUpdate = true;
      }
    }
    for (const o of this.others) { o.mesh.instanceMatrix.array.set(o.saved); o.mesh.instanceMatrix.needsUpdate = true; o.last = -1; }
    this.crew.swimmers?.resetPool?.();
  }

  // along the lane over the deck (crew.js m.lane: x, y pairs half a metre apart) by a distance: false at its end
  walk(st, d) {
    const P = st.lane.pts, last = P.length / 2 - 1;
    if (last < 1) { st.p.x = P[0]; st.p.y = P[1]; return false; }
    st.k = Math.min(last, st.k + d / .5);
    const i = Math.min(last - 1, Math.floor(st.k)), f = st.k - i;
    st.p.x = P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * f; st.p.y = P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * f;
    return st.k < last;
  }
  // back down the lane (a climber who has lost his hold): false once at its start
  slideBack(st, d) {
    const P = st.lane.pts, last = P.length / 2 - 1;
    st.k = Math.max(0, st.k - d / .5);
    if (last < 1) return false;
    const i = Math.min(last - 1, Math.floor(st.k)), f = st.k - i;
    st.p.x = P[i * 2] + (P[i * 2 + 2] - P[i * 2]) * f; st.p.y = P[i * 2 + 1] + (P[i * 2 + 3] - P[i * 2 + 1]) * f;
    return st.k > 0;
  }
  // off the ship into the air: with a push out over the low side (m/s), tumbling
  throwOut(st, wp, W, alive, push = 0) {
    st.mode = 'fall'; st.wp = wp.clone(); st.alive = alive;
    st.wv = new THREE.Vector3(-this.hs, 0, 0).applyQuaternion(W.q).setY(0).normalize().multiplyScalar(push);
    st.wq = st.q.clone().premultiply(W.q);
    st.spin = new THREE.Vector3(rand(st.id, 11) - .5, rand(st.id, 12) - .5, rand(st.id, 13) - .5).multiplyScalar(2);
  }

  // A magazine going up under them (sinking.js, Yamato 14:23): within some 30 m of it along the hull the men are
  // thrown into the air, mostly killed; with the hull broken (brk: {z, gone}) nobody stays on the length blown away
  // or on the fore part, which goes on as a body of its own: they are thrown into the sea.
  blast(z, brk = null) {
    const group = this.crew.group, W = this.w, wp = new THREE.Vector3(); group.updateMatrixWorld(true);
    W.mat.copy(group.matrixWorld); group.getWorldQuaternion(W.q);
    for (const r of this.ranks) for (const st of r.state) {
      if (st.mode === 'gone' || st.mode === 'fall') continue;
      const d = Math.abs(st.p.z - z), off = brk && st.p.z > brk.gone - 2;
      if (d > 30 && !off) continue;
      const k = Math.max(0, 1 - d / 30);
      wp.copy(st.p).applyMatrix4(W.mat); this.throwOut(st, wp, W, rand(st.id, 22) > .6 + .4 * k, 3 + 8 * k * rand(st.id, 23));
      st.wv.y += 4 + 12 * k * rand(st.id, 24);
      st.wv.add(new THREE.Vector3(rand(st.id, 25) - .5, 0, rand(st.id, 26) - .5).multiplyScalar(6 * k));
      if (!st.alive) st.afloat = rand(st.id, 27) < .4;
    }
  }

  update(list, dt) {
    const group = this.crew.group, W = this.w; group.updateMatrixWorld(true);
    W.mat.copy(group.matrixWorld); W.inv.copy(W.mat).invert(); group.getWorldQuaternion(W.q); W.qi.copy(W.q).invert();
    W.up.set(0, 1, 0).applyQuaternion(W.qi);                     // the world's up, in the ship's frame
    const swim = this.crew.swimmers, zero = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), wp = new THREE.Vector3(), q = new THREE.Quaternion();
    const enter = (st, worldPos, alive) => {
      if (alive || st.afloat) swim?.spawn?.(worldPos.x, worldPos.z, !alive, st.m.soot);
      st.mode = 'gone';
    };
    // the deck's slope: the pull along it against mu times the press on it
    const gn = Math.max(0, W.up.y), gt = Math.hypot(W.up.x, W.up.z);
    for (const r of this.ranks) {
      for (const st of r.state) {
        const m = st.m;
        if (st.mode === 'gone') continue;
        wp.copy(st.p).applyMatrix4(W.mat);
        // the sea reaches whoever is still aboard where he is
        if (st.mode !== 'fall' && wp.y < .12) { enter(st, wp, m.kind === 'living' && st.plan !== 'stay'); continue; }
        if (st.mode === 'still') {
          if (m.kind === 'living' && !st.braced && list > st.stand) { st.braced = true; st.pose = 4.0; }
          if (st.plan === 'slide') { if (gt > st.mu * gn) { st.mode = 'slide'; st.v = 0; } }
          else if (st.plan === 'stuck' && list > st.letGo) this.throwOut(st, wp, W, false);
          else if (st.plan === 'hold' && list > st.go) this.throwOut(st, wp, W, true);
          else if (st.plan === 'jump' && list > st.go) {
            // over the low side: out and down, arms up
            const out = new THREE.Vector3(-this.hs, 0, 0).applyQuaternion(W.q).setY(0).normalize();
            st.mode = 'fall'; st.wp = wp.clone(); st.wv = out.multiplyScalar(2.5 + 2 * rand(st.id, 14)).setY(1.2 + 1.5 * rand(st.id, 15));
            st.wq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(st.wv.x, st.wv.z)); st.spin = new THREE.Vector3(); st.pose = 4.2; st.alive = true;
          } else if (st.plan === 'climb' && list > st.go) { st.mode = 'climb'; st.pose = 4.1; }
        }
        if (st.mode === 'slide') {
          // down the deck to the low side, gathering speed, to whatever stops him
          st.v = Math.max(0, st.v + G * (gt - st.mu * gn) * dt * .8);
          if (!this.walk(st, st.v * dt)) {
            if (st.lane.end === 'edge' || list > 75) { wp.copy(st.p).applyMatrix4(W.mat); this.throwOut(st, wp, W, false, st.v); }
            else st.mode = 'rest';
          }
        }
        // come to rest against a bulkhead or the bulwark: over it as she goes on over
        if (st.mode === 'rest' && list > Math.min(st.letGo, 75 + 20 * rand(st.id, 20))) this.throwOut(st, wp, W, false);
        if (st.mode === 'climb') {
          // up the deck to the high side on hands and feet, leaning into the slope, slower as it steepens
          const speed = (.35 + .3 * rand(st.id, 16)) * Math.min(1, (list - st.go) / 6 + .25) * Math.max(.3, 1 - (list - 20) / 25);
          if (list > st.slip) { st.mode = 'slip'; st.v = 0; st.pose = 4.0; }
          else if (!this.walk(st, speed * dt)) { st.mode = st.lane.end === 'block' ? 'cling' : 'rail'; st.pose = st.mode === 'rail' && st.wave ? 4.2 : 4.0; }
        }
        if (st.mode === 'slip') {
          // lost his hold: back down the wet deck, on his back, to where he began; there he hangs on
          st.v = Math.min(4, st.v + G * Math.max(.05, gt - .5 * gn) * dt * .5);
          if (!this.slideBack(st, st.v * dt)) { st.mode = 'cling'; st.pose = 4.0; st.letGo = Math.min(st.letGo, 60 + 25 * rand(st.id, 32)); }
        }
        // at a fitting partway up: held on until the list throws him off; at the rail: over it onto the plating
        if (st.mode === 'cling' && list > st.letGo) this.throwOut(st, wp, W, true);
        if (st.mode === 'rail' && list > st.over) { st.mode = 'hull'; st.u = .03; st.v = 0; st.pose = 4.1; }
        if (st.mode === 'hull') {
          // keeping to the top of the rolling hull, scrambling over the plating at up to ~1.2 m/s; on plating
          // steeper than he can hold (some 48-64 degrees) he slides down it into the sea
          const S = this.span(st.p.z), target = Math.min(1, Math.max(.03, this.top(st.p.z, W.up) + st.off));
          this.girth(st.p.z, st.u, p, n);
          if (n.dot(W.up) < st.grip) {
            const higher = this.girth(st.p.z, Math.min(1, st.u + .02), this.tmp.a).dot(W.up) > p.dot(W.up) ? 1 : -1;
            st.v = Math.min(9, st.v + G * Math.sqrt(Math.max(0, 1 - n.dot(W.up) ** 2)) * .6 * dt); st.u -= higher * st.v * dt / S; st.pose = 4.1;
            if (st.u <= 0 || st.u >= 1) { st.u = Math.min(1, Math.max(0, st.u)); this.girth(st.p.z, st.u, st.p, n); wp.copy(st.p).applyMatrix4(W.mat); this.throwOut(st, wp, W, true, 1); }
          } else {
            st.v = 0; st.u += Math.max(-1.2 * dt / S, Math.min(1.2 * dt / S, target - st.u));
            st.pose = Math.abs(target - st.u) * S > .6 ? 4.1 : st.wave ? 4.2 : 4.0;
          }
          if (st.mode === 'hull') { this.girth(st.p.z, st.u, st.p, n); st.p.addScaledVector(n, .03); }
        }
        if (st.mode === 'fall') {
          st.wv.y -= G * dt; st.wp.addScaledVector(st.wv, dt);
          if (st.spin.lengthSq()) st.wq.premultiply(new THREE.Quaternion().setFromAxisAngle(st.spin.clone().normalize(), st.spin.length() * dt));
          if (st.wp.y < .05) { enter(st, st.wp, !!st.alive); continue; }
          // A man falling does not pass through the ship: where his fall meets her hull or deck (her section along
          // her length, Crew.section: from the keel to the deck edge, the half-breadth) he strikes it. From a few
          // metres up that breaks bones; from much higher it kills: his chance of living falls with the speed he
          // strikes at (over ~7 m/s, a fall of 2.5 m). He then rolls and slides off her over the low side.
          if (this.sec) {
            p.copy(st.wp).applyMatrix4(W.inv);
            const sz = p.z, inLen = sz > this.sec.z0 && sz < this.sec.z0 + this.sec.dz * (this.sec.T.length - 1);
            if (inLen && Math.abs(p.x) < this.half(sz) && p.y < this.deck(sz) && p.y > this.sample('K', sz)) {
              const v = st.wv.length();
              if (v > 7 && st.alive && rand(st.id, 40 + (st.hits ?? 0)) < Math.min(.85, (v - 7) / 9)) st.alive = false;
              st.hits = (st.hits ?? 0) + 1;
              // out onto her surface: over the deck if he came down on it, else against the side
              const toDeck = this.deck(sz) - p.y, toSide = this.half(sz) - Math.abs(p.x);
              if (toDeck < toSide) p.y = this.deck(sz) + .05; else p.x = Math.sign(p.x || -this.hs) * (this.half(sz) + .05);
              st.wp.copy(p).applyMatrix4(W.mat);
              const off = new THREE.Vector3(-this.hs, 0, 0).applyQuaternion(W.q).setY(0).normalize();
              st.wv.multiplyScalar(.2).addScaledVector(off, 1.5 + rand(st.id, 41)); st.wv.y = Math.max(st.wv.y, .5);
              st.spin.multiplyScalar(.5);
            }
          }
        }
      }
    }
    // the instance matrices
    for (const r of this.ranks) {
      r.state.forEach((st, i) => {
        if (st.mode === 'gone') { for (const mesh of r.meshes) mesh.setMatrixAt(i, zero); return; }
        if (st.mode === 'still' && st.m.kind === 'living' && !st.braced) {
          // turned about his feet by as much as she has gone over since the held moment: still upright
          q.setFromAxisAngle(this.tmp.n.set(0, 0, 1), ((this.ship.sinkingSide ?? 1) * list - this.base) * D).multiply(st.q0);
          m4.compose(st.p0, q, one);
          for (const mesh of r.meshes) mesh.setMatrixAt(i, m4);
          return;
        }
        if (st.mode === 'still' && !st.braced) { r.meshes.forEach((mesh, k) => mesh.instanceMatrix.array.set(r.saved[k].subarray(i * 16, i * 16 + 16), i * 16)); return; }
        if (st.mode === 'fall') m4.compose(st.wp, st.wq, one).premultiply(W.inv);
        else if (st.mode === 'slide' || st.mode === 'rest') m4.compose(st.p, st.q0, one);
        else {
          // upright against the world's up, half-way from the deck's (or the plating's) normal: braced, leaning in
          const up = st.mode === 'hull' ? (this.girth(st.p.z, st.u, p, n), n.clone().add(W.up).normalize()) : new THREE.Vector3(0, 1, 0).add(W.up).normalize();
          // facing up the slope: the way he is going, or the fitting he holds on to
          const face = new THREE.Vector3(this.hs, 0, 0);
          if (st.mode === 'hull') face.copy(W.up).addScaledVector(up, -W.up.dot(up));
          if (face.lengthSq() < 1e-4) face.set(0, 0, rand(st.id, 17) < .5 ? 1 : -1);
          face.normalize();
          const x = new THREE.Vector3().crossVectors(up, face).normalize(), zf = new THREE.Vector3().crossVectors(x, up);
          q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, zf));
          m4.compose(st.p, q, one);
        }
        for (const mesh of r.meshes) mesh.setMatrixAt(i, m4);
      });
      for (const mesh of r.meshes) mesh.instanceMatrix.needsUpdate = true;
      // the pose of each (4.1 scrambling, 4.0 hanging on, 4.2 arms up)
      for (const mesh of r.meshes) {
        const a = mesh.geometry.attributes.iCrew; if (!a) continue;
        r.state.forEach((st, i) => { if (st.m.kind === 'living' && st.pose !== a.getZ(i)) { a.setZ(i, st.pose); a.needsUpdate = true; } });
      }
    }
    // blood and torn limbs: gone when the sea reaches them, or once she is far enough over
    for (const o of this.others) {
      if (Math.abs(list - (o.last ?? -1)) < .5 && list < 150) continue; o.last = list;
      o.mesh.instanceMatrix.array.set(o.saved);
      for (let i = 0; i < o.at.length; i++) { wp.copy(o.at[i]).applyMatrix4(W.mat); if (wp.y < .1 || list > (o.blood ? 120 : 60 + 40 * rand(i, 21))) o.mesh.setMatrixAt(i, zero); }
      o.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
