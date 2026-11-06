// Sea regions and their water. The colour of open-ocean (Case 1) water follows from its chlorophyll content:
// absorption of pure water (Pope & Fry 1997), of phytoplankton (Bricaud et al. 1998) and of dissolved and
// detrital matter (Morel 2009), backscattering by water (Morel 1974) and by particles (Morel & Maritorena 2001).
// Chlorophyll values are seasonal estimates for the places and dates, not measurements of 1941/1945:
//  - North Atlantic west of the Channel approaches (PAP observatory, 49°N 16.5°W, ~100 km from Bismarck's wreck):
//    satellite surface chlorophyll peaks ~0.55 mg/m3 around 30 April and falls to ~0.15 by 1 June -> 0.3 late May;
//  - Irminger Sea / Denmark Strait in late May: the high-latitude spring bloom -> ~0.8;
//  - Yamato's grave (30°22'N 128°04'E) lies at the East China Sea shelf break on the edge of the Kuroshio,
//    oligotrophic "black current" water of deep indigo colour -> ~0.15 in April;
//  - Pacific off Japan in the Kuroshio proper -> ~0.1.
const NM = [620, 540, 460];                      // effective wavelengths of the R, G, B channels
const A_WATER = [0.2755, 0.0558, 0.00916];       // m^-1, Pope & Fry 1997
const B_WATER = NM.map((l) => 0.00288 * (l / 500) ** -4.32);   // m^-1, molecular scattering (Morel 1974)
const APH = [[0.0123, 0.88], [0.0163, 0.82], [0.0590, 0.74]];    // aph = A C^E (Bricaud et al. 1998)

export function waterOptics(chl) {
  const C = Math.max(0.02, chl), lg = Math.log10(C);
  const a = [], bb = [], b = [], R = [];
  for (let i = 0; i < 3; i++) {
    const l = NM[i];
    const aph = APH[i][0] * C ** APH[i][1];
    const adg = 0.032 * C ** 0.63 * Math.exp(-0.018 * (l - 440));
    const v = C < 2 ? 0.5 * (lg - 0.3) : 0;
    const bbp = 0.416 * C ** 0.766 * (0.002 + 0.01 * (0.5 - 0.25 * lg) * (l / 550) ** v);
    a[i] = A_WATER[i] + aph + adg;
    bb[i] = 0.5 * B_WATER[i] + bbp;
    b[i] = B_WATER[i] + 0.416 * C ** 0.766 * (550 / l);
    // irradiance reflectance just below the surface (Gordon et al. 1988)
    R[i] = 0.33 * bb[i] / (a[i] + bb[i]);
  }
  // radiance leaving the water per unit downwelling irradiance x pi: transmission through the surface (t/n^2
  // ~ 0.54) and the ocean's Q factor (~4 rather than pi); the shader divides by pi itself
  const color = R.map((r) => r * 0.54 * Math.PI / 4);
  const diffuse = a.map((x, i) => (x + bb[i]) / 0.85);                 // Kd, m^-1
  const c = a.map((x, i) => x + b[i]);                                  // beam attenuation, m^-1
  const visibility = 4.8 / c[1];                                        // horizontal sighting range, m
  // light that crosses a thin wave crest: scattered in the water and attenuated over ~1.5 m, the water's own hue
  const sss = bb.map((x, i) => x * Math.exp(-a[i] * 1.5));
  const sssMax = Math.max(...sss);
  return { chl: C, color, diffuse, attenuation: c.map((x) => x * visibility / 22), visibility, sss: sss.map((x) => x / sssMax * 0.11) };
}

