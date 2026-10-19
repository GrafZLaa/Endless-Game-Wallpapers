// The hull as the battle left it, kept between visits. Cutting the plating open round some hundreds of holes takes
// seconds on every load (Bismarck ~4 s), and the result depends only on the model, the damage profile, where the
// holes landed and the cutting code - all of which go into a signature: when any of them changes the hull is cut
// again and the store is overwritten. One entry per final scene, in IndexedDB; anything that fails falls back to
// cutting, so the store is only ever a shortcut.
const DB = 'naval-voyages-damage', STORE = 'cut';
// (bump when damage-geometry.js's cutting changes in a way the signature cannot see)
export const CUT_CODE = 'cut-v2';   // v2: folds split large polygons before bending them

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function cacheGet(key) {
  try {
    const db = await open();
    return await new Promise((resolve) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key);
      q.onsuccess = () => resolve(q.result ?? null); q.onerror = () => resolve(null);
    });
  } catch { return null; }
}

export async function cachePut(key, value) {
  try { const db = await open(); db.transaction(STORE, 'readwrite').objectStore(STORE).put(value, key); } catch { /* a shortcut only */ }
}

// FNV-1a, enough to tell one state of the inputs from another
export function signature(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + ':' + text.length;
}
