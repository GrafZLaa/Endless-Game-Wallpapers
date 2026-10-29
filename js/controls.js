// Ship controls in the browser viewer: engine-order telegraph and helm, and gun laying on a plan of the ship
// (after the brass telegraphs and the turret plan of Silent Hunter). Values are the ship's real ones: the
// steering gear turns the rudder at ~2.3°/s, the engines take minutes to change the speed, every mount
// trains and elevates at the rate of the real mounting (turrets.js).
import { KNOT } from './ship.js';

const SVG = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.append(e); return e;
};
const html = (tag, cls, parent, text) => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text;
  parent?.append(e); return e;
};
const wrap = (a) => ((a + 180) % 360 + 360) % 360 - 180;
// heavy AA twins (Yamato's 12.7 cm, Bismarck's 10.5 cm): small glyphs, barrels drawn as one
const small = (m) => m.kind === 'dp' || m.kind === 'C31' || m.kind === 'C37';
// relative bearing as a Russian "курсовой угол"
export const bearingText = (b) => {
  const a = Math.round(wrap(b));
  if (a === 0) return 'прямо по носу';
  if (Math.abs(a) === 180) return 'прямо по корме';
  return `${Math.abs(a)}° ${a > 0 ? 'пр.' : 'лев.'} борта`;
};

// engine orders from full astern to full ahead; fraction of the full speed
export const TELEGRAPH = [
  { id: 'afull', label: 'Полный назад', f: -0.5 },
  { id: 'ahalf', label: 'Средний назад', f: -0.33 },
  { id: 'aslow', label: 'Малый назад', f: -0.18 },
  { id: 'stop', label: 'Стоп', f: 0 },
  { id: 'dead', label: 'Самый малый', f: 0.18 },
  { id: 'slow', label: 'Малый', f: 0.35 },
  { id: 'half', label: 'Средний', f: 0.55 },
  { id: 'full', label: 'Полный', f: 0.8 },
  { id: 'flank', label: 'Самый полный', f: 1 },
];

export class Tool {
  constructor(app, id, title) {
    this.app = app; this.id = id;
    this.root = html('div', `tool tool-${id} hidden`, document.body);
    const head = html('div', 'tool-head', this.root);
    html('span', '', head, title);
    const close = html('button', '', head, '×'); close.type = 'button'; close.title = 'Скрыть';
    close.addEventListener('click', () => this.show(false));
    this.body = html('div', 'tool-body', this.root);
    // keep keyboard shortcuts of the viewer away from the fields of the tool
    this.root.addEventListener('keydown', (e) => { if (e.target.matches('input, select')) e.stopPropagation(); });
  }
  get open() { return !this.root.classList.contains('hidden'); }
  show(on = !this.open) { this.root.classList.toggle('hidden', !on); if (on) this.refresh?.(); }
  // switch the ship to manual control (telegraph and helm) from the current state
  manual() {
    const s = this.app.settings;
    if (s.movement !== 'manual') {
      const ship = this.app.ship, h = this.app.helm;
      h.speedKn = ship.speed / KNOT; h.rudder = ship.rudder * (ship.definition.rudderMax ?? 35); h.course = null;
      s.movement = 'manual'; s.applyAll(); s.save();
    }
  }
}

