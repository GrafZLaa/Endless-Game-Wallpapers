// Trainable gun mounts: main and secondary turrets and the heavy AA twin mounts (machine guns and light AA
// stay as modelled). Each mount trains and each gun elevates at the rate of the real mounting, within its arc
// and elevation limits. Data: NavWeaps (after Campbell, "Naval Weapons of World War Two") —
//  Bismarck 38 cm SK C/34, Drh LC/34: -5.5/+30°, elevation 6°/s, training 5°/s, arcs ±145°, loading +2.5°;
//  Bismarck 15 cm SK C/28, Drh LC/34: -10/+40°, 8°/s, 9°/s, wing turrets fire over about 150° on their beam;
//  Yamato 46 cm Type 94: -5/+45°, 8°/s, 2°/s, ±150°, loading +3°;
//  Yamato 15.5 cm 3rd Year Type triple: -7/+55°, 10°/s, 5-6°/s, ±150°, loading +7°;
//  Yamato 12.7 cm Type 89 twin (A1): -7/+90°, 12°/s, 6-7°/s, amidships mounts ±70° about the beam;
//  Bismarck 10.5 cm SK C/33, forward Dop. L. C/31d: -8/+80°, 10°/s, 8°/s; aft Dop. L. C/37: -10/+80°, 12°/s,
//  8.5°/s (the model has one cradle for both guns of each mount).
// The training axes are the barbette rims in the hull (build-bismarck-parts.cjs, build-turrets.cjs).
// The big guns were individually sleeved and elevate one by one; the 12.7 cm pair shares a cradle.
// Bearings are relative to the bow, clockwise (starboard positive), in degrees. Model frame: +X port, +Z bow.
import * as THREE from 'three';
import { compactIndexed } from './geometry-compact.js';

export const GUN_DATA = {
  scharnhorst:{
    main:{label:'28,3 cm SK C/34',short:'28 см',train:7.2,elevRate:8,min:-8,max:40,load:2,arc:150,independent:true,names:['«Антон»','«Бруно»','«Цезарь»']},
    secondary:{label:'15 cm SK C/28',short:'15 см',train:8,elevRate:8,min:-10,max:40,load:3,sweep:150,independent:true},
    dp:{label:'10,5 cm SK C/33',short:'10,5 см',train:8,elevRate:10,min:-8,max:80,load:null,sweep:175,independent:false},
  },
  bismarck: {
    MT: { label: '38 cm SK C/34', short: '38 см', train: 5, elevRate: 6, min: -5.5, max: 30, load: 2.5, arc: 145, independent: true, names: ['«Антон»', '«Бруно»', '«Цезарь»', '«Дора»'] },
    AT: { label: '15 cm SK C/28', short: '15 см', train: 9, elevRate: 8, min: -10, max: 40, load: 3, sweep: 150, independent: true },
    C31: { label: '10,5 cm SK C/33 · Dop. L. C/31d', short: '10,5 см', train: 8, elevRate: 10, min: -8, max: 80, load: null, sweep: 175, independent: false },
    C37: { label: '10,5 cm SK C/33 · Dop. L. C/37', short: '10,5 см', train: 8.5, elevRate: 12, min: -10, max: 80, load: null, sweep: 175, independent: false },
  },
  // H-44 and A-150 (World of Warships rips, convert-hannover.py, convert-satsuma.py): each gun mount is one mesh, its
  // barrels joined to the gunhouse; Turrets.fromWows cuts the barrels out by shape when the ship loads (pattern: the
  // mount objects; guns: barrels per mount). The armament is the game's, not the studies' - said in the labels.
  // Training and elevation rates are estimates scaled from Bismarck's 38 cm and Yamato's 46 cm.
  hannover: {
    main: { label: '48,3 cm (модель WoWs; в проекте H-44 — 50,8 cm)', short: '48 см', train: 3, elevRate: 5, min: -5, max: 30, load: 2.5, arc: 145, independent: true, names: ['«Антон»', '«Бруно»', '«Цезарь»', '«Дора»'], pattern: /^ggm124_/, guns: 2 },
    dp: { label: '12,8 cm (модель WoWs; в проекте — 15 cm и 10,5 cm)', short: '12,8 см', train: 8, elevRate: 12, min: -8, max: 80, load: null, sweep: 175, independent: false, pattern: /^ggs123_/, guns: 2 },
  },
  satsuma: {
    main: { label: '51 cm/45 (модель WoWs: 4 башни; в проекте A-150 — 3 башни, 6 стволов)', short: '51 см', train: 2, elevRate: 7, min: -5, max: 45, load: 3, arc: 150, independent: true, names: ['№ 1', '№ 2', '№ 3', '№ 4'], pattern: /^jgm187_/, guns: 2 },
    secondary: { label: '20,3 cm (модель WoWs; в проекте не подтверждены)', short: '20 см', train: 6, elevRate: 10, min: -5, max: 55, load: 5, sweep: 150, independent: true, pattern: /^jgs198_/, guns: 2 },
    // (open mounts: the gunhouse-face cut finds no face, the breeches would stay behind - they train only)
    dp: { label: '10 cm/65 Тип 98', short: '10 см', train: 8, elevRate: 16, min: -10, max: 90, load: null, sweep: 175, independent: false, pattern: /^jgs(076|026)_/, guns: 2, elevate: false },
  },
  yamato: {
    main: { label: '46 см Тип 94', short: '46 см', train: 2, elevRate: 8, min: -5, max: 45, load: 3, arc: 150, independent: true, names: ['№ 1', '№ 2', '№ 3'] },
    secondary: { label: '15,5 см 3-го года', short: '15,5 см', train: 5.5, elevRate: 10, min: -7, max: 55, load: 7, arc: 150, independent: true, names: ['носовая', 'кормовая'] },
    dp: { label: '12,7 см Тип 89', short: '12,7 см', train: 6.5, elevRate: 12, min: -7, max: 90, load: null, beamArc: 70, independent: false },
  },
};

const D2R = Math.PI / 180;
const wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180;
const UP = new THREE.Vector3(0, 1, 0);

export class Turrets {
  constructor(ship) { this.ship = ship; this.mounts = []; this.directors = []; this.lastOrder = {}; }

  async load() {
    const s = this.ship, data = GUN_DATA[s.id];
    if (!data) return;
    s.model.updateMatrixWorld(true);
    if (s.id === 'bismarck') await this.fromNodes(data);
    else if (Object.values(data).some((d) => d.pattern)) this.fromWows(data);
    else {
      let spec = null;
      try { spec = await fetch(s.definition.base + 'turrets.json').then((r) => r.ok ? r.json() : null); } catch { spec = null; }
      if (spec) this.fromSpec(spec, data);
    }
    // human-readable names in the order they stand from bow to stern
    const counters = {};
    for (const m of [...this.mounts].sort((a, b) => b.pivot.z - a.pivot.z)) {
      const n = (counters[m.kind] = (counters[m.kind] ?? 0) + 1);
      const side = m.pivot.x > 1 ? 'лев.' : m.pivot.x < -1 ? 'пр.' : '';
      m.name = m.data.names?.[n - 1] ?? `${side ? side + ' ' : ''}№ ${n}`;
    }
  }

