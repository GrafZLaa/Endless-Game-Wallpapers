// US Navy aircraft over Yamato's last minutes (7 April 1945, ~14:20 JST). The last strike was over, but the
// aircraft stayed above the sinking ship: the photographs of her explosion (NH 62582 and its series) were taken
// from a Yorktown aircraft. They circle below the ~560 m cloud base of the scene, a few kilometres out, mostly
// left-handed. Types as in the strikes of TF 58: TBM Avengers (shown by the TBF-1C, the same airframe), SB2C
// Helldivers, F6F-5 Hellcats, F4U-1D Corsairs. Numbers, orbits, heights and speeds are illustrative.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchMaterial, shrinkTexture } from './ship.js';

// type, orbit radius (m), height (m), true airspeed (m/s), true bearing from the ship at the start (deg),
// turn (+1 left-handed, -1 right), wingmen in the section; the centre of the orbit is offset from the ship
export const AIR_PLANS = {
  yamatoLast: [
    // an Avenger low on the far side, the photographer's height (the NH 62579-62584 series)
    { type:'tbf1c', radius:1700, height:300, speed:70, bearing:200, turn:1, wingmen:0, centre:[150,-200] },
    { type:'tbf1c', radius:2600, height:470, speed:72, bearing:20, turn:1, wingmen:1, centre:[-300,200] },
    { type:'sb2c4', radius:2200, height:430, speed:74, bearing:290, turn:1, wingmen:1, centre:[250,300] },
    { type:'f6f5', radius:3100, height:520, speed:85, bearing:120, turn:1, wingmen:1, centre:[-200,-350] },
    { type:'f4u1d', radius:3400, height:500, speed:88, bearing:330, turn:-1, wingmen:1, centre:[400,-150] },
  ],
};

const D2R = Math.PI / 180, G = 9.80665;
// retracted in flight; the rockets had been fired at the ships
const HIDDEN = /^vehicle#(?:gear|wheel|hook)|hvar/i;

function prepare(scene, shared, full = false) {
  const textures = new Set();
  scene.traverse((o) => {
    if (HIDDEN.test(o.name)) { o.visible = false; return; }
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m.userData.aircraftPatched) continue;
      m.userData.aircraftPatched = true;
      // usually seen from a kilometre and more: colour and alpha only (an aircraft flown as the scene keeps all)
      if (!full) m.normalMap = m.aoMap = m.roughnessMap = m.metalnessMap = null;
      if (m.map) textures.add(m.map);
      if (m.alphaMap) textures.add(m.alphaMap);
      m.envMapIntensity = .8;
      patchMaterial(m, shared);
      m.needsUpdate = true;
    }
  });
  // (the camera can now be taken to an aircraft of the scene and look past it: 1024 px, not 512)
  if (!full) for (const t of textures) shrinkTexture(t, 1024);
  // the propeller turns about its hub: the centre of its vertices across, its middle along the axis
  let prop = null;
  scene.traverse((o) => { if (!prop && o.isMesh && /prop01/.test(o.name)) prop = o; });
  if (prop) {
    const pos = prop.geometry.attributes.position, hub = new THREE.Vector3(), box = new THREE.Box3().setFromBufferAttribute(pos);
    for (let i = 0; i < pos.count; i++) { hub.x += pos.getX(i); hub.y += pos.getY(i); }
    hub.x /= pos.count; hub.y /= pos.count; hub.z = (box.min.z + box.max.z) / 2;
    const pivot = new THREE.Group(); pivot.name = 'prop-pivot'; pivot.position.copy(hub);
    prop.parent.add(pivot); pivot.add(prop); prop.position.sub(hub);
  }
}

export class Aircraft {
  constructor(shared, plan, { full = false } = {}) {
    this.shared = shared; this.plan = plan; this.full = full;
    this.group = new THREE.Group(); this.group.name = 'aircraft';
    this.planes = [];
    this.velocity = new THREE.Vector3();
    this.time = 0;
  }