export class HelmTool extends Tool {
  constructor(app) {
    super(app, 'helm', 'ТЕЛЕГРАФ И РУЛЬ');
    const ship = app.ship, d = ship.definition;
    // ---- telegraph: a half dial, astern on the left, ahead on the right
    const W = 300, R = 128, cx = W / 2, cy = 140;
    const svg = el('svg', { viewBox: `0 0 ${W} 156`, class: 'telegraph' }, this.body);
    el('path', { d: `M ${cx - R - 8} ${cy} A ${R + 8} ${R + 8} 0 0 1 ${cx + R + 8} ${cy} Z`, class: 'tg-rim' }, svg);
    const n = TELEGRAPH.length, sector = Math.PI / n;
    this.sectors = TELEGRAPH.map((o, i) => {
      const a0 = Math.PI - i * sector, a1 = a0 - sector, am = (a0 + a1) / 2;
      const p = (a, r) => `${cx + Math.cos(a) * r} ${cy - Math.sin(a) * r}`;
      const g = el('g', { class: `tg-sector${o.f < 0 ? ' astern' : o.f === 0 ? ' stop' : ''}`, role: 'button', tabindex: 0, 'aria-label': o.label }, svg);
      el('path', { d: `M ${p(a0, 38)} L ${p(a0, R)} A ${R} ${R} 0 0 0 ${p(a1, R)} L ${p(a1, 38)} A 38 38 0 0 1 ${p(a0, 38)} Z` }, g);
      // labels run along the radius, read from the hub outwards on the right half and inwards on the left
      const deg = am * 180 / Math.PI, tx = cx + Math.cos(am) * 82, ty = cy - Math.sin(am) * 82;
      const t = el('text', { x: tx, y: ty, transform: `rotate(${deg > 90 ? 180 - deg : -deg} ${tx} ${ty})` }, g);
      t.textContent = o.label;
      const go = () => this.order(o);
      g.addEventListener('click', go);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      return { o, g, am };
    });
    this.needle = el('line', { x1: cx, y1: cy, x2: cx, y2: cy - R + 6, class: 'tg-needle' }, svg);
    this.reply = el('line', { x1: cx, y1: cy, x2: cx, y2: cy - R + 22, class: 'tg-reply' }, svg);
    el('circle', { cx, cy, r: 12, class: 'tg-hub' }, svg);
    this.dial = { cx, cy, R };
    this.replyAngle = Math.PI / 2;
    const speedRow = html('div', 'tool-row', this.body);
    this.speedText = html('span', 'tool-read', speedRow);
    const kn = html('input', 'tool-num', speedRow); kn.type = 'text'; kn.inputMode = 'decimal'; kn.title = 'Заданный ход, узлы (минус — назад)';
    kn.setAttribute('aria-label', 'Заданный ход, узлы');
    html('span', 'tool-unit', speedRow, 'уз');
    kn.addEventListener('change', () => {
      const v = parseFloat(kn.value.replace(',', '.'));
      if (Number.isFinite(v)) { this.manual(); app.helm.speedKn = Math.max(-d.maxSpeed * 0.5, Math.min(d.maxSpeed, v)); app.helm.order = null; }
      kn.blur();
    });
    this.kn = kn;

    // ---- helm: rudder scale, left (port) to right (starboard)
    const rs = el('svg', { viewBox: '0 0 300 58', class: 'rudder' }, this.body);
    const max = d.rudderMax ?? 35, X = (deg) => 150 - deg / max * 130;   // + = left rudder (to port)
    el('rect', { x: 20, y: 22, width: 260, height: 10, class: 'rd-track' }, rs);
    for (let a = -max; a <= max; a += 5) {
      const x = X(a);
      el('line', { x1: x, y1: a % 15 === 0 ? 14 : 18, x2: x, y2: 22, class: 'rd-tick' }, rs);
      if ((a % 15 === 0 && Math.abs(max - Math.abs(a)) > 3) || Math.abs(a) === max) { const t = el('text', { x, y: 11, class: 'rd-label' }, rs); t.textContent = Math.abs(a); }
    }
    const lt = el('text', { x: 20, y: 52, class: 'rd-side' }, rs); lt.textContent = 'ЛЕВО';
    const rt = el('text', { x: 280, y: 52, class: 'rd-side end' }, rs); rt.textContent = 'ПРАВО';
    this.rudOrder = el('polygon', { points: '0,20 -6,8 6,8', class: 'rd-order' }, rs);
    this.rudActual = el('rect', { x: -2, y: 20, width: 4, height: 14, class: 'rd-actual' }, rs);
    const setFromX = (clientX) => {
      const r = rs.getBoundingClientRect(), x = (clientX - r.left) / r.width * 300;
      this.manual(); app.helm.course = null;
      app.helm.rudder = Math.round(Math.max(-max, Math.min(max, (150 - x) / 130 * max)));
    };
    let drag = false;
    rs.addEventListener('pointerdown', (e) => { drag = true; rs.setPointerCapture(e.pointerId); setFromX(e.clientX); });
    rs.addEventListener('pointermove', (e) => { if (drag) setFromX(e.clientX); });
    rs.addEventListener('pointerup', () => { drag = false; });
    this.rudderX = X;
    const rb = html('div', 'tool-grid five', this.body);
    for (const [label, deg] of [['Лево на борт', max], ['Лево 15', 15], ['Прямо руль', 0], ['Право 15', -15], ['Право на борт', -max]]) {
      const b = html('button', 'p-btn', rb, label); b.type = 'button';
      b.addEventListener('click', () => { this.manual(); app.helm.course = null; app.helm.rudder = deg; });
    }
    const courseRow = html('div', 'tool-row', this.body);
    this.courseText = html('span', 'tool-read', courseRow);
    const ci = html('input', 'tool-num', courseRow); ci.type = 'text'; ci.inputMode = 'numeric'; ci.title = 'Курс, который держит рулевой';
    ci.setAttribute('aria-label', 'Заданный курс, градусы');
    html('span', 'tool-unit', courseRow, '°');
    const hold = html('button', 'p-btn', courseRow, 'Держать курс'); hold.type = 'button';
    const apply = () => {
      const v = parseFloat(ci.value.replace(',', '.'));
      this.manual();
      app.helm.course = Number.isFinite(v) ? ((v % 360) + 360) % 360 : Math.round(this.courseNow());
      ci.blur();
    };
    ci.addEventListener('change', apply); hold.addEventListener('click', apply);
    this.ci = ci; this.hold = hold;
    html('p', 'p-hint', this.body, 'Клавиши: W/S — телеграф, A/D — руль. Рулевая машина перекладывает руль ~2,3°/с; ход меняется минутами — линкору нужно 4–5 минут до полного хода и несколько километров, чтобы остановиться.');
  }
  courseNow() { const h = this.app.ship.heading; let c = Math.atan2(Math.sin(h), -Math.cos(h)) * 180 / Math.PI; if (c < 0) c += 360; return c; }
  order(o) {
    this.manual();
    const h = this.app.helm; h.order = o.id; h.speedKn = +(o.f * this.app.ship.definition.maxSpeed).toFixed(1);
  }
  // one step along the telegraph (keys W / S)
  step(dir) {
    const h = this.app.helm, max = this.app.ship.definition.maxSpeed;
    const i = TELEGRAPH.findIndex((o) => o.id === h.order);
    const cur = i >= 0 ? i : TELEGRAPH.reduce((b, o, k) => Math.abs(o.f * max - h.speedKn) < Math.abs(TELEGRAPH[b].f * max - h.speedKn) ? k : b, 0);
    this.order(TELEGRAPH[Math.max(0, Math.min(TELEGRAPH.length - 1, cur + dir))]);
  }
  update(dt) {
    if (!this.open) return;
    const app = this.app, ship = app.ship, h = app.helm, max = ship.definition.maxSpeed, { cx, cy, R } = this.dial;
    const manual = app.settings.movement === 'manual';
    const orderedKn = manual ? h.speedKn : ship.targetSpeed / KNOT;
    // needle at the matching order, or between orders for a typed speed
    const f = orderedKn / max, k = TELEGRAPH.findIndex((o) => o.f >= f - 1e-6);
    const idx = k <= 0 ? 0 : (k - 1) + (f - TELEGRAPH[k - 1].f) / (TELEGRAPH[k].f - TELEGRAPH[k - 1].f);
    const a = Math.PI - (idx + 0.5) * Math.PI / TELEGRAPH.length;
    this.needle.setAttribute('x2', cx + Math.cos(a) * (R - 6)); this.needle.setAttribute('y2', cy - Math.sin(a) * (R - 6));
    // the engine room answers the order after a moment
    this.replyAngle += (a - this.replyAngle) * (1 - Math.exp(-dt / 1.2));
    this.reply.setAttribute('x2', cx + Math.cos(this.replyAngle) * (R - 22)); this.reply.setAttribute('y2', cy - Math.sin(this.replyAngle) * (R - 22));
    for (const s of this.sectors) s.g.classList.toggle('on', manual && h.order === s.o.id);
    const rpm = (ship.definition.propRpm ?? 250) * ship.speed / KNOT / max;
    this.speedText.textContent = `Ход ${(ship.speed / KNOT).toFixed(1)} уз · ${Math.round(rpm)} об/мин · задано`;
    if (document.activeElement !== this.kn) this.kn.value = orderedKn.toFixed(1);
    const rmax = ship.definition.rudderMax ?? 35;
    const ordered = manual ? h.rudder : ship.rudder * rmax;
    this.rudOrder.setAttribute('transform', `translate(${this.rudderX(ordered)} 0)`);
    this.rudActual.setAttribute('x', this.rudderX((ship.rudderAngle ?? 0) * 180 / Math.PI) - 2);
    const course = this.courseNow();
    this.courseText.textContent = `Курс ${String(Math.round(course) % 360).padStart(3, '0')}° · руль ${Math.abs(Math.round((ship.rudderAngle ?? 0) * 180 / Math.PI))}° · держать`;
    if (document.activeElement !== this.ci) this.ci.value = h.course !== null && manual ? String(Math.round(h.course)).padStart(3, '0') : '';
    this.hold.classList.toggle('on', manual && h.course !== null);
  }
}

