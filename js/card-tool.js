// The ship's card (key I): what is known of the ship in focus - in short, her figures (and where the model
// departs from them), her service and her end, the scenes of her here, her wreck, the model, the sources - and
// a line on each ship about her in the scene. Content: ship-cards.js.
import { DrawingCompare } from './drawing-compare.js';
import { Tool } from './controls.js';
import { SHIP_CARDS, COMPANION_NOTES } from './ship-cards.js';
import { SHIP_STORIES } from './ship-stories.js';
import { SCENARIOS } from './env.js';
import { VESSEL_SCENARIOS } from './vessels.js';

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class CardTool extends Tool {
  constructor(app) {
    super(app, 'card', 'КОРАБЛЬ · ИСТОРИЧЕСКАЯ СПРАВКА');
    this.tab = 'about';
    this.bar = document.createElement('div'); this.bar.className = 'card-tabs'; this.body.append(this.bar);
    this.content = document.createElement('div'); this.content.className = 'card-body'; this.body.append(this.content);
    // the drawings of the model (tools/card-scans.cjs): side, top, front, in each paint scanned
    fetch('assets/cards/index.json').then((r) => r.json()).then((j) => { this.drawings = j; if (this.open) this.refresh(); }).catch(() => { this.drawings = {}; });
    this.tabs = [['about', 'Кратко'], ['history', 'История'], ['drawings', 'Чертежи'], ['specs', 'Характеристики'], ['scenes', 'Сцены'], ['wreck', 'Останки'], ['model', 'Модель'], ['sources', 'Источники'], ['others', 'Рядом']].map(([id, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'p-btn'; b.textContent = label;
      b.addEventListener('click', () => { this.tab = id; this.refresh(); b.blur(); });
      this.bar.append(b); return [id, b];
    });
  }
  card() { return SHIP_CARDS[this.app.ship.id] ?? null; }
  show(on = !this.open) { super.show(on); if (!on) { this.comparator?.dispose(); this.comparator=null; } }
  refresh() {
    this.comparator?.dispose(); this.comparator=null;
    const c = this.card(), app = this.app;
    for (const [id, b] of this.tabs) {
      b.classList.toggle('on', id === this.tab);
      b.classList.toggle('hidden', !c || (id === 'wreck' && !c.wreck) || (id === 'others' && app.fleet.length < 2 && !app.aircraft));
    }
    if (!c) { this.content.innerHTML = '<p>Для этого корабля справки нет.</p>'; return; }
    let h = `<h3>${esc(c.title)}</h3><p class="card-kind">${esc(c.kind)}</p>`;
    if (this.tab === 'about') {
      h += `<p>${esc(c.lead)}</p>`;
      const sc = SCENARIOS[app.settings.scenario];
      if (sc) h += `<p class="card-now"><b>Сейчас на экране:</b> ${esc(sc.caption.join(' · '))}</p>`;
      h += `<p class="card-key">${c.specs.slice(0, 4).map(([k, v]) => `<span>${esc(k)}</span> ${esc(v)}`).join('<br>')}</p>`;
    } else if (this.tab === 'specs') {
      h += `<table class="card-table">${c.specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
    } else if (this.tab === 'history') {
      // the story told at length, then the dates at a glance
      const story = SHIP_STORIES[app.ship.id] ?? [];
      h += story.map(([head, text]) => `<h4>${esc(head)}</h4><p>${esc(text)}</p>`).join('');
      h += `<h4>Хронология</h4><table class="card-table card-hist">${c.history.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`;
    } else if (this.tab === 'drawings') {
      const list = this.drawings?.[app.ship.id] ?? [];
      const skins = [...new Set(list.map((d) => d.skin))];
      if(this.drawingVessel!==app.ship.id){this.skin=app.skinId;this.drawingVessel=app.ship.id;}
      this.skin = skins.includes(this.skin) ? this.skin : skins[0] ?? null;
      if (skins.length > 1) h += `<div class="card-skins">${skins.map((s) => `<button type="button" class="p-btn${s === this.skin ? ' on' : ''}" data-skin="${esc(s)}">${esc(app.skinList?.find(k=>k.id===s)?.name??s)}</button>`).join('')}</div>`;
      const pick = (view) => list.find((d) => d.view === view && d.skin === this.skin) ?? list.find((d) => d.view === view);
      const shown = ['side', 'top', 'front', 'rear'].map(pick).filter(Boolean);
      h += '<h4>Сравнение размеров</h4><div class="drawing-compare"></div><details><summary>Отдельные сканы</summary>';
      const names={side:'Правый борт',top:'Сверху',front:'С носа',rear:'С кормы'};
      h += shown.length ? '<div class="card-views">'+shown.map((d) => `<figure class="card-view card-view-${d.view}"><img class="card-draw card-draw-${d.view}" src="${esc(d.file)}" loading="lazy" decoding="async" alt="${esc(names[d.view]??d.view)}" title="Щелчок — во весь экран"><figcaption>${esc(names[d.view]??d.view)}</figcaption></figure>`).join('') + '</div><p class="p-hint">Ортогональные виды самой модели программы, в её метрах: длина и ширина измерены по модели, КВЛ — расчётная ватерлиния. Это скан модели, а не исторический чертёж.</p>' : '<p>Чертежей этого корабля ещё нет.</p>';
      h += '</details>';
    } else if (this.tab === 'scenes') {
      const list = VESSEL_SCENARIOS[app.ship.id] ?? [];
      h += list.length ? `<ul class="card-list">${list.map((id) => { const s = SCENARIOS[id]; return `<li${id === app.settings.scenario ? ' class="on"' : ''}><b>${esc(s.name)}</b><br>${esc(s.caption.join(' · '))}</li>`; }).join('')}</ul><p class="p-hint">Сцену можно выбрать в «Пульте» → «Сцена». Источники и допущения каждой сцены — там же, «О сцене».</p>` : '<p>Отдельных исторических сцен для этого корабля пока нет. Он доступен в свободном режиме.</p>';
    } else if (this.tab === 'wreck') {
      h += `<p>${esc(c.wreck)}</p>`;
    } else if (this.tab === 'model') {
      h += `<p>${esc(c.model)}</p>`;
    } else if (this.tab === 'sources') {
      h += `<ul class="card-list">${c.sources.map((s) => `<li>${typeof s==='string'?esc(s):`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`}</li>`).join('')}</ul><p class="p-hint">Подробные выписки, расхождения источников и расчёты — в HISTORICAL_NOTES.html и FINAL_MOMENTS.html рядом с программой.</p>`;
    } else if (this.tab === 'others') {
      const names = [...new Set([...app.fleet.filter((s) => s !== app.ship).map((s) => s.callsign ?? s.definition.name), ...(app.aircraft ? ['Swordfish'] : [])])];
      h += names.length ? `<ul class="card-list">${names.map((n) => `<li><b>${esc(n)}</b><br>${esc(COMPANION_NOTES[n] ?? COMPANION_NOTES[n.split(' ')[0]] ?? '—')}</li>`).join('')}</ul>` : '<p>В этой сцене других кораблей нет.</p>';
    }
    this.content.innerHTML = h;
    this.root.classList.toggle('wide', this.tab === 'drawings' || this.tab === 'history');
    if(this.tab==='drawings') this.comparator=new DrawingCompare(this.content.querySelector('.drawing-compare'), app.ship.id, this.compareState??=( {} ));
    for (const b of this.content.querySelectorAll('[data-skin]')) b.addEventListener('click', () => { this.skin = b.dataset.skin; this.refresh(); });
    for (const im of this.content.querySelectorAll('.card-draw')) im.addEventListener('click', () => {
      const v = document.createElement('div'); v.className = 'card-lightbox'; v.innerHTML = `<img src="${im.getAttribute('src')}">`;
      v.addEventListener('click', () => v.remove()); document.body.append(v);
    });
  }
}
