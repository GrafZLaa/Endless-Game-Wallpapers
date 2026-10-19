// The sinking itself, played on from the held moment of a final scene. Bismarck, 27 May 1941:
//   10:30  about 15° to port (Statz, who jumped from the amidships 15 cm turret); the scene's 10:36 is 20°
//   10:35  "a large list to port" (Dorsetshire); the port 15 cm turrets almost under, water on the upper deck
//   10:36  Dorsetshire's last torpedo into the port side amidships, fired from some 2,400 m (2,600 yd) on the port
//          side after she had come round the bow from the starboard side, where her two of 10:20 had gone in
//          (KBismarck; the INRO chart ends her track at about 10:15 to the east, before she came round). The play
//          begins at the approximate launch time 10:36: the converted 21-inch Mk VII makes 35 kn, about two minutes
//          over that range, its track of bubbles some 30 m behind it.
//   10:39  she "rolled completely over" to port (DiGiulian; INRO "Bismarck", Garzke, Dulin, Jurens): the four
//          38 cm gunhouses, held in their barbettes by their own weight, fell out as she went over; the funnel
//          is missing on the wreck. The exact time the funnel and stern detached is unknown.
//   10:40  floating keel up for a short while, she went down by the stern in this selected later chronology.
//          Other primary reports give earlier times; no original Dorsetshire log is reproduced here.
// Accounts describe hundreds of men in the water; the exact 10:36 count and distribution are unknown.
// The rate of each phase between these times, the angles at which the turrets dropped and the plunge's attitude
// are reconstructions; under water she righted herself on the way down (she lies upright, Ballard 1989).
import * as T from 'three';
import { splitWreckPlane } from './wreck-cut.js';

const D = Math.PI / 180;