export class GunsTool extends Tool {
  constructor(app) {
    super(app, 'guns', 'ОРУДИЯ');
    this.selected = new Set();
    const t = app.ship.turrets;
    if (!t?.mounts.length) { html('p', 'p-hint', this.body, 'У этого корабля нет управляемых установок.'); return; }
    // ---- plan: bow to the right, port side up; 1 m = S px
    const ship = app.ship, L = ship.length, S = 500 / (L + 10), W = 520, H = Math.max(120, (ship.halfBeam * 2 + 26) * S);
    const X = (z) => W / 2 + (z - (ship.zMin + ship.zMax) / 2) * S, Y = (x) => H / 2 - x * S;
    this.X = X; this.Y = Y; this.S = S;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'gunplan' }, this.body);
    this.svg = svg;
    // hull outline from the waterline half-breadths
    const hb = ship.meta.waterline.halfBeam, n = hb.length, pts = [];
    for (let i = 0; i < n; i++) pts.push(`${X(ship.zMax - i / (n - 1) * L)},${Y(hb[i] + 1.5)}`);
    for (let i = n - 1; i >= 0; i--) pts.push(`${X(ship.zMax - i / (n - 1) * L)},${Y(-hb[i] - 1.5)}`);
    el('polygon', { points: pts.join(' '), class: 'gp-hull' }, svg);
    el('line', { x1: X(ship.zMin), y1: H / 2, x2: X(ship.zMax), y2: H / 2, class: 'gp-centre' }, svg);
    const bow = el('text', { x: W - 4, y: H / 2 - 6, class: 'gp-label end' }, svg); bow.textContent = 'нос';
    // arcs of fire of every selected mount, under the glyphs
    this.arcs = el('g', {}, svg);
    this.glyphs = t.mounts.map((m) => {
      const g = el('g', { class: `gp-mount ${m.kind}${small(m) ? ' dp' : ''}`, role: 'button', tabindex: 0, 'aria-label': `${m.data.short} ${m.name}` }, svg);
      const r = m.kind === 'main' || m.kind === 'MT' ? 9 : small(m) ? 4.5 : 6;
      const cx = X(m.pivot.z), cy = Y(m.pivot.x);
      el('circle', { cx, cy, r: r + 7, class: 'gp-hit' }, g);
      const ordered = el('line', { x1: cx, y1: cy, x2: cx, y2: cy, class: 'gp-ordered' }, g);
      const barrels = m.guns.map(() => el('line', { x1: cx, y1: cy, x2: cx, y2: cy, class: 'gp-barrel' }, g));
      el('circle', { cx, cy, r, class: 'gp-body' }, g);
      g.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.pick(m, e.shiftKey || e.ctrlKey); this.drag = true; svg.setPointerCapture(e.pointerId); });
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.pick(m, e.shiftKey); } });
      return { m, g, r, cx, cy, ordered, barrels };
    });
    // a click or drag on the plan lays the selected mounts towards that point
    const toModel = (e) => { const b = svg.getBoundingClientRect(), sx = (e.clientX - b.left) / b.width * W, sy = (e.clientY - b.top) / b.height * H; return { z: (sx - W / 2) / S + (ship.zMin + ship.zMax) / 2, x: (H / 2 - sy) / S }; };
    const lay = (e) => {
      const p = toModel(e);
      for (const m of this.selected) t.train(m, Math.atan2(-(p.x - m.pivot.x), p.z - m.pivot.z) * 180 / Math.PI);
    };
    svg.addEventListener('pointerdown', (e) => { if (this.selected.size) { lay(e); this.drag = true; svg.setPointerCapture(e.pointerId); } });
    svg.addEventListener('pointermove', (e) => { if (this.drag && this.selected.size && e.buttons) lay(e); });
    svg.addEventListener('pointerup', () => { this.drag = false; });

    // ---- groups: one button per calibre, all mounts, none
    const groups = new Map();
    for (const m of t.mounts) { if (!groups.has(m.data.short)) groups.set(m.data.short, []); groups.get(m.data.short).push(m); }
    const gb = html('div', 'tool-grid', this.body);
    for (const [short, list] of groups) {
      const b = html('button', 'p-btn', gb, `Все ${short}`); b.type = 'button';
      b.addEventListener('click', () => { this.selected = new Set(list); this.refresh(); });
    }
    const all = html('button', 'p-btn', gb, 'Все установки'); all.type = 'button';
    all.addEventListener('click', () => { this.selected = new Set(t.mounts); this.refresh(); });
    const none = html('button', 'p-btn', gb, 'Снять выбор'); none.type = 'button';
    none.addEventListener('click', () => { this.selected.clear(); this.refresh(); });
    // ---- one order for the whole selection
    this.info = html('div', 'gp-info', this.body);
    const br = html('div', 'tool-row', this.body);
    html('span', 'tool-read', br, 'Всем: курсовой угол');
    const bi = html('input', 'tool-num', br); bi.type = 'text'; bi.inputMode = 'decimal';
    bi.title = 'Градусы от носа: плюс — правый борт, минус — левый'; bi.setAttribute('aria-label', 'Курсовой угол всех выбранных, градусы');
    html('span', 'tool-unit', br, '°');
    bi.addEventListener('change', () => { const v = parseFloat(bi.value.replace(',', '.')); if (Number.isFinite(v)) for (const m of this.selected) t.train(m, v); bi.value = ''; bi.blur(); });
    html('span', 'tool-read right', br, 'возвышение');
    const ei = html('input', 'tool-num small', br); ei.type = 'text'; ei.inputMode = 'decimal';
    ei.title = 'Все стволы всех выбранных установок'; ei.setAttribute('aria-label', 'Возвышение всех выбранных, градусы');
    html('span', 'tool-unit', br, '°');
    ei.addEventListener('change', () => { const v = parseFloat(ei.value.replace(',', '.')); if (Number.isFinite(v)) for (const m of this.selected) t.elevate(m, v); ei.value = ''; ei.blur(); });
    const ab = html('div', 'tool-grid', this.body);
    for (const [label, fn] of [['По-походному', (m) => t.park(m)], ['Угол заряжания', (m) => t.loadAngle(m)], ['Стволы 0°', (m) => t.elevate(m, 0)]]) {
      const b = html('button', 'p-btn', ab, label); b.type = 'button';
      b.addEventListener('click', () => { for (const m of this.selected) fn(m); });
    }
    // ---- each selected mount on its own: bearing, and every barrel that elevates separately
    this.list = html('div', 'gp-list', this.body);
    html('p', 'p-hint', this.body, 'Щелчок по установке — выбрать (Shift или Ctrl — добавить), щелчок или протяжка по схеме — навести выбранные на точку. В списке ниже каждой установке можно задать свой курсовой угол и возвышение каждого ствола. Скорости и секторы как у реальных установок: башни главного калибра Ямато поворачиваются на 2°/с, Бисмарка — на 5°/с; стволы главного и среднего калибра поднимаются по отдельности, у спаренных 10,5 см и 12,7 см — в одной люльке. 3,7-см, 2-см и 25-мм автоматы — зенитные пулемёты, ими не управляют.');
  }
  pick(m, add) {
    if (!add) this.selected = new Set([m]);
    else if (this.selected.has(m)) this.selected.delete(m); else this.selected.add(m);
    this.refresh();
  }
  refresh() {
    const t = this.app.ship.turrets;
    if (!t?.mounts.length || !this.glyphs) return;
    for (const gl of this.glyphs) gl.g.classList.toggle('on', this.selected.has(gl.m));
    const sel = [...this.selected].sort((a, b) => b.pivot.z - a.pivot.z || b.pivot.x - a.pivot.x);
    // arcs of fire of all selected mounts
    this.arcs.replaceChildren();
    for (const m of sel) {
      const cx = this.X(m.pivot.z), cy = this.Y(m.pivot.x), r = small(m) ? 22 : 34;
      const dir = (b) => [cx + Math.cos(b * Math.PI / 180) * r, cy + Math.sin(b * Math.PI / 180) * r];
      const a0 = m.rest + m.lo, a1 = m.rest + m.hi, [x0, y0] = dir(a0), [x1, y1] = dir(a1);
      el('path', { d: `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1} Z`, class: 'gp-arc' }, this.arcs);
    }
    // per-mount rows
    this.list.replaceChildren();
    this.rows = sel.map((m) => {
      const row = html('div', 'gp-row', this.list);
      html('span', 'gp-name', row, `${m.data.short} ${m.name}`);
      const b = html('input', 'tool-num small', row); b.type = 'text'; b.inputMode = 'decimal';
      b.title = 'Курсовой угол: плюс — правый борт, минус — левый'; b.setAttribute('aria-label', `${m.name}: курсовой угол`);
      b.addEventListener('change', () => { const v = parseFloat(b.value.replace(',', '.')); if (Number.isFinite(v)) t.train(m, v); b.blur(); });
      html('span', 'tool-unit', row, '°');
      const now = html('span', 'gp-now', row);
      // (a mount that only trains - A-150's open 10 cm mounts - has no barrels of its own to elevate)
      const elev = (!m.guns.length ? [] : m.data.independent ? m.guns.map((_, i) => i) : [null]).map((gi) => {
        const i = html('input', 'tool-num small', row); i.type = 'text'; i.inputMode = 'decimal';
        i.title = gi === null ? 'Возвышение (стволы в одной люльке)' : `Возвышение ствола ${gi + 1}`; i.setAttribute('aria-label', `${m.name}: ${i.title}`);
        i.addEventListener('change', () => { const v = parseFloat(i.value.replace(',', '.')); if (Number.isFinite(v)) t.elevate(m, v, gi); i.blur(); });
        return { i, gi };
      });
      html('span', 'tool-unit', row, '°');
      return { m, b, now, elev };
    });
  }
  update() {
    if (!this.open || !this.glyphs) return;
    const t = this.app.ship.turrets;
    for (const gl of this.glyphs) {
      const m = gl.m, b = t.bearing(m) * Math.PI / 180, ob = t.orderedBearing(m) * Math.PI / 180;
      const len = m.kind === 'main' || m.kind === 'MT' ? 22 : small(m) ? 9 : 14;
      // barrels side by side, shortened by their elevation (seen from above)
      m.guns.forEach((g, i) => {
        const off = (i - (m.guns.length - 1) / 2) * (small(m) ? 0 : 2.6), l = len * Math.cos(g.elev * Math.PI / 180);
        const ox = -Math.sin(b) * off, oy = Math.cos(b) * off;
        gl.barrels[i].setAttribute('x1', gl.cx + ox); gl.barrels[i].setAttribute('y1', gl.cy + oy);
        gl.barrels[i].setAttribute('x2', gl.cx + ox + Math.cos(b) * l); gl.barrels[i].setAttribute('y2', gl.cy + oy + Math.sin(b) * l);
      });
      const moving = !t.settled(m);
      gl.ordered.setAttribute('x2', gl.cx + Math.cos(ob) * (len + 6)); gl.ordered.setAttribute('y2', gl.cy + Math.sin(ob) * (len + 6));
      gl.ordered.style.display = moving ? '' : 'none';
      gl.g.classList.toggle('moving', moving);
    }
    const sel = [...this.selected];
    if (!sel.length) { this.info.textContent = 'Выберите установку на схеме или группу кнопкой.'; return; }
    const m = sel[0];
    this.info.textContent = sel.length === 1
      ? `${m.data.label} · ${m.name} · сектор ${bearingText(m.rest + m.lo)} — ${bearingText(m.rest + m.hi)} · ${m.data.train}°/с по горизонту, ${m.data.elevRate}°/с по вертикали`
      : `Выбрано установок: ${sel.length}. Общий приказ — в строке ниже, свой каждой — в списке.`;
    for (const r of this.rows ?? []) {
      if (document.activeElement !== r.b) r.b.value = Math.round(t.orderedBearing(r.m));
      r.now.textContent = `${bearingText(t.bearing(r.m))} · ${r.m.guns.map((g) => g.elev.toFixed(1)).join(' / ')}°`;
      for (const { i, gi } of r.elev) if (document.activeElement !== i) i.value = (gi === null ? r.m.guns[0].target : r.m.guns[gi].target).toFixed(1);
    }
  }
}
