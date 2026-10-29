// The aircraft burnt in a carrier's hangars (battle-damage-data.js, interior.wrecks): the real model of the type
// (interior.aircraftModel, assets/aircraft/<type>) in place of the plain shapes of ship-interior.js, each burnt -
// paint gone, the alloy blackened and dull - some collapsed on their noses (broken), turned as the plan has them.
// Taihō on 19 June 1944: A6M5 fighters among the D4Y and B6N of her air group; one on the forward lift, which was
// jammed part way down by the 08:10 torpedo. Which aircraft stood where is not recorded: illustrative.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { compactIndexed, repairNormals } from './geometry-compact.js';

export async function placeHangarAircraft(ship) {
  // each wreck of its own type (a.model: Midway's Zeros, Vals and Kates), else the scene's one type (Taihō's A6M5)
  const spec = ship.interiorSpec, typeOf = (a) => a.model ?? spec?.aircraftModel;
  if (!spec?.wrecks?.length) return;
  const types = [...new Set(spec.wrecks.map(typeOf).filter(Boolean))];
  if (!types.length) return;
  // The burnt surface: one of the ship's own materials (lit as her plating is - the clouds' shade, the air between)
  // with a 1-pixel soot-black map in place of her paint. (An untextured material of its own came out white.)
  let base = null; ship.model.traverse((o) => { if (!base && o.isMesh && o.material?.map && !o.material.transparent && !o.material.alphaMap) base = o.material; });
  const soot = new T.DataTexture(new Uint8Array([46, 44, 41, 255]), 1, 1); soot.colorSpace = T.SRGBColorSpace; soot.needsUpdate = true;
  const charred = base ? base.clone() : new T.MeshStandardMaterial();
  charred.map = soot; charred.normalMap = null; charred.roughnessMap = null; charred.aoMap = null; charred.roughness = 1; charred.metalness = .1;
  charred.side = T.FrontSide; charred.userData = { ...charred.userData, mapFile: 'burnt-aircraft', skinMap: undefined };
  if (base) { charred.onBeforeCompile = base.onBeforeCompile; charred.customProgramCacheKey = base.customProgramCacheKey; }
  // Burnt, every part takes the one material: a model's ~50 parts are merged into one geometry (one per set of
  // vertex attributes), shared by all the aircraft of its type. Eight aircraft were otherwise ~420 draws, each drawn
  // again for the shadow map and the sea's reflection, for figures that sit in the dark of the hangar.
  const library = new Map();
  for (const type of types) {
    let gltf = null;
    try { gltf = await new GLTFLoader().loadAsync(`assets/aircraft/${type}/aircraft.glb`); } catch (e) { console.warn('hangar aircraft', type, e?.message ?? e); continue; }
    repairNormals(gltf.scene);
    const box = new T.Box3().setFromObject(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    const groups = new Map();
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (o.matrixWorld.determinant() < 0 && g.index) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } }
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      const key = Object.keys(g.attributes).sort().join(',') + '|' + !!g.index;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(g);
    });
    const parts = [...groups.values()].map((list) => mergeGeometries(list, false)).filter(Boolean);
    library.set(type, { floorOff: -box.min.y, parts, box, burnt: null });
  }
  // Burnt out (a.melt over a half: Midway's hangars burned for nine to eighteen hours): the alloy skin and the
  // fabric of the control surfaces went, what stays is the engine, the forward fuselage over the wing's centre
  // section and the stubs of the wings, sagged onto the deck (as burnt-out aircraft look in photographs of fire-gutted
  // carriers' decks; illustrative). The model is cut so: outer wings beyond a ragged line a fifth of the span out,
  // the tail aft of the fin's root and anything above the canopy's sill gone; and the finest detail (triangles under
  // ~2 cm², rivets and fittings no one sees in the hangar's dark: the D3A1 model has 324,000 triangles). One cut per
  // type, shared; it sits on what is left of its belly.
  const burntOf = (lib) => lib.burnt ??= (() => { const parts = lib.parts.map((g) => {
    const half = Math.max(-lib.box.min.x, lib.box.max.x), zt = lib.box.min.z * .55, sill = lib.box.min.y + (lib.box.max.y - lib.box.min.y) * .62;
    const pos = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : pos.count, kept = [], c = new T.Vector3(), p = new T.Vector3();
    const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
    for (let t = 0; t < n; t += 3) {
      const v = [t, t + 1, t + 2].map((k) => ix ? ix[k] : k); c.set(0, 0, 0);
      for (const i of v) c.add(p.fromBufferAttribute(pos, i)); c.multiplyScalar(1 / 3);
      A.fromBufferAttribute(pos, v[0]); B.fromBufferAttribute(pos, v[1]).sub(A); C.fromBufferAttribute(pos, v[2]).sub(A);
      if (B.cross(C).length() < 4e-4) continue;
      const ragged = .2 + .07 * Math.sin(c.z * 3.1) + .05 * Math.sin(c.z * 7.7 + 1.3);
      if (Math.abs(c.x) > half * ragged || c.z < zt + .6 * Math.sin(c.x * 4.1) || c.y > sill) continue;
      kept.push(...v);
    }
    return compactIndexed(g.index ? g : g.setIndex([...Array(pos.count).keys()]), kept);
  }); const box = new T.Box3(); for (const g of parts) box.union(g.boundingBox); return { parts, floorOff: -box.min.y }; })();
  for (const [i, a] of spec.wrecks.entries()) {
    const type = typeOf(a), lib = library.get(type); if (!lib) continue;
    const g = new T.Group();
    const form = (a.melt ?? 0) > .5 ? burntOf(lib) : { parts: lib.parts, floorOff: lib.floorOff - .55 };
    for (const geometry of form.parts) { const m = new T.Mesh(geometry, charred); m.castShadow = m.receiveShadow = true; g.add(m); }
    // its gear burnt through: it sits low on its belly; broken ones down on their noses. (melt: how far a long fire
    // brought it down - Midway's hangars burned for nine to eighteen hours, past the melting point of the alloy:
    // the airframe sagged onto the deck about the engine and the steel of the gear; illustrative)
    const k = 1 - .45 * (a.melt ?? 0);
    g.scale.y = k;
    g.position.set(a.at[0], a.at[1] + form.floorOff * k - .04, a.at[2]);
    g.rotation.set(a.broken ? .16 : .03, a.yaw ?? (i * 2.1) % (Math.PI * 2), a.broken ? (i % 2 ? .09 : -.07) : 0, 'YXZ');
    // on the jammed lift: tilted with its platform
    const L = spec.lift;
    if (L && L.platform != null && Math.abs(a.at[0] - L.x) < L.width / 2 && a.at[2] > L.z[0] && a.at[2] < L.z[1]) { g.rotation.x += L.tilt[0]; g.rotation.z += L.tilt[1]; g.position.y = L.platform + lib.floorOff - .5; }
    g.name = 'hangar-aircraft:' + type; g.userData.noMerge = true; ship.model.add(g);
  }
}
