// Interactive viewer (browser mode): free camera, control panel for weather/time/angles, optional helm.
import * as THREE from 'three';
import { KNOT } from './ship.js';
import { WEATHER, WEATHER_ORDER } from './env.js';
import { TIME_LABELS } from './settings.js';
import { ZOOM_MIN, ZOOM_MAX } from './camera.js';
import { HelmTool, GunsTool } from './controls.js';
import { MapTool } from './map.js';
import { CardTool } from './card-tool.js';
import { WRECKS } from './wreck.js';

const TIME_CYCLE = ['dawn', 'morning', 'noon', 'afternoon', 'golden', 'sunset', 'dusk', 'night'];
// Beaufort force from the 10 m wind (WMO limits, m/s)
const BEAUFORT_LIMITS = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
const beaufort = (u) => { const i = BEAUFORT_LIMITS.findIndex((x) => u < x); return i < 0 ? 12 : i; };
const formatLux = (lx) => {
  if (!(lx > 0)) return '—';
  if (lx >= 100) return `${Math.round(lx).toLocaleString('ru-RU')} лк`;
  if (lx >= 0.1) return `${lx.toFixed(lx >= 10 ? 0 : 1).replace('.', ',')} лк`;
  const e = Math.floor(Math.log10(lx)), m = lx / 10 ** e;
  return `${m.toFixed(1).replace('.', ',')}·10<sup>${e}</sup> лк`;
};

