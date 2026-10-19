// Hull damage seen on the bottom and not in the battle: Mearns 2001 (hmshood.org.uk, "Torpedo Damage") found
// shell plating missing beneath the main belt on both sides, "believed first damaged by British torpedoes and
// then enlarged by the bottom impact and subsequent ride down the mountainside"; the largest "abreast the bridge"
// on the starboard side (Thomas Schmid's 2003 reconstruction draws it as a long dark gash below the belt).
// Exact boundaries are unknown even to the authors: lengths and heights here are illustrative.
import * as T from 'three';
import { prepareCut, cutPlating } from './damage-geometry.js';

const GASHES = [
  { side: -1, z: 29, y: -4.4, length: 38, height: 2.6, label: 'starboard, abreast the bridge' },
  { side: 1, z: 2, y: -4.5, length: 24, height: 2.3, label: 'port, amidships' },
];

// the compartments behind the battle's holes lie in the dark of the flooded hull: no silt-white shelves
export function darkenInteriors(model, keep) {
  keep.swaps ??= [];
  model.traverse((o) => {
    if (!o.isMesh || !/recessed-compartments|torn-plate-thickness/.test(o.name)) return;
    keep.swaps.push([o, o.material]);
    o.material = [o.material].flat().map((m) => { const c = m.clone(); c.color?.multiplyScalar(.28); c.userData = { ...m.userData, wreckInterior: true }; return c; });
    if (o.material.length === 1) o.material = o.material[0];
  });
}

export function wreckHull(ship, keep) {
  const model = ship.model, root = new T.Group(); root.name = 'wreck-hull-damage';
  model.updateMatrixWorld(true);
  darkenInteriors(model, keep);
  const meshes = []; model.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && /^vehicle#aa_turret/.test(o.name) && o.parent?.name === 'HULL') meshes.push(o); });
  const ray = new T.Raycaster(), q = model.getWorldQuaternion(new T.Quaternion());
  const dark = new T.MeshStandardMaterial({ color: 0x15130f, roughness: 1, metalness: 0, side: T.DoubleSide });
  const steel = new T.MeshStandardMaterial({ color: 0x3e352c, roughness: .95, metalness: .1, side: T.DoubleSide });
  GASHES.forEach((g, i) => {
    // the plating there, found from outside
    const from = model.localToWorld(new T.Vector3(g.side * 30, g.y, g.z)), dir = new T.Vector3(-g.side, 0, 0).applyQuaternion(q);
    ray.set(from, dir); ray.far = 40;
    const hit = ray.intersectObjects(meshes, false)[0]; if (!hit) return;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const hole = { centre: hit.point.clone(), normal, r: new T.Vector3(g.height, g.length / 2, 3), removed: 0,
      site: { r: [g.height / 2, g.length / 2], depth: 2.6, kind: 'torpedo', label: g.label } };
    prepareCut(hole, 40 + i);
    const old = hit.object.geometry; cutPlating(hit.object, [hole]); if (keep.geometry.get(hit.object) !== old) old.dispose();
    // behind it, the flooded wing compartment: a dark inner bulkhead and the frames, within the opening's height
    // (the bilge curves in beneath the belt: nothing may stand outside the shell there)
    const local = model.worldToLocal(hit.point.clone()), x = local.x - g.side * .45;
    const back = new T.Mesh(new T.BoxGeometry(.1, g.height + .4, g.length + .6), dark); back.position.set(x - g.side * 2.6, g.y, g.z); root.add(back);
    for (const dy of [-1, 1]) { const shelf = new T.Mesh(new T.BoxGeometry(2.6, .08, g.length), steel); shelf.position.set(x - g.side * 1.3, g.y + dy * g.height * .46, g.z); root.add(shelf); }
    for (let z = g.z - g.length / 2 + 1.2; z < g.z + g.length / 2; z += 2.4) {
      const frame = new T.Mesh(new T.BoxGeometry(2.4, g.height * .9, .12), steel); frame.position.set(x - g.side * 1.35, g.y, z); root.add(frame);
    }
  });
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  model.add(root); keep.added.push(root);
  return root;
}