  // Bismarck: the GLB has turret and gun nodes (MTn / MTn_Gk / MTn_Gk_Bm, ATn ...), but their pivots were set at
  // the centre of the gunhouse's lowest vertices; the gun-port covers and the 10.5 cm mounts were joined into
  // HULL. bismarck_parts.json (build-bismarck-parts.cjs) gives the barbette axes and the HULL triangles to move.
  async fromNodes(data) {
    const model = this.ship.model, byName = new Map();
    model.traverse((o) => { if (/^(MT|AT)\d+(_G\d+(_B\d+)?)?$/.test(o.name)) byName.set(o.name, o); });
    let parts = null;
    try { parts = await fetch(this.ship.definition.base + 'bismarck_parts.json').then((r) => (r.ok ? r.json() : null)); } catch { parts = null; }
    const hull = model.getObjectByName('HULL'), hullMeshes = hull ? (hull.isMesh ? [hull] : hull.children.filter((c) => c.isMesh)) : [];
    const cut = new HullCutter(hullMeshes);
    for (const [name, node] of byName) {
      const m = /^(MT|AT)(\d+)$/.exec(name); if (!m) continue;
      const d = data[m[1]], guns = [], covers = [];
      for (let g = 1; byName.has(name + '_G' + g); g++) {
        const gun = byName.get(name + '_G' + g), barrels = [];
        for (let k = 1; byName.has(name + '_G' + g + '_B' + k); k++) barrels.push(byName.get(name + '_G' + g + '_B' + k));
        // the canvas cover of this gun port leaves the hull and rides with the gun
        for (const c of parts?.covers?.[gun.name] ?? []) for (const mesh of cut.take(c.tris, 'cover:' + gun.name)) {
          // a 38 cm cover stays laced to the face plate and stretches as its gun elevates; the 15 cm twin's rides on its cradle
          if (m[1] === 'MT') { node.attach(mesh); covers.push([mesh, g - 1]); } else gun.attach(mesh);
        }
        // a cradle carrying two barrels (the 15 cm twin): the barrels are the individually elevated guns
        if (barrels.length > 1 && d.independent) for (const k of barrels) guns.push({ node: k, cradle: gun });
        else guns.push({ node: gun });
      }
      // train about the barbette axis: a pivot group there carries the turret node
      let pivotNode = node;
      const axis = parts?.turrets?.[name]?.axis;
      if (axis) {
        pivotNode = new THREE.Group(); pivotNode.name = 'axis:' + name;
        pivotNode.position.set(axis[0], node.position.y, axis[1]);
        node.parent.add(pivotNode); pivotNode.updateMatrixWorld(true); pivotNode.attach(node);
      }
      const mount = this.addMount({ id: name, kind: m[1], data: d, node: pivotNode, guns });
      for (const [mesh, i] of covers) this.addBlastBag(mount, mesh, i);
      const bb = new THREE.Box3().setFromObject(node).applyMatrix4(new THREE.Matrix4().copy(model.matrixWorld).invert());
      mount.roof = { min: [bb.min.x, bb.min.z], max: [bb.max.x, bb.max.z], y: bb.max.y - 1.2 };
    }
    // 10.5 cm twin mounts out of HULL: the mount (base and shield) trains, the cradle with both barrels elevates
    for (const [i, sm] of (parts?.dp ?? []).entries()) {
      const d = data[sm.model]; if (!d) continue;
      const id = 'HT' + (i + 1), pivot = new THREE.Vector3(...sm.pivot);
      const node = new THREE.Group(); node.name = 'mount:' + id; node.position.copy(pivot); model.add(node); node.updateMatrixWorld(true);
      for (const mesh of cut.take(sm.base, 'base:' + id)) node.attach(mesh);
      const guns = sm.cradles.map((c, k) => {
        const g = new THREE.Group(); g.name = 'gun:' + id + ':' + k; g.position.copy(new THREE.Vector3(...c.trunnion).sub(pivot)); node.add(g); g.updateMatrixWorld(true);
        for (const mesh of cut.take(c.tris, 'cradle:' + id + ':' + k)) g.attach(mesh);
        return { node: g };
      });
      const mount = this.addMount({ id, kind: sm.model, data: d, node, guns, rest: sm.rest });
      mount.open = true;
    }
    // the fire-control directors (build-bismarck-parts.cjs), cut out of the hull mesh like the covers
    for (const dr of parts?.directors ?? []) {
      const node = new THREE.Group(); node.name = 'director:' + dr.object; node.position.set(...dr.pivot); model.add(node); node.updateMatrixWorld(true);
      for (const mesh of cut.take(dr.tris, 'director:' + dr.object)) node.attach(mesh);
      this.addDirector(node, dr.group);
    }
    if(this.ship.battleDamage&&parts?.aircraft){for(const mesh of cut.take(parts.aircraft,'final-aircraft-removed'))mesh.removeFromParent();}
    cut.commit();
  }

  // A director trains to the bearing last ordered to its guns (main, secondary or heavy AA), all round, at
  // ~10 deg/s; at rest it looks along the ship: the forward ones ahead, those well abaft midships astern.
  addDirector(node, group) {
    node.updateMatrixWorld(true);
    const p = node.getWorldPosition(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().copy(this.ship.model.matrixWorld).invert());
    const s = this.ship, abaft = p.z < (s.zMin + s.zMax) / 2 - 15;   // the after directors look astern at rest
    this.directors.push({ node, group, base: node.quaternion.clone(), rest: abaft ? 180 : 0, rel: 0, pivot: p,
      rate:s.id==='bismarck'&&group==='main'?3:10 });
  }
  groupOf(m) { return m.kind === 'main' || m.kind === 'MT' ? 'main' : m.kind === 'secondary' || m.kind === 'AT' ? 'secondary' : 'aa'; }

