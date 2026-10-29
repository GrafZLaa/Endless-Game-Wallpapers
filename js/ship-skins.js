// Explicit paint overrides the scene for this ship only. Free mode starts with
// the imported model's base paint; battle paint is never a universal default.
const SCENE_PAINT = {
  bismarck: { may24:'may24', may24after:'may24', may26:'may27last', may27:'may27last', bismarckLast:'may27last' },
  yamato: { yamato45:'yamatoTengo', yamatoLast:'yamatoTengo' },
  scharnhorst: { scharnhorstLast:'scharnhorstNorthCape' },
};

export function resolveSkin(catalog, vessel, choice = 'auto', scenario = 'free') {
  const available = catalog.filter(k => (k.vessel ?? 'bismarck') === vessel);
  const explicit = choice !== 'auto' && available.find(k => k.id === choice);
  return explicit || available.find(k => k.id === (SCENE_PAINT[vessel]?.[scenario] ?? vessel + 'Base')) || null;
}
