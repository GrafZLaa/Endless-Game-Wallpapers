// Chart of the North Atlantic and the western Pacific (Mercator, Natural Earth 1:50m coastlines). The ship and the
// places of the historical scenes are marked. In the free mode a click on the sea puts the ship there: latitude
// and longitude set the sun, moon and day length, and the place's climate (climate.js) sets the water, its colour
// and temperature, and the season's typical weather. The historical scenes keep their recorded position.
import { SCENARIOS } from './env.js';
import { climateAt } from './climate.js';
import { Tool } from './controls.js';

const D2R = Math.PI / 180;
const VIEWS = {
  atlantic: { name: 'Северная Атлантика', lon: [-82, 22], lat: [-2, 72] },
  pacific: { name: 'Запад Тихого океана', lon: [100, 190], lat: [-4, 58] },
  world: { name: 'Весь океан', lon: [-180, 180], lat: [-66, 76] },
};
// where the scenes happened (sinking positions as published; the scene positions are those in env.js)
const PLACES = [
  { name: 'Bismarck затонул · 27.05.1941', lat: 48 + 10 / 60, lon: -(16 + 12 / 60) },
  { name: 'Бой в Датском проливе · 24.05.1941', lat: 63 + 20 / 60, lon: -(31 + 50 / 60) },
  { name: 'Yamato затонул · 7.04.1945', lat: 30 + 22 / 60, lon: 128 + 4 / 60 },
];
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * D2R / 2));
const fromMercY = (y) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D2R;

export class MapTool extends Tool {
  constructor(app) {
    super(app, 'map', 'КАРТА');
    this.view = 'atlantic';
    this.zoom = 1; this.cx = null; this.cy = null;   // zoom about the view's fit; centre in Mercator units
    const tabs = document.createElement('div'); tabs.className = 'tool-grid'; this.body.append(tabs);
    this.tabs = Object.entries(VIEWS).map(([id, v]) => {
      const b = document.createElement('button'); b.className = 'p-btn'; b.type = 'button'; b.textContent = v.name;
      b.addEventListener('click', () => { this.view = id; this.zoom = 1; this.cx = this.cy = null; this.draw(); });
      tabs.append(b); return [id, b];
    });
    const near = document.createElement('button'); near.className = 'p-btn'; near.type = 'button'; near.textContent = 'К кораблю';
    near.addEventListener('click', () => this.centreOnShip(12));
    tabs.append(near);
    this.canvas = document.createElement('canvas'); this.canvas.className = 'chart'; this.canvas.width = 900; this.canvas.height = 560;
    this.body.append(this.canvas);
    this.info = document.createElement('p'); this.info.className = 'p-hint'; this.body.append(this.info);
    this.canvas.addEventListener('mousemove', (e) => this.hover(e));
    this.canvas.addEventListener('click', (e) => { if (!this.dragged) this.pick(e); });
    // wheel: zoom in and out about the point under the cursor; drag: move the chart
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopPropagation();
      const [x, y] = this.canvasXY(e), p = this.proj(), [lat, lon] = p.ll(x, y);
      this.zoom = Math.min(400, Math.max(1, this.zoom * Math.exp(-e.deltaY * 0.0016)));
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
    fetch('assets/map/land.json').then((r) => r.json()).then((j) => { this.land = j.rings; this.draw(); }).catch(() => { this.info.textContent = 'Не удалось загрузить береговые линии.'; });
  }
  show(on) { super.show(on); if (this.open) this.draw(); }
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
  centreOnShip(zoom) {
    const env = this.app.env;
    this.zoom = Math.max(this.zoom, zoom); this.cx = (env.longitude ?? 0) * D2R; this.cy = mercY(env.latitude);
    if (this.view === 'atlantic' && ((env.longitude ?? 0) > 60 || (env.longitude ?? 0) < -100)) this.view = 'pacific';
    this.draw();
  }
  proj() {
    const W = this.canvas.width, H = this.canvas.height, s = this.scale(), [cx, cy] = this.centre();
    const lo = (cx - W / 2 / s) / D2R, hi = (cx + W / 2 / s) / D2R;
    const wrap = (lon) => { let l = lon; while (l < lo - 1) l += 360; while (l > hi + 1) l -= 360; return l; };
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
    for (const [id, b] of this.tabs) b.classList.toggle('on', id === this.view);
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
    for (const pl of PLACES) {
      const [x, y] = p.xy(pl.lat, pl.lon);
      c.strokeStyle = '#e8c46b'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5); c.stroke();
      c.fillStyle = '#e8c46b'; c.fillText(pl.name, x + 8, y - 6);
    }
    // the ship: position and course
    const env = this.app.env, [sx, sy] = p.xy(env.latitude, env.longitude ?? 0), h = this.app.ship.heading;
    const course = Math.atan2(Math.sin(h), -Math.cos(h));
    c.save(); c.translate(sx, sy); c.rotate(course);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#0d2233'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -11); c.lineTo(6, 8); c.lineTo(0, 4); c.lineTo(-6, 8); c.closePath(); c.stroke(); c.fill();
    c.restore();
    this.text();
  }
  text(extra = '') {
    const env = this.app.env, s = this.app.settings, historical = !!SCENARIOS[s.scenario];
    const pos = `${Math.abs(env.latitude).toFixed(2)}° ${env.latitude >= 0 ? 'с. ш.' : 'ю. ш.'}, ${Math.abs(env.longitude ?? 0).toFixed(2)}° ${(env.longitude ?? 0) >= 0 ? 'в. д.' : 'з. д.'}`;
    this.info.innerHTML = `Корабль: ${pos} · ${env.region?.name ?? ''} · масштаб ×${this.zoom.toFixed(this.zoom < 10 ? 1 : 0)} (колесо — ближе/дальше, протяжка — сдвинуть)${extra ? '<br>' + extra : ''}<br>` +
      (historical ? 'Историческая сцена: место по источникам, на карте менять нельзя. Чтобы выбрать своё место, переключитесь в свободный режим.'
        : 'Щелчок по морю — перенести корабль туда. Широта и долгота задают солнце, луну и длину дня, климат места — воду, её цвет и температуру, ветер и типичную погоду сезона (оценка по широте и течениям).');
  }
  hover(e) {
    if (!this.land) return;
    const r = this.canvas.getBoundingClientRect(), p = this.proj();
    const [lat, lon] = p.ll((e.clientX - r.left) / r.width * this.canvas.width, (e.clientY - r.top) / r.height * this.canvas.height);
    const env = this.app.env, c = climateAt(lat, lon, env.dayOfYear);
    this.text(this.onLand(lat, lon) ? `${lat.toFixed(1)}°, ${lon.toFixed(1)}° — суша` :
      `${lat.toFixed(1)}°, ${lon.toFixed(1)}°: вода ≈${c.sst.toFixed(0)} °C · хлорофилл ${c.chl.toFixed(2)} мг/м³ · ветер ≈${c.wind.toFixed(0)} м/с от ${c.from}° · облачность ${Math.round(c.cloud * 100)}%`);
  }
  pick(e) {
    const s = this.app.settings;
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