  // Yamato: meshes exported in ship coordinates; build pivot groups from turrets.json (build-turrets.cjs)
  // The World of Warships rips (H-44, A-150): a mount is one object, gunhouse and barrels in one mesh. Its barrels
  // are cut out by shape: in the mount's own frame (along its barrels), the gunhouse is the broad part and its face
  // is where the section narrows below half the gunhouse's width; what lies ahead of the face is barrels (with
  // their blast bags), split among the guns by the widest gaps across. Each gun elevates about a trunnion a little
  // behind the face at the height of its barrel; the mount trains about the centre of its gunhouse at its base.
  // Fittings standing on a gunhouse (ladders, hatches) ride with it.
  fromWows(data) {
    const model = this.ship.model; model.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
    const named = []; model.traverse((o) => { if (o.name && o !== model) named.push(o); });
    const names = new Set(named.map((o) => o.name));
    const meshesOf = (o) => { const out = []; o.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) out.push(m); }); return out; };
    const hullObj = /^[gj]s[ab]\d+_/;
    // every other object's box, for the riders
    const boxes = named.filter((o) => o.isMesh && !hullObj.test(o.name)).map((o) => ({ o, b: new THREE.Box3().setFromObject(o).applyMatrix4(inv) }));
    const taken = new Set();
    for (const [kind, d] of Object.entries(data)) {
      if (!d.pattern) continue;
      // one mount per object (GLTFLoader names a node's repeated primitives name_1, name_2)
      const groups = new Map();
      for (const o of named) {
        if (!d.pattern.test(o.name)) continue;
        const base = /_\d+$/.test(o.name) && names.has(o.name.replace(/_\d+$/, '')) && d.pattern.test(o.name.replace(/_\d+$/, '')) ? o.name.replace(/_\d+$/, '') : o.name;
        const list = groups.get(base) ?? []; for (const m of meshesOf(o)) if (!list.includes(m)) list.push(m); groups.set(base, list);
      }
      for (const [id, meshes] of groups) {
        if (!meshes.length || meshes.some((m) => taken.has(m))) continue;
        // the triangles in model coordinates
        // (and the islands they make, vertices welded by position: in these meshes each barrel, ring and the base
        // disc of the mount is an island of its own)
        const tris = [], islands = [], v = new THREE.Vector3();
        for (const [mi, m] of meshes.entries()) {
          const W = inv.clone().multiply(m.matrixWorld), pos = m.geometry.attributes.position, idx = m.geometry.index, n = idx ? idx.count : pos.count;
          const weld = new Map(), parent = [], tv = [];
          const vid = (vi) => { const k = Math.round(pos.getX(vi) * 1e3) + ',' + Math.round(pos.getY(vi) * 1e3) + ',' + Math.round(pos.getZ(vi) * 1e3); let r = weld.get(k); if (r === undefined) { r = parent.length; parent.push(r); weld.set(k, r); } return r; };
          const find = (q) => { while (parent[q] !== q) { parent[q] = parent[parent[q]]; q = parent[q]; } return q; };
          for (let t = 0; t < n; t += 3) {
            const v0 = vid(idx ? idx.getX(t) : t), v1 = vid(idx ? idx.getX(t + 1) : t + 1), v2 = vid(idx ? idx.getX(t + 2) : t + 2);
            tv.push(v0); parent[find(v1)] = find(v0); parent[find(v2)] = find(v0);
          }
          const byRoot = new Map();
          for (let t = 0; t < n; t += 3) {
            const c = new THREE.Vector3(), r = find(tv[t / 3]);
            let isl = byRoot.get(r); if (!isl) { isl = { tris: [], pts: [] }; byRoot.set(r, isl); islands.push(isl); }
            for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(W); c.add(v); isl.pts.push(v.clone()); }
            const q = { mi, t: t / 3, c: c.multiplyScalar(1 / 3), isl }; tris.push(q); isl.tris.push(q);
          }
        }
        if (tris.length < 12) continue;
        for (const isl of islands) isl.box = new THREE.Box3().setFromPoints(isl.pts);
        // the mount's base disc, flat and round, under the gunhouse: its middle is the training axis (the barbette;
        // convert-hannover.py's circularBases give the same places)
        const disc = islands.filter((i) => { const z = i.box.getSize(new THREE.Vector3()); return z.y < .3 && z.x > 2 && Math.abs(z.x - z.z) < .05 * z.x; })
          .sort((i1, i2) => i2.box.max.x - i2.box.min.x - (i1.box.max.x - i1.box.min.x))[0];
        // the barrels' direction: from the middle of the mount (the median of its triangles, which crowd in the
        // gunhouse) to the farthest of them, the muzzles; a centreline mount's snapped to the ship's axis
        const med = (f) => { const l = tris.map(f).sort((p1, p2) => p1 - p2); return l[Math.floor(l.length / 2)]; };
        const dc = disc?.box.getCenter(new THREE.Vector3());
        const mx = dc ? dc.x : med((q) => q.c.x), mz = dc ? dc.z : med((q) => q.c.z), box = new THREE.Box3(); for (const q of tris) box.expandByPoint(q.c);
        // (the far end of the farthest-reaching long thin island, a barrel: the back of a gunhouse can reach further
        // than its muzzles, as on A-150's 20 cm mounts; the farthest triangle when there is no such island)
        let tip = null, reach = -1;
        for (const i of islands) {
          const z = i.box.getSize(new THREE.Vector3());
          if (Math.max(z.x, z.z) < 2.5 || Math.min(z.x, z.z) > 1.2 || z.y > 1.2) continue;
          for (const p of i.pts) { const r = Math.hypot(p.x - mx, p.z - mz); if (r > reach) { reach = r; tip = p; } }
        }
        tip ??= tris.reduce((b, q) => (Math.hypot(q.c.x - mx, q.c.z - mz) > Math.hypot(b.c.x - mx, b.c.z - mz) ? q : b)).c;
        let da = Math.atan2(tip.x - mx, tip.z - mz);
        if (Math.abs(mx) < 1.5 || Math.abs(Math.sin(da)) < .17) da = Math.cos(da) > 0 ? 0 : Math.PI;
        const dx = Math.sin(da), dz = Math.cos(da);
        // along the barrels and across them; the section's width along the mount, every 0.25 m
        const a = (q) => (q.c.x - mx) * dx + (q.c.z - mz) * dz, across = (q) => (q.c.x - mx) * dz - (q.c.z - mz) * dx, bins = new Map();
        for (const q of tris) { const k = Math.floor(a(q) / .25), r = bins.get(k) ?? [1e9, -1e9], w = across(q); r[0] = Math.min(r[0], w); r[1] = Math.max(r[1], w); bins.set(k, r); }
        const width = Math.max(...[...bins.values()].map((r) => r[1] - r[0]));
        let face = -1e9;
        for (const [k, r] of bins) if (r[1] - r[0] >= .5 * width) face = Math.max(face, (k + 1) * .25);
        // each island along and across the barrels, and its height
        for (const isl of islands) {
          const r = { a: [1e9, -1e9], w: [1e9, -1e9], h: isl.box.max.y - isl.box.min.y };
          for (const p of isl.pts) { const pa = (p.x - mx) * dx + (p.z - mz) * dz, pw = (p.x - mx) * dz - (p.z - mz) * dx; r.a[0] = Math.min(r.a[0], pa); r.a[1] = Math.max(r.a[1], pa); r.w[0] = Math.min(r.w[0], pw); r.w[1] = Math.max(r.w[1], pw); }
          isl.span = r;
        }
        // the face: the front of the gunhouse, its bulkiest island (the section-width estimate above when none)
        const bulk = (i) => { const z = i.box.getSize(new THREE.Vector3()); return z.x * z.y * z.z; };
        const body = islands.filter((i) => i !== disc).sort((i1, i2) => bulk(i2) - bulk(i1))[0];
        if (body && body.span.a[1] - body.span.a[0] > 2) face = body.span.a[1];
        // the barrels: long thin islands reaching out of the face, and what lies wholly in front of it (muzzle
        // rings); the gunhouse keeps its face, its gun ports and all else of its own
        const thin = (i) => Math.max(i.span.w[1] - i.span.w[0], i.span.h) < .35 * width && i.span.a[1] - i.span.a[0] > 1;
        const out = d.elevate === false ? [] : islands.filter((i) => i !== body && i !== disc && ((i.span.a[1] > face + .5 && thin(i)) || i.span.a[0] > face - .05));
        // one gun to each run of islands across, split where they part (at the widest gaps, if the runs and the
        // guns do not match)
        const mid = (i) => (i.span.w[0] + i.span.w[1]) / 2, runs = [];
        for (const i of [...out].sort((i1, i2) => mid(i1) - mid(i2))) { const r = runs[runs.length - 1]; if (r && mid(i) - r.hi < .35) { r.list.push(i); r.hi = Math.max(r.hi, mid(i)); } else runs.push({ list: [i], lo: mid(i), hi: mid(i) }); }
        while (runs.length > (d.guns ?? 1)) { let k = 1; for (let j = 2; j < runs.length; j++) if (runs[j].lo - runs[j - 1].hi < runs[k].lo - runs[k - 1].hi) k = j; runs[k - 1].list.push(...runs[k].list); runs[k - 1].hi = runs[k].hi; runs.splice(k, 1); }
        const sets = runs.map((r) => r.list.flatMap((i) => i.tris)), barrels = new Set(sets.flat());
        if (d.elevate !== false && barrels.size < 6) continue;
        // the training axis: the base disc's middle; without one, the gunhouse's middle at its base
        const house = new THREE.Box3(); for (const q of tris) if (!barrels.has(q) && a(q) <= face + .05) house.expandByPoint(q.c);
        const hc = dc ?? house.getCenter(new THREE.Vector3());
        const pivot = new THREE.Vector3(Math.abs(hc.x) < (dc ? .05 : 1.5) ? 0 : hc.x, box.min.y, hc.z);
        const node = new THREE.Group(); node.name = 'mount:' + id; node.position.copy(pivot); model.add(node); node.updateMatrixWorld(true);
        // the barrels out of the meshes, a gun at a time; the rest of the mesh is the gunhouse
        const cutOut = (m, list, name) => {
          const g = m.geometry, idx = g.index, pos = g.attributes.position, map = new Map(), out = [];
          for (const t of list) for (let k = 0; k < 3; k++) { const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k; if (!map.has(vi)) map.set(vi, map.size); out.push(map.get(vi)); }
          const geo = new THREE.BufferGeometry();
          for (const [key, attr] of Object.entries(g.attributes)) {
            const sz = attr.itemSize, arr = new attr.array.constructor(map.size * sz);
            for (const [vi, i] of map) for (let c = 0; c < sz; c++) arr[i * sz + c] = attr.array[vi * sz + c];
            geo.setAttribute(key, new THREE.BufferAttribute(arr, sz, attr.normalized));
          }
          geo.setIndex(out); geo.computeBoundingSphere(); geo.computeBoundingBox();
          const mesh = new THREE.Mesh(geo, m.material); mesh.name = name; mesh.castShadow = m.castShadow; mesh.receiveShadow = m.receiveShadow;
          m.parent.add(mesh); mesh.position.copy(m.position); mesh.quaternion.copy(m.quaternion); mesh.scale.copy(m.scale); mesh.updateMatrixWorld(true);
          return mesh;
        };
        const guns = sets.map((set, gi) => {
          // the barrel's own axis: the middle of its innermost island, across and in height
          const root = runs[gi].list.reduce((b, i) => (i.span.a[0] < b.span.a[0] ? i : b));
          const y = (root.box.min.y + root.box.max.y) / 2, w = (root.span.w[0] + root.span.w[1]) / 2;
          // (just behind the face: these barrels are modelled from the face outwards, and one turning further
          // back would lift its inner end clear of the gun port)
          const trunnion = new THREE.Vector3(mx + dx * (face - .4) + dz * w, y, mz + dz * (face - .4) - dx * w);
          const g = new THREE.Group(); g.name = `gun:${id}:${gi}`; g.position.copy(trunnion).sub(pivot); node.add(g); g.updateMatrixWorld(true);
          for (const [mi, m] of meshes.entries()) {
            const list = set.filter((q) => q.mi === mi).map((q) => q.t);
            if (list.length) g.attach(cutOut(m, list, `barrel:${id}:${gi}`));
          }
          return { node: g };
        });
        // the gunhouses: the meshes without their barrels
        for (const [mi, m] of meshes.entries()) {
          const gone = new Set([...barrels].filter((q) => q.mi === mi).map((q) => q.t)), g = m.geometry, idx = g.index;
          if (!gone.size) { node.attach(m); taken.add(m); continue; }
          const n = (idx ? idx.count : g.attributes.position.count) / 3, keep = [];
          for (let t = 0; t < n; t++) if (!gone.has(t)) keep.push(t);
          const rest = cutOut(m, keep, m.name); m.removeFromParent(); node.attach(rest); taken.add(m);
        }
        // fittings standing on the gunhouse
        for (const { o, b } of boxes) {
          if (taken.has(o) || d.pattern.test(o.name) || !o.parent || o.parent.name?.startsWith('mount:')) continue;
          const c = b.getCenter(new THREE.Vector3());
          if (c.x > house.min.x + .3 && c.x < house.max.x - .3 && c.z > house.min.z + .3 && c.z < house.max.z - .3 && b.min.y > pivot.y + .3 && b.min.y < house.max.y + .5) { node.attach(o); taken.add(o); }
        }
        // rest: the bearing of the barrels as modelled (deg clockwise from the bow; +X is port)
        this.addMount({ id, kind, data: d, node, guns, rest: Math.round(-da / D2R) });
      }
    }
  }

  fromSpec(spec, data) {
    const model = this.ship.model, all = [];
    model.traverse((o) => { if (o.name) all.push(o); });
    // GLTFLoader appends _1, _2 to repeated node names
    const find = (name) => all.filter((o) => o.name === name || (o.name.startsWith(name + '_') && /^\d+$/.test(o.name.slice(name.length + 1))));
    const group = (parent, at, name) => {
      const g = new THREE.Group(); g.name = name; g.position.copy(at);
      parent.add(g); g.updateMatrixWorld(true); return g;
    };
    for (const sm of spec.mounts) {
      const d = data[sm.kind]; if (!d) continue;
      const pivot = new THREE.Vector3(...sm.pivot);
      const node = group(model, pivot, `mount:${sm.id}`);
      for (const n of [...sm.turret, ...(sm.riders ?? [])]) for (const o of find(n)) node.attach(o);
      // The source combines the three gun-port covers with the armour. Take complete connected components,
      // preserving their original material and UVs, so each membrane can follow its own barrel.
      const extracted=[];
      for(const source of new Set((sm.maskExtractions??[]).map(e=>e.source))){
        const o=find(source)[0];if(!o)throw Error('Missing gunhouse cover source '+source);
        const original=o.geometry,p=original.attributes.position,ix=original.index,N=ix?.count??p.count,taken=new Set();
        for(const e of sm.maskExtractions.filter(e=>e.source===source)){
          const ids=e.triangles.flatMap(t=>{taken.add(t);return [0,1,2].map(k=>ix?ix.getX(t*3+k):t*3+k);});
          const cover=o.clone(false);cover.geometry=compactIndexed(original,ids);cover.name='gun-cover:'+sm.id+':'+e.gun;
          node.add(cover);extracted.push({cover,gun:e.gun});
        }
        const ids=[];for(let t=0;t<N/3;t++)if(!taken.has(t))for(let k=0;k<3;k++)ids.push(ix?ix.getX(t*3+k):t*3+k);
        o.geometry=compactIndexed(original,ids);
      }
      // the blast bags (gun masks) ride with their gun
      const guns = sm.guns.map((sg, i) => {
        const g = group(node, new THREE.Vector3(...sg.trunnion).sub(pivot), `gun:${sm.id}:${i}`);
        for (const n of [...(sg.cradles??[sg.cradle]), ...sg.barrels, ...(sm.kind==='dp'?sg.masks:[])]) for (const o of find(n)) {
          if(sg.sourceSlice&&(sg.cradles??[sg.cradle]).includes(n)){
            const {axis,level,side}=sg.sourceSlice,a=o.geometry.attributes.position,ix=o.geometry.index,ids=[],N=ix?.count??a.count;
            const coord=i=>axis==='x'?a.getX(i):axis==='y'?a.getY(i):a.getZ(i);
            for(let t=0;t<N;t+=3){const tri=[0,1,2].map(k=>ix?ix.getX(t+k):t+k),d=tri.map(i=>(coord(i)-level)*side);
              if(d.some(v=>v>1e-5)&&d.some(v=>v< -1e-5))throw Error('Cradle split crossed connected steel '+n);
              if(d.reduce((s,v)=>s+v,0)>0)ids.push(...tri);
            }
            const half=o.clone(false);half.geometry=compactIndexed(o.geometry,ids);half.visible=true;half.name=n+':half:'+i;
            node.add(half);g.attach(half);o.visible=false;
          }else g.attach(o);
        }
        return { node: g };
      });
      const mount = this.addMount({ id: sm.id, kind: sm.kind, data: d, node, guns, rest: sm.rest });
      for(const {cover,gun} of extracted)this.addBlastBag(mount,cover,gun,{longitudinal:true});
      if(sm.kind==='secondary')for(const n of new Set(sm.guns.flatMap(g=>g.masks)))for(const o of find(n)){
        node.attach(o);this.addBlastBag(mount,o);
      }
      if(sm.kind==='main')sm.guns.forEach((sg,i)=>{for(const n of sg.masks)for(const o of find(n)){node.attach(o);this.addBlastBag(mount,o,i);}});
      // the canvas blast bags over the three ports, one mesh for the three (Scharnhorst's ex_decor): they train
      // with the gunhouse and each part follows its own gun (left on the hull they stayed fore and aft)
      for(const n of sm.bags??[])for(const o of find(n)){node.attach(o);this.addBlastBag(mount,o);}
      sm.guns.forEach((sg,i)=>{if(sg.initialElevation){const g=mount.guns[i];g.base.multiply(new THREE.Quaternion().setFromAxisAngle(g.axis,-sg.initialElevation*D2R));}});
      if (sm.roof) mount.roof = sm.roof;
      mount.open = sm.kind === 'dp' && !sm.guns.some((g) => g.masks.length);
    }
    // the directors: main battery (15 m rangefinder atop the tower, 01; aft director, 25) and the Type 94
    // high-angle directors of the 12.7 cm guns (13, 14 and 21, 22); the small Type 95 25 mm directors stay
    const scharnhorst=this.ship.id==='scharnhorst';
    const DIRECTORS = scharnhorst
      ? { '01':'main','02':'main','03':'aa','04':'aa','05':'aa','06':'aa','07':'secondary','08':'secondary' }
      : { '01': 'main', '25': 'main', '13': 'aa', '14': 'aa', '21': 'aa', '22': 'aa' };
    // what rides on a director: the Type 21 radar's two mattress antennas sit on the arms of the 15 m
    // rangefinder (1944-45) and train with it; the Type 22 horns on the tower sides and the Type 13 ladders on
    // the mainmast are fixed
    const RIDERS = scharnhorst
      ? { '01':/antenna_target_location_01_\d+/,'02':/antenna_target_location_02_\d+/ }
      : { '01': /antenna_target_location_05_\d+/ };
    model.updateMatrixWorld(true);
    for (const [nn, group] of Object.entries(DIRECTORS)) {
      const meshes = all.filter((o) => o.isMesh && new RegExp(`fire_director_${nn}_\\d+`).test(o.name));
      if (!meshes.length) continue;
      const box = new THREE.Box3(); for (const o of meshes) box.expandByObject(o);
      const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), lo = box.min.clone().applyMatrix4(inv), hi = box.max.clone().applyMatrix4(inv);
      const node = new THREE.Group(); node.name = 'director:' + nn; node.position.set((lo.x + hi.x) / 2, Math.min(lo.y, hi.y), (lo.z + hi.z) / 2); model.add(node); node.updateMatrixWorld(true);
      for (const o of meshes) node.attach(o);
      if (RIDERS[nn]) for (const o of all.filter((o) => o.isMesh && RIDERS[nn].test(o.name))) node.attach(o);
      this.addDirector(node, group);
    }
  }

  // Canvas gun-port covers. The 15.5 cm export combines three covers in one mesh; the 46 cm and 38 cm covers
  // are one per gun (only). Each cover is laced round its sleeve in front of the face plate and fixed to the
  // plate (and roof) behind: ahead of the plate it turns with its gun, on the plate it stretches, behind it stays.
  // The plate is found in the gunhouse geometry along each gun's axis.
  addBlastBag(m,mesh,only=null,attachment=null){
    const g=mesh.geometry=mesh.geometry.clone(),a=g.attributes.position,frame=mesh.parent;
    mesh.userData.flexibleBlastBag=true;mesh.updateMatrix();frame.updateMatrixWorld(true);
    const rest=new Float32Array(a.count*3),gunIndex=new Uint8Array(a.count),weight=new Float32Array(a.count),p=new THREE.Vector3(),q=new THREE.Vector3();
    for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(mesh.matrix);p.toArray(rest,i*3);}
    for(const gun of m.guns)gun.node.updateMatrix();
    const pos=m.guns.map(gun=>gun.node.position);
    for(let i=0;i<a.count;i++){
      if(only!==null){gunIndex[i]=only;continue;}
      p.fromArray(rest,i*3);let nearest=0,d=Infinity;
      pos.forEach((gp,j)=>{const v=Math.abs(p.x-gp.x);if(v<d){d=v;nearest=j;}});gunIndex[i]=nearest;
    }
    // each gun's horizontal axis (towards its part of the cover) and the face plate's distance ahead of the trunnion
    const along=m.guns.map((gun,j)=>{const c=new THREE.Vector3();let n=0;for(let i=0;i<a.count;i++)if(gunIndex[i]===j){c.add(p.fromArray(rest,i*3));n++;}
      return n?c.multiplyScalar(1/n).sub(pos[j]).setY(0).normalize():new THREE.Vector3(-Math.sin(m.rest*D2R),0,Math.cos(m.rest*D2R));});
    const inGun=o=>{for(let x=o;x&&x!==frame;x=x.parent)if(m.guns.some(gun=>gun.node===x||gun.cradle===x))return true;return false;};
    const face=m.guns.map(()=>-Infinity),inv=frame.matrixWorld.clone().invert();
    frame.traverse(o=>{
      if(!o.isMesh||o.userData.flexibleBlastBag||inGun(o))return;
      const W=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),v=o.geometry.attributes.position;
      for(let i=0;i<v.count;i++){p.fromBufferAttribute(v,i).applyMatrix4(W);
        m.guns.forEach((gun,j)=>{q.copy(p).sub(pos[j]);const s=q.dot(along[j]);if(Math.abs(q.y)<.4&&q.addScaledVector(along[j],-s).setY(0).length()<.8&&s<6)face[j]=Math.max(face[j],s);});}
    });
    // Outline of each gun (sleeve and barrel) about its own axis from the plate forward, 10 cm steps: the canvas
    // is drawn over it and may never cut into it, whatever the elevation.
    const BIN=.1,outline=m.guns.map((gun,j)=>{
      const f=Number.isFinite(face[j])?face[j]:.45,from=f-.3,r=new Float32Array(80);
      const own=o=>{for(let x=o;x&&x!==frame;x=x.parent)if(x===gun.node||x===gun.cradle)return true;return false;};
      frame.traverse(o=>{
        if(!o.isMesh||o.userData.flexibleBlastBag||!own(o))return;
        const W=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),v=o.geometry.attributes.position;
        for(let i=0;i<v.count;i++){q.fromBufferAttribute(v,i).applyMatrix4(W).sub(pos[j]);const s=q.dot(along[j]),b=Math.floor((s-from)/BIN);
          if(b>=0&&b<r.length)r[b]=Math.max(r[b],q.addScaledVector(along[j],-s).length());}
      });
      // never wider than the cover itself is there at rest: a wide cradle inside it must not balloon it
      const own2=new Float32Array(r.length);
      for(let i=0;i<a.count;i++)if(gunIndex[i]===j){q.fromArray(rest,i*3).sub(pos[j]);const s=q.dot(along[j]),b=Math.floor((s-from)/BIN);if(b>=0&&b<r.length)own2[b]=Math.max(own2[b],q.addScaledVector(along[j],-s).length());}
      // A barrel or sleeve is a cylinder with vertices only at its ends and rings, and the cover is a coarse
      // mesh: fill the empty sections between measured ones, and carry the last one on along the barrel.
      const fill=(x,ahead)=>{let last=-1;for(let b=0;b<x.length;b++){if(x[b]<=0)continue;if(last>=0)for(let k=last+1;k<b;k++)x[k]=x[last]+(x[b]-x[last])*(k-last)/(b-last);last=b;}if(ahead&&last>=0)for(let k=last+1;k<x.length;k++)x[k]=x[last];};
      fill(r,true);fill(own2,false);
      for(let b=0;b<r.length;b++)if(own2[b]>0)r[b]=Math.min(r[b],own2[b]*.92);
      return {from,r};
    });
    // The face plate round each port, as a plane fitted to the gunhouse triangles facing forward there.
    const plane=m.guns.map((gun,j)=>{
      const f=Number.isFinite(face[j])?face[j]:.45,nrm=new THREE.Vector3(),cen=new THREE.Vector3(),A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),e=new THREE.Vector3();let wsum=0;
      frame.traverse(o=>{
        if(!o.isMesh||o.userData.flexibleBlastBag||inGun(o))return;
        const W=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld),v=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:v.count;
        for(let t=0;t<n;t+=3){
          A.fromBufferAttribute(v,ix?ix.getX(t):t).applyMatrix4(W);B.fromBufferAttribute(v,ix?ix.getX(t+1):t+1).applyMatrix4(W);C.fromBufferAttribute(v,ix?ix.getX(t+2):t+2).applyMatrix4(W);
          q.copy(A).add(B).add(C).multiplyScalar(1/3);e.copy(q).sub(pos[j]);const s=e.dot(along[j]);
          if(s<f-1.2||s>f+1.2||Math.abs(e.y)>1.6||e.addScaledVector(along[j],-s).setY(0).length()>1.4)continue;
          p.subVectors(B,A).cross(e.subVectors(C,A));const area=p.length();if(area<1e-6)continue;p.multiplyScalar(1/area);
          if(p.dot(along[j])<0)p.negate();if(p.dot(along[j])<.35)continue;
          nrm.addScaledVector(p,area);cen.addScaledVector(q,area);wsum+=area;
        }
      });
      return wsum>0?{p0:cen.multiplyScalar(1/wsum),n:nrm.normalize()}:{p0:pos[j].clone().addScaledVector(along[j],f),n:along[j].clone()};
    });
    // height of each gun's part of the cover about its axis, to tell its upper from its lower edge
    const span=m.guns.map(()=>1e-3);
    for(let i=0;i<a.count;i++)span[gunIndex[i]]=Math.max(span[gunIndex[i]],Math.abs(rest[i*3+1]-pos[gunIndex[i]].y));
    const S=THREE.MathUtils.smoothstep,front=new Float32Array(a.count);
    for(let i=0;i<a.count;i++){
      const j=gunIndex[i],f=Number.isFinite(face[j])?face[j]:.45;q.fromArray(rest,i*3);
      const pl=plane[j],dp=p.copy(q).sub(pl.p0).dot(pl.n);front[i]=dp;
      const rel=q.sub(pos[j]),ahead=rel.dot(along[j]),radial=rel.addScaledVector(along[j],-ahead).length();
      const near=S(ahead,f-.25,f+.35);
      // The cover is a membrane between two fastenings: laced round the port on the plate, clamped round the
      // sleeve. Each point follows the gun by how much nearer it is to the sleeve than to the plate. On the
      // plate its lower edge keeps to the bottom of the slot while its upper edge rides up with the sleeve
      // (46 cm and 38 cm trunnions lie ~2-2.3 m behind the plate, the sleeve climbs ~1.5 m up the slot).
      const o=outline[j],b=Math.floor((ahead-o.from)/BIN),rg=b>=0&&b<o.r.length?o.r[b]:0;
      const dGun=rg>0?Math.max(0,radial-rg):3,dPlate=Math.max(0,dp),v=(rest[i*3+1]-pos[j].y)/span[j];
      const rim=S(v,-.6,.8),t=dp<0?0:dPlate/(dPlate+dGun+.02);
      const membrane=dp<0?rim*S(dp,-.6,0):rim+(1-rim)*t;
      const deep=THREE.MathUtils.clamp((f-.45)/1.5,0,1);
      weight[i]=THREE.MathUtils.lerp(near,membrane,deep);
    }
    if(attachment?.longitudinal){
      // This export's three covers run from a seam behind the trunnion to a cuff ahead of it.
      // The generic face-plate fit can mistake the gun-port lip for their front seam and pin the whole cloth.
      let lo=Infinity,hi=-Infinity;const j=only;
      for(let i=0;i<a.count;i++){const s=q.fromArray(rest,i*3).sub(pos[j]).dot(along[j]);lo=Math.min(lo,s);hi=Math.max(hi,s);}
      for(let i=0;i<a.count;i++)weight[i]=S(q.fromArray(rest,i*3).sub(pos[j]).dot(along[j]),lo+.08,hi-.08);
    }
    // The cover is a coarse mesh: neighbouring points with very different weights would tear it into points.
    // The weights are smoothed over the cloth (points at one position count as one), as cloth would spread it.
    let cloth=null;
    {
      const key=i=>`${Math.round(rest[i*3]*200)},${Math.round(rest[i*3+1]*200)},${Math.round(rest[i*3+2]*200)}`,id=new Map(),node=new Int32Array(a.count);
      for(let i=0;i<a.count;i++){const k=key(i);if(!id.has(k))id.set(k,id.size);node[i]=id.get(k);}
      const n=id.size,nb=Array.from({length:n},()=>new Set()),ix=g.index,tri=ix?ix.count:a.count,vx=t=>ix?ix.getX(t):t;
      for(let t=0;t<tri;t+=3){const A=node[vx(t)],B=node[vx(t+1)],C=node[vx(t+2)];nb[A].add(B).add(C);nb[B].add(A).add(C);nb[C].add(A).add(B);}
      let w=new Float32Array(n),c=new Float32Array(n);
      for(let i=0;i<a.count;i++){w[node[i]]+=weight[i];c[node[i]]++;}
      for(let k=0;k<n;k++)w[k]/=c[k]||1;
      for(let it=0;it<6;it++){const next=new Float32Array(n);for(let k=0;k<n;k++){let sum=0;for(const m2 of nb[k])sum+=w[m2];next[k]=nb[k].size?.5*w[k]+.5*sum/nb[k].size:w[k];}w=next;}
      for(let i=0;i<a.count;i++)weight[i]=w[node[i]];
      cloth={node,nb:nb.map(x=>[...x]),w};
    }
    // canvas seen from inside where it folds over
    mesh.material.side=THREE.DoubleSide;
    (m.blastBags??=[]).push({mesh,rest,gunIndex,weight,bind:m.guns.map(g=>g.node.matrix.clone().invert()),toMesh:mesh.matrix.clone().invert(),angles:null,face,along,outline,plane,front,cloth,plateClamp:!attachment?.longitudinal});
  }

  updateBlastBags(m){
    if(!m.blastBags)return;
    const p=new THREE.Vector3();
    for(const bag of m.blastBags){
      const angles=m.guns.map(g=>g.elev).join('/');if(bag.angles===angles)continue;bag.angles=angles;
      // Each gun turns its part of the cover about its own trunnion. A vertex turns by the fraction of the
      // elevation given by its weight (an arc, not a straight blend that would let the cover sag onto the sleeve).
      const turns=m.guns.map((g,i)=>{g.node.updateMatrix();const t=g.node.matrix.clone().multiply(bag.bind[i]),rot=new THREE.Quaternion();t.decompose(new THREE.Vector3(),rot,new THREE.Vector3());return {rot,back:rot.clone().invert(),centre:g.node.position.clone()};}),a=bag.mesh.geometry.attributes.position,part=new THREE.Quaternion(),d=new THREE.Vector3(),radial=new THREE.Vector3();
      for(let i=0;i<a.count;i++){
        const j=bag.gunIndex[i],turn=turns[j];
        p.fromArray(bag.rest,i*3).sub(turn.centre).applyQuaternion(part.identity().slerp(turn.rot,bag.weight[i]));
        // taut over the sleeve: in the gun's own frame, a point inside its outline is pushed out onto it
        const o=bag.outline[j],ax=bag.along[j];d.copy(p).applyQuaternion(turn.back);
        const s=d.dot(ax),b=Math.floor((s-o.from)/.1);
        if(b>=0&&b<o.r.length&&o.r[b]>0){
          const need=Math.max(o.r[b],o.r[Math.min(b+1,o.r.length-1)])*1.03+.03;radial.copy(d).addScaledVector(ax,-s);const r=radial.length();
          if(r<need){if(r<1e-4)radial.set(0,1,0);else radial.multiplyScalar(1/r);p.copy(ax).multiplyScalar(s).addScaledVector(radial,need).applyQuaternion(turn.rot);}
        }
        p.add(turn.centre);
        // and canvas that hung in front of the plate stays in front of it, never drawn into the gunhouse
        const pl=bag.plane[j];if(bag.plateClamp!==false&&bag.front[i]>=0){const dp=d.copy(p).sub(pl.p0).dot(pl.n);if(dp<.025)p.addScaledVector(pl.n,.025-dp);}
        p.applyMatrix4(bag.toMesh);a.setXYZ(i,p.x,p.y,p.z);
      }
      // where the canvas is stretched (neither held by the plate nor by the sleeve) it lies as a taut sheet:
      // a few relaxation steps take out the folds and points a coarse mesh would otherwise show
      const c=bag.cloth;
      if(c&&m.guns.some(g=>Math.abs(g.elev)>.5)){
        const n=c.w.length,P=new Float32Array(n*3),cnt=new Float32Array(n);
        for(let i=0;i<a.count;i++){const k=c.node[i];P[k*3]+=a.getX(i);P[k*3+1]+=a.getY(i);P[k*3+2]+=a.getZ(i);cnt[k]++;}
        for(let k=0;k<n;k++)if(cnt[k]){P[k*3]/=cnt[k];P[k*3+1]/=cnt[k];P[k*3+2]/=cnt[k];}
        for(let it=0;it<4;it++){
          const Q=P.slice();
          for(let k=0;k<n;k++){
            const free=Math.min(c.w[k],1-c.w[k])*4;if(free<=0||!c.nb[k].length)continue;
            let x=0,y=0,z=0;for(const j of c.nb[k]){x+=Q[j*3];y+=Q[j*3+1];z+=Q[j*3+2];}
            const f=Math.min(1,free)*.5,L=c.nb[k].length;
            P[k*3]+=(x/L-Q[k*3])*f;P[k*3+1]+=(y/L-Q[k*3+1])*f;P[k*3+2]+=(z/L-Q[k*3+2])*f;
          }
        }
        for(let i=0;i<a.count;i++){const k=c.node[i];a.setXYZ(i,P[k*3],P[k*3+1],P[k*3+2]);}
      }
      a.needsUpdate=true;bag.mesh.geometry.computeVertexNormals();bag.mesh.geometry.computeBoundingSphere();bag.mesh.geometry.computeBoundingBox();
    }
  }

  addMount({ id, kind, data, node, guns, rest }) {
    node.updateMatrixWorld(true);
    const pivot = node.getWorldPosition(new THREE.Vector3());
    const inv = new THREE.Matrix4().copy(this.ship.model.matrixWorld).invert();
    pivot.applyMatrix4(inv);
    // rest bearing: from the training axis towards the muzzles (Bismarck nodes carry no such field)
    if (rest === undefined) {
      const tip = new THREE.Vector3();
      for (const g of guns) {
        const b = new THREE.Box3().setFromObject(g.node).getCenter(new THREE.Vector3()).applyMatrix4(inv);
        tip.add(b);
      }
      tip.divideScalar(guns.length);
      rest = Math.round(Math.atan2(-(tip.x - pivot.x), tip.z - pivot.z) / D2R);
    }
    // arc, relative to the rest bearing
    let lo, hi;
    if (data.arc) { lo = -data.arc; hi = data.arc; }
    else if (data.beamArc) { lo = -data.beamArc; hi = data.beamArc; }
    else {
      // wing turret: from its rest bearing round towards its own beam (port = negative bearings)
      const beam = pivot.x > 0 ? -90 : 90, dir = Math.sign(wrap(beam - rest)) || 1;
      lo = dir > 0 ? 0 : -data.sweep; hi = dir > 0 ? data.sweep : 0;
      // the 10.5 cm sponson mounts also fire a little across the deck
      if (data.sweep > 160) { if (dir > 0) lo -= 10; else hi += 10; }
    }
    // rest direction in the mount's own frame, for the elevation axis of its guns
    const restDir = new THREE.Vector3(-Math.sin(rest * D2R), 0, Math.cos(rest * D2R));
    const mount = {
      id, kind, data, node, rest, lo, hi, pivot, base: node.quaternion.clone(),
      rel: 0, target: 0,   // training relative to the rest bearing
      guns: guns.map((g) => {
        // the gun's parent frame is the mount (or the cradle for an individually elevated barrel)
        const parentQ = g.node.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(node.getWorldQuaternion(new THREE.Quaternion()));
        const dir = restDir.clone().applyQuaternion(parentQ);
        return { ...g, base: g.node.quaternion.clone(), axis: dir.clone().cross(UP).normalize(), elev: 0, target: 0 };
      }),
    };
    // horizontal reach of everything that trains (gunhouse corners, muzzles) and its height band, and a
    // profile of that reach by height (0.25 m bands), separately for the gunhouse (turns all round) and for
    // the guns (sweep their arc only, and dip as far as the mounting depresses)
    const box = new THREE.Box3(), v = new THREE.Vector3(), gunNodes = new Set(guns.flatMap((g) => [g.node, g.cradle]).filter(Boolean));
    let reach = 0;
    const samples = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      let gun = false;
      for (let a = o; a && a !== node; a = a.parent) if (gunNodes.has(a)) { gun = true; break; }
      const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 400));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        const r = Math.hypot(v.x - pivot.x, v.z - pivot.z);
        reach = Math.max(reach, r); box.expandByPoint(v); samples.push(r, v.y, gun ? 1 : 0);
      }
    });
    mount.reach = reach; mount.yMin = box.min.y; mount.yMax = box.max.y;
    const BAND = 0.25, bands = Math.max(1, Math.ceil((box.max.y - box.min.y) / BAND) + 1);
    const dip = Math.sin(Math.max(0, -(data.min ?? 0)) * D2R);
    mount.house = new Float32Array(bands); mount.swing = new Float32Array(bands);
    for (let i = 0; i < samples.length; i += 3) {
      const r = samples[i], y = samples[i + 1], gun = samples[i + 2];
      if (!gun) { const b = Math.floor((y - box.min.y) / BAND); mount.house[b] = Math.max(mount.house[b], r); continue; }
      // a depressed barrel brings its muzzle lower by r * sin(depression)
      const lo = Math.floor((y - r * dip - box.min.y) / BAND), hi = Math.floor((y - box.min.y) / BAND);
      for (let b = Math.max(0, lo); b <= hi; b++) mount.swing[b] = Math.max(mount.swing[b], r);
    }
    this.mounts.push(mount);
    return mount;
  }

  bearing(m) { return wrap(m.rest + m.rel); }
  orderedBearing(m) { return wrap(m.rest + m.target); }
  // order a bearing (deg from the bow, starboard +): the nearest reachable bearing inside the arc
  train(m, bearing) {
    const rel = wrap(bearing - m.rest);
    m.target = THREE.MathUtils.clamp(rel, m.lo, m.hi);
    // outside the arc: choose the limit nearer to the ordered bearing
    if (rel < m.lo || rel > m.hi) m.target = Math.abs(wrap(rel - m.lo)) < Math.abs(wrap(rel - m.hi)) ? m.lo : m.hi;
    // the directors of this battery look where the guns were ordered (the target's bearing)
    this.lastOrder[this.groupOf(m)] = wrap(bearing);
    return wrap(m.rest + m.target);
  }
  elevate(m, deg, gunIndex = null) {
    const e = THREE.MathUtils.clamp(deg, m.data.min, m.data.max);
    m.guns.forEach((g, i) => { if (gunIndex === null || gunIndex === i || !m.data.independent) g.target = e; });
    return e;
  }
  park(m) { m.target = 0; for (const g of m.guns) g.target = 0; delete this.lastOrder[this.groupOf(m)]; }
  loadAngle(m) { if (m.data.load !== null) for (const g of m.guns) g.target = m.data.load; }

  update(dt) {
    if(this.ship.damageFrozen)return;
    const q = new THREE.Quaternion();
    for (const d of this.directors) {
      const order = this.lastOrder[d.group], target = order === undefined ? 0 : wrap(order - d.rest);
      const step = d.rate * dt, diff = wrap(target - d.rel);
      d.rel = wrap(d.rel + THREE.MathUtils.clamp(diff, -step, step));
      d.node.quaternion.copy(d.base).multiply(q.setFromAxisAngle(UP, -d.rel * D2R));
    }
    for (const m of this.mounts) {
      const step = m.data.train * dt;
      m.rel += THREE.MathUtils.clamp(m.target - m.rel, -step, step);
      m.node.quaternion.copy(m.base).multiply(q.setFromAxisAngle(UP, -m.rel * D2R));
      const cradles = new Map();
      for (const g of m.guns) {
        const es = m.data.elevRate * dt;
        g.elev += THREE.MathUtils.clamp(g.target - g.elev, -es, es);
        if (g.cradle) { const c = cradles.get(g.cradle) ?? { sum: 0, n: 0 }; c.sum += g.elev; c.n++; cradles.set(g.cradle, c); }
      }
      // a shared cradle sits at the mean elevation; its barrels make up the rest of their own angle
      const cradleAngle = new Map();
      for (const [cradle, c] of cradles) {
        const mean = c.sum / c.n, axis = m.guns.find((g) => g.cradle === cradle).axis;
        cradle.userData.turretBase ??= cradle.quaternion.clone();
        cradle.quaternion.copy(cradle.userData.turretBase).multiply(q.setFromAxisAngle(axis, mean * D2R));
        cradleAngle.set(cradle, mean);
      }
      for (const g of m.guns) {
        const own = g.cradle ? g.elev - cradleAngle.get(g.cradle) : g.elev;
        g.node.quaternion.copy(g.base).multiply(q.setFromAxisAngle(g.axis, own * D2R));
      }
      this.updateBlastBags(m);
    }
  }

  // the mount whose gunhouse roof a point (model coordinates) stands on, if any
  carrierAt(p) {
    return this.mounts.find((m) => m.roof && p.y >= m.roof.y - 0.3 && p.x > m.roof.min[0] && p.x < m.roof.max[0] && p.z > m.roof.min[1] && p.z < m.roof.max[1]) ?? null;
  }

  // would someone standing at p (model coordinates, feet) be struck by a mount training through its arc?
  // would a man standing at p (feet; 1.9 m tall) be struck by a mount when it trains? Only what turns at
  // the height of his body counts: the gunhouse all round its axis, the barrels inside their arc (+25 deg).
  inSweep(p, margin = 0.6) {
    return this.mounts.some((m) => {
      if (p.y + 1.9 < m.yMin || p.y > m.yMax + 0.1) return false;
      const d = Math.hypot(p.x - m.pivot.x, p.z - m.pivot.z);
      if (d > m.reach + margin) return false;
      const b0 = Math.max(0, Math.floor((p.y - m.yMin) / 0.25)), b1 = Math.min(m.house.length - 1, Math.floor((p.y + 1.9 - m.yMin) / 0.25));
      let house = 0, swing = 0;
      for (let k = b0; k <= b1; k++) { house = Math.max(house, m.house[k]); swing = Math.max(swing, m.swing[k]); }
      if (d < house + margin) return true;
      if (d >= swing + margin) return false;
      const b = Math.atan2(-(p.x - m.pivot.x), p.z - m.pivot.z) / D2R, rel = wrap(b - m.rest);
      return rel >= m.lo - 25 && rel <= m.hi + 25;
    });
  }

  // reached the ordered position?
  settled(m) { return Math.abs(m.target - m.rel) < 0.05 && m.guns.every((g) => Math.abs(g.target - g.elev) < 0.05); }
}