export const SINKINGS = {
  // Taihō, 19 June 1944 (JST): dead in the water since the 14:32 vapour explosion, burning from the island forward,
  // listing to port and settling. 16:28 a second explosion "tore" her (WarHistory) / "broke her hull" (Naval
  // Encyclopedia) and she went down: "stern first" (Wikipedia, WarHistory), "upright leaning to port" (Pacific
  // Wrecks), levelling "on a semi-even keel" by Japanese records and survivors (Naval Encyclopedia). Hence a near
  // level plunge, the stern a little first (up to ~8 deg), leaning to port. Where the second explosion was and how
  // fast she went are not recorded: aft and some two minutes are reconstructions. Some 1,650 of 2,150 lost by
  // Wikipedia; 28 officers and 632 men by Japanese records (Naval Encyclopedia); Pacific Wrecks about a third.
  taiho: {
    clock: [16, 25, 0], date: '19 июня 1944', reset: '⟲ С 16:25', start: 0,
    hint: 'С 16:25 «Тайхо» без хода, горит от острова к носу, крен на левый борт растёт. Около 16:28 второй взрыв, и корабль уходит под воду кормой вперёд с креном влево. Эсминцы «Вакацуки», «Хацудзуки» и «Исокадзэ» снимают людей: спасено больше тысячи. По Pacific Wrecks и Wikipedia; место второго взрыва и темп погружения — реконструкция.',
    // [s after 16:25:00, list to port (deg), trim by the stern (deg), immersion (m)]; the first row is the scene's
    keys: [
      [0, null, null, null], [60, 8.5, .4, 2.7], [150, 9.5, .5, 2.9], [180, 10, .6, 3.1], [190, 11.5, 1.2, 4.2],
      [200, 13, 2, 6], [210, 14.5, 3, 8.5], [220, 16, 4, 11.5], [230, 17, 5, 15], [240, 18, 6, 19], [250, 18.5, 7, 24],
      [260, 19, 8, 30], [272, 19, 8.5, 38], [290, 18, 8, 55], [320, 15, 7, 110], [380, 10, 5, 300], [440, 6, 3, 600],
    ],
    turrets: {},
    // a fuel-vapour blast inside the hull, not a magazine: a fraction of Yamato's (effects.js, scale 1)
    explosions: [{ t: 180, at: [0, 4, -60], scale: .28 }],
    gone: 292, end: 340,
    phases: [
      [0, 'Без хода · горит от острова к носу · эсминцы снимают людей'],
      [180, 'Около 16:28 · второй взрыв'],
      [192, 'Уходит под воду почти на ровном киле, корма чуть раньше, крен на левый борт'],
      [292, 'Скрылся под водой · 12°05′ с. ш. 138°12′ в. д.'],
    ],
  },
  bismarck: {
    clock: [10, 36, 0], date: '27 мая 1941', reset: '⟲ С 10:36', start: 0,
    // The local amidships point below is an aiming hint. Collision is computed
    // on the rolled hull at the torpedo's world-space depth, not at this local Y.
    approximateClock: true,
    torpedo: { from: 'Dorsetshire', hit: 132, knots: 35, depth: 16*.3048, at: [1, -4, -25] },
    hint: 'Около 10:36: финальный пуск Dorsetshire с левого борта. В модели Mk VII идёт 35 узлами на установленной глубине 16 футов; время хода рассчитано по дистанции. Опрокидывание около 10:39 и погружение около 10:40 — выбранная хронология; донесение Тови указывает 10:37. Промежуточные углы, точка попадания и точный пеленг крейсера неизвестны. Движение корпуса — иллюстрация последовательности, не расчёт затопления отсеков. Спаслось 115 человек.',
    // [s after 10:36:00, list to port (deg), trim by the stern (deg), immersion (m)]; the first row is the scene's
    keys: [
      // Only event order and approximate minute anchors constrain this curve.
      // There is no measured roll-rate record, nor proof of a torpedo-triggered instability.
      [0, null, null, null], [30, 24, 3.5, 3.4], [65, 31, 4.0, 3.9], [95, 40, 4.4, 4.5], [125, 55, 4.8, 5.1],
      [145, 88, 5.2, 5.9], [165, 147, 5.6, 6.8], [180, 177, 6, 7.4], [195, 177, 6.6, 7.8], [205, 177, 7, 8.6],
      [216, 177, 8, 13], [228, 177, 16, 30], [237, 176, 26, 70], [246, 172, 32, 130], [275, 150, 33, 340],
      [320, 100, 25, 780], [380, 40, 15, 1380], [440, 8, 8, 1980],
    ],
    // the list at which each main turret drops out of its barbette (Anton, Bruno, Caesar, Dora)
    turrets: { MT1: 104, MT2: 112, MT3: 108, MT4: 99 },
    gone: 244,   // illustrative curve reaches complete immersion around 10:40
    end: 300,    // past this she is below 400 m and nothing more can be seen from the surface
    phases: [
      [0, 'Dorsetshire по левому борту · финальный пуск около 10:36'],
      [5, 'Торпеда идёт к цели · за ней пузырьковый след · крен растёт'],
      [132, 'Реконструкция попадания · крен уже нарастает от затопления'],
      [150, 'Башни выпадают при опрокидывании · точные углы неизвестны'],
      [180, 'Вверх килем · по свидетельствам люди остаются на корпусе'],
      [216, 'Уходит под воду кормой'],
      [244, 'Около 10:40 · погружение завершено · координаты военных донесений неточны'],
    ],
  },
  // Yamato, 7 April 1945. 14:12 a list of 6° to port; 14:15 the red temperature lamps of all the magazines lit;
  // 14:17 another torpedo, the list growing fast (20°, 30°, 50°); 14:20 20° and no hope of righting her (her
  // battle report; the scene's 14:20). She rolled over to port "like a bowl turned over"; past the vertical her
  // main turrets fell out of their barbettes (all three lie upside down apart from the hull); at about 120° of
  // roll, 14:23, the magazines of Nos.1 and 2 turrets and the forward 15.5 cm guns exploded, and moments later the
  // after 15.5 cm magazine, which tore a hole some 32 m across in the port side of the after part (1999 Asahi TV /
  // Ocean Voyager expedition; Garzke & Dulin). The column of smoke rose some 6 km and was seen 100 miles off;
  // 3,055 of 3,332 were lost, 269 saved (NHHC H-Gram 044-3). On the bottom: ~90 m of the fore part, from the bow to
  // No.1 barbette, listed ~45° to starboard; ~160-170 m of the rest upside down; the length round No.2 barbette is
  // gone. Rates between the recorded moments, and the turrets' angles of fall, are reconstructions; H-Gram puts
  // the explosion at 14:30, the 2nd Destroyer Squadron's report the sinking at 14:17.
  yamato: {
    clock: [14, 20, 0], date: '7 апреля 1945', reset: '⟲ С 14:20',
    hint: 'С 14:20 крен на левый борт быстро растёт; Ямато опрокидывается «как перевёрнутая чаша», и за вертикалью башни главного калибра выпадают из барбетов. Около 14:23, при крене около 120°, взрываются погреба башен № 1 и № 2 и носовых 15,5-см орудий, через несколько секунд — погреб кормовых 15,5-см (пробоина около 32 м в левом борту кормовой части). Столб дыма около 6 км был виден за 100 миль. Носовая часть (~90 м) отделилась. Погибли 3 055 из 3 332; спасено 269. По донесению Ямато, экспедиции 1999 года, Garzke & Dulin и H-Gram 044; темп между моментами — реконструкция.',
    // [s after 14:20:00, list to port (deg), trim (deg), immersion (m)]; the first row is the scene's own
    keys: [
      // (three minutes from 20 degrees to over and the blast, as reported; the roll gathering pace evenly from the
      // start rather than creeping and then falling over)
      [0, null, null, null], [30, 28, -.3, 2.1], [62, 39, -.6, 2.8], [92, 54, -.9, 3.6], [118, 72, -1.1, 4.3],
      [140, 92, -1.3, 5.0], [160, 107, -1.5, 5.6], [180, 120, -1.7, 6.3], [188, 140, -2.2, 7.5], [196, 160, -2.8, 10],
      [204, 170, -3.5, 15], [212, 174, -6, 32], [224, 176, -10, 85], [241, 176, -14, 170], [271, 176, -16, 345],
    ],
    // past the vertical: the gunhouses are held down only by their weight
    turrets: { main0: 104, main3: 108, main4: 100 },
    // the forward magazines (Nos.1 and 2 turrets, forward 15.5 cm), 14:23:00; the after 15.5 cm magazine after it
    explosions: [{ t: 180, at: [0, -2, 42], scale: 1, break: true }, { t: 184, at: [0, -3, -50], scale: .5 }],
    // the fore part from just aft of No.1 barbette; the part around No.2 barbette blown away
    break: { z: 41.7, gone: 31.6 },
    gone: 212, end: 270,
    phases: [
      [0, 'Крен на левый борт быстро растёт · вода у кромки верхней палубы'],
      [120, 'Ложится на борт'],
      [145, 'За вертикалью башни главного калибра выпадают из барбетов'],
      [180, 'Крен около 120° · взрыв погребов башен № 1 и № 2 · корпус разломился'],
      [184, 'Второй взрыв — погреб кормовых 15,5-см орудий'],
      [192, 'Перевёрнутая кормовая часть уходит под воду · носовая тонет отдельно'],
      [212, 'Скрылся под водой · 30°22′ с. ш. 128°04′ в. д. · глубина 345 м'],
    ],
  },
};

