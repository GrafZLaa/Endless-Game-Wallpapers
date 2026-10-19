// Charts of the final scenes: where the ships were, with the times. Tracks are digitized from published track
// charts (research/user-refs): Bismarck's last battle from the NavWeaps/INRO chart of Garzke, Dulin and Jurens
// (assets/map/bismarck-final-battle.json, tools/digitize_final_battle.py), the Ten-Go force and Task Force 58 from
// the USSBS track chart (Campaigns of the Pacific War). Lines drawn dashed are an order of events, not a plotted
// track. The ships and aircraft of the scene itself are drawn live by map.js from their places in the scene.
export const CHARTS = {
  bismarckLast: {
    name: 'Последний бой 27 мая',
    // the battle area, 08:08-10:45: some 35 x 30 km (the tabs and the wheel go out to the Atlantic)
    view: { lat: [47.99, 48.33], lon: [-16.62, -15.88] },
    battle: 'assets/map/bismarck-final-battle.json',
    colours: { Bismarck: '#ff8f80', 'King George V': '#ffd166', Rodney: '#f28ff0', Norfolk: '#7fb8ff', Dorsetshire: '#8ee68e' },
    places: [
      // the place of the sinking on the chart of the battle, the position usually given (the scene)
      { lat: 48 + 10 / 60, lon: -(16 + 12 / 60), kind: 'sink', label: 'Опрокинулся и затонул 10:39–10:40', note: '48°10′ с. ш. 16°12′ з. д. · историческая оценка места гибели; не точные координаты останков' },
      { lat: 48 + 9 / 60, lon: -(16 + 7 / 60), kind: 'wreck', label: 'по KBismarck: 48°09′ с. ш. 16°07′ з. д.', note: 'квадрат BE 5336' },
      { lat: 49 + 33 / 60, lon: -(21 + 47 / 60), kind: 'point', label: '26.05 10:30 · найден «Каталиной» Z/209', note: '≈49°33′ с. ш. 21°47′ з. д. · KBismarck' },
      { lat: 48.39, lon: -4.49, kind: 'port', label: 'Брест' },
    ],
    tracks: [
      { name: 'Bismarck 24–27 мая', color: '#ff8f80', dashed: true, pts: [[63 + 20 / 60, -(31 + 50 / 60)], [49 + 33 / 60, -(21 + 47 / 60)], [48.06, -15.99]],
        times: { 0: '24.05 05:55 · бой в Датском проливе' } },
    ],
    arrows: [],
  },
  // The Battle of the Philippine Sea, 19 June 1944: positions of the losses as usually given (Wikipedia, Pacific
  // Wrecks). TF 58 stood some 300 nm east of the Mobile Fleet, west of Saipan and Guam (its position is drawn
  // roughly, from the general accounts).
  taihoLast: {
    name: 'Филиппинское море · 19 июня 1944',
    view: { lat: [9.5, 17], lon: [134.5, 147] },
    places: [
      { lat: 12 + 5 / 60, lon: 138 + 12 / 60, kind: 'sink', label: 'Тайхо затонул 19.06 16:28', note: '12°05′ с. ш. 138°12′ в. д. · Pacific Wrecks, Wikipedia; обломки не найдены' },
      { lat: 11 + 40 / 60, lon: 137 + 40 / 60, kind: 'point', label: '≈14:00 затонул «Сёкаку»', note: '≈11°40′ с. ш. 137°40′ в. д. · торпеды USS Cavalla в 11:22' },
      { lat: 15.18, lon: 145.75, kind: 'port', label: 'Сайпан' },
      { lat: 13.45, lon: 144.75, kind: 'port', label: 'Гуам' },
      { lat: 14.2, lon: 143.2, kind: 'point', label: '≈ TF 58 · к западу от Марианских островов', note: 'положение приблизительное' },
    ],
    tracks: [],
    arrows: [
      { from: [12.4, 138.6], to: [14.0, 142.8], color: '#ff8f80', label: 'Японские ударные волны: «Великая марианская охота на индеек», 19.06' },
    ],
  },
  yamatoLast: {
    name: 'Операция Ten-Go',
    view: { lat: [25.8, 34.6], lon: [125.5, 133.5] },
    places: [
      { lat: 30 + 22 / 60, lon: 128 + 4 / 60, kind: 'sink', label: 'Ямато затонул 7.04 14:23', note: '30°22′ с. ш. 128°04′ в. д. · USSBS; обломки ≈340 м, две части' },
      { lat: 30 + 47 / 60, lon: 128 + 8 / 60, kind: 'point', label: '12:48 · затонул «Хамакадзэ»', note: '30°47′ с. ш. 128°08′ в. д. · USSBS' },
      { lat: 34.05, lon: 131.8, kind: 'port', label: 'Токуяма' },
      { lat: 26.5, lon: 127.9, kind: 'port', label: 'Окинава' },
    ],
    tracks: [
      // USSBS track chart: the times are those written on it (day/hour)
      { name: 'Соединение Ten-Go', color: '#ff8f80', dashed: false,
        pts: [[34.03, 131.8], [33.53, 132.01], [32.96, 132.25], [32.88, 132.04], [31.93, 132.2], [31.5, 131.77], [31.03, 130.95], [31.01, 129.83], [31.15, 128.98], [31.24, 128.25], [31.1, 128.27], [30.88, 128.08], [30.7, 128.12], [30.53, 128.06], [30.35, 128.07]],
        times: { 0: '6.04 15:00 Токуяма', 1: 'замечены B-29', 2: '17:10 пролив Бунго', 3: 'радиолокационный контакт подводных лодок TF 17', 4: '22:00', 5: '7.04 00:00', 7: '06:00', 8: '08:20 обнаружены самолётом с «Эссекса»', 9: '10:17 огонь по летающей лодке', 11: '12:00 под ударом с воздуха' } },
      { name: 'Задуманный путь к Окинаве', color: 'rgba(255,143,128,.55)', dashed: true, pts: [[30.88, 128.08], [28.7, 126.65], [26.45, 127.75]] },
      { name: 'TF 58', color: '#7fb8ff', dashed: false,
        pts: [[27.1, 130.33], [26.61, 129.81], [26.68, 129.21], [27.0, 129.7], [27.31, 129.55], [27.55, 129.81], [27.48, 130.2]],
        times: { 0: 'TF 58 · 6.04 20:00', 1: '7.04 00:00', 2: '04:00', 3: '06:00', 4: '08:00', 5: '12:00 · ударные волны с 10:00', 6: '16:00' } },
    ],
    arrows: [
      { from: [27.4, 129.6], to: [30.75, 128.3], color: '#7fb8ff', label: 'TG 58.1 и 58.3: взлёт 10:00, 280 самолётов, атака с 12:32' },
      { from: [27.3, 129.75], to: [30.55, 128.25], color: '#7fb8ff', label: 'TG 58.4 (Yorktown, Intrepid, Langley): атака 13:33' },
    ],
  },
};

// degrees -> 48°09′ с. ш.
export function dm(v, pos, neg) {
  const a = Math.abs(v), d = Math.floor(a + 1e-9), m = Math.round((a - d) * 60);
  return `${d + (m === 60 ? 1 : 0)}°${String(m % 60).padStart(2, '0')}′ ${v >= 0 ? pos : neg}`;
}