// Moves sets of triangles out of the HULL primitives into new compact meshes; the hull index buffers are rebuilt
// once at the end without them. ranges: {primitiveIndex: [[start, end), ...]} in triangles.
class HullCutter {
  constructor(meshes) { this.meshes = meshes; this.removed = meshes.map(() => new Set()); }
  take(ranges, name) {
    const out = [];
    for (const [k, list] of Object.entries(ranges ?? {})) {
      const src = this.meshes[+k]; if (!src) continue;
      const g = src.geometry, index = g.index.array, tris = [];
      for (const [a, b] of list) for (let t = a; t < b; t++) { tris.push(t); this.removed[+k].add(t); }
      // compact copy of the used vertices and their attributes
      const map = new Map(), idx = [];
      for (const t of tris) for (let c = 0; c < 3; c++) { const v = index[t * 3 + c]; if (!map.has(v)) map.set(v, map.size); idx.push(map.get(v)); }
      const geo = new THREE.BufferGeometry();
      for (const [key, attr] of Object.entries(g.attributes)) {
        const n = attr.itemSize, arr = new attr.array.constructor(map.size * n);
        for (const [v, i] of map) for (let c = 0; c < n; c++) arr[i * n + c] = attr.array[v * n + c];
        geo.setAttribute(key, new THREE.BufferAttribute(arr, n, attr.normalized));
      }
      geo.setIndex(idx); geo.computeBoundingSphere(); geo.computeBoundingBox();
      const mesh = new THREE.Mesh(geo, src.material); mesh.name = name;
      mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow; mesh.frustumCulled = false;
      src.parent.add(mesh); mesh.position.copy(src.position); mesh.quaternion.copy(src.quaternion); mesh.scale.copy(src.scale); mesh.updateMatrixWorld(true);
      out.push(mesh);
    }
    return out;
  }
  commit() {
    this.meshes.forEach((m, k) => {
      const rm = this.removed[k]; if (!rm.size) return;
      const g = m.geometry, src = g.index.array, keep = new src.constructor(src.length - rm.size * 3);
      let o = 0; for (let t = 0; t < src.length / 3; t++) if (!rm.has(t)) { keep[o++] = src[t * 3]; keep[o++] = src[t * 3 + 1]; keep[o++] = src[t * 3 + 2]; }
      g.setIndex(new THREE.BufferAttribute(keep, 1));
    });
  }
}