// monotone (Fritsch-Carlson) interpolation through the keys, one column at a time
function curve(keys, col) {
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[col]), n = xs.length;
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

export class Sinking {
  constructor(app, ship, plan) {
    this.app = app; this.ship = ship; this.plan = plan;
    const pose = ship.battlePose ?? {};
    const keys = plan.keys.map((k) => k.slice());
    keys[0] = [0, pose.listDegrees ?? 0, Math.atan(-(pose.trimMetres ?? 0) / ship.length) / D, pose.immersionMetres ?? 0];
    this.list = curve(keys, 1); this.trim = curve(keys, 2); this.sink = curve(keys, 3);
    this.t = plan.start ?? 0; this.rate = 0; this.started = false;
    this.falling = [];
    // the main turrets, with where they sat, to put them back for a replay
    this.turrets = (ship.turrets?.mounts ?? []).filter((m) => plan.turrets[m.id] !== undefined).map((m) => ({
      m, node: m.node, parent: m.node.parent, at: m.node.position.clone(), q: m.node.quaternion.clone(), drop: plan.turrets[m.id], out: false }));
    this.boil = 0;
    // (the flash light made now, while the scene loads: a light added at the moment of the blast recompiles all)
    if (plan.explosions) app.effects.prepareBlast?.();
  }

