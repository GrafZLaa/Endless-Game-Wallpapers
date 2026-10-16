// Saved free-camera views. The browser keeps them in localStorage and sends them to server.js, which writes
// views.json next to index.html (and into the Wallpaper Engine copy), where the wallpaper reads them. In the
// Windows application (app/NavalVoyages.cs) the window itself writes the file, asked over chrome.webview.
const KEY = 'naval-views';

export class SavedViews {
  constructor() { this.list = []; }

  async load() {
    let local = [], file = [];
    try { local = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* storage unavailable */ }
    try { const r = await fetch('views.json', { cache: 'no-store' }); if (r.ok) file = await r.json(); } catch { /* no file yet */ }
    const byName = new Map();
    for (const v of [...file, ...local]) if (valid(v)) {
      const old = byName.get(v.name);
      if (!old || (v.saved ?? 0) >= (old.saved ?? 0)) byName.set(v.name, v);
    }
    this.list = [...byName.values()].sort((a, b) => (a.saved ?? 0) - (b.saved ?? 0));
    return this.list;
  }

  get(name) { return this.list.find((v) => v.name === name) ?? null; }
  latest() { return this.list.at(-1) ?? null; }

  save(view) {
    this.list = this.list.filter((v) => v.name !== view.name);
    this.list.push({ ...view, saved: Date.now() });
    return this.persist();
  }

  remove(name) { this.list = this.list.filter((v) => v.name !== name); return this.persist(); }

  async persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.list)); } catch { /* storage unavailable */ }
    const host = window.chrome?.webview;
    if (host) return new Promise((resolve) => {
      const id = Math.random().toString(36).slice(2);
      const done = (ok) => { host.removeEventListener('message', reply); clearTimeout(timer); resolve(ok); };
      const reply = (e) => { if (e.data?.type === 'views' && e.data.id === id) done(!!e.data.ok); };
      const timer = setTimeout(() => done(false), 4000);
      host.addEventListener('message', reply);
      host.postMessage({ type: 'views', id, list: this.list });
    });
    try {
      const r = await fetch('api/views', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.list) });
      return r.ok;
    } catch { return false; }
  }
}

function valid(v) {
  return v && typeof v.name === 'string' && Array.isArray(v.pivot) && v.pivot.length === 3 && v.pivot.every(Number.isFinite)
    && ['yaw', 'pitch', 'dist'].every((k) => Number.isFinite(v[k]));
}