const region = (r) => ({ ...r, ...waterOptics(r.chl) });
export const REGIONS = {
  // Winter water temperature and chlorophyll are seasonal estimates, not a 26 Dec 1943 station measurement.
  // (the North Cape current carries Atlantic water: ~5 deg C at the surface off the Cape in December, Kola section)
  barents: region({name:'Баренцево море · Нордкап',latitude:72+16/60,longitude:28+41/60,timezone:1,temperature:5,chl:.12}),
  // (PAP observatory: surface ~13 deg C at the end of May)
  atlantic: region({ name: 'Северная Атлантика', latitude: 48.17, longitude: -16.12, timezone: 0, temperature: 13, chl: 0.3 }),
  denmark: region({ name: 'Датский пролив · море Ирмингера', latitude: 63.5, longitude: -32.5, timezone: -2, temperature: 5, chl: 0.8 }),
  eastChina: region({ name: 'Восточно-Китайское море · Куросио', latitude: 30.37, longitude: 128.07, timezone: 9, temperature: 20, chl: 0.15 }),
  // Taihō's grave west of the Marianas: the oligotrophic North Pacific gyre, clear blue water -> ~0.06 in June
  philippineSea: region({ name: 'Филиппинское море', latitude: 12.08, longitude: 138.2, timezone: 9, temperature: 29, chl: 0.06 }),
  pacific: region({ name: 'Тихий океан · Япония', latitude: 30, longitude: 142, timezone: 9, temperature: 22, chl: 0.1 }),
  // Shinano's grave off the Kii Peninsula: the Kuroshio's edge in late November, ~21 deg C, ~0.15 mg/m3
  // Midway, where Akagi and Kaga were lost (~30 N 179 W): the oligotrophic North Pacific subtropical gyre in June,
  // ~22 deg C at the surface, clear blue water -> ~0.07 mg/m3 (seasonal estimates, not 1942 measurements)
  midway: region({ name: 'Тихий океан · северо-западнее Мидуэя', latitude: 30.4, longitude: -179.3, timezone: -12, temperature: 22, chl: 0.07 }),
  kii: region({ name: 'Тихий океан · у полуострова Кии', latitude: 33.12, longitude: 137.07, timezone: 9, temperature: 21, chl: 0.15 }),
  // the hypothetical last scenes of the two unbuilt designs (env.js): the Gulf of Gdańsk off Hel in April - the
  // brackish, green-brown Baltic, ~4 deg C at the surface in spring, turbid with the spring bloom - and the East China
  // Sea over the Okinawa Trough north-west of Okinawa (Kuroshio water, ~22 deg C in April). Seasonal estimates.
  gdansk: region({ name: 'Гданьский залив · у Хеля', latitude: 54.82, longitude: 19.07, timezone: 2, temperature: 4, chl: 2.5 }),
  okinawaTrough: region({ name: 'Восточно-Китайское море · северо-западнее Окинавы', latitude: 27.1, longitude: 126.4, timezone: 9, temperature: 22, chl: 0.12 }),
  // the open sea east-north-east of Cape Engano, Luzon, where Akizuki sank (20 deg 29'N 126 deg 30'E, Wikipedia)
  engano: region({ name: 'Филиппинское море · у мыса Энганьо', latitude: 20.48, longitude: 126.5, timezone: 9, temperature: 28, chl: 0.06 }),
  // Ormoc Bay, Leyte (Shimakaze's place: 10 deg 50'N 124 deg 35'E, Wikipedia); warm, sheltered water (estimates)
  ormoc: region({ name: 'Бухта Ормок · Лейте', latitude: 10.83, longitude: 124.58, timezone: 9, temperature: 29, chl: 0.4 }),
  // the Formosa Strait north-west of Taiwan, where Kongo sank (26 deg 09'N 121 deg 23'E, Wikipedia); November, the
  // north-east monsoon, ~22 deg C (seasonal estimates)
  formosa: region({ name: 'Формозский (Тайваньский) пролив', latitude: 26.15, longitude: 121.38, timezone: 9, temperature: 22, chl: 0.3 }),
  // Surigao Strait, the night of 24-25 October 1944 (Fuso's wreck: Petrel 2017, 185 m; the place here approximate);
  // warm tropical water (seasonal estimates)
  surigao: region({ name: 'Пролив Суригао · Филиппины', latitude: 10.4, longitude: 125.38, timezone: 9, temperature: 29, chl: 0.3 }),
  // the outer roads of Montevideo in the estuary of the River Plate, where Admiral Graf Spee was scuttled (her wreck,
  // 11 m down: 34 deg 58'S 56 deg 18'W); brown, silty estuary water, ~21 deg C in December. The clock is set so that
  // 20:55 falls at sunset, as the eye-witnesses describe it (Uruguay's wartime time zone not checked here).
  laplata: region({ name: 'Ла-Плата · внешний рейд Монтевидео', latitude: -34.97, longitude: -56.3, timezone: -2.5, temperature: 21, chl: 2 }),
  // south-west of Cape Matapan, where Zara, Pola and Fiume went down on the night of 28-29 March 1941 (the wrecks' places as
  // Wikipedia's geotags give them, ~35 deg 20'N 20 deg 58'E); the open Ionian Sea in March, ~16 deg C (seasonal estimates)
  matapan: region({ name: 'Ионическое море · юго-западнее мыса Матапан', latitude: 35.33, longitude: 20.96, timezone: 2, temperature: 16, chl: 0.1 }),
  // the Gulf of Asinara off north-west Sardinia, where Roma sank (her wreck: 41 deg 9.5'N 8 deg 17.6'E): late-summer surface water ~24 deg C,
  // clear, poor in plankton (seasonal estimates)
  asinara: region({ name: 'Средиземное море · залив Асинара (Сардиния)', latitude: 41.16, longitude: 8.29, timezone: 2, temperature: 24, chl: 0.12 }),
  // Seasonal water parameters inferred, not a weather observation of 29 October 1946.
  malacca: region({name:'Малаккский пролив · у Малайи',latitude:3.08472,longitude:100.68333,timezone:7.5,temperature:29,chl:.35}),
  // (kept for saved settings that name them)
  sibuyan: region({ name: 'Море Сибуян · Филиппины', latitude: 13.12, longitude: 122.53, timezone: 9, temperature: 29, chl: 0.2 }),
  norwegianSea: region({ name: 'Норвежское море', latitude: 65.4, longitude: 6.2, timezone: 1, temperature: 6, chl: 0.4 }),
};
export function regionFor(settings) { return settings.region === 'auto' ? (['yamato','satsuma'].includes(settings.vessel) ? 'eastChina' : settings.vessel === 'scharnhorst' ? 'barents' : settings.vessel === 'taiho' ? 'philippineSea' : settings.vessel === 'shinano' ? 'kii' : ['akagi','kaga'].includes(settings.vessel) ? 'midway' : 'atlantic') : settings.region in REGIONS ? settings.region : 'atlantic'; }