  get active() { return this.started; }
  // time of day shown: 10:36:00 plus the time played
  clock() {
    const [h, m, s] = this.plan.clock, x = Math.floor(h * 3600 + m * 60 + s + this.t);
    if(this.plan.approximateClock)return `≈ ${String(Math.floor(x/3600)).padStart(2,'0')}:${String(Math.floor(x/60)%60).padStart(2,'0')}`;
    return `${String(Math.floor(x / 3600)).padStart(2, '0')}:${String(Math.floor(x / 60) % 60).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  }
  phase() { let p = ''; for (const [t, text] of this.plan.phases) if (this.t >= t) p = text; return p; }

  play(rate) { this.rate = rate; if (rate > 0) { this.started = true; this.prepareBreak(); } }
  reset() {
    this.t = this.plan.start ?? 0; this.rate = 0; this.started = false; this.boil = 0; this.exploded = 0; this.torp = null;
    // the hull put back together: its own geometry, the fore part's pieces dropped
    if (this.keep) for (const [o, g] of this.keep.geometry) if (o.geometry !== g) { o.geometry.dispose(); o.geometry = g; }
    this.dropBreak();
    if (this.fore) { this.fore.removeFromParent(); this.fore.traverse((o) => o.geometry?.dispose()); this.fore = null; }
    this.app.effects.clearBlasts?.();
    for (const f of this.falling) f.node.removeFromParent();
    this.falling = [];
    for (const x of this.turrets) { x.parent.add(x.node); x.node.position.copy(x.at); x.node.quaternion.copy(x.q); x.node.scale.setScalar(1); x.node.visible = true; x.out = false; }
    this.apply(0);
    this.ship.root.visible = true;
    this.ship.crew?.sinkUpdate?.(null);
  }

  // The break worked out beforehand, when the sinking is started: a split of the whole hull is a few tenths of a
  // second of work, a visible jolt at the moment of the explosion. The broken geometry waits aside; the hull keeps
  // its own until then. The gunhouses (they fall out before) are left out of it.
  prepareBreak() {
    if (!this.plan.break || this.split || this.fore) return;
    const s = this.ship, b = this.plan.break, mounts = new Set(this.turrets.map((x) => x.node));
    this.keep ??= { geometry: new Map(), fractureEdges: false };
    s.model.traverse((o) => { if (o.isMesh && !this.keep.geometry.has(o)) this.keep.geometry.set(o, o.geometry); });
    const inMount = (o) => { for (let a = o; a; a = a.parent) if (mounts.has(a)) return true; return false; };
    const skip = (o) => o.isInstancedMesh || /crew|fallen|torn_limb|blood|^wreck-/i.test(o.name) || inMount(o);
    const fore = splitWreckPlane(s, 'z', b.z, () => true, skip, this.keep, true);
    for (const p of splitWreckPlane(s, 'z', b.gone, () => true, skip, this.keep, true)) p.geometry.dispose();
    const broken = new Map();
    for (const [o, g] of this.keep.geometry) if (o.geometry !== g) { broken.set(o, o.geometry); o.geometry = g; }
    this.split = { fore, broken };
  }
  dropBreak() {
    if (!this.split) return;
    for (const g of this.split.broken.values()) g.dispose();
    for (const p of this.split.fore) p.geometry.dispose();
    this.split = null;
  }
  // the hull broken at the magazines: the fore part becomes a body of its own, the blown-out length is gone
  breakHull(at) {
    this.prepareBreak();
    const s = this.ship, { fore, broken } = this.split; this.split = null;
    for (const [o, g] of broken) o.geometry = g;
    const g = new T.Group(); g.name = 'sinking-fore-part';
    for (const p of fore) g.add(p);
    s.model.add(g); s.model.updateMatrixWorld(true); this.app.scene.attach(g);
    const away = new T.Vector3(Math.sin(s.heading), 0, Math.cos(s.heading));
    g.userData.v = away.clone().multiplyScalar(6).add(new T.Vector3(0, 3, 0));
    g.userData.axis = new T.Vector3(Math.cos(s.heading), 0, -Math.sin(s.heading)); g.userData.spin = .12;
    this.fore = g;
  }

  // the pose of the moment onto the ship (list, trim, depth) and how much of the sea's motion she still takes
  apply(dt) {
    const s = this.ship, t = this.t, list = this.list(t), sink = this.sink(t);
    // No invented 1.1° rigid-body kick from the torpedo. Flooding already made
    // her unstable; the surviving accounts cannot isolate its contribution.
    s.damageList = -list * D;
    s.damageTrim = -this.trim(t) * D;
    s.damageImmersion = sink;
    // keel up she still rides the swell, a little; going under, not at all
    s.waveScale = (1 - .65 * T.MathUtils.smoothstep(list, 25, 95)) * (1 - T.MathUtils.smoothstep(sink, 12, 40));
    s.sinkingList = list;
    s.sinkDrop = Math.max(0, sink - this.sink(0));
    return { list, sink };
  }

  // A submerged run, from the facing tube bank to the predicted moving hull.
  // The reported 16 ft is a depth setting, NOT a hole 4.88 m below the ship's
  // design waterline after she has rolled. Wake lag/lifetime are visual estimates.
  torpedo() {
    const tp = this.plan.torpedo, app = this.app, s = this.ship;
    if (!tp) return;
    if (!this.torp) {
      const from = app.fleet.find((o) => o.callsign === tp.from); if (!from) return;
      from.root.updateMatrixWorld(true); s.root.updateMatrixWorld(true);
      const tubes = from.model.getObjectByName('snapshot-torpedo-bank');
      const a = (tubes ?? from.root).getWorldPosition(new T.Vector3());a.y=-(tp.depth??4.8768);
      const saved={p:s.root.position.clone(),q:s.root.quaternion.clone()},meshes=[];
      s.model.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.material?.transparent)return;for(let p=o;p;p=p.parent)if(!p.visible||/crew|flag/i.test(p.name))return;meshes.push(o);});
      const v=tp.knots*1852/3600,ray=new T.Raycaster();let hit=null,localHit=null,flight=tp.hit;
      // Refine flight time against the target's predicted roll, twice. No
      // surface-waterline shortcut: the ray must actually strike the model.
      for(let i=0;i<3;i++){
        s.root.position.copy(saved.p).setY(-this.sink(flight));
        s.root.quaternion.setFromEuler(new T.Euler(-this.trim(flight)*D,s.heading,-this.list(flight)*D,'YXZ'));
        s.root.updateMatrixWorld(true);
        const aim=s.model.localToWorld(new T.Vector3(0,0,tp.at[2]));aim.y=a.y;
        ray.set(a,aim.clone().sub(a).normalize());ray.far=a.distanceTo(aim)+60;
        hit=ray.intersectObjects(meshes,false)[0]?.point.clone()??null;
        if(!hit)break;
        localHit=s.model.worldToLocal(hit.clone());flight=a.distanceTo(hit)/v;
      }
      s.root.position.copy(saved.p);s.root.quaternion.copy(saved.q);s.root.updateMatrixWorld(true);
      if(!hit){this.torp={miss:true,fired:0};return;}
      const dir=hit.clone().sub(a).normalize(),o=new T.Vector3(s.root.position.x,0,s.root.position.z);
      this.torp = { a:a.sub(o),hit:hit.sub(o),localHit,depth:tp.depth,hitAt:flight,dir,v,fired:0,out:dir.clone().negate(),launched:false,struck:false };
    }
    const q = this.torp, o = new T.Vector3(s.root.position.x,0,s.root.position.z);
    if(q.miss)return;
    if (!q.launched && this.t >= q.fired) { q.launched = true; app.effects.burst?.(q.a.clone().add(o).setY(.3), { n: 70, up: 5, spread: 3, size: 2 }); }
    if (!q.struck && this.t >= q.hitAt) { q.struck = true; app.effects.torpedoHit?.(q.hit.clone().add(o).setY(.5), q.out, new T.Vector3(Math.sin(s.heading), 0, Math.cos(s.heading))); }
  }
  // the track for the sea (main.js), or 0 when there is none to be seen
  torpedoTrack(oU) {
    const q = this.torp; if (!q || q.miss || !this.started || this.t < q.fired) return 0;
    const o = this.ship.root.position, run = q.hit.distanceTo(q.a), ran = Math.min(run, (this.t - q.fired) * q.v);
    const head = Math.max(0, ran - 30), tail = Math.max(0, (this.t - q.fired - 90) * q.v);
    if (tail >= head) return 0;
    const A = q.a.clone().addScaledVector(q.dir, tail).add(o), B = q.a.clone().addScaledVector(q.dir, head).add(o);
    oU.uTorp.value[0].set(A.x, A.z, B.x, B.z);
    return 1;
  }

  update(dt) {
    if (!this.started || this.app.deep) return;
    if (!this.split && !this.fore) this.prepareBreak();
    this.t += dt * this.rate;
    this.torpedo();
    const { list, sink } = this.apply(dt), app = this.app, s = this.ship;
    if (this.t > this.plan.end && sink > 400) s.root.visible = false;
    s.root.updateMatrixWorld(true);
    // the gunhouses drop out of the barbettes as she goes over: free bodies from then on
    for (const x of this.turrets) {
      if (x.out || list < x.drop) continue;
      x.out = true; app.scene.attach(x.node);
      const spin = new T.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .2, (Math.random() - .5) * .5);
      this.falling.push({ node: x.node, v: new T.Vector3(0, -1.5, 0), spin, wet: x.node.position.y < 0 });
    }
    const step = dt * this.rate;
    for (const f of this.falling) {
      const p = f.node.position;
      if (!f.wet && p.y < 0.5) { f.wet = true; app.effects.burst?.(p.clone().setY(0.3), { n: 220, up: 16, spread: 8, size: 3 }); app.wake?.addFoam(p.x, p.z, 16, 1.6); }
      // in air under gravity; in water at the terminal speed of some 1,000 t of armour (~8 m/s)
      if (f.wet) { f.v.y += (-8 - f.v.y) * (1 - Math.exp(-step * 1.5)); f.v.x *= Math.exp(-step); f.v.z *= Math.exp(-step); }
      else f.v.y -= 9.81 * step;
      p.addScaledVector(f.v, step);
      f.node.rotateX(f.spin.x * step); f.node.rotateY(f.spin.y * step); f.node.rotateZ(f.spin.z * step);
      if (p.y < -200) f.node.visible = false;
    }
    // the magazines go up as she rolls over and goes under, and the hull breaks in two (Yamato)
    this.exploded ??= 0;
    const blasts = this.plan.explosions ?? [];
    while (this.exploded < blasts.length && this.t >= blasts[this.exploded].t) {
      const e = blasts[this.exploded++], at = s.model.localToWorld(new T.Vector3(...e.at)); at.y = Math.max(at.y, 2);
      app.effects.explode?.(at, e.scale ?? 1);
      // (the men on the hull over the magazine thrown off, and off the fore part as it breaks away: crew-sinking.js)
      s.crew?.leaving?.blast?.(e.at[2], e.break ? this.plan.break : null);
      if (e.break && this.plan.break) { this.breakHull(at); this.brokeAt = this.t; }
    }
    if (this.fore) {
      // the fore part on its own: thrown a little clear, then going down faster, bow first
      const f = this.fore, age = this.t - this.brokeAt;
      f.userData.v.y += (-14 - f.userData.v.y) * (1 - Math.exp(-step * .6));
      f.position.addScaledVector(f.userData.v, step);
      f.rotateOnWorldAxis(f.userData.axis, f.userData.spin * step * Math.exp(-age / 12));
      if (f.position.y < -300) f.visible = false;
    }
    // the men: the living let go and jump or slide off, the dead roll off; those in the water drift away
    s.crew?.sinkUpdate?.(list, step);
    // the sea closing over the hull as it goes: white water along her length while she is awash
    if (sink > 9 && sink < 120 && app.wake) {
      this.foam = (this.foam ?? 0) + step * 3;
      while (this.foam > 1) { this.foam -= 1; const h = s.heading, along = s.zMin + Math.random() * (s.zMax - s.zMin);
        app.wake.addFoam(s.root.position.x + Math.sin(h) * along, s.root.position.z + Math.cos(h) * along, 14 + 10 * Math.random(), 1.2); }
    }
    // where she went down: air and oil boiling up for a minute or two, in bursts over the length of the hull
    if (this.t > this.plan.gone - 15 && this.t < this.plan.gone + 150 && app.effects.burst) {
      const k = Math.max(0, 1 - Math.abs(this.t - this.plan.gone - 10) / 120);
      this.boil += step * 10 * k;
      while (this.boil > 1) {
        this.boil -= 1;
        const h = s.heading, a = Math.random() * Math.PI * 2, r = Math.random() ** .5 * 40, along = (Math.random() - .5) * 180;
        const at = new T.Vector3(s.root.position.x + Math.sin(h) * along + Math.cos(a) * r, .2, s.root.position.z + Math.cos(h) * along + Math.sin(a) * r);
        const big = Math.random() < .15;
        app.effects.burst(at, { n: big ? 140 : 50, up: big ? 9 + 6 * Math.random() : 3 + 4 * Math.random(), spread: big ? 9 : 4, size: big ? 3.2 : 2 });
        app.wake?.addFoam(at.x, at.z, big ? 30 : 16, big ? 1.6 : 1);
      }
    }
  }
}
