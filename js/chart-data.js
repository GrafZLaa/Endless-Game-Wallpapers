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
  // Midway, 4-5 June 1942 (Midway time, UTC-12): where Kaga and Akagi went down, by combinedfleet TROM; their
  // wrecks found in October 2019 by R/V Petrel (Kaga ~5,400 m, Akagi ~5,490 m). The atoll for scale.
  kagaLast: {
    name: 'Мидуэй · 4–5 июня 1942',
    view: { lat: [27.6, 31.6], lon: [-180.6, -176.4] },
    places: [
      { lat: 30 + 23.3 / 60, lon: -(179 + 17.2 / 60), kind: 'sink', label: 'Кага затонул 4.06 19:25', note: '30°23,3′ с. ш. 179°17,2′ з. д. · combinedfleet TROM; обломки найдены в 2019 г., ~5 400 м' },
      { lat: 30 + 30 / 60, lon: -(178 + 40 / 60), kind: 'sink', label: 'Акаги затонул 5.06 05:20', note: '30°30′ с. ш. 178°40′ з. д. · combinedfleet TROM; обломки найдены в 2019 г., ~5 490 м' },
      { lat: 28.21, lon: -177.37, kind: 'port', label: 'Атолл Мидуэй' },
    ],
    tracks: [],
    arrows: [],
  },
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
  // Shinano's only voyage, 28-29 November 1944 (combinedfleet TROM; Wikipedia): out of Tokyo Bay for Kure,
  // torpedoed by Archerfish at 03:09-03:20 (Abe's 03:34 report: 32-55.5'N, 137-37'E), turned for Shiono Point,
  // sank at 10:57 at 33°07'N 137°04'E. The track is drawn through those points only.
  shinanoLast: {
    name: 'Рейс «Синано» · 28–29 ноября 1944',
    view: { lat: [32.2, 35.6], lon: [135.0, 140.4] },
    places: [
      { lat: 33 + 7 / 60, lon: 137 + 4 / 60, kind: 'sink', label: 'Синано затонул 29.11 10:57', note: '33°07′ с. ш. 137°04′ в. д. · combinedfleet TROM; обломки не найдены' },
      { lat: 32 + 55.5 / 60, lon: 137 + 37 / 60, kind: 'point', label: '03:09–03:20 · четыре торпеды «Арчерфиша»', note: '32°55,5′ с. ш. 137°37′ в. д. · донесение Абэ в 03:34' },
      { lat: 35.28, lon: 139.67, kind: 'port', label: 'Йокосука' },
      { lat: 33.43, lon: 135.76, kind: 'port', label: 'Мыс Сиономисаки' },
    ],
    tracks: [
      { name: '«Синано» и эсминцы', color: '#ff8f80', dashed: false,
        pts: [[35.28, 139.67], [34.9, 139.75], [33.6, 138.6], [32.925, 137.617], [33.117, 137.067]],
        times: { 0: '28.11 13:30 Йокосука', 3: '29.11 03:09 торпеды', 4: '10:57 затонул' } },
      { name: 'Шли к Куре', color: 'rgba(255,143,128,.55)', dashed: true, pts: [[33.117, 137.067], [33.43, 135.76], [34.24, 132.55]] },
    ],
    arrows: [],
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
CHARTS.akagiLast = CHARTS.kagaLast;
// HYPOTHESES (env.js): the unbuilt designs' invented ends. H-44 in the Gulf of Gdańsk off Hel, 12 April 1945 (GEBCO
// 2020: 104 m); A-150 north-west of Okinawa, 8 April 1945 (GEBCO 2020: ~1 620 m, the Okinawa Trough), where TF 54
// would have met Yamato had the carriers not struck first.
CHARTS.hannoverLast = {
  name: 'Гданьский залив · 12 апреля 1945 · гипотеза',
  view: { lat: [54.25, 55.05], lon: [18.3, 19.95] },
  places: [
    { lat: 54 + 49 / 60, lon: 19 + 4 / 60, kind: 'sink', label: 'H-44 затонул 12.04 06:55 (гипотеза)', note: '54°49′ с. ш. 19°04′ в. д. · глубина 104 м по GEBCO 2020 · место и время придуманы' },
    { lat: 54.608, lon: 18.801, kind: 'port', label: 'Хель' },
    { lat: 54.52, lon: 18.55, kind: 'port', label: 'Готенхафен (Гдыня)' },
    { lat: 54.35, lon: 18.65, kind: 'port', label: 'Данциг' },
    { lat: 54.64, lon: 19.89, kind: 'port', label: 'Пиллау' },
  ],
  tracks: [],
  arrows: [{ from: [55.0, 19.7], to: [54.86, 19.15], color: '#ff8f80', label: 'Торпедоносцы A-20 и штурмовики Ил-2 Балтийского флота · с моря (гипотеза)' }],
};
CHARTS.satsumaLast = {
  name: 'Северо-западнее Окинавы · 8 апреля 1945 · гипотеза',
  view: { lat: [25.8, 28.6], lon: [125.2, 128.4] },
  places: [
    { lat: 27.1, lon: 126.4, kind: 'sink', label: 'A-150 затонул 8.04 02:52 (гипотеза)', note: '27°06′ с. ш. 126°24′ в. д. · глубина ~1 620 м по GEBCO 2020 · место и время придуманы' },
    { lat: 26.35, lon: 127.74, kind: 'port', label: 'Окинава · пляжи Хагуси' },
    { lat: 26.9, lon: 126.85, kind: 'point', label: '≈ TF 54 Дейо (гипотеза)', note: 'старые линкоры и крейсера обстрела Окинавы; 7 апреля их готовили против «Ямато»' },
  ],
  tracks: [],
  arrows: [{ from: [28.4, 125.5], to: [27.15, 126.35], color: '#ff8f80', label: 'Ночной прорыв A-150 к Окинаве (гипотеза)' }],
};

// The Denmark Strait, 23-24 May 1941. The German line is drawn dashed, an order of events along the course of
// ~220° the scene uses: the place of Suffolk's sighting on the evening of the 23rd is not given in the sources
// used here, only "close to the ice edge". The place of the action is the one usually quoted (Hood blew up at
// ~06:00); her wreck, found by Mearns in 2001 at ~2,800 m, is not published to the minute. British approach:
// course 240° at 28 kn, turned towards at 05:37 (Wikipedia, Battle of the Denmark Strait; KBismarck).
CHARTS.may24 = {
  name: 'Датский пролив · 23–24 мая 1941',
  view: { lat: [61.6, 68.2], lon: [-40, -19] },
  places: [
    { lat: 63 + 20 / 60, lon: -(31 + 50 / 60), kind: 'sink', label: 'Hood взорвался ≈06:00 (UTC+2)', note: '63°20′ с. ш. 31°50′ з. д. · обычно приводимое место боя; обломки найдены в 2001 г. на ≈2800 м, точное место не публикуется' },
    { lat: 64.15, lon: -21.94, kind: 'port', label: 'Рейкьявик' },
  ],
  tracks: [
    { name: 'Bismarck и Prinz Eugen', color: '#ff8f80', dashed: true,
      pts: [[67.3, -25.8], [66.4, -27.2], [65.3, -28.9], [64.3, -30.4], [63 + 20 / 60, -(31 + 50 / 60)], [62.64, -33.1]],
      times: { 0: '23.05 ≈19:20 · у кромки льда, «Саффолк»', 4: '24.05 05:35–06:00 · бой', 5: '08:00 · после боя, нефтяной след' } },
  ],
  arrows: [
    { from: [63.6, -29.6], to: [63.12, -31.62], color: '#7fb8ff', label: 'Hood и Prince of Wales: 240°, в 05:37 — 280°, в 05:49 — 300°' },
    { from: [66.5, -25.9], to: [64.1, -30.0], color: 'rgba(127,184,255,.6)', label: 'Norfolk и Suffolk за кормой' },
  ],
};
CHARTS.may24after = CHARTS.may24;
// 26 May 1941: Somerville's despatch (KBismarck transcription) gives Ark Royal's places when she flew off the
// strikes and the Catalina's sighting; Bismarck's evening position is not given anywhere used here (the scene's is
// an estimate, env.js may26).
CHARTS.may26 = {
  name: '26 мая 1941 · атака «Арк Ройала»',
  view: { lat: [45.8, 50.6], lon: [-23.5, -13.2] },
  places: [
    { lat: 49 + 33 / 60, lon: -(21 + 47 / 60), kind: 'point', label: '10:30 · найден «Каталиной» Z/209', note: '49°33′ с. ш. 21°47′ з. д.' },
    { lat: 47.5, lon: -19.0, kind: 'point', label: '15:25 · «Каталина» потеряла контакт', note: '47°30′ с. ш. 19°00′ з. д. (место самолёта)' },
    { lat: 49 + 35 / 60, lon: -(18 + 30 / 60), kind: 'force', label: '14:50 · «Арк Ройал»: первый удар (по «Шеффилду»)', note: '49°35′ с. ш. 18°30′ з. д.' },
    { lat: 48 + 35 / 60, lon: -(16 + 54 / 60), kind: 'force', label: '19:15 · «Арк Ройал»: второй удар, 15 «Суордфишей»', note: '48°35′ с. ш. 16°54′ з. д. · Сомервилл, п. 32' },
    { lat: 48 + 10 / 60, lon: -(16 + 12 / 60), kind: 'sink', label: '27.05 10:40 · затонул', note: '48°10′ с. ш. 16°12′ з. д.' },
  ],
  tracks: [
    { name: 'Bismarck', color: '#ff8f80', dashed: true, pts: [[49 + 33 / 60, -(21 + 47 / 60)], [47.5, -19.0], [47.2, -16.0], [48.06, -15.99]],
      times: { 2: '20:55–21:25 · торпеда, рули заклинило', 3: '27.05 08:08' } },
  ],
  arrows: [
    { from: [48 + 35 / 60, -(16 + 54 / 60)], to: [47.3, -16.1], color: '#7fb8ff', label: 'Ударная группа: 19:15 взлёт, 20:55 атака' },
  ],
};
// 27 May at 08:43: the same chart of the last battle; the ships of the scene stand where Tovey's despatch and the
// INRO chart put them at that minute (vessels.js FINAL_FLEETS.may27)
CHARTS.may27 = { ...CHARTS.bismarckLast, name: 'Последний бой 27 мая · 08:43' };
// Ten-Go at 12:20, before the first wave: the same USSBS chart
CHARTS.yamato45 = { ...CHARTS.yamatoLast, name: 'Ten-Go · 7 апреля 1945, 12:20' };

// degrees -> 48°09′ с. ш.
export function dm(v, pos, neg) {
  const a = Math.abs(v), d = Math.floor(a + 1e-9), m = Math.round((a - d) * 60);
  return `${d + (m === 60 ? 1 : 0)}°${String(m % 60).padStart(2, '0')}′ ${v >= 0 ? pos : neg}`;
}

// Roma's last voyage, 9 September 1943: from La Spezia (sailed ~03:00) for La Maddalena, turned back west along the
// north coast of Sardinia on news that the Germans held it, attacked off the Asinara from ~15:30 (Bagnasco & de
// Toro; Wikipedia). The track is drawn through the places named, not plotted from a log.
CHARTS.romaLast = {
  name: 'Залив Асинара · 9 сентября 1943',
  view: { lat: [38.4, 44.6], lon: [6.2, 11.4] },
  places: [
    { lat: 41 + 9.5 / 60, lon: 8 + 17.6 / 60, kind: 'sink', label: 'Roma затонул ≈16:12', note: '41°09′28″ с. ш. 8°17′35″ в. д. (место останков по Wikipedia) · найдены в 2012 г. на глубине около 1 000 м' },
    { lat: 44.10, lon: 9.82, kind: 'port', label: 'Специя' },
    { lat: 41.21, lon: 9.41, kind: 'port', label: 'Ла-Маддалена (занята немцами)' },
    { lat: 41.06, lon: 8.27, kind: 'point', label: 'о. Асинара' },
  ],
  tracks: [
    { name: 'Итальянский флот', color: '#8fc4ff', dashed: true, pts: [[44.05, 9.8], [42.9, 9.55], [41.5, 9.45], [41.3, 9.2], [41.2, 8.5], [41.16, 8.3]] },
  ],
  arrows: [{ from: [43.3, 5.2], to: [41.4, 8.4], color: '#ff8f80', label: 'Do 217 из III./KG 100 (Истр)' }],
};

// Cape Matapan, 28-29 March 1941. The places of the Italian cruisers' loss are Wikipedia's geotags for Zara and
// Pola (Fiume's taken next to Zara's); the British approach from the south-east is drawn schematically.
CHARTS.zaraLast = {
  name: 'Мыс Матапан · 28–29 марта 1941',
  view: { lat: [34.4, 37.0], lon: [19.6, 23.4] },
  places: [
    { lat: 35 + 20 / 60, lon: 20 + 57 / 60, kind: 'sink', label: 'Zara · 02:30–02:40', note: '35°20′ с. ш. 20°57′ в. д. (геометка Wikipedia)' },
    { lat: 35 + 19 / 60, lon: 20 + 59 / 60, kind: 'sink', label: 'Pola · 04:03', note: '35°19′ с. ш. 20°59′ в. д. (геометка Wikipedia)' },
    { lat: 35.36, lon: 20.92, kind: 'sink', label: 'Fiume · ≈23:15', note: 'место приблизительно, рядом с «Зарой»' },
    { lat: 36.39, lon: 22.48, kind: 'point', label: 'мыс Матапан' },
  ],
  tracks: [],
  arrows: [{ from: [34.9, 21.9], to: [35.3, 21.05], color: '#8fc4ff', label: 'Линкоры Каннингема (схема)' }],
};

CHARTS.polaLast = CHARTS.zaraLast;

// The River Plate, 13-17 December 1939: the battle off the estuary on the 13th (its place as usually given), Graf Spee's
// run into Montevideo, and the roads where she was scuttled (her wreck). The tracks are drawn through these places.
CHARTS.grafspeeLast = {
  name: 'Ла-Плата · 13–17 декабря 1939',
  view: { lat: [-36.2, -33.6], lon: [-58.8, -50.2] },
  places: [
    { lat: -(34 + 58 / 60), lon: -(56 + 18 / 60), kind: 'sink', label: 'Затоплен 17.12 · 20:55', note: '34°58′ ю. ш. 56°18′ з. д. · глубина около 11 м' },
    { lat: -34.9, lon: -56.21, kind: 'port', label: 'Монтевидео' },
    { lat: -34.6, lon: -58.38, kind: 'port', label: 'Буэнос-Айрес' },
    { lat: -34.57, lon: -51.3, kind: 'point', label: 'Бой у Ла-Платы · 13.12 (≈ место)' },
  ],
  tracks: [
    { name: 'Admiral Graf Spee', color: '#ff8f80', dashed: false, pts: [[-34.57, -51.3], [-34.8, -53.5], [-34.95, -55.5], [-34.9, -56.21], [-34.97, -56.3]] },
  ],
  arrows: [],
};

// The Philippine Sea, 19 June 1944: where Shokaku sank (Wikipedia's position) and, for the same morning, Taiho.
CHARTS.shokakuLast = {
  name: 'Филиппинское море · 19 июня 1944',
  view: { lat: [10.4, 13.4], lon: [136.2, 139.6] },
  places: [
    { lat: 11 + 40 / 60, lon: 137 + 40 / 60, kind: 'sink', label: 'Shōkaku · около 12:10', note: '11°40′ с. ш. 137°40′ в. д.' },
    { lat: 12 + 5 / 60, lon: 138 + 12 / 60, kind: 'sink', label: 'Taihō · 16:28', note: '12°05′ с. ш. 138°12′ в. д.' },
  ],
  tracks: [],
  arrows: [],
};

// Midway, 4-5 June 1942: where Hiryu sank (approximate) and Midway atoll.
CHARTS.hiryuLast = {
  name: 'Мидуэй · 4–5 июня 1942',
  view: { lat: [27.4, 33], lon: [-180, -175.6] },
  places: [
    { lat: 31 + 27 / 60, lon: -(179 + 23 / 60), kind: 'sink', label: 'Hiryū · около 09:12, 5 июня', note: 'место приблизительно' },
    { lat: 28.21, lon: -177.37, kind: 'port', label: 'атолл Мидуэй' },
  ],
  tracks: [],
  arrows: [],
};

// Surigao Strait, 24-25 October 1944: the Southern Force's column from the south, the American destroyers' attacks,
// Oldendorf's line across the northern end (schematic, after the usual battle plans); Fuso's place approximate.
CHARTS.fusoLast = {
  name: 'Пролив Суригао · 24–25 октября 1944',
  view: { lat: [9.6, 11.1], lon: [124.8, 126.0] },
  places: [
    { lat: 10.4, lon: 125.38, kind: 'sink', label: 'Fusō · около 03:50', note: 'место приблизительно · останки на 185 м (Petrel, 2017)' },
    { lat: 10.75, lon: 125.43, kind: 'point', label: 'линия Олдендорфа (схема)' },
  ],
  tracks: [
    { name: 'Южное соединение Нисимуры', color: '#ff8f80', dashed: true, pts: [[9.85, 125.35], [10.1, 125.4], [10.4, 125.38], [10.6, 125.42]] },
  ],
  arrows: [{ from: [10.55, 125.6], to: [10.42, 125.42], color: '#8fc4ff', label: 'эсминцы Кауарда (схема)' }],
};

// The Formosa Strait, 21 November 1944: where Kongo sank (Wikipedia) and the course of the force for Kure.
CHARTS.kongoLast = {
  name: 'Формозский пролив · 21 ноября 1944',
  view: { lat: [24.6, 27.6], lon: [119.8, 123.2] },
  places: [
    { lat: 26 + 9 / 60, lon: 121 + 23 / 60, kind: 'sink', label: 'Kongō · 05:24', note: '26°09′ с. ш. 121°23′ в. д. · останки не найдены' },
    { lat: 25.03, lon: 121.56, kind: 'port', label: 'Тайбэй' },
  ],
  tracks: [
    { name: 'Соединение Курита (Ямато, Нагато, Конго)', color: '#ff8f80', dashed: true, pts: [[25.2, 121.9], [25.8, 121.6], [26.15, 121.4], [26.9, 121.9]] },
  ],
  arrows: [],
};

// Ormoc Bay, 11 November 1944: convoy TA No.3 and where Shimakaze sank (Wikipedia).
CHARTS.shimakazeLast = {
  name: 'Бухта Ормок · 11 ноября 1944',
  view: { lat: [10.3, 11.4], lon: [124.0, 125.0] },
  places: [
    { lat: 10 + 50 / 60, lon: 124 + 35 / 60, kind: 'sink', label: 'Shimakaze', note: '10°50′ с. ш. 124°35′ в. д. · останки на 218 м (Petrel, 2017)' },
    { lat: 11.01, lon: 124.61, kind: 'port', label: 'Ормок' },
  ],
  tracks: [],
  arrows: [{ from: [10.9, 125.6], to: [10.85, 124.65], color: '#8fc4ff', label: 'самолёты TF 38' }],
};

// Cape Engano, 25 October 1944: Ozawa's Northern Force and where Akizuki sank (Wikipedia).
CHARTS.akizuki44Last = {
  name: 'Мыс Энганьо · 25 октября 1944',
  view: { lat: [18.0, 22.0], lon: [122.0, 128.6] },
  places: [
    { lat: 20 + 29 / 60, lon: 126 + 30 / 60, kind: 'sink', label: 'Akizuki', note: '20°29′ с. ш. 126°30′ в. д.' },
    { lat: 18.5, lon: 122.13, kind: 'point', label: 'мыс Энганьо' },
  ],
  tracks: [],
  arrows: [{ from: [18.8, 127.8], to: [20.4, 126.6], color: '#8fc4ff', label: 'удары TF 38' }],
};

// Position and date from Takao TROM. No invented towing track or firing-ship position.
CHARTS.takaoLast={name:'Затопление Такао · 29 октября 1946',view:{lat:[2.7,3.5],lon:[100.3,101.5]},
 places:[{lat:3+5/60+5/3600,lon:100+41/60,kind:'sink',label:'Такао · 18:38 · кормой вперёд',note:'По TROM Combined Fleet. Направление корпуса, крен и промежуточная осадка — допущения.'},{lat:3,lon:101.4,kind:'port',label:'Порт-Суэттенхэм (Порт-Кланг)'}],tracks:[],arrows:[]};
