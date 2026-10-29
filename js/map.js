// Chart of the North Atlantic and the western Pacific (Mercator, Natural Earth 1:50m coastlines). The ship and the
// places of the historical scenes are marked. In the free mode a click on the sea puts the ship there: latitude
// and longitude set the sun, moon and day length, and the place's climate (climate.js) sets the water, its colour
// and temperature, and the season's typical weather. The historical scenes keep their recorded position.
import { SCENARIOS } from './env.js';
import { climateAt } from './climate.js';
import { Tool } from './controls.js';
import { CHARTS, dm } from './chart-data.js';

const D2R = Math.PI / 180;
const VIEWS = {
  barents:{name:'Нордкап',title:'Баренцево море · Нордкап',lon:[5,45],lat:[66,78]},
  atlantic: { name: 'Атлантика', title: 'Северная Атлантика', lon: [-82, 22], lat: [-2, 72] },
  pacific: { name: 'Тихий', title: 'Запад Тихого океана', lon: [100, 190], lat: [-4, 58] },
  world: { name: 'Мир', title: 'Весь океан', lon: [-180, 180], lat: [-66, 76] },
};
// where the scenes happened (sinking positions as published; the scene positions are those in env.js)
const PLACES = [
  {name:'Scharnhorst · ≈19:45 26.12.1943 · место по донесению Фрейзера',lat:72+16/60,lon:28+41/60},
  { name: 'Bismarck опрокинулся · 27.05.1941 10:39', lat: 48 + 9 / 60, lon: -(16 + 7 / 60) },
  { name: 'Бой в Датском проливе · 24.05.1941', lat: 63 + 20 / 60, lon: -(31 + 50 / 60) },
  { name: 'Yamato затонул · 7.04.1945', lat: 30 + 22 / 60, lon: 128 + 4 / 60 },
];
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * D2R / 2));
const fromMercY = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D2R;