  async load() {
    const types = [...new Set(this.plan.map((p) => p.type))];
    const templates = {};
    await Promise.all(types.map(async (type) => {
      try {
        // The TBF-1C atlas wears the 1942 scheme (red-centred insignia, striped rudder, light blue-grey): the
        // Avengers of April 1945 were overall Glossy Sea Blue (tools/tbf_1945_livery.py)
        const manager = new THREE.LoadingManager();
        manager.setURLModifier((url) => url.replace(/tbf_1c_c\.jpg$/, 'tbf_1c_c_1945.jpg'));
        const gltf = await new GLTFLoader(manager).loadAsync(`assets/aircraft/${type}/aircraft.glb`);
        prepare(gltf.scene, this.shared, this.full);
        templates[type] = gltf.scene;
      } catch (e) { console.warn('aircraft failed', type, e); }
    }));
    for (const [k, p] of this.plan.entries()) {
      if (!templates[p.type]) continue;
      for (let w = 0; w <= (p.wingmen ?? 0); w++) {
        const node = templates[p.type].clone(true);
        node.matrixAutoUpdate = false;
        this.group.add(node);
        this.planes.push({ node, plan: p, wing: w, prop: node.getObjectByName('prop-pivot'), phase: k * 1.7 + w * .4,
          bearing: p.bearing * D2R, spin: Math.random() * 6 });
      }
    }
  }

  update(dt, ship, camera) {
    if (!this.planes.length) return;
    dt = Math.min(dt, .1); this.time += dt;
    const f = ship.root.position, up = new THREE.Vector3(), fwd = new THREE.Vector3(), inward = new THREE.Vector3(), left = new THREE.Vector3();
    const basis = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
    for (const a of this.planes) {
      const p = a.plan, R = p.radius, v = p.speed;
      if (p.straight) {
        // straight and level through the weather: the aircraft stays put and the sea and the clouds stream
        // past (main.js); the bumps grow with the wind
        const t = this.time, k = p.turb ?? .5, c = p.course ?? 0;
        const roll = k * (.03 * Math.sin(t * .63 + 1) + .012 * Math.sin(t * 2.1)), pitch = k * (.012 * Math.sin(t * .47) + .006 * Math.sin(t * 2.6));
        const yaw = c + k * .01 * Math.sin(t * .31);
        fwd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
        left.crossVectors(Y, fwd).normalize(); up.crossVectors(fwd, left);
        up.multiplyScalar(Math.cos(roll)).addScaledVector(left, Math.sin(roll)); left.crossVectors(up, fwd).normalize();
        const x = f.x + p.centre[0], z = f.z + p.centre[1], y = p.height + k * (2.5 * Math.sin(t * .37) + Math.sin(t * 1.7));
        basis.makeBasis(left, up, fwd).setPosition(x, y, z);
        a.node.matrix.copy(basis); a.node.matrixWorldNeedsUpdate = true;
        a.frame = { x, y, z, heading: Math.PI - c };
        this.velocity.set(Math.sin(c) * v, 0, -Math.cos(c) * v);
        if (a.prop) { a.spin += dt * 2 * Math.PI * 21.7; a.prop.rotation.z = a.spin; }
        continue;
      }
      // the section leader sets the bearing; the wingman flies his own copy of it, 45 m astern
      if (a.wing === 0) a.bearing -= p.turn * v / R * dt;
      else a.bearing = this.planes.find((b) => b.plan === p && b.wing === 0).bearing + p.turn * 45 / R;
      // a level, coordinated turn: bank tan(phi) = v^2 / (g R); small slow changes of height
      const bank = Math.atan(v * v / (G * R)), b = a.bearing;
      const cx = f.x + p.centre[0], cz = f.z + p.centre[1];
      const out = a.wing ? 30 : 0, r = R + out;
      let y = p.height + (a.wing ? 8 : 0) + 18 * Math.sin(this.time / 47 + a.phase) + 7 * Math.sin(this.time / 13 + a.phase * 2.3);
      const x = cx + Math.sin(b) * r, z = cz - Math.cos(b) * r;
      // as the ships and the sea: Earth curvature with standard refraction
      const dx = x - camera.position.x, dz = z - camera.position.z;
      y -= (dx * dx + dz * dz) / (2 * 7320000);
      // course = bearing - 90 deg x turn; north is -Z, east +X
      const course = b - p.turn * Math.PI / 2;
      fwd.set(Math.sin(course), 0, -Math.cos(course));
      inward.set(-Math.sin(b), 0, Math.cos(b));
      up.copy(Y).multiplyScalar(Math.cos(bank)).addScaledVector(inward, Math.sin(bank));
      // model axes: +Z nose, +Y up, +X the left wing
      left.crossVectors(up, fwd).normalize();
      basis.makeBasis(left, up, fwd).setPosition(x, y, z);
      a.node.matrix.copy(basis);
      a.node.matrixWorldNeedsUpdate = true;
      // the frame a following camera works in (heading = 180 deg - course, as the ships)
      a.frame = { x, y, z, heading: Math.PI - course };
      // ~1,300 rpm at the propeller (2,600 at the engine through the reduction gear)
      if (a.prop) { a.spin += dt * 2 * Math.PI * 21.7; a.prop.rotation.z = a.spin; }
    }
  }
}
