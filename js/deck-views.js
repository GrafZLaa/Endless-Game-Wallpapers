// Standing places on a wrecked ship. The deck views (vessels.js) are measured on the intact model; in the final
// scenes the deck under some of them is shot away (Bismarck's admiral bridge, the catapult deck), or a hole's
// recess or a torn plate now stands where the eye was. The observer is then moved to the nearest place where a
// man can actually stand: plating under his feet 1.70 m below the eye, room for his body and head, and a view
// that is not a wall a metre away. Computed once per ship and view, in ship coordinates.
import * as THREE from 'three';

const EYE = 1.70, ray = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
const debris = (o) => /recessed|torn-plate|torn-platform|exposed-frame|battle-debris|hanging:|detached:battle/.test(o.name) || /hanging:/.test(o.parent?.name ?? '');

// (gathered afresh for each view: what is shown changes with the settings, e.g. the scene's anchors or aircraft)
let solidList = null;
function solids(ship) {
  if (solidList) return solidList;
  const list = [];
  ship.model.traverse((o) => { if (o.isMesh && o.visible && !o.isInstancedMesh && !(o.material?.transparent) && !/flag|PROP_|propeller/i.test(o.name)) { for (let p = o.parent; p; p = p.parent) if (!p.visible) return; list.push(o); } });
  return list;
}

// first surface along a ray given in ship-root coordinates; the point and normal returned in the same frame
function cast(ship, origin, dir, far) {
  const W = ship.root.matrixWorld;
  ray.set(_o.copy(origin).applyMatrix4(W), _d.copy(dir).transformDirection(W)); ray.far = far;
  const h = ray.intersectObjects(solids(ship), false)[0];
  if (!h) return null;
  const inv = ship.inverseRoot, n = h.face.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(inv);
  return { distance: h.distance, point: h.point.clone().applyMatrix4(inv), normal: n, object: h.object };
}

// Height of a ship-frame point above the mean sea with the ship at her steady list, trim and settling (no
// waves). Crests of the final scenes' seas (Hs 6-7.7 m off Bismarck) put
// a camera under water within a minute where the eye is less than ~4.8 m above it (her port quarterdeck at 10:36).
function staticHeight(ship, p) {
  const pose = ship.battlePose, L = THREE.MathUtils.degToRad(pose?.listDegrees ?? 0);
  return p.y * Math.cos(L) - p.x * Math.sin(L) - p.z * (pose?.trimMetres ?? 0) / ship.length - (pose?.immersionMetres ?? 0);
}

const DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);
// Room round a man on the deck he stands on (strictDeckViews): plating at his feet' level out to `need` metres in
// eight directions, or a rail, bulwark or wall closing that side first. A carrier's flight deck has no rail: an
// eye a metre from its edge looks down past his own feet into the sea when he turns, as if hanging in the air.
let needMargin = 1.2;
function roomAround(ship, e, floorY, need) {
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    let reach = need;
    for (const y of [0.45, 1.0]) { const w = cast(ship, new THREE.Vector3(e.x, floorY + y, e.z), d, need); if (w) reach = Math.min(reach, w.distance - 0.1); }
    for (let r = 0.5; r <= reach + 1e-6; r += 0.5) {
      const h = cast(ship, new THREE.Vector3(e.x + d.x * r, floorY + 1.2, e.z + d.z * r), DOWN, 1.6);
      if (!h || h.normal.y < 0.85 || Math.abs(h.point.y - floorY) > 0.35) return false;
    }
  }
  return true;
}
// a place to stand with the eye at e: sound deck below, headroom, room round the body. Returns the eye or null.
// (measured: true for a place given in vessels.js, already fitted on the intact model: only the deck under it,
// the fires and the men are checked; the room for the body is taken as found)
function stand(ship, e, measured = false) {
  const f = cast(ship, e, DOWN, EYE + 0.6);
  if (!f || debris(f.object) || f.normal.y < 0.85) return null;
  if(ship.definition.strictDeckViews){
    // A flat instrument or gun shield is not a standing platform. The carrier
    // export uses separate atlases for those fittings, even after mesh merging.
    const map=f.object.material?.userData.mapFile??'';
    if(map&&!(ship.definition.deckMaps??/taiho_1945_(?:hull|deck)|signal_platform|grid_/i).test(map))return null;
    // Require an area under both feet, rather than a single successful ray.
    for(const [dx,dz] of [[.22,0],[-.22,0],[0,.22],[0,-.22]]){
      const h=cast(ship,new THREE.Vector3(e.x+dx,e.y,e.z+dz),DOWN,EYE+.6);
      if(!h||h.normal.y<.85||Math.abs(h.point.y-f.point.y)>.12)return null;
    }
    if(!roomAround(ship,e,f.point.y,needMargin))return null;
  }
  const eye = new THREE.Vector3(e.x, f.point.y + EYE, e.z);
  if (staticHeight(ship, eye) < 4.8) return null;
  // nobody stands in a fire: clear of every burning site by its own width and a few metres of heat and smoke
  for (const s of ship.battleFireSites ?? []) { const [x, y, z] = s.position; if (Math.abs(y - f.point.y) < 6 && Math.hypot(x - e.x, z - e.z) < s.width * 1.5 + 3) return null; }
  // not where one of the men on deck stands or lies (crew.js casualties, ship coordinates)
  for (const m of ship.crew?.casualties ?? []) if (Math.abs(m.p.y - f.point.y) < 1.2 && Math.hypot(m.p.x - e.x, m.p.z - e.z) < (m.kind === 'living' ? 0.75 : 1.1)) return null;
  if (measured&&!ship.definition.strictDeckViews) return eye;
  if (cast(ship, new THREE.Vector3(e.x, f.point.y + 0.3, e.z), UP, EYE - 0.1)) return null;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    for (const y of [0.5, 1.2]) if (cast(ship, new THREE.Vector3(e.x, f.point.y + y, e.z), d, 0.28)) return null;
  }
  return eye;
}

