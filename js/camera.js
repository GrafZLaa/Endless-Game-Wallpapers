// Camera rig: cinematic "director" for the wallpaper, orbit/follow camera for the game.
import * as THREE from 'three';
import { settleView } from './deck-views.js';

// Model frame: +X = port, -X = starboard, +Y = up, +Z = bow (right-handed coordinates).
// light: azimuth of the key light relative to the camera direction (rad), used to orient the ship so the
// visible side is lit nicely (sun behind the camera's shoulder).
const SHOTS = [
  // exact broadside, distance computed so the ship spans `fit` of the screen width
  { id: 'side', name: 'Левый борт', fit: 0.94, side: 1, height: 9, lookY: 12, fov: 28, low: true },
  { id: 'sideStarboard', name: 'Правый борт', fit: 0.94, side: -1, height: 9, lookY: 12, fov: 28, low: true },
  // Dramiński C2/1 and C2/26: forward open Admiralbrücke, above the armoured conning tower.
  // Model grating y≈21.41 m, eyes 1.70 m above it. Port edge of the forward open platform.
  { id: 'bridge', name: 'Адмиральский мостик', from: [4.5, 23.11, 26], to: [4.5, 23.11, 26], look: [4.5, -12, 500], fov: 32, onboard: true },
  { id:'captainBridge',name:'Капитанский мостик',from:[4,15.07,46],to:[4,15.07,46],look:[4,0,500],fov:32,onboard:true },
  { id:'formation',name:'Строй',from:[850,160,-350],to:[850,160,-350],look:[0,10,420],fov:48 },
  { id:'finalOverview',name:'Последние минуты · общий вид',from:[215,72,130],to:[215,72,130],look:[0,8,-10],fov:42,finalOnly:true },
  // dead astern, high, on the centreline: the wake runs straight towards the viewer
  { id: 'sternHigh', name: 'Сзади сверху', from: [0, 74, -282], to: [0, 72, -276], look: [0, 4, 75], fov: 42, light: 0.7 },
  { id: 'bowHigh', name: 'Нос сверху', from: [190, 80, 330], to: [175, 74, 318], look: [0, 8, 10], fov: 40, light: 0.6 },
  { id: 'broadside', name: 'Борт в движении', from: [-330, 7, 90], to: [-330, 8, -90], look: [0, 12, 10], lookTo: [0, 12, -10], fov: 32, light: 0.5 },
  { id: 'aerial', name: 'С воздуха', orbit: { radius: 680, height: 290, a0: -0.95, a1: -0.7 }, look: [0, 5, 0], fov: 34, light: 0.6 },
  { id: 'waveLevel', name: 'У воды', from: [100, 2.6, 70], to: [95, 2.6, 40], look: [0, 12, 0], fov: 48, low: true, light: 0.6 },
  { id: 'telephoto', name: 'Горизонт', from: [-2100, 9, 480], to: [-2100, 9, 420], look: [0, 18, 0], fov: 8.5, low: true, light: -2.6 },
  { id: 'forecastle', name: 'Бак', from: [3.5, 12.5, 118], to: [2.5, 12.8, 114], look: [0, 20, 30], fov: 62, onboard: true, light: 0.4 },
  // attached: a few metres from the hull, so it keeps to the ship's own heading (not the lagging course frame)
  {id:'underwaterStern',name:'Под водой · винты',from:[22,-8,-150],to:[24,-8,-150],look:[0,-7,-100],fov:48,underwater:true,attached:true},
  // standing places on deck, given per ship in vessels.js (definition.deckViews: eye 1.70 m above the deck
  // measured on the model, and a point looked at); shown only where the ship defines them
  { id: 'bridgeBow', name: 'Мостик · на нос', onboard: true, deck: true },
  { id: 'sternWake', name: 'Корма · на след', onboard: true, deck: true },
  { id: 'turretFwd', name: 'У носовых башен', onboard: true, deck: true },
  { id: 'turretAft', name: 'У кормовых башен', onboard: true, deck: true },
  { id: 'aaPost', name: 'У зениток', onboard: true, deck: true },
  { id: 'aircraftDeck', name: 'У гидросамолёта', onboard: true, deck: true },
];

