// Levels of detail for the men (crew.js, survivors.js, crew-sinking.js).
//
// A man is a model of ~13 000 triangles. The final scenes have several hundred of them on deck and in the water,
// and each was drawn three times a frame (the view, the shadow map, the reflection): some 9 million triangles,
// most of them for figures a few pixels high. Here every man is drawn by the model that his size on the screen
// needs: the full one close up, a simplified one (about a quarter of the triangles) at a middle distance and a
// coarse one (about a twelfth) far off. The meshes the scene code builds and moves stay what they were - the
// source of each man's place, pose and visibility - but are never drawn themselves; each frame their instances
// are dealt out to three drawn copies. Men hidden (scaled to nothing: gone over the side, or still waiting in
// the swimmers' pool) are not drawn at all. The men are left out of the sea's reflection: in a rough sea a
// figure on deck does not show in it.
import * as THREE from 'three';

// Vertex clustering on a grid of `cell` metres, kept within each part of the body (the rig's limb index), so that
// an arm never fuses with the side of the chest or one leg with the other: the simplified figure walks, kneels
// and holds its binoculars as the full one does. Each cluster is represented by its member nearest the cluster's
// mean (its normal and texture coordinates kept, no averaging across texture seams).
export function simplifyCrew(geometry, cell) {
  const pos = geometry.attributes.position, rig = geometry.attributes.aRig, n = pos.count;
  const index = geometry.index ? geometry.index.array : Array.from({ length: n }, (_, i) => i);
  const key = new Map(), of = new Int32Array(n), sums = [];
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), part = rig ? rig.getX(i) : 0;
    const k = part + ':' + Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
    let c = key.get(k);
    if (c === undefined) { c = sums.length; key.set(k, c); sums.push([0, 0, 0, 0]); }
    of[i] = c; const s = sums[c]; s[0] += x; s[1] += y; s[2] += z; s[3]++;
  }
  const rep = new Int32Array(sums.length).fill(-1), best = new Float32Array(sums.length).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const c = of[i], s = sums[c], d = (pos.getX(i) - s[0] / s[3]) ** 2 + (pos.getY(i) - s[1] / s[3]) ** 2 + (pos.getZ(i) - s[2] / s[3]) ** 2;
    if (d < best[c]) { best[c] = d; rep[c] = i; }
  }
  const tris = [], seen = new Set();
  for (let t = 0; t < index.length; t += 3) {
    const a = of[index[t]], b = of[index[t + 1]], c = of[index[t + 2]];
    if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((p, q) => p - q).join(',') + (a < b ? '+' : '-');
    if (seen.has(k)) continue; seen.add(k); tris.push(a, b, c);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geometry.attributes)) {
    if (attr.isInstancedBufferAttribute) continue;
    const size = attr.itemSize, arr = new Float32Array(rep.length * size);
    for (let c = 0; c < rep.length; c++) for (let k = 0; k < size; k++) arr[c * size + k] = attr.array[rep[c] * size + k];
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.setIndex(rep.length > 65535 ? new THREE.Uint32BufferAttribute(tris, 1) : new THREE.Uint16BufferAttribute(tris, 1));
  out.computeBoundingSphere();
  return out;
}

// Projected height of a 1.75 m man (pixels) above which each level is used: the full model, the simplified one;
// below the second, the coarse one.
const FULL_PX = 110, MID_PX = 28;

class CrewLod {
  constructor() { this.sources = new Map(); this.scanAt = -1; }

  // the drawn copy of one level: the level's geometry with instance attributes of its own
  copy(src, geometry, level) {
    const g = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) if (!attr.isInstancedBufferAttribute) g.setAttribute(name, attr);
    if (geometry.index) g.setIndex(geometry.index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
    const inst = [];
    for (const [name, attr] of Object.entries(src.geometry.attributes)) if (attr.isInstancedBufferAttribute) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(attr.array.length), attr.itemSize); a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a); inst.push([attr, a]);
    }
    const m = new THREE.InstancedMesh(g, src.material, src.instanceMatrix.count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.name = src.name + ':lod' + level; m.frustumCulled = false; m.matrixAutoUpdate = false;
    m.castShadow = src.castShadow; m.receiveShadow = src.receiveShadow;
    m.customDepthMaterial = src.customDepthMaterial; m.customDistanceMaterial = src.customDistanceMaterial;
    m.renderOrder = src.renderOrder;
    m.layers.mask = src.userData.lodLayers & ~2;   // (layer 1: the reflection)
    m.userData.inst = inst;
    return m;
  }

  register(scene, src) {
    const lods = src.geometry.userData.crewLods;
    src.userData.lodLayers = src.layers.mask;
    src.layers.mask = 0;   // the source is never drawn: no pass (view, shadow, reflection) sees it
    const levels = [src.geometry, ...lods].map((g, i) => this.copy(src, g, i));
    for (const m of levels) scene.add(m);
    this.sources.set(src, { levels, scene });
  }

  // after the camera has moved, before anything is drawn
  update(scene, camera, viewHeight, time) {
    // new men's meshes (the scene loads them over a few seconds; the sinking makes more): looked for twice a second
    if (time - this.scanAt > .5) {
      this.scanAt = time;
      scene.traverse((o) => { if (o.isInstancedMesh && o.geometry.userData.crewLods && !this.sources.has(o)) this.register(scene, o); });
      for (const [src, s] of this.sources) if (!src.parent) { for (const m of s.levels) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } this.sources.delete(src); }
    }
    const P = camera.projectionMatrix.elements[5] * .5 * viewHeight * 1.75, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (const [src, { levels }] of this.sources) {
      let shown = src.visible; for (let p = src.parent; shown && p; p = p.parent) shown = p.visible;
      if (!shown || src.count === 0) { for (const m of levels) m.visible = false; continue; }
      src.updateWorldMatrix(true, false);
      const W = src.matrixWorld.elements, M = src.instanceMatrix.array, count = [0, 0, 0];
      for (const m of levels) m.matrix.copy(src.matrixWorld), m.matrixWorld.copy(src.matrixWorld);
      for (let i = 0; i < src.count; i++) {
        const o = i * 16;
        // scaled to nothing: hidden
        if (M[o] * M[o] + M[o + 1] * M[o + 1] + M[o + 2] * M[o + 2] < 1e-8) continue;
        const lx = M[o + 12], ly = M[o + 13], lz = M[o + 14];
        const x = W[0] * lx + W[4] * ly + W[8] * lz + W[12] - cx, y = W[1] * lx + W[5] * ly + W[9] * lz + W[13] - cy, z = W[2] * lx + W[6] * ly + W[10] * lz + W[14] - cz;
        const px = P / Math.max(.1, Math.sqrt(x * x + y * y + z * z)), level = px > FULL_PX ? 0 : px > MID_PX ? 1 : 2;
        const m = levels[Math.min(level, levels.length - 1)], j = count[levels.indexOf(m)]++;
        m.instanceMatrix.array.set(M.subarray(o, o + 16), j * 16);
        for (const [from, to] of m.userData.inst) { const k = from.itemSize; to.array.set(from.array.subarray(i * k, i * k + k), j * k); }
      }
      levels.forEach((m, l) => {
        m.count = count[l]; m.visible = count[l] > 0;
        if (!m.visible) return;
        m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, count[l] * 16); m.instanceMatrix.needsUpdate = true;
        for (const [from, to] of m.userData.inst) { to.clearUpdateRanges(); to.addUpdateRange(0, count[l] * from.itemSize); to.needsUpdate = true; }
      });
    }
  }
}
export const crewLod = new CrewLod();