export class Game {
  constructor(app) {
    this.app = app;
    this.keys = new Set(); this.codes = new Set();
    this.hudOn = true;
    this.panelOpen = true;
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('panel').classList.remove('hidden');
    const tg = document.getElementById('hud-telegraph');
    for (let i = 0; i < 6; i++) tg.append(document.createElement('div'));
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => { this.keys.clear(); this.codes.clear(); });
    app.renderer.domElement.addEventListener('pointerdown', () => app.audio.unlock());
    app.rig.dragWithLeft = true;
    this.tools = { helm: new HelmTool(app), guns: new GunsTool(app), map: new MapTool(app), card: new CardTool(app) };
    // the tools live on their own buttons, outside the control panel
    const bar = this.toolbar = document.createElement('div'); bar.id = 'toolbar';
    const tool = (id, label, key, fn) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.title = `${label} (${key})`;
      b.innerHTML = `${label}<kbd>${key}</kbd>`;
      b.addEventListener('click', () => { fn(); b.blur(); });
      bar.append(b); return b;
    };
    tool('panel', 'Пульт', 'Esc', () => this.togglePanel());
    tool('map', 'Карта', 'M', () => this.toggleTool('map'));
    tool('card', 'Корабль', 'I', () => this.toggleTool('card'));
    tool('helm', 'Телеграф и руль', 'E', () => this.toggleTool('helm'));
    if (app.ship.turrets?.mounts.length) tool('guns', 'Орудия', 'G', () => this.toggleTool('guns'));
    document.body.append(bar);
    // The final scenes' own controls, where the dials of the helm are in the others (a disabled ship has no
    // helm): the sinking played on, down to the place on the bottom and back. The control panel keeps the
    // camera, the views and the rest.
    const sb = this.scenebar = document.createElement('div'); sb.id = 'scenebar'; sb.className = 'hidden';
    const act = (id, label, title, fn) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = label; b.title = title;
      b.addEventListener('click', () => { fn(); b.blur(); this.updateSceneBar(); }); sb.append(b); return b;
    };
    this.sinkRate = 1;
    act('play', '▶', 'Затопление: пуск и пауза (Пробел)', () => this.toggleSinking());
    for (const r of [1, 4, 12]) act('rate' + r, `×${r}`, `Затопление: скорость ×${r}`, () => { this.sinkRate = r; app.sinking?.play(r); });
    act('reset', '⟲', 'Затопление: с начала', () => app.sinking?.reset());
    act('down', 'На дно ↓', 'Место гибели на дне: участок 2 × 2 км', () => app.abyss?.enter('now'));
      act('inspection', 'Свет для осмотра', 'Условный нейтральный свет. Дата, время, место и погода сохраняются.', () => {
        app.inspectionLight=!app.inspectionLight;app.lightingCut=true;
        if(app.deep&&!app.inspectionLight)app.abyss.view(app.abyss.viewId==='overview'?'main':app.abyss.viewId);
      });
    for (const id of ['fresh', 'found', 'now']) act('state-' + id, '', '', () => app.abyss?.enter(id));
    act('water', 'Вода', 'Вода над останками: показать или скрыть', () => { app.waterOff = !app.waterOff; app.lightingCut = true; });
    act('up', '↑ К последнему бою', 'Вернуться на поверхность', () => app.abyss?.exit());
    document.body.append(sb);
  }

  toggleSinking() { const k = this.app.sinking; if (k) k.play(k.started && k.rate > 0 ? 0 : this.sinkRate); }
  updateSceneBar() {
    const app = this.app, k = app.sinking, deep = !!app.deep, sb = this.scenebar, show = this.hudOn && (deep || !!k);
    sb.classList.toggle('hidden', !show);
    if (!show) return;
    // (the years of the wreck's states from its plan, wreck.js: Taihō and Shinano, never found, have no 'found')
    const plan = WRECKS[app.ship.id], st = plan?.states ?? {}, years = Object.fromEntries(Object.entries(st).map(([k, v]) => [k, String(v)]));
    const titles = { fresh: 'Сразу после гибели', found: plan?.foundTitle ?? (app.ship.id === 'yamato' ? 'По обследованию 2016 года' : app.ship.id==='scharnhorst'?'По обследованию 2000 года':'Как нашёл Баллард в 1989 году'), now: plan?.hint?.startsWith('Гипотеза') ? 'Сегодня: гипотеза, реконструкция старения' : 'Сегодня: реконструкция старения' };
    for (const b of sb.children) {
      const id = b.dataset.id, surface = ['play', 'rate1', 'rate4', 'rate12', 'reset', 'down'].includes(id);
      b.classList.toggle('hidden', deep ? surface : !surface || (id === 'down' && !app.abyss));
      if(id==='inspection'){b.classList.remove('hidden');b.classList.toggle('on',!!app.inspectionLight);b.setAttribute('aria-pressed',String(!!app.inspectionLight));}
      if (id === 'play') { const on = k?.started && k.rate > 0; b.textContent = on ? '❚❚' : '▶'; b.classList.toggle('on', !!on); }
      if (id.startsWith('rate')) b.classList.toggle('on', this.sinkRate === +id.slice(4));
      if (id.startsWith('state-')) { const s = id.slice(6); b.textContent = years[s] ?? ''; b.title = titles[s]; b.classList.toggle('on', !!app.abyss?.active && app.abyss.state === s); if (!years[s]) b.classList.add('hidden'); }
      if (id === 'water') b.classList.toggle('on', !app.waterOff);
    }
  }

  // a historical scene is a reconstruction: no helm, telegraph or gun laying, only the camera and the chart
  get locked() { return !!this.app.scenario; }
  // overlays: telegraph and helm, gun laying, map
  toggleTool(id, on) { if ((this.app.deep && id==='map') || (this.locked && (id === 'helm' || id === 'guns'))) on = false; this.tools[id]?.show(on); }
  toolOpen(id) { return !!this.tools[id]?.open; }

  togglePanel(open = !this.panelOpen) {
    this.panelOpen = open;
    document.getElementById('panel').classList.toggle('hidden', !open);
  }

  onKey(e, down) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const k = e.key.toLowerCase();
    const s = this.app.settings;
    if (down) {
      if (k === 'escape' || k === 'tab') { e.preventDefault(); this.togglePanel(); return; }
      this.app.audio.unlock();
      const change = (fn) => { fn(); s.applyAll(); s.save(); };
      // W / S (arrows): one step of the engine telegraph (the ship goes over to manual control).
      // With the free camera, WASD (and Q/E, R/F) fly the camera and only the arrows work the ship.
      const fly = this.flying(), lock = this.locked;
      if (!lock && (k === 'arrowup' || (!fly && (e.code === 'KeyW')))) { e.preventDefault(); this.tools.helm.step(1); }
      if (!lock && (k === 'arrowdown' || (!fly && (e.code === 'KeyS')))) { e.preventDefault(); this.tools.helm.step(-1); }
      if (e.code === 'KeyG') this.toggleTool('guns');
      if (e.code === 'KeyE' && !fly) this.toggleTool('helm');
      // F in free flight: back to the ship, looking at it
      if (e.code === 'KeyF' && fly) this.app.rig.focusShip(this.app.ship);
      if (e.code === 'KeyM') this.toggleTool('map');
      if (e.code === 'KeyI') this.toggleTool('card');
      if (e.code === 'Space' && this.app.sinking && !this.app.deep) { e.preventDefault(); this.toggleSinking(); this.updateSceneBar(); }
      if (k === 'c' || k === 'с') change(() => { s.camera = s.camera === 'orbit' || s.camera === 'fly' ? 'director' : 'orbit'; });
      // X: free flight on and off (back to the orbit camera)
      if (e.code === 'KeyX') change(() => { s.camera = s.camera === 'fly' ? 'orbit' : 'fly'; });
      if (e.code === 'KeyB') change(() => { s.camera = s.camera === 'side' ? 'sideStarboard' : 'side'; });
      if (e.code === 'KeyV') change(() => { s.camera = 'bridge'; });
      if (e.code === 'Equal' || e.code === 'NumpadAdd') change(() => { s.zoom = Math.min(ZOOM_MAX, s.zoom * 1.15); });
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') change(() => { s.zoom = Math.max(ZOOM_MIN, s.zoom / 1.15); });
      if (e.code === 'Digit0') change(() => { s.zoom = 1; this.app.rig.deckLook.targetYaw = 0; this.app.rig.deckLook.targetPitch = 0; if (fly) { this.app.rig.freeFov = 50; this.app.rig.onFreeChange?.(); } });
      if (!lock && (k === 't' || k === 'е')) change(() => {
        const i = TIME_CYCLE.indexOf(s.time);
        s.time = TIME_CYCLE[(i + 1) % TIME_CYCLE.length];
      });
      if (!lock && (k === 'y' || k === 'н')) change(() => {
        const i = WEATHER_ORDER.indexOf(s.weather);
        s.weather = WEATHER_ORDER[(i + 1) % WEATHER_ORDER.length];
      });
      if (k === 'h' || k === 'р') {
        this.hudOn = !this.hudOn;
        document.getElementById('hud').style.opacity = this.hudOn ? 1 : 0;
        this.toolbar.classList.toggle('hidden', !this.hudOn);
        this.updateSceneBar();
        if (!this.hudOn) this.togglePanel(false);
      }
    }
    if (down) { this.keys.add(k); this.codes.add(e.code); } else { this.keys.delete(k); this.codes.delete(e.code); }
  }

  // "Свободный полёт": the camera is flown like an object (in every frame: with the ship's course, fixed in
  // the sea, on board); the orbit camera leaves WASD to the ship
  flying() { return this.app.rig.mode === 'orbit' && this.app.rig.flyMode; }

  update(dt) {
    const app = this.app, ship = app.ship;
    const fly = this.flying(), c = this.codes;
    const left = c.has('ArrowLeft') || (!fly && c.has('KeyA'));
    const right = c.has('ArrowRight') || (!fly && c.has('KeyD'));
    // flight: W / S along the line of sight (looking down, W goes down), A / D sideways, Q / E turn; Shift four
    // times faster. The speed grows smoothly with the distance from the ship's plating: a walk along the deck
    // close in, a pass round the whole ship from further out. Starts and stops ease in and out.
    if (fly) {
      const f = (c.has('KeyW') ? 1 : 0) - (c.has('KeyS') ? 1 : 0), r = (c.has('KeyD') ? 1 : 0) - (c.has('KeyA') ? 1 : 0);
      const turn = (c.has('KeyQ') ? 1 : 0) - (c.has('KeyE') ? 1 : 0);
      const cam = app.camera, fwd = cam.getWorldDirection(new THREE.Vector3()), side = new THREE.Vector3(-fwd.z, 0, fwd.x).normalize();
      const clearance = app.rig.shipClearance(ship);
      this.flyRange = this.flyRange === undefined ? clearance : this.flyRange + (clearance - this.flyRange) * (1 - Math.exp(-dt * 3));
      const speed = THREE.MathUtils.clamp(6 + this.flyRange * 0.5, 6, 400) * (app.settings.flySpeed ?? 1) * (c.has('ShiftLeft') || c.has('ShiftRight') ? 4 : 1);
      const want = fwd.multiplyScalar(f).addScaledVector(side, r);
      if (want.lengthSq() > 1) want.normalize();
      this.flyVel ??= new THREE.Vector3();
      this.flyVel.lerp(want.multiplyScalar(speed), 1 - Math.exp(-dt * 6));
      if (this.flyVel.lengthSq() > 1e-4) app.rig.fly(ship, this.flyVel.clone().multiplyScalar(dt));
      this.turnVel = (this.turnVel ?? 0) + (turn * 1.1 - (this.turnVel ?? 0)) * (1 - Math.exp(-dt * 8));
      if (Math.abs(this.turnVel) > 1e-3) app.rig.lookBy(this.turnVel * dt * Math.min(1, app.camera.fov / 50), 0);
    } else if (this.flyVel) this.flyVel.set(0, 0, 0);
    // A / D move the rudder order (the helmsman's wheel); the steering gear follows at its own rate
    if ((left || right) && !this.locked) {
      this.tools.helm.manual();
      const max = ship.definition.rudderMax ?? 35;
      app.helm.course = null;
      app.helm.rudder = THREE.MathUtils.clamp(app.helm.rudder + (left ? 1 : -1) * 15 * dt, -max, max);
    }
    for (const t of Object.values(this.tools)) t.update?.(dt);
  }

  updateHud() {
    if (!this.hudOn) return;
    for (const b of this.toolbar.children) {
      b.classList.toggle('on', b.dataset.id === 'panel' ? this.panelOpen : this.toolOpen(b.dataset.id));
      b.classList.toggle('hidden', this.locked && (b.dataset.id === 'helm' || b.dataset.id === 'guns'));
      if(this.app.deep&&b.dataset.id==='map')b.classList.add('hidden');
    }
    if (this.locked) for (const id of ['helm', 'guns']) if (this.toolOpen(id)) this.tools[id].show(false);
    const app = this.app, ship = app.ship;
    this.updateSceneBar();
    const help=document.getElementById('hud-help');
    this.surfaceHelp??=help.textContent;
    // (a final scene: the ship is disabled, no speed, course or helm to show; the scene bar takes their place)
    document.getElementById('hud-left').style.display=app.deep||app.sinking?'none':'';
    help.textContent=app.deep?'Место останков: ЛКМ — вращать · Shift + ЛКМ — перемещать · колесо — ближе/дальше · Esc — пульт · H — скрыть интерфейс':app.sinking?'Пробел — затопление: пуск и пауза · ЛКМ — вокруг корабля, ПКМ — взгляд, колесо — ближе/дальше · X — свободный полёт · C — авто-ракурсы · Esc — пульт · H — скрыть интерфейс':this.surfaceHelp;
    if(app.deep){
      if(this.toolOpen('map'))this.tools.map.show(false);
      const a=app.deep, depth=-a.origin.y, y=app.camera.position.y;
      document.getElementById('hud-env').innerHTML=`Участок дна 2 × 2 км<br>Глубина места: ${depth} м<br>`+
        `${y<0?'Глубина камеры':'Высота над водой'}: ${Math.abs(y).toFixed(0)} м<br>`+
          `${app.waterOff?'Вода скрыта · условный свет для осмотра':app.inspectionLight?'Вода включена · свет для осмотра':'Вода включена · прожекторы в глубине'}<br>`+
        `${a.state==='now'?'2026 · предполагаемое старение':a.state==='fresh'?'Сразу после оседания на дно':'Состояние по экспедициям'}<br>`+
        'Рельеф и мелкие обломки реконструированы';
      return;
    }
    const kn = ship.speed / KNOT;
    document.getElementById('hud-speed').innerHTML = `${kn.toFixed(1)} <span>уз</span>`;
    const h = ship.heading;
    let course = THREE.MathUtils.radToDeg(Math.atan2(Math.sin(h), -Math.cos(h)));
    if (course < 0) course += 360;
    document.getElementById('hud-heading').textContent = `${String(Math.round(course) % 360).padStart(3, '0')}°`;
    document.getElementById('hud-rudder-mark').style.left = `${50 - (ship.rudderAngle ?? 0) / ((ship.definition.rudderMax ?? 35) * Math.PI / 180) * 45}%`;
    const tg = document.getElementById('hud-telegraph').children;
    const step = Math.round(Math.abs(kn) / ship.definition.maxSpeed * tg.length);
    for (let i = 0; i < tg.length; i++) { tg[i].classList.toggle('on', i < step); tg[i].classList.toggle('rev', kn < -0.05); }
    const env = app.env;
    const minutes=(Math.round(env.hours*60)%1440+1440)%1440,hh=Math.floor(minutes/60),mm=minutes%60;
    const hfov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(app.camera.fov) / 2) * app.camera.aspect));
    document.getElementById('hud-env').innerHTML =
      `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${app.scenario ? app.scenario.hudDate ?? (app.settings.scenario==='yamato45'||app.scenario.vessel==='yamato'?'7 апреля 1945 · JST':app.settings.scenario.startsWith('may24')?'24 мая 1941 · судовое время UTC+2':'27 мая 1941 · UTC+2') : TIME_LABELS[app.settings.time] ?? ''}<br>` +
      `${WEATHER[env.weatherKey].name} · ветер ${env.wind.toFixed(0)} м/с · ${beaufort(env.seaWind)} Бф<br>` +
      `${env.region?.name??''} · вода ≈${env.waterTemperature?.toFixed(0)??'—'} °C · ${(env.visibilityMetres/1000).toFixed(1)} км<br>` +
      `Волны ${app.seaHs!=null?`Hs ${app.seaHs.toFixed(1).replace('.',',')} м`:'измеряются…'}<br>` +
      `Свет ${formatLux(app.illuminanceLux)} · Солнце ${THREE.MathUtils.radToDeg(Math.asin(env.sunDir.y)).toFixed(0)}°<br>` +
      `Луна ${env.moonDir.y>0?`+${THREE.MathUtils.radToDeg(Math.asin(env.moonDir.y)).toFixed(0)}°`:'ниже горизонта'} · освещена ${Math.round((env.moonIllumination??0)*100)}% · ${env.cloudCoverage>.85?'плотные облака':'звёзды видны ночью'}<br>` +
      `${ship.definition.name} · ${app.rig.mode==='orbit'?(app.rig.flyMode?'полёт':'свободная'):app.rig.displayShotName??app.rig.shotName} · ×${app.settings.zoom.toFixed(1)} · ${hfov.toFixed(0)}° гор.<br>` +
      `Часы: ×${env.timeMode === 'flow' ? app.settings.timeRate : env.timeMode === 'cycle' ? Math.round(1440 / env.cycleMinutes) : 0}`;
  }
}