const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp2Mat = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
const COURSE_TAU = 45;
export const ZOOM_MIN = 0.7, ZOOM_MAX = 100;
// the free camera may look straight down on the ship (or straight up): 89.9 degrees, the camera's up turned with
// its azimuth so that the view does not spin or flip there (an up vector along the world's would be undefined)
const PITCH_MAX = Math.PI / 2 - 0.002;

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.mode = 'director';   // director | orbit
    this.fixedShot = null;    // shot id when the user locks one
    this.shotDuration = 28;
    this.shotIndex = -1;
    this.shotTime = 0;
    this.fade = 1;            // 1 = black
    this.order = [];
    this.cut = false;
    this.waterHeight = 0;     // wave height under camera (from GPU sampler)
    // orbit state
    // free camera: orbit (yaw relative to the heading, pitch, distance) around a pivot that rides with the ship
    // (ship-heading frame, metres: +X port, +Y up from the waterline, +Z bow). The right mouse button turns the
    // view like a head instead: the camera stays where it is and the pivot moves in front of it.
    // flyMode ("Свободный полёт"): the same state flown like an object (game.js: WASD along the line of sight,
    // Q/E turn), the mouse turns it on the spot and the wheel sets the field of view.
    this.orbit = { yaw: -2.3, pitch: 0.12, dist: 520, tYaw: -2.3, tPitch: 0.12, tDist: 520, target: new THREE.Vector3(),
      pivot: new THREE.Vector3(0, 14, 0), tPivot: new THREE.Vector3(0, 14, 0) };
    this.freeFov = 50;
    this.mouse = new THREE.Vector2();
    this.parallax = new THREE.Vector2();
    this.parallaxOn = true;
    this.deckLook = { yaw: 0, pitch: 0, targetYaw: 0, targetPitch: 0 };
    this.shake = new THREE.Vector3();
    this.zoom = this.targetZoom = 1;
    this.motion = 0.7;
    this.follow = 'course';
    this.flyMode = false;
    this.bindInput();
  }

  bindInput() {
    let drag = null, lx = 0, ly = 0;
    this.dom.addEventListener('contextmenu', (e) => e.preventDefault());
    this.dom.addEventListener('pointerdown', (e) => {
      if (this.mode === 'orbit') {
        // orbit: left - round the pivot, right - turn the head (camera stays), middle or Shift+left - pan;
        // flight: left or right - turn the camera where it is
        if (e.button === 1 || (e.button === 0 && e.shiftKey && this.dragWithLeft)) drag = 'pan';
        else if (e.button === 2 || (e.button === 0 && this.dragWithLeft && this.flyMode)) drag = 'look';
        else if (e.button === 0 && this.dragWithLeft) drag = 'orbit';
        else return;
      } else if ((this.shot?.onboard || this.mode === 'from') && (e.button === 2 || e.button === 1 || (e.button === 0 && this.dragWithLeft))) drag = 'deck';
      else return;
      lx = e.clientX; ly = e.clientY; this.dom.setPointerCapture(e.pointerId);
    });
    this.dom.addEventListener('pointerup', (e) => { drag = null; try { this.dom.releasePointerCapture(e.pointerId); } catch { /* not captured */ } });
    this.dom.addEventListener('dblclick', (e) => { if (this.mode === 'orbit') this.onPickPivot?.(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight * 2 - 1)); });
    window.addEventListener('pointermove', (e) => {
      this.mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight * 2 - 1));
      if (!drag) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      if (drag === 'deck') {
        const d = this.deckLook;
        // a full turn of the head and body: the look-around is not limited to the forward sector
        d.targetYaw -= dx * 0.002;
        d.targetPitch = THREE.MathUtils.clamp(d.targetPitch - dy * 0.002, -1.3, 1.3);
      } else if (drag === 'orbit') {
        const o = this.orbit;
        o.tYaw -= dx * 0.004;
        o.tPitch = THREE.MathUtils.clamp(o.tPitch + dy * 0.003, -PITCH_MAX, PITCH_MAX);
      } else if (drag === 'look') this.headLook(dx, dy);
      else if (drag === 'pan') this.pan(dx, dy);
      this.onFreeChange?.();
    });
    this.dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.mode !== 'orbit') {
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom * Math.exp(-e.deltaY * 0.001), ZOOM_MIN, ZOOM_MAX);
        this.onZoom?.(this.targetZoom);
        return;
      }
      if (this.flyMode) {
        // flight: the wheel widens or narrows the field of view (a zoom lens); the camera itself does not move
        this.freeFov = THREE.MathUtils.clamp(this.freeFov * Math.exp(e.deltaY * 0.0011), 1, 100);
      } else {
        const o = this.orbit;
        o.tDist = THREE.MathUtils.clamp(o.tDist * Math.exp(e.deltaY * 0.0012), 0.5, 30000);
      }
      this.onFreeChange?.();
    }, { passive: false });
  }

  // ---- camera frames. External views do not ride on the ship: a camera boat or an aircraft keeps its own
  // course, so the ship's heave, yaw and zigzag legs are seen against a steady horizon instead of the whole
  // sea swinging around a frozen hull. follow: 'course' - ship position, sea level, heading lagging the
  // ship's (time constant COURSE_TAU); 'world' - fixed in the sea, the ship sails through the view;
  // 'ship' - rigidly on the ship's heading and heave (onboard views always ride on the ship).
  updateFrames(ship, dt) {
    const h = ship.heading, p = ship.root.position, c = this.courseFrame;
    if (!c || this.snapCourse) { this.courseFrame = { x: p.x, z: p.z, heading: h, y: 0 }; this.snapCourse = false; }
    else {
      const k = 1 - Math.exp(-dt / COURSE_TAU);
      c.heading += Math.atan2(Math.sin(h - c.heading), Math.cos(h - c.heading)) * k;
      c.x = p.x; c.z = p.z;
    }
    // (a sinking ship's way down is not followed: the camera stays at the sea surface where she went under)
    this.rigidFrame = { x: p.x, z: p.z, heading: h, y: p.y + (ship.sinkDrop ?? 0) };
    if (this.follow === 'world') this.worldFrame ??= { ...(this.courseFrame) };
    else this.worldFrame = null;
    // Free flight belongs to the sea, not to the ship: on entering it the frame the camera was in is frozen
    // where it is (no jump), and the ship sails on. Leaving it, the orbit is centred on the ship again with
    // the eye where it was.
    if (this.flyMode && !this.flyFrame) this.flyFrame = { ...(this.lastFrame ?? this.courseFrame) };
    else if (!this.flyMode && this.flyFrame) {
      // the eye as it was, in the frozen frame (orbitFrame follows flyMode)
      this.flyMode = true; const eye = this.orbitPosition(ship, this.orbit, new THREE.Vector3()); this.flyMode = false;
      this.flyFrame = null;
      this.setPivotKeepEye(ship, this.pivotWorld(ship, new THREE.Vector3(0, 14, 0), new THREE.Vector3()), eye);
    }
    if (!this.flyMode) this.lastFrame = { ...this.orbitFrame };
  }
  get orbitFrame() {
    if(this.flyMode)return this.flyFrame??this.courseFrame;
    const f=this.follow==='world'?this.worldFrame??this.courseFrame:this.follow==='ship'?this.rigidFrame:this.courseFrame;
    // Orbit always translates rigidly with the hull, including heave. Only
    // heading and user input are smoothed. X flight keeps its frozen sea frame.
    return f&&{...f,x:this.rigidFrame?.x??f.x,y:this.rigidFrame?.y??f.y,z:this.rigidFrame?.z??f.z};
  }
  get shotFrame() { return this.follow === 'ship' ? this.rigidFrame : this.courseFrame; }
  // the world moved (recentering): frames fixed in the sea move with it
  shift(dx, dz) { for (const f of [this.worldFrame, this.courseFrame, this.rigidFrame, this.flyFrame, this.lastFrame]) if (f) { f.x -= dx; f.z -= dz; } }
  // free flight: fly back to the ship and look at it, without tying the camera to it. The frozen frame is
  // moved to the ship's present place (the view does not jump), then the camera glides to ~300 m from the
  // ship's centre on the side it is on.
  focusShip(ship) {
    if (!this.flyMode || !this.flyFrame) { this.resetPivot(); return; }
    this.settleOrbit();
    const o = this.orbit, old = this.flyFrame, pivot = this.pivotWorld(ship, o.pivot, new THREE.Vector3(), old);
    this.flyFrame = { ...this.courseFrame, y: 0 };
    this.pivotLocal(ship, pivot, o.pivot); o.tPivot.copy(o.pivot);
    const turn = old.heading - this.flyFrame.heading;
    o.yaw += turn; o.tYaw = o.yaw;
    const eye = this.orbitPosition(ship, o, new THREE.Vector3()), centre = this.pivotWorld(ship, new THREE.Vector3(0, 14, 0), new THREE.Vector3());
    const v = eye.sub(centre);
    o.tPivot.set(0, 14, 0);
    o.tYaw = o.yaw + Math.atan2(Math.sin(Math.atan2(v.x, v.z) - this.flyFrame.heading - o.yaw), Math.cos(Math.atan2(v.x, v.z) - this.flyFrame.heading - o.yaw));
    o.tPitch = THREE.MathUtils.clamp(Math.atan2(v.y, Math.hypot(v.x, v.z)), 0.08, 0.6);
    o.tDist = 320;
    this.onFreeChange?.();
  }
  // ---- free camera helpers (frame coordinates, see this.orbit)
  // the free camera following the Re.2005 (settings: Самолёт) instead of the ship
  // the free camera may circle another ship or an aircraft of the scene instead of the focus ship (the chart:
  // a click on a ship); followTarget.frame() gives its position and heading
  get followFrame() { return this.followTarget?.frame() ?? this.followPlane?.planes[0]?.frame ?? null; }
  pivotWorld(ship, local, out, f = this.followFrame ?? this.orbitFrame ?? { x: ship.root.position.x, z: ship.root.position.z, heading: ship.heading, y: ship.root.position.y }) {
    const h = f.heading;
    return out.set(f.x + Math.cos(h) * local.x + Math.sin(h) * local.z, f.y + local.y, f.z - Math.sin(h) * local.x + Math.cos(h) * local.z);
  }
  pivotLocal(ship, world, out, f = this.followFrame ?? this.orbitFrame ?? { x: ship.root.position.x, z: ship.root.position.z, heading: ship.heading, y: ship.root.position.y }) {
    const h = f.heading, dx = world.x - f.x, dz = world.z - f.z;
    return out.set(Math.cos(h) * dx - Math.sin(h) * dz, world.y - f.y, Math.sin(h) * dx + Math.cos(h) * dz);
  }
  orbitPosition(ship, o, out) {
    this.pivotWorld(ship, o.pivot, out);
    const a = o.yaw + (this.followFrame?.heading ?? this.orbitFrame?.heading ?? ship.heading);
    return out.add(tmp.set(Math.sin(a) * Math.cos(o.pitch), Math.sin(o.pitch), Math.cos(a) * Math.cos(o.pitch)).multiplyScalar(o.dist));
  }
  settleOrbit() { const o = this.orbit; o.yaw = o.tYaw; o.pitch = o.tPitch; o.dist = o.tDist; o.pivot.copy(o.tPivot); }
  // new pivot (a world point) while the camera stays at `eye`
  setPivotKeepEye(ship, pivot, eye) {
    const o = this.orbit, v = eye.clone().sub(pivot), dist = Math.max(v.length(), 0.5);
    this.pivotLocal(ship, pivot, o.tPivot); o.pivot.copy(o.tPivot);
    let yaw = Math.atan2(v.x, v.z) - (this.orbitFrame?.heading ?? ship.heading);
    yaw = o.yaw + Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw));
    o.yaw = o.tYaw = yaw;
    o.pitch = o.tPitch = Math.asin(THREE.MathUtils.clamp(v.y / dist, -1, 1));
    o.dist = o.tDist = dist;
  }
  // the mouse: a pixel turns the view by 0.0025 rad, scaled with the field of view so a telephoto aims finely
  headLook(dx, dy) { const k = 0.0025 * Math.min(1, this.camera.fov / 50); this.lookBy(-dx * k, -dy * k); }
  // turn the free camera on the spot: azimuth (left +) and elevation (up +), radians
  lookBy(dAz, dEl) {
    const ship = this.lastShip; if (!ship) return;
    this.settleOrbit();
    const o = this.orbit, eye = this.orbitPosition(ship, o, new THREE.Vector3());
    const d = this.pivotWorld(ship, o.pivot, new THREE.Vector3()).sub(eye).normalize();
    const az = Math.atan2(d.x, d.z) + dAz;
    const el = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)) + dEl, -PITCH_MAX, PITCH_MAX);
    const target = eye.clone().add(tmp2.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(o.dist));
    this.setPivotKeepEye(ship, target, eye);
  }
  pan(dx, dy) {
    const ship = this.lastShip; if (!ship) return;
    const o = this.orbit, k = o.tDist * 0.0012;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const w = this.pivotWorld(ship, o.tPivot, new THREE.Vector3()).addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    this.pivotLocal(ship, w, o.tPivot);
  }
  // back to the opening view of the ship (the camera flies there)
  resetPivot() { const o = this.orbit; o.tPivot.set(0, 14, 0); o.tYaw = -2.3; o.tPitch = 0.12; o.tDist = 520; }
  // free flight: move the camera (and the point it looks at) by a world-space step, metres
  fly(ship, step) {
    if (this.mode !== 'orbit') return;   // also moves an orbit's pivot (the panel's height slider)
    this.settleOrbit();
    const o = this.orbit, w = this.pivotWorld(ship, o.pivot, new THREE.Vector3()).add(step);
    this.pivotLocal(ship, w, o.tPivot); o.pivot.copy(o.tPivot);
    this.onFreeChange?.();
  }
  // saved view: {pivot:[x,y,z], yaw, pitch, dist, fov}
  applyView(v, instant = false) {
    const o = this.orbit;
    o.tPivot.fromArray(v.pivot); o.tYaw = v.yaw; o.tPitch = v.pitch; o.tDist = v.dist;
    if (Number.isFinite(v.fov)) this.freeFov = v.fov;
    if (instant) this.settleOrbit();
  }
  currentView() {
    const o = this.orbit;
    return { pivot: o.tPivot.toArray().map((x) => +x.toFixed(3)), yaw: +o.tYaw.toFixed(5), pitch: +o.tPitch.toFixed(5), dist: +o.tDist.toFixed(3), fov: this.freeFov, zoom: +this.targetZoom.toFixed(3) };
  }

  nextShot() {
    if (this.fixedShot) {
      this.shotIndex = SHOTS.findIndex(s => s.id === this.fixedShot);
      if(this.shotIndex<0 || (this.availableShots && !this.availableShots.includes(this.shotIndex))){
        this.shotIndex=this.availableShots?.[0]??0;
        this.fixedShot=SHOTS[this.shotIndex].id;
      }
    } else {
      if (!this.order.length) {
        this.order = [...(this.availableShots??SHOTS.map((_,i)=>i))].sort(() => Math.random() - 0.5);
        if (this.order[0] === this.shotIndex) this.order.push(this.order.shift());
      }
      this.shotIndex = this.order.shift();
    }
    this.shotTime = 0;
    this.cut = true;
  }

  get shot() { return SHOTS[this.shotIndex]; }
  get shotName() { return this.shot?.name ?? ''; }

  shipFrame(ship, local, out, onboard, attached = false) {
    if (onboard) return out.set(...local).applyMatrix4(ship.root.matrixWorld);
    const f = (attached ? this.rigidFrame : this.shotFrame) ?? { x: ship.root.position.x, z: ship.root.position.z, heading: ship.heading, y: 0 };
    const h = f.heading;
    const fwd = tmp.set(Math.sin(h), 0, Math.cos(h));
    const right = tmp2.set(Math.cos(h), 0, -Math.sin(h));
    return out.set(f.x, 0, f.z).addScaledVector(right, local[0]).addScaledVector(fwd, local[2]).setY(local[1] + (this.follow === 'ship' ? f.y : 0));
  }

  update(dt, ship, time) {
    const cam = this.camera;
    this.lastShip = ship;
    this.updateFrames(ship, dt);
    this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-dt * 7));
    this.cut = false;
    if (this.mode === 'from' && this.fromTarget) {
      // seen from another ship's bridge or from beside an aircraft (fromTarget.eye(): world eye, the ship's
      // own motion included), looking at the focus ship; the zoom works as binoculars
      this.fade = Math.max(0, this.fade - dt * 1.5);
      const eye = this.fromTarget.eye(tmp), look = tmp2.copy(ship.root.position).setY(ship.root.position.y + 12);
      cam.position.copy(eye);
      // (the bridge FOV is horizontal: a man's view across the screen, as on board)
      cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.bridgeFov ?? 53) / 2) / cam.aspect / this.zoom));
      cam.up.set(0, 1, 0);
      cam.lookAt(look);
      const d = this.deckLook, k = 1 - Math.exp(-dt * 10);
      d.yaw += (d.targetYaw - d.yaw) * k; d.pitch += (d.targetPitch - d.pitch) * k;
      cam.rotateY(d.yaw); cam.rotateX(d.pitch);
      this.setNear(0.3);
      this.displayShotName = this.fromTarget.name;
      cam.updateProjectionMatrix();
      return;
    }
    if (this.mode === 'director') {
      if (this.shotIndex < 0) this.nextShot();
      this.shotTime += dt;
      const dur = this.shotDuration;
      if (!this.fixedShot && this.shotTime > dur) this.nextShot();
      if (this.fixedShot && this.shot?.id !== this.fixedShot) this.nextShot();
      // fades at shot boundaries
      const fin = Math.min(1, this.shotTime / 1.2);
      const fout = this.fixedShot ? 1 : Math.min(1, Math.max(0, (dur - this.shotTime) / 1.2));
      this.fade = 1 - Math.min(fin, fout);
      const s = this.shot;
      const shotFov = s.onboard
        ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.bridgeFov ?? 53) / 2) / cam.aspect))
        : this.fitFov(s.fov);
      const loopT = this.fixedShot ? (Math.sin(this.shotTime / dur * Math.PI) * 0.5 + 0.5) : this.shotTime / dur;
      const u = THREE.MathUtils.smoothstep(loopT, 0, 1) * 0.85 + loopT * 0.15;
      const pos = new THREE.Vector3(), look = new THREE.Vector3();
      let lk = s.lookTo && s.look ? s.look.map((v, i) => THREE.MathUtils.lerp(v, s.lookTo[i], u)) : s.look;
      if (s.fit) {
        const vf = THREE.MathUtils.degToRad(this.fitFov(s.fov));
        const hf = 2 * Math.atan(Math.tan(vf / 2) * (cam.aspect || 16 / 9));
        const d = ship.length / (2 * s.fit * Math.tan(hf / 2));
        const zc = (ship.zMin + ship.zMax) / 2;
        this.shipFrame(ship, [s.side * d, s.height, zc], pos, false);
        lk = [0, s.lookY, zc];
      } else if (s.orbit) {
        const a = THREE.MathUtils.lerp(s.orbit.a0, s.orbit.a1, u);
        this.shipFrame(ship, [Math.sin(a) * s.orbit.radius, s.orbit.height, Math.cos(a) * s.orbit.radius], pos, false);
      } else {
        let l = s.from ? s.from.map((v, i) => THREE.MathUtils.lerp(v, s.to[i], u)) : [0, 0, 0];
        if (s.deck) {
          const v = ship.definition.deckViews?.[s.id] ?? ship.definition.deckViews?.turretFwd;
          l = [...v.eye]; lk = [...v.look];
        } else if (s.id === 'bridge' || s.id === 'captainBridge') {
          // the bridges: the eye of a man standing there, looking straight ahead (whether he sees the bow
          // depends on the bridge, as it did); "Мостик · на нос" looks down onto the forecastle instead
          l = [...ship.definition[s.id === 'bridge' ? 'bridge' : 'captainBridge']];
          lk = [...(ship.definition[s.id + 'Look'] ?? [l[0], l[1], l[2] + 470])];
        } else if(s.id==='underwaterStern'){
          const v=this.underwaterView(ship);l=v.eye;lk=v.look;
        } else if(s.id==='forecastle'&&ship.deckView){
          l=[...ship.deckView];lk=ship.definition.forecastleLook?[...ship.definition.forecastleLook]:[0,l[1]+2,l[2]-90];
        } else if(s.id==='formation'&&this.formationLayout==='compare'&&this.formationBounds){
          const b=this.formationBounds,cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2;
          const direction=new THREE.Vector3(.83,.45,-.32).normalize(),right=new THREE.Vector3(direction.z,0,-direction.x).normalize(),up=new THREE.Vector3().crossVectors(direction,right);
          const tv=Math.tan(THREE.MathUtils.degToRad(shotFov/2)),th=tv*cam.aspect;
          let distance=200;
          for(const x of [b.minX,b.maxX])for(const y of [-12,60])for(const z of [b.minZ,b.maxZ]){
            const d=new THREE.Vector3(x-cx,y-15,z-cz);
            distance=Math.max(distance,d.dot(direction)+Math.max(Math.abs(d.dot(right))/(th*.88),Math.abs(d.dot(up))/(tv*.88)));
          }
          l=[cx+direction.x*distance,15+direction.y*distance,cz+direction.z*distance];lk=[cx,15,cz];
        } else if(s.id==='formation' && this.formationLayout==='final' && this.formationShips?.length) {
          // the sinking ship from beyond her, with the nearest ship standing by in the background
          const f=this.shotFrame??{x:ship.root.position.x,z:ship.root.position.z,heading:ship.heading};
          const near=this.formationShips.reduce((a,b)=>b.root.position.distanceToSquared(ship.root.position)<a.root.position.distanceToSquared(ship.root.position)?b:a);
          const dx=near.root.position.x-f.x,dz=near.root.position.z-f.z,h=f.heading;
          const tx=dx*Math.cos(h)-dz*Math.sin(h),tz=dx*Math.sin(h)+dz*Math.cos(h),d=Math.hypot(tx,tz)||1;
          l=[-tx/d*620+tz/d*160,95,-tz/d*620-tx/d*160];lk=[tx*.4,4,tz*.4];
        } else if(s.id==='formation' && this.formationLayout==='ring') {
          // Ten-Go ring from the starboard quarter, high enough to see the whole 3 km circle
          l=[-2500,430,-2500];lk=[0,0,250];
        } else if(s.id==='formation') {
          const spacing=this.formationSpacing??2500;
          const mid=(ship.id==='eugen'?-1:1)*spacing/2;
          l=[spacing*.85+200,spacing*.10+45,mid-80];lk=[0,8,mid];
        } else if (ship.definition.externalViews?.[s.id]) {
          const v=ship.definition.externalViews[s.id];l=[...v.eye];lk=[...v.look];
        } else if (ship.id !== 'bismarck' && s.id !== 'formation') {
          const scale = ship.length/253;
          l = l.map(v=>v*scale);lk=lk.map(v=>v*scale);
        }
        // the wrecked ships of the final scenes: stand where the deck still holds a man (deck-views.js);
        // a travelling onboard shot is held at its end point there, so the place is settled once
        if (s.onboard && ship.battleDamage) {
          if (s.from && s.to && !s.deck && s.id !== 'bridge' && s.id !== 'captainBridge' && !(s.id === 'forecastle' && ship.deckView))
            l = ship.id !== 'bismarck' ? s.to.map(v => v * ship.length / 253) : [...s.to];
          const settled = settleView(ship, s.id, l, lk);
          if(ship.definition.strictDeckViews&&settled.supported===false){
            this.rejectedView=s.id;this.fixedShot='finalOverview';this.nextShot();return this.update(0,ship,time);
          }
          l = settled.eye; lk = settled.look;
        }
        this.shipFrame(ship, l, pos, s.onboard, s.attached);
      }
      this.shipFrame(ship, lk, look, s.onboard, s.attached);
      // handheld feel for low/onboard shots, mouse parallax
      const shakeAmt = (s.low ? 0.09 : s.onboard ? 0.018 : 0.025) * this.motion;
      this.shake.set(Math.sin(time * 0.71) + Math.sin(time * 1.37) * 0.5, Math.sin(time * 0.53 + 1) + Math.sin(time * 1.9) * 0.3, 0).multiplyScalar(shakeAmt);
      if (this.parallaxOn) this.parallax.lerp(this.mouse, 1 - Math.exp(-dt * 1.5));
      else this.parallax.set(0, 0);
      cam.position.copy(pos);
      if (!s.onboard&&!s.underwater) {
        const minY = this.waterHeight + (s.low ? 1.6 : 3.0);
        if (cam.position.y < minY) cam.position.y += (minY - cam.position.y);
      }
      cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(shotFov) / 2) / this.zoom));
      cam.up.set(0, 1, 0);
      if (s.onboard) {
        // A deck-mounted viewpoint shares pitch and roll; stabilise part of the roll like a human observer.
        // A man standing on a deck with a lasting list (the final scenes: 20° to port) braces himself upright
        // against it: only the rolling and pitching in the sea, not the steady list and trim, tilt his view.
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(ship.damageList || ship.damageTrim
          ? tmpQ.setFromEuler(tmpE.set(ship.pitch, ship.heading, ship.roll, 'YXZ')) : ship.root.quaternion);
        cam.up.lerp(up, this.motion).normalize();
      }
      cam.lookAt(look);
      if (s.onboard) {
        const d = this.deckLook, k = 1 - Math.exp(-dt * 10);
        d.yaw += (d.targetYaw - d.yaw) * k; d.pitch += (d.targetPitch - d.pitch) * k;
        cam.rotateY(d.yaw); cam.rotateX(d.pitch);
      }
      cam.rotateY(-this.parallax.x * 0.035 + this.shake.x * 0.004);
      cam.rotateX(this.parallax.y * 0.02 + this.shake.y * 0.004);
      const dShip = cam.position.distanceTo(ship.root.position);
      // near plane: as large as possible for depth precision, but never clipping the sea under the camera
      const hAbove = Math.max(cam.position.y - this.waterHeight, 0.5);
      this.setNear(s.onboard ? 0.1 : Math.min(dShip * 0.2, hAbove * 0.45, 30, this.shipClearance(ship) * 0.5));
    } else {
      this.fade = Math.max(0, this.fade - dt * 1.5);
      const o = this.orbit;
      const k = 1 - Math.exp(-dt * 6);
      o.yaw += (o.tYaw - o.yaw) * k;
      o.pitch += (o.tPitch - o.pitch) * k;
      o.dist += (o.tDist - o.dist) * k;
      o.pivot.lerp(o.tPivot, k);
      this.pivotWorld(ship, o.pivot, o.target);
      // no floor at the sea surface: the free camera may dive (underwater rendering takes over)
      this.orbitPosition(ship, o, cam.position);
      cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.fitFov(this.freeFov)) / 2) / this.zoom));
      // the camera's own up: tilted back with the pitch, so it stays defined looking straight down
      { const a = o.yaw + (this.followFrame?.heading ?? this.orbitFrame?.heading ?? ship.heading); cam.up.set(-Math.sin(a) * Math.sin(o.pitch), Math.cos(o.pitch), -Math.cos(a) * Math.sin(o.pitch)); }
      cam.lookAt(o.target);
      // near plane: never clip the sea surface just above or below the lens, nor the plating the camera flies
      // past or through (ship.field: distance to the nearest plate)
      this.setNear(Math.min(o.dist * 0.2, Math.max(Math.abs(cam.position.y - this.waterHeight), 0.5) * 0.45, 25, this.shipClearance(ship) * 0.5));
    }
    cam.updateProjectionMatrix();
    this.displayShotName = this.shot?.id==='bridge' ? ship.definition.bridgeName??this.shot.name : this.shot?.id==='captainBridge' ? ship.definition.captainName??this.shot.name : this.shot?.id==='forecastle'?ship.definition.forecastleName??this.shot.name:this.shot?.deck ? ship.definition.deckViews?.[this.shot.id]?.name??this.shot.name : ship.definition.externalViews?.[this.shot?.id]?.name??this.shot?.name;
    cam.updateMatrixWorld();
  }

  // shot FOVs are authored for 16:9; on narrower screens widen the vertical FOV to keep the framing
  fitFov(vfov) {
    const aspect = this.camera.aspect || 16 / 9;
    if (aspect >= 16 / 9) return vfov;
    const t = Math.tan(THREE.MathUtils.degToRad(vfov) / 2) * (16 / 9) / aspect;
    return Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(t)), 100);
  }

  // distance from the lens to the nearest plate of the ship (ship.field); its bounding box until the field exists.
  // Close to a deck or a gun the near plane must be a few centimetres, or the plating in front of the lens opens.
  shipClearance(ship) {
    const q = tmp.copy(this.camera.position).applyMatrix4(tmp2Mat.copy(ship.root.matrixWorld).invert());
    if (ship.field) return ship.field.clearance(q);
    if (!ship.localBox) { ship.root.updateMatrixWorld(true); const inv = ship.root.matrixWorld.clone().invert(); ship.localBox = new THREE.Box3().setFromObject(ship.model).applyMatrix4(inv); }
    return ship.localBox.distanceToPoint(q);
  }
  underwaterView(ship){
    if(!ship.props.length)return{eye:[ship.halfBeam+8,-ship.hydro.draft*.65,ship.zMin-8],look:[0,-ship.hydro.draft*.6,ship.zMin+15]};
    ship.root.updateMatrixWorld(true);
    const inv=ship.root.matrixWorld.clone().invert();
    const centres=ship.props.map(p=>p.node.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv));
    const p=centres.reduce((a,b)=>Math.abs(a.x)>Math.abs(b.x)?a:b);
    const side=Math.sign(p.x)||1;
    const eye=new THREE.Vector3(p.x+side*7,p.y-1.5,p.z-7);
    // Work outwards from the outer shaft until the hull's clearance volume
    // confirms open water. The widest midship section is irrelevant astern.
    for(let i=0;i<12&&ship.field&&!ship.field.free(eye);i++)eye.x+=side;
    return{eye:eye.toArray(),look:p.toArray()};
  }
  setNear(n) { if (this.followFrame) n = Math.min(n, Math.max(.1, this.orbit.dist * .05));
    this.camera.near = THREE.MathUtils.clamp(n, 0.08, 60);
    this.camera.far = 120000;
  }
}

export { SHOTS };