// share of the central field of view closed within 7 m (0 = open, 1 = a wall or a turret roof filling it)
function blocked(ship, eye, look) {
  const f = new THREE.Vector3().subVectors(look, eye).normalize(), r = new THREE.Vector3().crossVectors(f, UP).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  let n = 0, hit = 0;
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) {
    n++; if (cast(ship, eye, f.clone().addScaledVector(r, i * 0.12).addScaledVector(u, j * 0.1).normalize(), 7)) hit++;
  }
  return hit / n;
}

// -> {eye, look} in ship coordinates
export function settleView(ship, id, eye, look) {
  ship.settledViews ??= new Map();
  const key = id + ':' + eye.join(',');
  if (ship.settledViews.has(key)) return ship.settledViews.get(key);
  ship.root.updateMatrixWorld(true);
  ship.inverseRoot = ship.root.matrixWorld.clone().invert();
  solidList = null; solidList = solids(ship);
  needMargin = ship.definition.deckViewMargin?.[id] ?? 1.2;
  // A place the crests wash over, or one lost in the smoke blown across the deck, is taken on the other side
  // instead, the view mirrored with it (vessels.js wreckMirror, chosen by measurement and by eye).
  if (ship.definition.wreckMirror?.includes(id)) {
    eye = [-eye[0], eye[1], eye[2]]; look = [-look[0], look[1], look[2]];
  }
  // The look point was set on an even keel: with the steady list and trim it would sink with the low side (a
  // view from the port 10.5 cm mount went 15° down into the sea). A man looks where he would have looked.
  {
    const pose = ship.battlePose, L = THREE.MathUtils.degToRad(pose?.listDegrees ?? 0), trim = (pose?.trimMetres ?? 0) / ship.length;
    look = [look[0], look[1] + (look[0] - eye[0]) * Math.tan(L) + (look[2] - eye[2]) * trim, look[2]];
  }
  const e0 = new THREE.Vector3(...eye), l0 = new THREE.Vector3(...look);
  let result = null;
  const here = stand(ship, e0, true);
  // where a man can still stand, he stands as on the intact ship (an enclosed bridge has its window frames
  // close by: that is the view from it); a new place is looked for only where he cannot
  if (here && here.distanceTo(e0) < 0.35) result = here;
  // a step or two aside on the same deck (a man lying where the eye was, a fire next to it): the place
  // is still the designed one, so it is taken as found
  for (let r = 0.5; !result && r <= 2.5; r += 0.5) {
    for (let k = 0, n = Math.round(r * 10); k < n && !result; k++) {
      const a = k / n * Math.PI * 2, e = stand(ship, new THREE.Vector3(e0.x + Math.sin(a) * r, e0.y, e0.z + Math.cos(a) * r), true);
      if (e && Math.abs(e.y - e0.y) < 0.4) result = e;
    }
  }
  if (!result) {
    // nearest sound place within 12 m on about the same level, the open view weighed against the distance
    let best = null, bestScore = Infinity;
    for (let r = 0.5; r <= 12 && !best; r += r < 6 ? 0.5 : 1) {
      for (let k = 0, n = Math.max(8, Math.round(r * 8)); k < n; k++) {
        const a = k / n * Math.PI * 2;
        // the same deck first; then a deck above (a superstructure deck over the awash quarterdeck)
        for (const dy of [0, -0.6, 0.6, -1.2, 1.8, 3.0, 4.2]) {
          const e = stand(ship, new THREE.Vector3(e0.x + Math.sin(a) * r, e0.y + dy, e0.z + Math.cos(a) * r));
          if (!e || Math.abs(e.y - e0.y - dy) > 1.6) continue;
          const b = blocked(ship, e, l0), score = e.distanceTo(e0) + 8 * b;
          if (b < 0.12 && score < bestScore) { best = e; bestScore = score; }
        }
      }
    }
    result = best;
  }
  solidList = null;
  const out = { eye: result ? result.toArray().map((v) => +v.toFixed(3)) : eye, look, supported:!!result };
  // kept once the scene has settled (the ship is moving in the sea): in the first frames the settings are still
  // being applied to the model
  if (ship.motionStarted) ship.settledViews.set(key, out);
  return out;
}