export class MapTool extends Tool {
  constructor(app) {
    super(app, 'map', 'КАРТА');
    // the final scenes open on their own chart: the place, the times, the ships and aircraft about
    this.chart = CHARTS[app.settings.scenario] ?? null;
    if (this.chart) VIEWS.scene = { name: this.chart.name, title: this.chart.name, lon: this.chart.view.lon, lat: this.chart.view.lat };
    this.view = this.chart ? 'scene' : app.ship.id==='scharnhorst'?'barents':'atlantic';
    this.zoom = 1; this.cx = null; this.cy = null;   // zoom about the view's fit; centre in Mercator units
    // The bar: on the left what one opens the chart for - the scene's own chart and the ships about her; on the
    // right, small, the whole seas. The mode lit is the one the chart now shows (a wheel or a drag keeps it).
    const bar = document.createElement('div'); bar.className = 'map-top'; this.body.append(bar);
    const seg = (cls) => { const g = document.createElement('div'); g.className = 'map-seg ' + cls; bar.append(g); return g; };
    const button = (g, label, title, fn) => { const b = document.createElement('button'); b.className = 'p-btn'; b.type = 'button'; b.textContent = label; b.title = title; b.addEventListener('click', () => { fn(); b.blur(); }); g.append(b); return b; };
    const main = seg('main'), seas = seg('seas');
    this.tabs = [];
    if (this.chart) this.tabs.push(['chart', button(main, 'Схема сцены', this.chart.name + ': место, время, пути по источникам', () => { this.mode = 'chart'; this.view = 'scene'; this.zoom = 1; this.cx = this.cy = null; this.draw(); })]);
    this.tabs.push(['ships', button(main, 'Корабли сцены', 'Приблизить к кораблям и самолётам сцены', () => { if (this.chart || this.units().length) this.fitScene(); else this.centreOnShip(12); this.mode = 'ships'; this.draw(); })]);
    for (const [id, v] of Object.entries(VIEWS)) if (id !== 'scene') this.tabs.push([id, button(seas, v.name, v.title, () => { this.mode = id; this.view = id; this.zoom = 1; this.cx = this.cy = null; this.draw(); })]);
    const help = button(seas, '?', 'Как пользоваться картой', () => { this.helpOpen = !this.helpOpen; help.classList.toggle('on', this.helpOpen); this.text(); });
    this.mode = this.chart ? 'chart' : 'atlantic';
    this.canvas = document.createElement('canvas'); this.canvas.className = 'chart'; this.canvas.width = 900; this.canvas.height = 560;
    this.body.append(this.canvas);
    // the ships and aircraft of the scene, by name: a click takes the camera to one (the chart's markers do the same)
    this.shipBar = document.createElement('div'); this.shipBar.className = 'map-ships'; this.body.append(this.shipBar);
    // keys while the chart is open: 1-9 the ships and aircraft in that row, 0 back to her own
    window.addEventListener('keydown', (e) => {
      if (!this.open || e.ctrlKey || e.altKey || e.metaKey || /input|select|textarea/i.test(e.target?.tagName ?? '')) return;
      const n = /^Digit(\d)$/.exec(e.code)?.[1]; if (n === undefined) return;
      const u = (this.shipList ?? [])[+n]; if (!u) return;
      e.preventDefault(); e.stopPropagation(); this.follow(u.id, u.name);
    }, true);
    this.info = document.createElement('p'); this.info.className = 'p-hint'; this.body.append(this.info);
    // the ships steam on and the aircraft circle: the open chart follows them twice a second
    setInterval(() => { if (this.open && !document.hidden) this.draw(); }, 500);
    this.canvas.addEventListener('mousemove', (e) => this.hover(e));
    this.canvas.addEventListener('click', (e) => { if (!this.dragged) this.pick(e); });
    // wheel: zoom in and out about the point under the cursor; drag: move the chart
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopPropagation();
      const [x, y] = this.canvasXY(e), p = this.proj(), [lat, lon] = p.ll(x, y);
      this.zoom = Math.min(400, Math.max(this.view === 'scene' ? 0.2 : 1, this.zoom * Math.exp(-e.deltaY * 0.0016)));
      const s = this.scale(), W = this.canvas.width, H = this.canvas.height;
      this.cx = p.wrap(lon) * D2R - (x - W / 2) / s;
      this.cy = mercY(lat) + (y - H / 2) / s;
      this.clampCentre(); this.draw();
    }, { passive: false });
    let drag = null;
    this.canvas.addEventListener('pointerdown', (e) => { drag = this.canvasXY(e); this.dragged = false; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!drag || !e.buttons) return;
      const [x, y] = this.canvasXY(e), s = this.scale();
      if (Math.hypot(x - drag[0], y - drag[1]) > 3) this.dragged = true;
      if (!this.dragged) return;
      const c = this.centre();
      this.cx = c[0] - (x - drag[0]) / s; this.cy = c[1] + (y - drag[1]) / s; drag = [x, y];
      this.clampCentre(); this.draw();
    });
    this.canvas.addEventListener('pointerup', () => { drag = null; });
    // the digitized track chart of the battle, when the scene has one
    if (this.chart?.battle) fetch(this.chart.battle).then((r) => r.json()).then((j) => { this.battle = j; this.draw(); }).catch(() => {});
    fetch('assets/map/land.json').then((r) => r.json()).then((j) => { this.land = j.rings; this.draw(); }).catch(() => { this.info.textContent = 'Не удалось загрузить береговые линии.'; });
  }
  // the first time it opens in a scene with other ships about, the chart opens on them (the whole region is a tab)
  show(on) { super.show(on); if (!this.open) return; if (!this.fitted && this.units().length) { this.fitted = true; this.fitScene(); this.mode = 'ships'; this.draw(); } else this.draw(); }
  canvasXY(e) { const r = this.canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * this.canvas.width, (e.clientY - r.top) / r.height * this.canvas.height]; }
  // pixels per Mercator unit: the view's fit (latitudes to the height, longitudes to the width) times the zoom
  scale() {
    const v = VIEWS[this.view], W = this.canvas.width, H = this.canvas.height;
    return Math.min(H / (mercY(v.lat[1]) - mercY(v.lat[0])), W / ((v.lon[1] - v.lon[0]) * D2R)) * this.zoom;
  }
  centre() {
    const v = VIEWS[this.view];
    return [this.cx ?? (v.lon[0] + v.lon[1]) / 2 * D2R, this.cy ?? (mercY(v.lat[0]) + mercY(v.lat[1])) / 2];
  }
  clampCentre() { if (this.cy !== null) this.cy = Math.max(mercY(-80), Math.min(mercY(84), this.cy)); }
  // close in on the scene: the sinking ship and everything about her (the farthest ship, ~14 km) in view
  fitScene() {
    const env = this.app.env, units = this.units(), W = this.canvas.width, H = this.canvas.height;
    let r = 3000; for (const u of units) r = Math.max(r, Math.hypot(u.dx, u.dz) * 1.15);
    const v = VIEWS[this.view], base = Math.min(H / (mercY(v.lat[1]) - mercY(v.lat[0])), W / ((v.lon[1] - v.lon[0]) * D2R));
    // Mercator units per metre at this latitude: 1 / (R cos lat)
    const need = Math.min(W, H) / (2 * r / (6371000 * Math.cos(env.latitude * D2R)));
    // (a scene's own chart may go out past its fit: the ships on the horizon can lie beyond the drawn battle)
    this.zoom = Math.min(400, Math.max(this.view === 'scene' ? 0.2 : 1, need / base)); this.cx = (env.longitude ?? 0) * D2R; this.cy = mercY(env.latitude);
    this.draw();
  }
  // the other ships and the aircraft of the scene, as offsets from the focus ship (metres: x east, z south)
  units() {
    const app = this.app, sp = app.ship.root.position, out = [];
    app.fleet.forEach((s, i) => { if (s !== app.ship && s.root.visible) out.push({ id: 'ship:' + i, name: s.callsign ?? s.definition.name, dx: s.root.position.x - sp.x, dz: s.root.position.z - sp.z, heading: s.heading, air: false }); });
    if (app.aircraft?.group.visible) app.aircraft.planes.forEach((a, i) => { if (a.frame) out.push({ id: 'air:' + i, name: app.vesselTarget('air:' + i)?.name ?? '', dx: a.frame.x - sp.x, dz: a.frame.z - sp.z, heading: a.frame.heading, air: true }); });
    return out;
  }
  centreOnShip(zoom) {
    const env = this.app.env;
    this.zoom = Math.max(this.zoom, zoom); this.cx = (env.longitude ?? 0) * D2R; this.cy = mercY(env.latitude);
    if (this.view === 'atlantic' && ((env.longitude ?? 0) > 60 || (env.longitude ?? 0) < -100)) this.view = 'pacific';
    this.draw();
  }
  proj() {
    const W = this.canvas.width, H = this.canvas.height, s = this.scale(), [cx, cy] = this.centre();
    const lo = (cx - W / 2 / s) / D2R, hi = (cx + W / 2 / s) / D2R;
    // the copy of a longitude nearest the centre (across the date line); points just off a zoomed-in view stay put
    const c0 = cx / D2R, wrap = (lon) => { let l = lon; while (l < c0 - 180) l += 360; while (l > c0 + 180) l -= 360; return l; };
    return {
      xy: (lat, lon) => [W / 2 + (wrap(lon) * D2R - cx) * s, H / 2 - (mercY(Math.max(-85, Math.min(85, lat))) - cy) * s],
      ll: (x, y) => { const lon = (cx + (x - W / 2) / s) / D2R, lat = fromMercY(cy - (y - H / 2) / s); return [lat, ((lon + 540) % 360) - 180]; },
      wrap,
    };
  }
  onLand(lat, lon) {
    // even-odd test over the rings that contain the point's longitude
    let inside = false;
    for (const r of this.land ?? []) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, yi] = r[i], [xj, yj] = r[j];
      if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  draw() {
    if (!this.open) return;
    for (const [id, b] of this.tabs) b.classList.toggle('on', id === this.mode);
    const c = this.canvas.getContext('2d'), W = this.canvas.width, H = this.canvas.height, p = this.proj(), v = VIEWS[this.view];
    c.fillStyle = '#0d2233'; c.fillRect(0, 0, W, H);
    // graticule
    c.strokeStyle = 'rgba(160,190,210,.16)'; c.lineWidth = 1; c.fillStyle = 'rgba(170,195,210,.55)'; c.font = '11px Segoe UI, sans-serif';
    // grid spacing follows the zoom: 30 deg over the world, down to 10' close in
    const spanDeg = (p.ll(W, H / 2)[1] - p.ll(0, H / 2)[1] + 360) % 360 || 360;
    const step = [30, 10, 5, 2, 1, 0.5, 1 / 3, 1 / 6].find((d) => spanDeg / d <= 14) ?? 1 / 6;
    const latTop = p.ll(0, 0)[0], latBottom = p.ll(0, H)[0], fmt = (d) => step >= 1 ? `${Math.abs(d)}°` : `${Math.floor(Math.abs(d) + 1e-6)}°${String(Math.round((Math.abs(d) % 1) * 60) % 60).padStart(2, '0')}′`;
    const [lo, hi] = [p.ll(0, H / 2)[1], p.ll(W, H / 2)[1]], span = ((hi - lo) + 360) % 360 || 360;
    for (let lon = Math.ceil(lo / step) * step; lon <= lo + span; lon += step) {
      const [x] = p.xy(0, lon); c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
      const L = ((lon + 540) % 360) - 180; c.fillText(`${fmt(L)}${L < -1e-6 ? 'з' : L > 1e-6 ? 'в' : ''}`, x + 3, H - 6);
    }
    for (let lat = Math.ceil(latBottom / step) * step; lat <= latTop; lat += step) {
      const y = p.xy(lat, lo)[1], xa = 0, xb = W;
      c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke();
      c.fillText(`${fmt(lat)}${lat < -1e-6 ? 'ю' : lat > 1e-6 ? 'с' : ''}`, 4, y - 3);
    }
    // land
    c.fillStyle = '#4b5a4c'; c.strokeStyle = '#8f9d86'; c.lineWidth = 0.7;
    for (const r of this.land ?? []) {
      // skip rings outside the view (cheap bbox test on the first point and the extent)
      c.beginPath();
      let prev = null;
      for (const [lon, lat] of r) {
        const [x, y] = p.xy(lat, lon);
        if (!prev || Math.abs(x - prev[0]) > W * 0.5) c.moveTo(x, y); else c.lineTo(x, y);
        prev = [x, y];
      }
      c.closePath(); c.fill(); c.stroke();
    }
    // historical places
    for (const pl of this.chart ? [] : PLACES) {   // (a scene's chart has its own, with the sources)
      const [x, y] = p.xy(pl.lat, pl.lon);
      c.strokeStyle = '#e8c46b'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke();
      c.fillStyle = '#e8c46b'; c.fillText(pl.name, x + 8, y - 6);
    }
    this.markers = [];
    if (this.chart) this.drawChart(c, p);
    this.drawUnits(c, p);
    // the ship: position and course
    const env = this.app.env, [sx, sy] = p.xy(env.latitude, env.longitude ?? 0), h = this.app.ship.heading;
    this.markers.push({ x: sx, y: sy, id: null });
    const course = Math.atan2(Math.sin(h), -Math.cos(h));
    c.save(); c.translate(sx, sy); c.rotate(course);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#0d2233'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -11); c.lineTo(6, 8); c.lineTo(0, 4); c.lineTo(-6, 8); c.closePath(); c.stroke(); c.fill();
    c.restore();
    this.text();
  }
  drawChart(c, p) {
    const ch = this.chart, env = this.app.env;
    const label = (t, x, y, col) => { c.fillStyle = 'rgba(13,34,51,.75)'; const w = c.measureText(t).width; c.fillRect(x - 2, y - 11, w + 4, 14); c.fillStyle = col; c.fillText(t, x, y); };
    c.font = '11px Segoe UI, sans-serif';
    for (const t of ch.tracks) {
      c.strokeStyle = t.color; c.lineWidth = 2; c.setLineDash(t.dashed ? [7, 5] : []);
      c.beginPath(); t.pts.forEach(([la, lo], i) => { const [x, y] = p.xy(la, lo); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); c.setLineDash([]);
      for (const [i, txt] of Object.entries(t.times ?? {})) { const [la, lo] = t.pts[i], [x, y] = p.xy(la, lo); c.fillStyle = t.color; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); label(txt, x + 6, y - 4, t.color); }
    }
    if (this.battle) {
      // the tracks of the battle (dots where taken from the chart by colour, a line where traced), the times
      // written on the chart, and a legend
      for (const t of this.battle.tracks) {
        const col = ch.colours?.[t.name] ?? '#ffffff';
        c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 2;
        if (t.line) { c.beginPath(); t.line.forEach(([la, lo], i) => { const [x, y] = p.xy(la, lo); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
        for (const [la, lo] of t.dots ?? []) { const [x, y] = p.xy(la, lo); c.fillRect(x - 1, y - 1, 2, 2); }
      }
      for (const m of this.battle.times) {
        const col = ch.colours?.[m.track] ?? '#ffffff', [x, y] = p.xy(...m.at);
        c.fillStyle = col; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
        if (this.zoom > 6) label(m.label, x + 6, y - 4, col);
      }
      let ly = 22;
      for (const t of this.battle.tracks) { const col = ch.colours?.[t.name] ?? '#fff'; c.fillStyle = col; c.fillRect(this.canvas.width - 150, ly - 7, 18, 3); label(t.name, this.canvas.width - 126, ly, col); ly += 16; }
      label('27.05.1941, время GMT+2 · по схеме INRO', this.canvas.width - 290, ly + 4, 'rgba(220,225,215,.8)');
    }
    for (const a of ch.arrows) {
      const [x0, y0] = p.xy(...a.from), [x1, y1] = p.xy(...a.to), ang = Math.atan2(y1 - y0, x1 - x0);
      c.strokeStyle = a.color; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 9 * Math.cos(ang - .4), y1 - 9 * Math.sin(ang - .4)); c.lineTo(x1 - 9 * Math.cos(ang + .4), y1 - 9 * Math.sin(ang + .4)); c.closePath(); c.fillStyle = a.color; c.fill();
      // (the label at the tail, or at the head when the tail is off the chart)
      const inside = x0 > 0 && x0 < this.canvas.width - 40 && y0 > 12 && y0 < this.canvas.height;
      label(a.label, (inside ? x0 : x1) + 6, (inside ? y0 : y1) + 14, a.color);
    }
    for (const pl of ch.places) {
      const [x, y] = p.xy(pl.lat, pl.lon), col = { sink: '#ff8f80', wreck: '#c8b38a', force: '#9cc3e6', port: '#cfd8cf', point: '#e8c46b' }[pl.kind];
      c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1.6;
      if (pl.kind === 'sink') { c.beginPath(); c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); c.stroke(); }
      else if (pl.kind === 'wreck') { c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke(); }
      else if (pl.kind === 'force') { c.beginPath(); c.setLineDash([3, 3]); c.arc(x, y, 14, 0, 7); c.stroke(); c.setLineDash([]); }
      else { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
      label(pl.label, x + 9, y - 5, col);
      if (pl.note && this.zoom > 2.5) label(pl.note, x + 9, y + 9, 'rgba(220,225,215,.8)');
    }
  }
  // the ships and aircraft of the scene where they are now (also in the scenes without a chart); a click takes the
  // camera to one. Names are written once a kilometre is a few pixels; the followed one is drawn brighter.
  drawUnits(c, p) {
    const env = this.app.env, s = this.app.settings, units = this.units();
    const label = (t, x, y, col) => { c.fillStyle = 'rgba(13,34,51,.75)'; const w = c.measureText(t).width; c.fillRect(x - 2, y - 11, w + 4, 14); c.fillStyle = col; c.fillText(t, x, y); };
    const toLL = (dx, dz) => [env.latitude - dz / 111320, (env.longitude ?? 0) + dx / (111320 * Math.cos(env.latitude * D2R))];
    const pxPerKm = this.scale() * 1000 / (6371000 * Math.cos(env.latitude * D2R));
    c.font = '11px Segoe UI, sans-serif';
    const placed = [];
    const free = (x, y) => { let yy = y; for (let k = 0; k < 8 && placed.some((q) => Math.abs(q[0] - x) < 120 && Math.abs(q[1] - yy) < 13); k++) yy += 14; placed.push([x, yy]); return yy; };
    for (const u of units) {
      const [x, y] = p.xy(...toLL(u.dx, u.dz)), course = Math.atan2(Math.sin(u.heading), -Math.cos(u.heading));
      const on = s.camera === 'orbit' && s.followId === u.id;
      c.save(); c.translate(x, y); c.rotate(course);
      if (u.air) { c.strokeStyle = on ? '#ffffff' : '#ffe9a8'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 6); c.moveTo(-6, -1); c.lineTo(6, -1); c.moveTo(-3, 5); c.lineTo(3, 5); c.stroke(); }
      else { c.fillStyle = on ? '#ffffff' : '#9cc3e6'; c.strokeStyle = '#0d2233'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -8); c.lineTo(4, 6); c.lineTo(-4, 6); c.closePath(); c.stroke(); c.fill(); }
      c.restore();
      const km = Math.hypot(u.dx, u.dz) / 1000;
      if (pxPerKm > 2.5 && !u.air) label(`${u.name} · ${km.toFixed(km < 10 ? 1 : 0)} км`, x + 8, free(x + 8, y + 4), on ? '#ffffff' : '#9cc3e6');
      else if (pxPerKm > 20 && u.air) label(u.name, x + 8, y + 4, '#ffe9a8');
      this.markers.push({ x, y, id: u.id, name: u.name });
    }
    this.shipButtons(units);
  }
  // the row of buttons under the chart: the focus ship, then the others, then the aircraft (one button for them)
  shipButtons(units) {
    const s = this.app.settings, ships = units.filter((u) => !u.air), air = units.find((u) => u.air);
    const list = units.length ? [{ id: null, name: this.app.ship.callsign ?? this.app.ship.definition.name }, ...ships, ...(air ? [{ id: air.id, name: 'Самолёты', air: true }] : [])] : [];
    this.shipList = list;
    const key = list.map((u) => u.id + u.name).join('|');
    if (key !== this.shipKey) {
      this.shipKey = key; this.shipBar.replaceChildren();
      if (list.length) { const l = document.createElement('span'); l.className = 'map-lbl'; l.textContent = 'Камера:'; this.shipBar.append(l); }
      this.shipBtns = list.map((u, i) => {
        const b = document.createElement('button'); b.className = 'p-btn'; b.type = 'button';
        const km = u.id && !u.air ? Math.hypot(u.dx, u.dz) / 1000 : null;
        b.innerHTML = `<kbd>${i}</kbd> ${u.name}${km !== null ? ` <span class="map-km">${km.toFixed(km < 10 ? 1 : 0)} км</span>` : ''}`;
        b.title = u.id ? `Камера к нему: свободная камера вокруг (клавиша ${i})` : 'Камера обратно к своему кораблю (клавиша 0)';
        b.addEventListener('click', () => { this.follow(u.id, u.name); b.blur(); });
        this.shipBar.append(b); return [u.id, b];
      });
    }
    const isAir = (id) => String(id).startsWith('air:');
    for (const [id, b] of this.shipBtns ?? []) b.classList.toggle('on', s.camera === 'orbit' && (id === null ? !s.followId : isAir(id) ? isAir(s.followId) : s.followId === id));
  }
  // the free camera round a ship or an aircraft of the scene (null: back to the focus ship)
  follow(id, name) {
    const s = this.app.settings, rig = this.app.rig, air = String(id).startsWith('air:');
    s.camera = 'orbit'; s.followId = id;
    rig.orbit.tPivot.set(0, id ? (air ? 0.5 : 8) : 14, 0); rig.orbit.pivot.copy(rig.orbit.tPivot);
    rig.orbit.tDist = rig.orbit.dist = id ? (air ? 30 : 260) : 520; rig.orbit.tPitch = rig.orbit.pitch = air ? 0.1 : 0.18;
    s.applyAll(); s.save(); rig.cut = true;
    this.text(id ? `Камера: ${name}` : 'Камера: свой корабль');
    this.draw();
  }
  text(extra = '') {
    const env = this.app.env, s = this.app.settings, historical = !!SCENARIOS[s.scenario];
    const pos = `${dm(env.latitude, 'с. ш.', 'ю. ш.')}, ${dm(env.longitude ?? 0, 'в. д.', 'з. д.')}`;
    this.info.innerHTML = `${pos} · ${env.region?.name ?? ''} · ×${this.zoom.toFixed(this.zoom < 10 ? 1 : 0)}${extra ? ' · ' + extra : ''}` + (!this.helpOpen ? '' : '<br>' +
      (this.chart || this.units().length ? 'Колесо — ближе/дальше, протяжка — сдвинуть. Щелчок по кораблю на карте, кнопка под ней или цифра 1–9 — камера к нему (свободная камера вокруг); 0 — к своему. Расстояния — от своего корабля. Точки — по источникам; пунктир — порядок событий и схема подхода, а не прокладка курса.'
        : historical ? 'Историческая сцена: место по источникам, на карте менять нельзя. Чтобы выбрать своё место, переключитесь в свободный режим.'
        : 'Колесо — ближе/дальше, протяжка — сдвинуть. Щелчок по морю — перенести корабль туда. Широта и долгота задают солнце, луну и длину дня, климат места — воду, её цвет и температуру, ветер и типичную погоду сезона (оценка по широте и течениям).'));
  }
  hover(e) {
    if (!this.land) return;
    const r = this.canvas.getBoundingClientRect(), p = this.proj();
    const [lat, lon] = p.ll((e.clientX - r.left) / r.width * this.canvas.width, (e.clientY - r.top) / r.height * this.canvas.height);
    const env = this.app.env, c = climateAt(lat, lon, env.dayOfYear);
    this.text(this.onLand(lat, lon) ? `под курсором ${lat.toFixed(1)}°, ${lon.toFixed(1)}° — суша` :
      `${lat.toFixed(1)}°, ${lon.toFixed(1)}°: вода ≈${c.sst.toFixed(0)} °C · хлорофилл ${c.chl.toFixed(2)} мг/м³ · ветер ≈${c.wind.toFixed(0)} м/с от ${c.from}° · облачность ${Math.round(c.cloud * 100)}%`);
  }
  pick(e) {
    const s = this.app.settings;
    // a ship or an aircraft of the scene: the free camera goes round it (the focus ship: back to her)
    const [mx, my] = this.canvasXY(e);
    const hit = (this.markers ?? []).filter((m) => Math.hypot(m.x - mx, m.y - my) < 14).sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my))[0];
    if (hit && (this.chart || hit.id)) { this.follow(hit.id, hit.name); return; }
    if (SCENARIOS[s.scenario] || !this.land) return;
    const r = this.canvas.getBoundingClientRect(), p = this.proj();
    const [lat, lon] = p.ll((e.clientX - r.left) / r.width * this.canvas.width, (e.clientY - r.top) / r.height * this.canvas.height);
    if (this.onLand(lat, lon) || Math.abs(lat) > 75) return;
    const c = climateAt(lat, lon, this.app.env.dayOfYear);
    // the place and the season's typical weather; every value can still be changed in the panel
    Object.assign(s, {
      customPosition: true, latitude: +lat.toFixed(2), longitude: +lon.toFixed(2), region: 'auto', waterTemperature: -3,
      weather: c.weather, wind: c.wind, windBearing: c.from, swell: -1, seaWind: -1, rainAmount: -1, cloudCover: -1, cloudBase: 0, visibilityKm: 0,
    });
    s.applyAll(); s.save();
    this.draw();
  }
}
