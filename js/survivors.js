// Men in the water round the sinking ship (final-state scenes): those who have gone over the side, treading
// water in the fuel oil, and the drowned floating face down. Survivors of both ships remembered the sea thick
// with oil and men; how many were in the water at the chosen minute, and where, is illustrative
// (battle-damage-data.js casualties.swimmers). Each rides the sampled sea surface (main.js: one height sample
// per man); laid out in the ship's heading frame, fixed in the sea once he is in the water.
import * as THREE from 'three';

export class Swimmers {
  // spec: {n, dead (share), port, starboard (shares of the sides; the rest off bow and stern), range: [m, m]}
  constructor(ship, spec, rnd, rig) {
    this.ship = ship;
    const B = ship.halfBeam, L = ship.length, men = [];
    for (let tries = 0; tries < spec.n * 30 && men.length < spec.n; tries++) {
      const r = rnd(), side = r < spec.port ? 1 : r < spec.port + spec.starboard ? -1 : 0;
      // most close in, where they went over, thinning out with distance
      const off = spec.range[0] + (spec.range[1] - spec.range[0]) * rnd() ** 2;
      let x, z;
      if (side) { x = side * (B + off); z = ship.zMin + 12 + rnd() * (L - 24); }
      else { x = (rnd() * 2 - 1) * (B + 6); z = rnd() < .6 ? ship.zMin - off : ship.zMax + off; }
      // in small groups and alone, never two in one place
      if (men.some((m) => Math.hypot(m.x - x, m.z - z) < 1.3)) continue;
      const dead = rnd() < spec.dead;
      men.push({ x, z, dead, yaw: rnd() * Math.PI * 2, h: null, soot: .6 + .35 * rnd(), bob: rnd() * 6.28,
        pose: dead ? 5.5 + Math.floor(rnd() * 5) / 10 : 4.4, from: 0 });
    }
    // (sinking.js) those who went over the side as she capsized: hidden until the list at which each let go,
    // close along the low (port) side and astern, where she rolled and went down
    const first = men.length;
    for (let tries = 0; tries < (spec.reserve ?? 0) * 30 && men.length < first + (spec.reserve ?? 0); tries++) {
      const off = 2 + 70 * rnd() ** 1.6, astern = rnd() < .2;
      const x = astern ? (rnd() * 2 - 1) * (B + 10) : B + off, z = astern ? ship.zMin - off : ship.zMin + 8 + rnd() * (L - 16);
      if (men.some((m) => Math.hypot(m.x - x, m.z - z) < 1.3)) continue;
      const dead = rnd() < spec.dead * .6;
      men.push({ x, z, dead, yaw: rnd() * Math.PI * 2, h: null, soot: .5 + .45 * rnd(), bob: rnd() * 6.28,
        pose: dead ? 5.5 + Math.floor(rnd() * 5) / 10 : 4.4, from: 24 + 150 * rnd() ** 1.4 });
    }
    // (crew-sinking.js) a pool for the men who go into the water from the ship as she goes over: hidden until each
    // one goes in, where he went in
    this.pool = [];
    for (let i = 0; i < (spec.pool ?? 0); i++) {
      const m = { x: 0, z: 0, dead: false, yaw: rnd() * Math.PI * 2, h: null, soot: .6, bob: rnd() * 6.28, pose: 4.4, from: Infinity, pooled: true, index: men.length };
      men.push(m); this.pool.push(m);
    }
    this.free = this.pool.slice();
    this.men = men;
    this.group = new THREE.Group(); this.group.name = 'Люди в воде';
    this.meshes = rig.parts.map((part) => {
      const geometry = part.geometry.clone(), motion = new THREE.InstancedBufferAttribute(new Float32Array(men.length * 4), 4);
      geometry.setAttribute('iCrew', motion);
      // the rig's phase x, soot or fuel oil y, pose z (4.4 treading water, 5.5-5.9 lying face down)
      men.forEach((m, i) => motion.setXYZW(i, i * 2.399 + .37, m.soot, m.pose, 0));
      // A man treading water shows his head and shoulders: in the dark, oil-covered North Atlantic (or the East
      // China Sea after the sinking) nothing of him below them is seen. The figure is drawn only from the chest
      // up, so where a steep breaking crest is drawn lower than the sea sampled at his point (the gale's folded
      // crests, ocean/fft.js), he shows as a man in the trough, not as one standing on the water.
      const material = part.material.clone(), base = part.material.onBeforeCompile;
      material.onBeforeCompile = (sh) => {
        base(sh);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSwimCut;')
          .replace('crewPose(position,vec3(0,1,0),transformed,rigDummyPosition);', 'crewPose(position,vec3(0,1,0),transformed,rigDummyPosition);vSwimCut=(iCrew.z>4.35&&iCrew.z<4.45?1.2:-9.0)-transformed.y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSwimCut;')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vSwimCut>0.0)discard;');
      };
      material.customProgramCacheKey = () => part.material.customProgramCacheKey() + '-swim';
      const mesh = new THREE.InstancedMesh(geometry, material, men.length);
      mesh.customDepthMaterial = rig.depth; mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
      return mesh;
    });
    const lay = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    for (const m of men) { m.q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.yaw); if (m.dead) m.q.multiply(lay); }
    this.object = new THREE.Object3D();
    this.time = 0;
  }

  // one of the pool goes into the water at a world point (crew-sinking.js): alive, treading water, or dead
  spawn(wx, wz, dead, soot = .6) {
    const m = this.free.pop(); if (!m) return;
    const s = this.ship, h = s.heading, dx = wx - s.root.position.x, dz = wz - s.root.position.z;
    m.x = Math.cos(h) * dx - Math.sin(h) * dz; m.z = Math.sin(h) * dx + Math.cos(h) * dz; m.wx = wx; m.wz = wz;
    m.dead = dead; m.pose = dead ? 5.5 + Math.floor(Math.random() * 5) / 10 : 4.4; m.soot = Math.min(1, soot + .25); m.h = null; m.from = -Infinity;
    m.q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), m.yaw);
    if (dead) m.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    for (const mesh of this.meshes) { const a = mesh.geometry.attributes.iCrew; a.setXYZW(m.index, m.index * 2.399 + .37, m.soot, m.pose, 0); a.needsUpdate = true; }
  }
  // (the men who went in during the sinking go back to the pool and the reserve is laid out afresh, about the ship
  // where she is then; those in the water from the start stay where they are)
  resetPool() {
    for (const m of this.pool) m.from = Infinity; this.free = this.pool.slice();
    for (const m of this.men) if (m.from > 0) m.wx = m.wz = undefined;
  }

  // A man in the water stays where he went in: the sea, not the ship, holds him. A ship still under way (Yamato
  // at 14:20, turning to port at ~7 kn, env.js) leaves the swimmers astern in her wake. Each is laid out in the
  // ship's heading frame (x, z) and fixed in the world (wx, wz) once he is in the water.
  anchor(m) {
    const s = this.ship, h = s.heading, p = s.root.position;
    // model +X (port) is world (cos h, -sin h); +Z (bow) is (sin h, cos h): as Ship.samplePoints
    m.wx = p.x + Math.cos(h) * m.x + Math.sin(h) * m.z; m.wz = p.z - Math.sin(h) * m.x + Math.cos(h) * m.z;
  }
  world(m, out) {
    if (m.wx === undefined) { const s = this.ship, h = s.heading, p = s.root.position; return out.set(p.x + Math.cos(h) * m.x + Math.sin(h) * m.z, p.z - Math.sin(h) * m.x + Math.cos(h) * m.z); }
    return out.set(m.wx, m.wz);
  }
  // the world recentred about the ship (main.js recenter)
  shift(dx, dz) { for (const m of this.men) if (m.wx !== undefined) { m.wx -= dx; m.wz -= dz; } }

  samplePoints() { return this.men.map((m) => this.world(m, new THREE.Vector2())); }

  // heights: the sampled sea surface for samplePoints(), in order (or null before the first read-back)
  update(dt, heights, visible) {
    this.group.visible = visible;
    if (!visible) return;
    this.time += dt;
    const o = this.object, k = 1 - Math.exp(-dt * 4), w = new THREE.Vector2();
    const list = this.ship.sinkingList ?? 0, gone = new THREE.Matrix4().makeScale(0, 0, 0);
    this.men.forEach((m, i) => {
      if (m.from > list) { for (const mesh of this.meshes) mesh.setMatrixAt(i, gone); return; }
      if (m.wx === undefined) this.anchor(m);
      const water = heights?.[i];
      if (Number.isFinite(water)) m.h = m.h === null ? water : m.h + (water - m.h) * k;
      this.world(m, w);
      // a swimmer's head above the surface, rising and dipping a little as he treads water;
      // the drowned float face down, the back just awash
      // (the sampled height is the surface at the point, the drawn sea is displaced sideways by steep crests:
      // only the head stays reliably above it)
      const y = (m.h ?? 0) - (this.ship.curveDrop ?? 0) + (m.dead ? -.24 : -1.58 + .05 * Math.sin(this.time * 1.7 + m.bob));
      o.position.set(w.x, y, w.y); o.quaternion.copy(m.q); o.updateMatrix();
      for (const mesh of this.meshes) mesh.setMatrixAt(i, o.matrix);
    });
    for (const mesh of this.meshes) mesh.instanceMatrix.needsUpdate = true;
  }
}