// A place on another ship of the scene (no measured deck views there) from which the focus ship is seen: the
// platforms of her superstructure, found by rays from above (masts are too thin to catch them, a director top is
// excluded by the height limit), each tried for a clear line of sight to the target (a world point). The
// bridge is taken when the target can be seen from it; a ship that has turned away has her target astern, behind
// her own bridge and funnel, and the man then stands aft, on the highest platform that sees it. Ship
// coordinates of his eye, cached per target (the final scenes hold one moment).
export function vantage(ship, target) {
  ship.vantageEyes ??= new Map();
  const key = target ? target.toArray().map((v) => Math.round(v / 50)).join(',') : '-';
  if (ship.vantageEyes.has(key)) return ship.vantageEyes.get(key);
  ship.root.updateMatrixWorld(true);
  ship.inverseRoot = ship.root.matrixWorld.clone().invert();
  solidList = null; solidList = solids(ship);
  const L = ship.length, hits = [];
  for (let z = ship.zMax - 0.16 * L; z > ship.zMax - 0.85 * L; z -= 1.5)
    for (const x of [-3, -1.5, 0, 1.5, 3]) {
      const f = cast(ship, new THREE.Vector3(x, 45, z), DOWN, 45);
      if (f && f.normal.y > 0.7 && !debris(f.object)) hits.push({ x, z, y: f.point.y });
    }
  const t = target ? target.clone().applyMatrix4(ship.inverseRoot) : null;
  // a man can stand there (headroom) and, given a target, sees it past his own ship
  const open = (h) => {
    if (cast(ship, new THREE.Vector3(h.x, h.y + 0.3, h.z), UP, 1.9)) return null;
    const e = new THREE.Vector3(h.x, h.y + EYE, h.z);
    if (staticHeight(ship, e) < 4.8) return null;
    if (t) for (const dy of [0, 8]) {
      const d = new THREE.Vector3(t.x, t.y + dy, t.z).sub(e), far = Math.min(d.length(), 1.2 * L);
      if (cast(ship, e, d.normalize(), far)) return null;
    }
    return e;
  };
  // the bridge: among the higher platforms of the fore part (top fifth, below 30 m), the foremost
  const fore = hits.filter((h) => h.z > ship.zMax - 0.5 * L), ys = fore.map((h) => h.y).filter((y) => y < 30).sort((a, b) => a - b), cut = ys[Math.floor(ys.length * 0.8)] ?? 10;
  let eye = null;
  for (const h of fore.filter((h) => h.y >= cut - 1 && h.y < 30).sort((a, b) => b.z - a.z)) if ((eye = open(h))) break;
  // else the highest platform anywhere along her that sees the target
  if (!eye) for (const h of hits.filter((h) => h.y < 30 && h.y > 6).sort((a, b) => b.y - a.y)) if ((eye = open(h))) break;
  if (!eye) for (const h of hits.filter((h) => h.y < 30).sort((a, b) => b.y - a.y)) if ((eye = open(h))) break;
  solidList = null;
  const out = eye ? eye.toArray() : [0, 12, ship.zMax - 0.3 * L];
  if (ship.motionStarted) ship.vantageEyes.set(key, out);
  return out;
}
