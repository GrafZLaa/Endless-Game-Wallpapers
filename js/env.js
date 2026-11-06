// Time of day (astronomical sun), moon, weather presets with smooth transitions.
import * as THREE from 'three';
import { moonAt } from './astronomy.js';
import { SCHARNHORST_SCENE, NORTH_CAPE_WEATHER } from './scharnhorst-data.js';

export const WEATHER = {
  northCape: NORTH_CAPE_WEATHER,
  clear:    { name: 'Ясно',          coverage: 0.10, type: 0.55, density: 0.9, base: 1500, thick: 2200, cirrus: 0.55, wind: 6,  haze: 1.7, fog: 0,      rain: 0,   lightning: 0, swell: 0.5, foam: 1.0 },
  fair:     { name: 'Кучевые',       coverage: 0.44, type: 0.40, density: 0.9, base: 1200, thick: 1800, cirrus: 0.35, wind: 8,  haze: 1.7, fog: 0,      rain: 0,   lightning: 0, swell: 0.7, foam: 1.0 },
  cloudy:   { name: 'Облачно',       coverage: 0.62, type: 0.55, density: 1.1, base: 1200, thick: 2800, cirrus: 0.2,  wind: 11, haze: 2.8, fog: 0,      rain: 0,   lightning: 0, swell: 0.9, foam: 1.1 },
  overcast: { name: 'Пасмурно',      coverage: 0.90, type: 0.30, density: 1.2, base: 900,  thick: 2400, cirrus: 0.0,  wind: 14, haze: 3.5, fog: 0.00006, rain: 0,  lightning: 0, swell: 1.0, foam: 1.2 },
  rain:     { name: 'Дождь',         coverage: 0.96, type: 0.45, density: 1.35, base: 700, thick: 3200, cirrus: 0.0,  wind: 16, haze: 4.5, fog: 0.00025, rain: 0.65, lightning: 0, swell: 1.2, foam: 1.3 },
  storm:    { name: 'Шторм',         coverage: 1.00, type: 0.90, density: 1.6, base: 550,  thick: 5500, cirrus: 0.0,  wind: 23, haze: 5.5, fog: 0.0004, rain: 1.0, lightning: 1, swell: 1.6, foam: 1.5 },
  fog:      { name: 'Туман',         coverage: 0.55, type: 0.20, density: 0.9, base: 600,  thick: 1500, cirrus: 0.0,  wind: 4,  haze: 4.0, fog: 0.0028, rain: 0,   lightning: 0, swell: 0.4, foam: 0.8 },
  // NW gale, force 8: low ragged overcast, passing squalls, a long heavy swell
  gale:     { name: 'Штормовой ветер', coverage: 0.93, type: 0.5, density: 1.3, base: 650, thick: 3000, cirrus: 0.0, wind: 19, haze: 4.2, fog: 0.00016, rain: 0.28, lightning: 0, swell: 1.7, foam: 1.35 },
  atlantic: { name: 'Атлантика · шквалы', coverage: 0.78, type: 0.30, density: 1.25, base: 650, thick: 2600, cirrus: 0, wind: 14.5, haze: 3.1, fog: 0.00010, rain: 0.22, lightning: 0, swell: 1.5, foam: 1.25, swellPeriod: 13 },
  // 27 May 1941, KGV log at sunrise and Tovey's despatch: NW 8 (KGV: 8-9), rising sea, heavy NW swell (German
  // interrogation report; Tovey would not risk a Walrus), squalls, cloud base ~2,000 ft. Dorsetshire's photograph
  // shows a sea covered with whitecaps under heaped cumulus with brighter gaps: a cold-air outbreak behind a front.
  // (haze: the cold north-westerly air behind the front is clean polar air; the gale's salt spray, not smog,
  // makes the haze. Dorsetshire's prints show Bismarck as a sharp dark silhouette at 2-9 km: 3.8 had milked
  // a ship 700 m off half away.)
  atlanticGale: { name: 'Атлантика · 8 баллов', coverage: 0.86, type: 0.62, density: 1.3, base: 610, thick: 3200, cirrus: 0, wind: 19, haze: 2.2, fog: 0.00012, rain: 0.3, lightning: 0, swell: 2.6, foam: 1.35, swellPeriod: 13 },
  // 24 May 1941, Prinz Eugen log: overcast, wind E force 3; Hood survivor Briggs: heavy NE swell. Wind at the top
  // of force 3 (5.4 m/s), where Beaufort's "scattered white horses" match NH 69723.
  denmark: { name:'Датский пролив', coverage:.95,type:.25,density:1.25,base:760,thick:2300,cirrus:0,wind:5.4,haze:2.3,fog:.00006,rain:0,lightning:0,swell:2.2,foam:1.05,swellPeriod:12 },
  // (haze: NH 62581 from a Yorktown aircraft shows a near-black sea and crisp wakes below the cumulus)
  tengo: { name:'Восточно-Китайское море',coverage:.78,type:.28,density:1.1,base:1100,thick:2300,cirrus:0,wind:4.5,haze:1.7,fog:.00008,rain:0,lightning:0,swell:.7,foam:1.0,swellPeriod:9 },
  // 7 April after 12:30: low overcast with breaks, worsening, light rain falling in curtains (HistoryNet,
  // "Killing the Yamato"); carrier fighters took off under a solid overcast at about 1,500 ft. A survivor's
  // memoir (Naval History, Oct. 2007) has the wind freshening and the sea getting rough once the force was out
  // of home waters: no figure survives, force 5 (8 m/s, many whitecaps) is taken.
  tengoFinal: { name:'Восточно-Китайское море · облачность и дождь',coverage:.93,type:.3,density:1.2,base:560,thick:2600,cirrus:0,wind:8,haze:3.2,fog:.0001,rain:.22,lightning:0,swell:1.2,foam:1.1,swellPeriod:10 },
  // Ozawa's Force A, 19 June 1944, in the afternoon (TF 58's "clear, virtually cloudless" day was 300 miles east).
  // USS Cavalla's patrol report, quoted in combinedfleet's "The Sinking of Shokaku": 10:48 Shōkaku steaming into
  // a southeast wind; 14:21, by the sinking Shōkaku some 25 miles from where Taihō went down, "visibility poor due
  // to rain squalls all around"; the sea "fairly calm", "small squalls" gathering round the rescuers. So: tropical
  // cumulus, some towering, with showers about (not over the ship), a southeast wind of force 3-4, a low sea;
  // the sun out between the clouds. Amounts and heights are estimates within that description.
  philippineSea: { name:'Филиппинское море · кучевые облака, шквалы вокруг',coverage:.6,type:.62,density:1,base:600,thick:3000,cirrus:.2,wind:5,haze:2.4,fog:0,rain:.25,lightning:0,swell:.8,foam:.9,swellPeriod:8 },
  // 29 November 1944 off the Kii Peninsula. The accounts read (combinedfleet TROM; Wikipedia after Enright & Ryan)
  // record no weather for that morning. Late November the winter monsoon sets in on the Pacific side of Japan: a
  // north-westerly off the land, dry clear air, fair-weather cumulus, an old swell running in from the south.
  // Climatological estimates, not a report.
  // 4-5 June 1942 north-west of Midway, about Nagumo's carriers: a "light southeasterly breeze" (Battle of Midway,
  // Wikipedia), scattered cumulus over the Japanese force with worse weather to the north-east and east (that
  // hampered their search). Amounts and heights are estimates within that description; no log is to hand.
  midway: { name:'Северо-западнее Мидуэя · лёгкий юго-восточный ветер, разорванная облачность',coverage:.45,type:.5,density:1,base:750,thick:1600,cirrus:.15,wind:4.5,haze:1.6,fog:0,rain:0,lightning:0,swell:.9,foam:.9,swellPeriod:10 },
  kii: { name:'Тихий океан у Кии · северо-западный муссон',coverage:.35,type:.4,density:.9,base:900,thick:1400,cirrus:.3,wind:8,haze:1.5,fog:0,rain:0,lightning:0,swell:.9,foam:1.0,swellPeriod:9 },
  // Wellings recorded driving rain at 10:23. Exact coverage/rain strength at
  // 10:36 is an estimate; retain the same severe NW sea as the Tovey variant.
  // (the squall of 10:23 has passed over: the prints from Dorsetshire at 10:25-10:38 show clear air between the
  // ships and no rain falling on them - showers about, light rain, haze as atlanticGale)
  atlanticFinal: {name:'Атлантика · последние минуты',coverage:.94,type:.35,density:1.3,base:610,thick:3200,cirrus:0,wind:19,haze:2.3,fog:.00008,rain:.3,lightning:0,swell:2.6,foam:1.35,swellPeriod:13},
  // the same morning by Rodney's log (08:26, NW 6-7) and the INRO chart of the battle (wind from 320 deg, force
  // 6-7, sea 4-5): a step lighter than Tovey's force 8
  // 26 May 1941, evening, about Bismarck (Tovey's despatch para. 69; Somerville's para. 33 and 38): "she was under a
  // cold front. A thick bank of cloud with base about 700 feet and top between 6,000 and 10,000 feet"; rain; the
  // wind north-westerly, 320° force 7 that morning (Somerville para. 10), force 8 by the night. Amounts estimated.
  coldFront: {name:'Атлантика · холодный фронт',coverage:.98,type:.55,density:1.45,base:215,thick:2400,cirrus:0,wind:17,haze:3.4,fog:.0002,rain:.5,lightning:0,swell:2.3,foam:1.3,swellPeriod:12},
  // The sea of 10:25-10:38 itself: Dorsetshire's prints of those minutes (KBismarck; research/user-refs) show a
  // short, steep wind sea thick with whitecaps but no long gale swell or spindrift streaks - force 6-7 by
  // Beaufort's descriptions, as Rodney's log and the INRO chart give it ("sea 4-5" on the Douglas scale, Hs
  // 1.25-4 m). Hence the default for the last minutes (Tovey's force 8 is the morning's, ~08:00-09:00): 13 m/s
  // over a young, short sea (fetch 110 km) and the older 1.2 m swell of the night's gale; the simulation then
  // measures Hs ~3 m at the ship, "rough" (Douglas 5).
  // 24 October 1944 in the Sibuyan Sea, where Musashi went down: the American pilots attacked in fair weather and
  // good visibility; by evening a light wind, scattered cumulus, a low sea (estimates, no log to hand)
  sibuyan: { name:'Море Сибуян · ясно, редкие кучевые, слабый ветер',coverage:.32,type:.5,density:.9,base:900,thick:1800,cirrus:.25,wind:4,haze:1.8,fog:0,rain:0,lightning:0,swell:.35,foam:.8,swellPeriod:6 },
  // the Gulf of Gdańsk at dawn in mid-April: a light south-easterly off the land, stratocumulus breaking up, the
  // haze of a cold sea; a short, low Baltic sea (climatology; no log)
  balticDawn: { name:'Гданьский залив · рассвет, слабый ветер с берега, дымка',coverage:.55,type:.45,density:1,base:700,thick:1500,cirrus:.2,wind:5,haze:3.2,fog:.00004,rain:0,lightning:0,swell:.35,foam:.7,swellPeriod:5 },
  // north-west of Okinawa before dawn in April: the north-east monsoon dying away, broken cumulus, a moderate sea
  // from the north-east (climatology; no log)
  okinawaNight: { name:'Восточно-Китайское море · ночь, разорванные облака, умеренный ветер',coverage:.42,type:.5,density:.9,base:1100,thick:1700,cirrus:.15,wind:8,haze:1.8,fog:0,rain:0,lightning:0,swell:.9,foam:.9,swellPeriod:8 },
  // 25 October 1944, the morning off Cape Engano: fair, scattered cumulus, a moderate trade wind (the strike photographs;
  // climatology)
  enganoMorning: { name:'Мыс Энганьо · утро, кучевые облака, умеренный ветер',coverage:.35,type:.6,density:.9,base:800,thick:1800,cirrus:.2,wind:7,haze:1.8,fog:0,rain:0,lightning:0,swell:.7,foam:.8,swellPeriod:7 },
  // 11 November 1944, the afternoon in Ormoc Bay: fair with scattered cumulus (climatology; the strikes were flown in
  // good weather)
  ormocAfternoon: { name:'Бухта Ормок · кучевые облака, слабый ветер',coverage:.4,type:.6,density:.9,base:900,thick:2000,cirrus:.25,wind:4,haze:2.2,fog:0,rain:0,lightning:0,swell:.2,foam:.6,swellPeriod:5 },
  // 21 November 1944 before dawn in the Formosa Strait: the north-east monsoon, overcast, a rough sea (Sealion attacked
  // in heavy weather; climatology for the rest)
  formosaNight: { name:'Формозский пролив · ночь, северо-восточный муссон, волнение',coverage:.85,type:.55,density:1,base:600,thick:2200,cirrus:.1,wind:13,haze:2.2,fog:0,rain:.2,lightning:0,swell:1.6,foam:1.2,swellPeriod:8 },
  // the night of 24-25 October 1944 in Surigao Strait: dark, overcast with rain squalls about, a calm sea (the accounts
  // of the battle; climatology)
  surigaoNight: { name:'Пролив Суригао · ночь, облачно, шквалы вокруг',coverage:.75,type:.55,density:1,base:700,thick:2400,cirrus:.1,wind:3,haze:2,fog:0,rain:.15,lightning:0,swell:.25,foam:.6,swellPeriod:5 },
  // 17 December 1939, a summer evening on the River Plate: fair, a light breeze, the haze of the estuary (photographs
  // of the scuttling show a calm sea and a clear sky with low sun)
  plataEvening: { name:'Ла-Плата · летний вечер, слабый ветер, дымка',coverage:.25,type:.4,density:.8,base:1200,thick:900,cirrus:.3,wind:4,haze:2.4,fog:0,rain:0,lightning:0,swell:.25,foam:.6,swellPeriod:5 },
  // the night of 28-29 March 1941: dark, a calm sea, some haze; the British battleships found the Italian cruisers by
  // radar and lit them with searchlights at a few kilometres (the accounts of the battle; climatology for the rest)
  matapanNight: { name:'Ионическое море · тёмная ночь, штиль, лёгкая дымка',coverage:.2,type:.35,density:.7,base:1400,thick:900,cirrus:.2,wind:3,haze:1.6,fog:0,rain:0,lightning:0,swell:.3,foam:.6,swellPeriod:6 },
  // 9 September 1943, the afternoon north of Sardinia: fair, high visibility - the Do 217s released their Fritz X
  // from ~5,500-6,500 m and the bombs were tracked in the clear sky; a light north-westerly, a slight sea
  // (accounts of the attack; climatology for the rest)
  asinaraClear: { name:'Залив Асинара · ясно, слабый северо-западный ветер',coverage:.12,type:.3,density:.7,base:1500,thick:900,cirrus:.25,wind:5,haze:1.2,fog:0,rain:0,lightning:0,swell:.45,foam:.7,swellPeriod:6 },
  // the Norwegian Sea in March: broken to overcast low cloud, a fresh south-westerly, squalls (climatology)
  norwegianSpring: { name:'Норвежское море · низкая облачность, свежий ветер, шквалы',coverage:.82,type:.4,density:1.2,base:850,thick:2600,cirrus:0,wind:12,haze:2.6,fog:.00008,rain:.18,lightning:0,swell:1.5,foam:1.1,swellPeriod:10 },
  atlanticFinalModerate: {name:'Атлантика · 6–7 баллов',coverage:.94,type:.35,density:1.3,base:610,thick:3200,cirrus:0,wind:13,haze:2.3,fog:.00008,rain:.3,lightning:0,swell:1.2,foam:1.25,swellPeriod:11},
};
for (const w of Object.values(WEATHER)) w.swellPeriod ??= 12;
export const WEATHER_ORDER = ['clear', 'fair', 'cloudy', 'overcast', 'rain', 'gale', 'storm', 'fog'];

// Meteorological optical range, km: clear-sector / precipitation-sector estimates.
// Only the May 27 clear-sector value has a historical distance anchor (Tovey: 12–13 miles).
// These are rendering inputs, not reconstructed instrument readings; see HISTORICAL_NOTES.
const VISIBILITY = {clear:[60,60],fair:[45,45],cloudy:[32,32],overcast:[25,25],
  rain:[18,5],storm:[14,2.5],fog:[.6,.6],gale:[23,8],atlantic:[23,10],atlanticGale:[23,7],atlanticFinal:[18,5],atlanticFinalModerate:[18,5],denmark:[30,30],tengo:[20,12],tengoFinal:[16,7],philippineSea:[15,5],kii:[40,40],midway:[35,35],coldFront:[18,5],sibuyan:[40,40],norwegianSpring:[22,6],balticDawn:[14,14],okinawaNight:[30,30],asinaraClear:[60,60],matapanNight:[20,20],plataEvening:[25,25],surigaoNight:[16,6],formosaNight:[14,6],ormocAfternoon:[30,30],enganoMorning:[40,40]};
for (const [key, [visibilityKm, rainVisibilityKm]] of Object.entries(VISIBILITY))
  Object.assign(WEATHER[key], {visibilityKm, rainVisibilityKm});
// Effective fetch estimates keep the spectrum within a plausible sea-state range; not measured tracks.
const FETCH_KM={clear:120,fair:120,cloudy:120,overcast:160,rain:160,storm:220,fog:120,gale:180,atlantic:180,atlanticGale:260,atlanticFinal:260,atlanticFinalModerate:110,denmark:120,tengo:120,tengoFinal:120,philippineSea:400,kii:150,midway:300,coldFront:260,sibuyan:60,norwegianSpring:300,balticDawn:90,okinawaNight:350,asinaraClear:160,matapanNight:200,plataEvening:60,surigaoNight:60,formosaNight:400,ormocAfternoon:30,enganoMorning:300};
for(const [key,fetchKm] of Object.entries(FETCH_KM))WEATHER[key].fetchKm=fetchKm;

function weatherNoise(t, seed) {
  const i = Math.floor(t), f = t-i, k=f*f*f*(f*(f*6-15)+10);
  const hash = n => { const x=Math.sin(n*127.1+seed*311.7)*43758.5453; return x-Math.floor(x); };
  return THREE.MathUtils.lerp(hash(i),hash(i+1),k);
}

// Evidence and uncertainty are recorded in HISTORICAL_NOTES.md. No exact track survives here.
export const SCENARIOS = {
  // TROM Hackett/Kingsepp: Kingston valves opened in the afternoon; Newfoundland gunfire;
  // sank stern first at 18:38, 29 October 1946, 03-05-05N 100-41-00E.
  // INFERRED: initial 18:30 pose, heading, weather and every intermediate attitude.
  takaoLast:{name:'29 октября 1946 · затопление Такао',vessel:'takao',region:'malacca',damage:'takaoLast',hudDate:'29 октября 1946 · малайское время UTC+7:30',
    caption:['29 октября 1946 · около 18:30','Затопление у Малайи · кингстоны открыты, обстрел HMS Newfoundland · в 18:38 ушёл кормой · поза и погода условны'],
    year:1946,latitude:3+5/60+5/3600,longitude:100+41/60,timezone:7.5,dayOfYear:302,hours:18.5,
    weather:'fair',windDir:90*Math.PI/180,swellDir:90*Math.PI/180,heading:Math.PI-250*Math.PI/180,
    speedKnots:0,listDegrees:1,trimMetres:-2,immersionMetres:1,motion:'disabled',oilSlick:false},
  scharnhorstLast: SCHARNHORST_SCENE,
  may27: {
    name: '27 мая · перед последним боем',
    caption: ['27 мая 1941 · 08:43', 'Перед последним боем · время донесения (UTC+2)'],
    // Bismarck at 08:43 on the INRO chart (assets/map/bismarck-final-battle.json, between its 08:08 and 08:49
    // marks), a chart position, not a navigational fix. Tovey uses zone -2 = UTC+2.
    year:1941, latitude: 48.04, longitude: -16.06, timezone: 2, dayOfYear: 147, hours: 8 + 43 / 60,
    weather: 'atlantic',
    windDir: 50 * Math.PI / 180,     // wind FROM 320°, blowing towards 140° (world XZ angle 50°)
    // "steering directly towards us" with KGV bearing 118° from him (Tovey, para. 81; London Gazette p. 4859):
    // 298°, near the 330° into the wind Tovey gives for 06:00-07:00, and between the chart's 08:08-08:49 and
    // 08:49-09:10 legs (~250°, ~315°). (Before 20.10.2026 the scene used 008°, from a misread "188°".)
    heading: Math.PI - 298 * Math.PI / 180,
    speedKnots: 7,                  // Dramiński p.47, 07:53; also earlier signals in Wellings p.224
    listDegrees: 2, trimMetres: 0.6, // illustrative residual damage, NOT measured pre-battle values
    motion: 'damaged', swellDir: Math.PI/4,
  },
  // Display times follow the UTC+2 action chronology, NOT every original ship's
  // clock: Prinz Eugen's machinery log uses CET after the 23 May clock change.
  // Do not apply that clock correction again to the normalized battle chronology.
  // This convention gives civil twilight in the solar calculation. The Hood
  // Association's +4° estimate conflicts with it; see the audit before treating
  // either numerical solar altitude as an eyewitness measurement.
  // Overcast, cloud base ~760 m (Sunderland at 2,500 ft), wind E force 3 (Prinz Eugen's KTB), heavy swell
  // from the NE (Briggs), visual sighting at ~17-20 nm.
  // 05:45: after the British turned towards (05:37), before fire was opened (05:52) - vessels.js FINAL_FLEETS.may24
  may24: {name:'24 мая · Датский пролив',caption:['24 мая 1941 · 05:45 (UTC+2)','Перед боем · Hood и Prince of Wales идут на сближение · огонь в 05:52'],
    year:1941,latitude:63.33,longitude:-31.83,timezone:2,dayOfYear:144,hours:5+45/60,weather:'denmark',
    windDir:Math.PI, swellDir:3*Math.PI/4, heading:Math.PI-220*Math.PI/180,speedKnots:27,
    listDegrees:0,trimMetres:0,motion:'straight',formationSpacing:2500},
  // Bow-down trim ~1° is reported in Lütjens' 25 May signal (reconstructed KTB).
  // Its exact value at 08:00 on 24 May is unknown; 4 m (~0.9°) is a representative
  // damaged pose, not a flooding calculation. Residual port list 2° is unmeasured.
  may24after: {name:'24 мая · после боя',caption:['24 мая 1941 · 08:00','После боя · дифферент на нос, за кормой нефтяной след'],
    year:1941,latitude:62.64,longitude:-33.1,timezone:2,dayOfYear:144,hours:8,weather:'denmark',
    windDir:Math.PI, swellDir:3*Math.PI/4, heading:Math.PI-220*Math.PI/180,speedKnots:27,
    listDegrees:2,trimMetres:4,motion:'straight',formationSpacing:3000,oilSlick:true,surfaceDamage:'may24after'},
  // 26 May 1941, about 21:30 (UTC+2, the zone of Tovey's and Somerville's despatches). Ark Royal's second strike, 15
  // Swordfish flown off at 19:15 from 48°35'N 16°54'W, attacked 20:55-21:25 (Somerville para. 32, 38); a hit right
  // aft jammed both rudders 12° to port (Wikipedia, Last battle of Bismarck). "She was unable to keep off the wind,
  // which providentially was from the north-west" (Tovey para. 69): the reports had her on 340°, then 000° (para.
  // 70); she could only steam in circles; at 21:40 she fired six salvos at Sheffield, nine miles off (para. 72).
  // The despatches give no position for the evening: this one lies between the Catalina's report of 15:25 (47°30'N
  // 19°00'W, the aircraft's place) steamed on at ~20 kn towards Brest and the INRO chart's 08:08 next morning
  // (48°04'N 15°59'W) - an estimate. The speed in the circle and its radius (12° of rudder: some 2.5 km across)
  // are estimates too; the bow-down trim and port list left by the hit of 24 May as in may24after.
  may26: {name:'26 мая · рули заклинило',hudDate:'26 мая 1941 · UTC+2',vessel:'bismarck',region:'atlantic',
    caption:['26 мая 1941 · около 21:30','После атаки «Суордфишей» с «Арк Ройала» · рули заклинило на 12° влево · корабль идёт кругами'],
    year:1941,latitude:47.2,longitude:-16.0,timezone:2,dayOfYear:146,hours:21.5,weather:'coldFront',
    windDir:50*Math.PI/180,swellDir:Math.PI/4,heading:Math.PI-340*Math.PI/180,speedKnots:10,
    listDegrees:2,trimMetres:3,motion:'circle',circle:{turn:1,radius:1300,rudderDeg:12}},
  yamato45: {name:'7 апреля · Ямато перед атаками',caption:['7 апреля 1945 · 12:20 JST','Операция Ten-Go · до первого массированного налёта'],
    // on the USSBS track chart (chart-data.js yamatoLast) between its 12:00 mark (30.88 N, 128.08 E) and the place
    // where Hamakaze sank at 12:48 (30°47'N 128°08'E); before 20.10.2026 the scene stood ~35 km east of the track
    year:1945,latitude:30.85,longitude:128.09,timezone:9,dayOfYear:97,hours:12+20/60,weather:'tengo',
    windDir:0,swellDir:0,heading:Math.PI-205*Math.PI/180,speedKnots:22,
    listDegrees:0,trimMetres:0,motion:'zigzag'},
  bismarckLast:{name:'27 мая · Бисмарк перед гибелью',vessel:'bismarck',region:'atlantic',damage:'bismarckLast',
      caption:['27 мая 1941 · около 10:36','Последние минуты на плаву · рядом Dorsetshire · реконструкция по свидетельствам'],
    // the place of the sinking as given on the chart of the battle (Garzke, Dulin, Jurens) and usually quoted
    year:1941,latitude:48+10/60,longitude:-(16+12/60),timezone:2,dayOfYear:147,hours:10+36/60,
    // Approximate final north-north-westerly attitude, read from the end of the
    // battle track, rather than the 008° course at the start of the engagement.
    weather:'atlanticFinalModerate',windDir:50*Math.PI/180,swellDir:Math.PI/4,heading:Math.PI-340*Math.PI/180,
    // 10:30 about 15° to port (Statz, who jumped then); 10:35 "a large list to port" (Dorsetshire), water at the
    // upper deck and the port 15 cm turrets almost under (KBismarck); she rolled over at 10:39 and went down by
    // the stern (Dorsetshire's photograph). The imposed flooded pose is an estimate of 10:36.
    // ~3.2° bow-up reproduces the raised stem in the Martin photograph. This
    // is a visual estimate, not an inclination measured by an eyewitness.
    speedKnots:0,listDegrees:20,trimMetres:-14,immersionMetres:3.0,motion:'disabled',
    // Dorsetshire's print of 10:36-10:38 shows her smoke lying low over the sea downwind, no higher than her
    // superstructure for some hundreds of metres: stopped beam-on to a force 6-8 wind, the lee of her hull holds
    // the plume down (battle-fire.js plume). 0.4 of the buoyant rise keeps it within ~25 m over the first 300 m.
    smokeRise:.4},
  yamatoLast:{name:'7 апреля · Ямато перед гибелью',vessel:'yamato',region:'eastChina',damage:'yamatoLast',
      caption:['7 апреля 1945 · около 14:20 JST','Крен 20° · ещё на ходу, около 7 уз, вспомогательный руль заклинен влево · над кораблём самолёты TF 58 · реконструкция'],
    year:1945,latitude:30+22/60,longitude:128+4/60,timezone:9,dayOfYear:97,hours:14+20/60,
    weather:'tengoFinal',windDir:0,swellDir:0,heading:Math.PI-205*Math.PI/180,
      speedKnots:0,listDegrees:20,trimMetres:0,immersionMetres:1.6,motion:'disabled',
    // She had not stopped: combinedfleet (Hackett & Kingsepp): at 13:33 the auxiliary rudder "jammed in position
    // hard port", ~14:02-14:12 a 15 deg list and 12 kn; Pacific Wrecks: 23 deg and 8 kn, then power lost about
    // 14:00; HistoryNet (Gandt): after 14:10 "locked in a counterclockwise turn"; USSBS Nav No.32 (Miyamoto): she
    // ran on 10-15 min after reversing course. The scene's 7 kn at 14:20 sits between the sources and
    // the radius of the turn (600 m) is a reconstruction; her way dies as she rolls over (main.js).
    coast:{speedKnots:7,radius:600,listDegrees:20}},
  // Taihō, 19 June 1944 (Battle of the Philippine Sea; Japanese times, JST). 08:10 one torpedo of USS Albacore,
  // starboard side forward abreast No.1 elevator: elevator well flooded, 1.5 m down by the bow, 26 kn kept; the
  // aviation gasoline tanks cracked and the fumes spread with the ventilation. 14:32 the vapour exploded forward,
  // buckling the armoured flight deck upward and blowing out the sides of the hangar deck; dead in the water.
  // From 15:00 fire from the island forward, a list to port, settling; leaking oil covered the sea and burned, and
  // Haguro could not take her in tow. Ozawa had left by Wakatsuki for Haguro. 16:28 a second explosion; she sank
  // stern first, leaning to port, at 12°05'N 138°12'E (Pacific Wrecks; Wikipedia). Isokaze, Wakatsuki and
  // Hatsuzuki took off over 1,000 men. The 16:25 pose (8° to port, settled ~2.6 m, slightly down by the stern) is
  // an estimate between those statements. Wind: from the southeast where Force A was (Shōkaku "steaming into a
  // southeast wind" at 10:48, USS Cavalla's report): from 135 deg. Her heading, dead in the water, is not
  // recorded: lying beam to the wind (course 045), the wind on her starboard side as she lists to port.
  // Shinano, 29 November 1944 (combinedfleet TROM; Wikipedia after Enright & Ryan): four torpedoes from Archerfish in
  // her starboard side at 03:09-03:20; she steamed on, listing; dead in the water from 07:20; Hamakaze and Isokaze
  // took her in tow at 08:50 towards Cape Shiono, the cables parted; 10:18 the crew released, 10:25 "List to
  // starboard 35 degrees. The colors are lowered", Yukikaze alongside to take men off; 10:57 she "rolled over to
  // starboard completely bottom up" and after a few minutes went down stern first, 33°07'N 137°04'E, 55 miles
  // bearing 111 deg from Shiono Misaki. The scene's 10:50: 37 deg to starboard (negative: listDegrees is + to port),
  // settled ~2.6 m (some 20,000 t flooded and counterflooded), down by the stern - estimates between 10:25 and
  // 10:57; at 40 deg and more the starboard edge of her flight deck would lie metres under, as it does when the
  // roll quickens. Her heading: the tow's, towards the
  // cape (bearing 291 deg from where she sank).
  shinanoLast:{name:'29 ноября 1944 · Синано перед гибелью',vessel:'shinano',region:'kii',damage:'shinanoLast',hudDate:'29 ноября 1944 · JST',
      caption:['29 ноября 1944 · около 10:50 JST','Четыре торпеды «Арчерфиша» в правый борт · без хода · крен на правый борт · реконструкция'],
    year:1944,latitude:33+7/60,longitude:137+4/60,timezone:9,dayOfYear:334,hours:10+50/60,
    weather:'kii',windDir:45*Math.PI/180,swellDir:250*Math.PI/180,heading:Math.PI-291*Math.PI/180,
    speedKnots:0,listDegrees:-37,trimMetres:-6,immersionMetres:2.6,motion:'disabled'},
  // Kaga, 4 June 1942, Midway local time (UTC-12; combinedfleet TROM: "1022 (0722 JST)"). Burning since the four
  // bomb hits of 10:22, dead in the water from 13:00, all her people taken off by Hagikaze and Maikaze by 17:15;
  // sunset 18:56; at 19:25 Hagikaze "fires two torpedoes into her starboard side amidships aft" and she "begins
  // to settle by the stern, yet remains on an even keel" (TROM). Her drift heading is not recorded: beam-on to the
  // breeze, her starboard side to windward (illustrative).
  kagaLast:{name:'4 июня 1942 · Кага перед гибелью',vessel:'kaga',region:'midway',damage:'kagaLast',hudDate:'4 июня 1942 · время Мидуэя (UTC−12)',
      caption:['4 июня 1942 · около 19:20 по времени Мидуэя','Горит с 10:22 · без хода с 13:00 · людей сняли · «Хагикадзэ» готовит торпеды · реконструкция'],
    year:1942,latitude:30+23.3/60,longitude:-(179+17.2/60),timezone:-12,dayOfYear:155,hours:19+20/60,
    weather:'midway',windDir:-135*Math.PI/180,swellDir:-135*Math.PI/180,heading:Math.PI-20*Math.PI/180,
    speedKnots:0,listDegrees:0,trimMetres:-2,immersionMetres:1.5,motion:'disabled'},
  // Akagi, 5 June 1942, Midway local time. Hit at 10:26 the day before, dead in the water from 13:50, abandoned in
  // the evening; 04:50 Yamamoto orders her scuttled, Arashi, Hagikaze, Maikaze and Nowaki each fire one torpedo,
  // "two or three torpedo hits out of four fired into her starboard side"; she "lay over to starboard and sank tail
  // first" at 05:20 (TROM: her bow the last to go; Wikipedia has bow first). Sunrise ~04:53 there. Her drift
  // heading is not recorded: beam-on to the breeze, as a drifting carrier lies, her starboard side to windward so
  // that the destroyers fire from upwind of her smoke (illustrative; the wreck's heading on the bottom says nothing
  // of it - she turned on the way down).
  akagiLast:{name:'5 июня 1942 · Акаги перед гибелью',vessel:'akagi',region:'midway',damage:'akagiLast',hudDate:'5 июня 1942 · время Мидуэя (UTC−12)',
      caption:['5 июня 1942 · около 05:00 по времени Мидуэя','Горит с 10:26 4 июня · без хода с 13:50 · приказ Ямамото затопить · торпеды четырёх эсминцев · реконструкция'],
    year:1942,latitude:30+30/60,longitude:-(178+40/60),timezone:-12,dayOfYear:156,hours:5,
    weather:'midway',windDir:-135*Math.PI/180,swellDir:-135*Math.PI/180,heading:Math.PI-45*Math.PI/180,
    speedKnots:0,listDegrees:-2,trimMetres:-1,immersionMetres:1.5,motion:'disabled'},
  taihoLast:{name:'19 июня 1944 · Тайхо перед гибелью',vessel:'taiho',region:'philippineSea',damage:'taihoLast',hudDate:'19 июня 1944 · JST',
      caption:['19 июня 1944 · около 16:25 JST','После взрыва паров бензина в 14:32 · без хода, горит от острова к носу · реконструкция'],
    year:1944,latitude:12+5/60,longitude:138+12/60,timezone:9,dayOfYear:171,hours:16+25/60,
    weather:'philippineSea',windDir:225*Math.PI/180,swellDir:225*Math.PI/180,heading:Math.PI-45*Math.PI/180,
    speedKnots:0,listDegrees:8,trimMetres:-3,immersionMetres:2.6,motion:'disabled',oilSlick:true},
  // HYPOTHESES: the two designs were never built (H-44: German studies of 1941-44; A-150: the Japanese design of
  // 1941, abandoned in 1942). Each is put where a ship of her kind met her end, and drawn after that ship.
  // A-150 (the 8 x 51 cm variant): HYPOTHESIS, 8 April 1945, 02:40 JST, ~150 km north-west of Okinawa. The surface
  // battle the US Navy planned for 7 April: Spruance first meant to meet Yamato with Deyo's TF 54 - the old battleships
  // and cruisers of the Okinawa bombardment - before Mitscher's carriers struck first. Here the A-150 runs south by
  // night, out of the carriers' reach till dawn, and meets TF 54 at ~01:30. At 18-20 km under star shell the 14 and
  // 16-inch shells do not get through her 46 cm belt but wreck the superstructure, the funnel, the secondary turrets
  // and the AA; the destroyers' torpedo attacks put seven Mk 15s into her starboard side, two to port. She is stopped,
  // down by the bow, listing to starboard. Place, date and every hit invented; ranges and weapons from TF 54.
  satsumaLast:{name:'8 апреля 1945 · A-150 перед гибелью (гипотеза)',vessel:'satsuma',region:'okinawaTrough',damage:'satsumaLast',hudDate:'8 апреля 1945 · JST · гипотеза',
      caption:['8 апреля 1945 · около 02:40 JST · гипотеза','A-150 (8 × 51 см) северо-западнее Окинавы · ночной бой с линкорами Дейо · 9 торпед эсминцев · крен на правый борт'],
    year:1945,latitude:27+6/60,longitude:126+24/60,timezone:9,dayOfYear:98,hours:2+40/60,
    weather:'okinawaNight',windDir:45*Math.PI/180,swellDir:40*Math.PI/180,heading:Math.PI-140*Math.PI/180,
    speedKnots:0,listDegrees:-14,trimMetres:7,immersionMetres:2.4,motion:'disabled',oilSlick:true,
    // star shell from TF 54's destroyers and cruisers, as at Surigao (representative values: starshell.js)
    starshell:{interval:[6,14],burn:[32,42],candela:[2.5e5,4.5e5],height:[350,550],range:[400,1600],descent:4.5,drift:.5,tof:[9,16],max:5,smoke:.4}},
  // H-44: HYPOTHESIS, 12 April 1945, 06:40 (UTC+2, German summer time from 2 April), the Gulf of Gdańsk off Hel. Too
  // deep (12.7-13.5 m) for Gotenhafen's or Swinemünde's basins, she lies in the open bay as a floating battery for the
  // army round Hel and the evacuation convoys, as Prinz Eugen, Lützow and Schlesien did in March and April 1945. The
  // Soviet Baltic Fleet's answer: a submarine's salvo at night (three torpedoes aft, port side: shafts and steering),
  // then at dawn A-20G torpedo bombers of the 8th Mine-Torpedo Air Division from seaward (five aerial torpedoes, port
  // side; two FAB-1000 skip-bombed into the hull) and Il-2s over the AA positions. Her 33 cm of deck keeps the bombs
  // out of the magazines; she dies of flooding. Date, place and attack invented; the weapons are the Baltic Fleet's.
  hannoverLast:{name:'12 апреля 1945 · H-44 перед гибелью (гипотеза)',vessel:'hannover',region:'gdansk',damage:'hannoverLast',hudDate:'12 апреля 1945 · UTC+2 · гипотеза',
      caption:['12 апреля 1945 · около 06:40 · гипотеза','H-44 в Гданьском заливе у Хеля · торпеды подлодки ночью и торпедоносцев A-20 на рассвете · все в левый борт'],
    year:1945,latitude:54+49/60,longitude:19+4/60,timezone:2,dayOfYear:102,hours:6+40/60,
    weather:'balticDawn',windDir:135*Math.PI/180,swellDir:120*Math.PI/180,heading:Math.PI-245*Math.PI/180,
    speedKnots:0,listDegrees:12,trimMetres:-6,immersionMetres:2.6,motion:'disabled',oilSlick:true},
  // Roma, 9 September 1943, 16:04 (Italian time, UTC+2), north of Sardinia. The day after the armistice the fleet from La
  // Spezia, Bergamini in Roma, ran for La Maddalena; finding it taken by the Germans it turned west along the north
  // coast of Sardinia for Bone. Do 217K-2s of III./KG 100 attacked Italia and Roma with the Fritz X guided bomb at 15:37:
  // at ~15:52 one struck Roma between frames 100 and 108 and burst under her keel (the after engine room and two boiler
  // rooms flooded); at ~16:02 the second struck between frames 123 and 136, forward; seconds later No.2 turret was
  // blown over the side and the forward superstructure wrecked. Going down by the bow and listing ever more to
  // starboard she "quickly capsized and broke in two" (Wikipedia, after Bagnasco & de Toro), at ~16:12 as usually
  // given. 1,393 of 2,021 died (Mattesini; the inquest: 1,253 of 1,849), Bergamini with them. The place: the wreck's
  // (found 2012, ~1,000 m). The list and trim at 16:04 are a reconstruction.
  romaLast:{name:'9 сентября 1943 · Рома перед гибелью',vessel:'roma',region:'asinara',damage:'romaLast',hudDate:'9 сентября 1943 · UTC+2',
      caption:['9 сентября 1943 · около 16:04','Через две минуты после второй управляемой бомбы Fritz X · башню № 2 выбросило за борт · горит, нос оседает, крен на правый борт · реконструкция'],
    year:1943,latitude:41+9.5/60,longitude:8+17.6/60,timezone:2,dayOfYear:252,hours:16+4/60,
    weather:'asinaraClear',windDir:315*Math.PI/180,swellDir:310*Math.PI/180,heading:Math.PI-268*Math.PI/180,
    speedKnots:0,listDegrees:-7,trimMetres:3,immersionMetres:2.6,motion:'disabled',oilSlick:true},
  // Zara, 29 March 1941, ~02:27 (Italian time, UTC+2), south-west of Cape Matapan. At about 22:30 on the 28th
  // Warspite, Valiant and Barham, closing in the dark on radar, lit Zara and Fiume with searchlights and fired on them
  // from 3-4 km: "four broadsides from Warspite and five more from Valiant in the span of just a few minutes" for Zara.
  // Burning and stopped, she lay there for hours; at ~02:00 her captain decided she could not be saved and ordered
  // her scuttled, and Jervis fired three torpedoes at her; "the demolition charges exploded in the magazines at 02:30,
  // and within ten minutes, the ship capsized and sank". ~783 of 841 died, Admiral Cattaneo with them (Wikipedia).
  // Her list and trim at 02:27, and the side she capsized to, are a reconstruction.
  zaraLast:{name:'29 марта 1941 · Зара перед гибелью',vessel:'zara',region:'matapan',damage:'zaraLast',hudDate:'29 марта 1941 · UTC+2',
      caption:['29 марта 1941 · около 02:27','Мыс Матапан · после расстрела британскими линкорами в 22:30 горит без хода · экипаж готовит затопление · реконструкция'],
    year:1941,latitude:35+20/60,longitude:20+57/60,timezone:2,dayOfYear:88,hours:2+27/60,
    weather:'matapanNight',windDir:300*Math.PI/180,swellDir:290*Math.PI/180,heading:Math.PI-110*Math.PI/180,
    speedKnots:0,listDegrees:-7,trimMetres:1.5,immersionMetres:2.4,motion:'disabled',oilSlick:true},
  // Pola, 29 March 1941, 03:59 (UTC+2). An aerial torpedo from a Swordfish of Formidable had stopped her on the evening
  // of the 28th; Zara and Fiume, sent back to her, were destroyed. About ten minutes after midnight Havock found her
  // dead in the water; her captain had ordered the seacocks opened and the crew to abandon ship. Jervis came alongside
  // and took off 22 officers and 236 men; then Nubian "torpedoed the ship while Jervis illuminated her. Pola's
  // magazines exploded and she sank at 04:03" (Wikipedia). 328 went down with her. Her trim and list at 03:59 are a
  // reconstruction; Jervis's searchlight is not drawn.
  polaLast:{name:'29 марта 1941 · Пола перед гибелью',vessel:'pola',region:'matapan',damage:'polaLast',hudDate:'29 марта 1941 · UTC+2',
      caption:['29 марта 1941 · около 03:59','Мыс Матапан · без хода с вечера после торпеды «Суордфиша» · кингстоны открыты, экипаж снят · реконструкция'],
    year:1941,latitude:35+19/60,longitude:20+59/60,timezone:2,dayOfYear:88,hours:3+59/60,
    weather:'matapanNight',windDir:300*Math.PI/180,swellDir:290*Math.PI/180,heading:Math.PI-110*Math.PI/180,
    speedKnots:0,listDegrees:-4,trimMetres:.5,immersionMetres:3.2,motion:'disabled',oilSlick:false},
  // Admiral Graf Spee, 17 December 1939, 20:52 (local time; the clock set for sunset - see regions.js), the outer roads
  // of Montevideo. After the battle of the River Plate of 13 December she put into Montevideo; given 72 hours by the
  // Uruguayan government and believing a superior British force waited outside, Langsdorff took her out on the
  // evening of the 17th, stopped her in the roads, took off the skeleton crew (an Argentine tug) and "scuttled at
  // 20:55": her own charges and her munitions "sent jets of flame high into the air"; she "burned in the shallow
  // water for the next two days" (Wikipedia). Some 20,000 people watched from the shore. No one died in the
  // scuttling. The order of the explosions is a reconstruction.
  grafspeeLast:{name:'17 декабря 1939 · затопление Адмирала Графа Шпее',vessel:'grafspee',region:'laplata',damage:'grafspeeLast',hudDate:'17 декабря 1939 · местное время',
      caption:['17 декабря 1939 · около 20:52','Внешний рейд Монтевидео · экипаж снят, заряды заложены · затопление в 20:55 · реконструкция'],
    year:1939,latitude:-(34+58/60),longitude:-(56+18/60),timezone:-2.5,dayOfYear:351,hours:20+52/60,
    weather:'plataEvening',windDir:90*Math.PI/180,swellDir:100*Math.PI/180,heading:Math.PI-225*Math.PI/180,
    speedKnots:0,listDegrees:0,trimMetres:0,immersionMetres:0,motion:'disabled',oilSlick:false},
  // Shokaku, 19 June 1944, 12:05 JST, the Philippine Sea (11 deg 40'N 137 deg 40'E). Refuelling and rearming her aircraft,
  // she was hit at 11:22 by three (possibly four) torpedoes from Cavalla (Kossler); fires in the hangars, fuel vapour
  // spreading through the ship. "At 12:10, an aerial bomb exploded and ignited aviation fuel vapors"; taking water
  // forward she "sank quickly bow-first"; 1,272 died; Yahagi, Urakaze, Wakatsuki and Hatsuzuki picked up Captain
  // Matsubara and 570 men (Wikipedia; other sources give later times). The side the torpedoes struck (starboard, as
  // usually told), her list and trim at 12:05 are a reconstruction.
  shokakuLast:{name:'19 июня 1944 · Сёкаку перед гибелью',vessel:'shokaku',region:'philippineSea',damage:'shokakuLast',hudDate:'19 июня 1944 · JST',
      caption:['19 июня 1944 · около 12:05 JST','Три торпеды «Кавалла» в 11:22 · пожар в ангарах, пары бензина расходятся по кораблю · реконструкция'],
    year:1944,latitude:11+40/60,longitude:137+40/60,timezone:9,dayOfYear:171,hours:12+5/60,
    weather:'philippineSea',windDir:120*Math.PI/180,swellDir:110*Math.PI/180,heading:Math.PI-60*Math.PI/180,
    speedKnots:0,listDegrees:-5,trimMetres:2.5,immersionMetres:2.4,motion:'disabled',oilSlick:true},
  // Hiryu, 5 June 1942, 09:02 Midway time (UTC-12; the Midway scenes' clock). Four bombs from Enterprise's and Yorktown's
  // dive bombers on the evening of the 4th - three on the forward flight deck, one on the forward lift, which was thrown
  // up against the island; fires and explosions all night; 03:15 abandon ship; 05:10 Makigumo torpedoed her (one hit
  // near the bow). At ~07:00 a B4Y from Hosho found her still afloat and photographed men on her deck (NH 73064/73065);
  // at ~09:00 the men left below, the engineers, got away in a cutter (39 reached it); at ~09:12 she sank. 389 died,
  // Yamaguchi and Kaku with her (Wikipedia; Parshall & Tully). Her place and her attitude as she went down are not
  // recorded here: both a reconstruction.
  hiryuLast:{name:'5 июня 1942 · Хирю перед гибелью',vessel:'hiryu',region:'midway',damage:'hiryuLast',hudDate:'5 июня 1942 · время Мидуэя (UTC−12)',
      caption:['5 июня 1942 · около 09:02 по времени Мидуэя','Выгорел с вечера 4 июня · торпеда «Макигумо» в 05:10 · механики уходят на катере · реконструкция'],
    year:1942,latitude:31+27/60,longitude:-(179+23/60),timezone:-12,dayOfYear:156,hours:9+2/60,
    weather:'midway',windDir:-135*Math.PI/180,swellDir:-135*Math.PI/180,heading:Math.PI-300*Math.PI/180,
    speedKnots:0,listDegrees:1,trimMetres:1.5,immersionMetres:2.2,motion:'disabled',oilSlick:true},
  // Fuso, 25 October 1944, 03:38 (as the US accounts' times run), Surigao Strait. At 03:09 one or two torpedoes, probably
  // from the destroyer Melvin, struck her amidships to starboard; she listed to starboard and fell out of the column
  // as Yamashiro went on north. The old account has her magazine blow up at 03:38 and her two halves burn for an hour;
  // the survivors and Tully (2009) have her capsize after some forty minutes of flooding, burning fuel oil round her.
  // The scene follows the second; Petrel's survey (2017) found her upside down at 185 m, one piece, the hull broken
  // amidships. Of ~1,620 men, ten got back to Japan (Wikipedia). List and trim at 03:38 are a reconstruction.
  fusoLast:{name:'25 октября 1944 · Фусо перед гибелью',vessel:'fuso',region:'surigao',damage:'fusoLast',hudDate:'25 октября 1944 · пролив Суригао',
      caption:['25 октября 1944 · около 03:38','Пролив Суригао · торпеды эсминцев в 03:09 в правый борт · вышел из строя с креном, горит · реконструкция'],
    year:1944,latitude:10.4,longitude:125.38,timezone:9,dayOfYear:299,hours:3+38/60,
    weather:'surigaoNight',windDir:200*Math.PI/180,swellDir:190*Math.PI/180,heading:Math.PI-20*Math.PI/180,
    speedKnots:0,listDegrees:-18,trimMetres:.8,immersionMetres:3.6,motion:'disabled',oilSlick:true,
    // star shell over the strait from Oldendorf's cruisers and destroyers (representative values: starshell.js)
    starshell:{interval:[8,16],burn:[32,42],candela:[2.5e5,4.5e5],height:[350,550],range:[1200,3500],descent:4.5,drift:.5,tof:[9,16],max:4,smoke:.4}},
  // Kongo, 21 November 1944, 05:18 JST, the Formosa Strait. At about 02:45 Sealion fired six bow torpedoes; a minute later
  // two hit her port side, flooding two boiler rooms; she still made 16 kn, then 11 with Hamakaze and Isokaze when she
  // left the fleet, and listed 45 degrees within a quarter of an hour. "At 05:18 she lost all power and abandon-ship was
  // ordered"; at 05:24 her forward 14-inch magazine exploded and "the broken ship sank quickly". Over 1,200 died; her
  // wreck has not been found (Wikipedia). Her heading and how far over she was at 05:18 are a reconstruction.
  kongoLast:{name:'21 ноября 1944 · Конго перед гибелью',vessel:'kongo',region:'formosa',damage:'kongoLast',hudDate:'21 ноября 1944 · JST',
      caption:['21 ноября 1944 · около 05:18 JST','Две торпеды «Силайона» в левый борт около 02:46 · крен до 45°, ход потерян · приказ оставить корабль · реконструкция'],
    year:1944,latitude:26+9/60,longitude:121+23/60,timezone:9,dayOfYear:326,hours:5+18/60,
    weather:'formosaNight',windDir:45*Math.PI/180,swellDir:40*Math.PI/180,heading:Math.PI-30*Math.PI/180,
    speedKnots:0,listDegrees:40,trimMetres:1,immersionMetres:3.4,motion:'disabled',oilSlick:true},
  // Shimakaze, 11 November 1944, Ormoc Bay. Flagship of Destroyer Squadron 2 escorting convoy TA No.3; the aircraft of
  // TF 38 disabled her "by strafing and near misses early in the attack"; "she drifted and burned for several hours
  // before exploding and sinking" (Wikipedia). Rear Admiral Hayakawa died. The hour is not recorded here: the scene is
  // set late in the afternoon, a reconstruction, as is the way she blew up (her torpedoes or a magazine).
  shimakazeLast:{name:'11 ноября 1944 · Симакадзэ перед гибелью',vessel:'shimakaze',region:'ormoc',damage:'shimakazeLast',hudDate:'11 ноября 1944 · JST · время условно',
      caption:['11 ноября 1944 · после полудня (время условно)','Бухта Ормок · выведен из строя обстрелом и близкими разрывами · несколько часов дрейфует и горит · реконструкция'],
    year:1944,latitude:10+50/60,longitude:124+35/60,timezone:9,dayOfYear:316,hours:16+30/60,
    weather:'ormocAfternoon',windDir:60*Math.PI/180,swellDir:60*Math.PI/180,heading:Math.PI-150*Math.PI/180,
    speedKnots:0,listDegrees:6,trimMetres:.6,immersionMetres:1.2,motion:'disabled',oilSlick:true},
  // Akizuki, 25 October 1944, the battle off Cape Engano: screening Ozawa's decoy carriers, she was sunk "probably by
  // torpedo" in the first American air strike - most sources credit TF 38's aircraft, some the submarine Halibut - and
  // blew up (the photograph of her explosion, Wikipedia). The hour of the first strike's attack on her is not given
  // here exactly: the scene is set at about 08:45 JST, a reconstruction.
  akizuki44Last:{name:'25 октября 1944 · Акидзуки у мыса Энганьо',vessel:'akizuki44',region:'engano',damage:'akizuki44Last',hudDate:'25 октября 1944 · JST · время условно',
      caption:['25 октября 1944 · утро (время условно)','Мыс Энганьо · первый удар самолётов TF 38 по авианосцам Одзавы · реконструкция'],
    year:1944,latitude:20+29/60,longitude:126+30/60,timezone:9,dayOfYear:299,hours:8+45/60,
    weather:'enganoMorning',windDir:70*Math.PI/180,swellDir:65*Math.PI/180,heading:Math.PI-0*Math.PI/180,
    speedKnots:0,listDegrees:0,trimMetres:0,immersionMetres:0,motion:'disabled',oilSlick:false},
};
export const TIMES = {
  dawn: 5.3, morning: 8.0, noon: 12.5, afternoon: 15.5, golden: 18.4, sunset: 19.6, dusk: 20.6, night: 23.5,
};

export function sunDirection(hours, dayOfYear, latDeg, longitude = null, timezone = 0) {
  const lat = THREE.MathUtils.degToRad(latDeg);
  // NOAA fractional-year approximation; free mode retains apparent solar clock presets.
  const g = 2 * Math.PI / 365 * (dayOfYear - 1 + (hours - timezone - 12) / 24);
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2*g) + 0.000907 * Math.sin(2*g) - 0.002697 * Math.cos(3*g) + 0.00148 * Math.sin(3*g);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2*g) - 0.040849 * Math.sin(2*g));
  const solarHours = longitude === null ? hours : hours + (eq + 4 * longitude - 60 * timezone) / 60;
  const H = THREE.MathUtils.degToRad(15 * (solarHours - 12));
  const sinE = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const e = Math.asin(THREE.MathUtils.clamp(sinE, -1, 1));
  const A = Math.atan2(-Math.sin(H), Math.tan(decl) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));
  // north = -Z, east = +X
  return new THREE.Vector3(Math.cos(e) * Math.sin(A), Math.sin(e), -Math.cos(e) * Math.cos(A));
}

// Solve named moments using the SAME solar model as the renderer. Clock hours alone
// cannot describe sunset across seasons, longitudes and civil time zones.
export function solarPresetHour(key, env) {
  const wrap = h => (h % 24 + 24) % 24;
  const altitude = h => sunDirection(wrap(h), env.dayOfYear, env.latitude, env.longitude, env.timezone).y;
  let noon = 0;
  for (let h = 0; h < 24; h += .1) if (altitude(h) > altitude(noon)) noon = h;
  let lo = noon - .15, hi = noon + .15;
  for (let i = 0; i < 35; i++) {
    const a = lo + (hi-lo)/3, b = hi - (hi-lo)/3;
    if (altitude(a) < altitude(b)) lo = a; else hi = b;
  }
  noon = (lo+hi)/2;
  const event = (degrees, rising) => {
    const target = Math.sin(degrees * Math.PI/180);
    let a = rising ? noon-12 : noon, b = rising ? noon : noon+12;
    // Polar day/night: select the closest available altitude, never invent a sun below the horizon.
    if (target <= Math.min(altitude(a),altitude(b))) return rising ? a : b;
    if (target >= Math.max(altitude(a),altitude(b))) return noon;
    for (let i=0;i<40;i++) {
      const m=(a+b)/2;
      if ((altitude(m)<target) === rising) a=m; else b=m;
    }
    return (a+b)/2;
  };
  const hours = {
    dawn: () => event(-4,true), morning: () => (event(-.833,true)+noon)/2,
    noon: () => noon, afternoon: () => (noon+event(-.833,false))/2,
    golden: () => event(4,false), sunset: () => event(-.833,false),
    dusk: () => event(-6,false), night: () => noon+12,
  };
  return wrap(hours[key]?.() ?? TIMES[key] ?? noon);
}

export class Environment {
  constructor() {
    this.latitude = 52;          // North Atlantic, west of the Channel approaches
    this.dayOfYear = 146;        // 26 May
    this.hours = 17.5;
    this.timeMode = 'fixed';     // fixed | realtime | cycle
    this.cycleMinutes = 30;      // real minutes per full day in cycle mode
    this.weatherKey = 'fair';
    this.weatherAuto = false;
    this.weatherTimer = 0;
    this.cur = { ...WEATHER.fair };
    this.target = { ...WEATHER.fair };
    this.transition = 240;       // gradual fronts; no instant jump from fair to storm
    this.windDir = 0.6;          // radians (direction the wind blows towards, xz angle)
    this.windOffset = new THREE.Vector2();
    this.sunDir = new THREE.Vector3();
    this.moonDir = new THREE.Vector3();
    this.moonPhase = 0.45;
    this.lightning = { t: -1, pos: new THREE.Vector3(), intensity: 0, next: 6 };
    this.windOverride = null;
    this.clockRate = 1;
    this.weatherRate = 1;
    this.elapsed = 0;
    this.gust = 1;
    this.rain = this.cur.rain;
    this.weatherElapsed = 0;
    this.waveWind = this.cur.wind;
    this.waveSwell = this.cur.swell;
    this.waveFetch = this.cur.fetchKm*1000;
    this.cloudCoverage = this.cur.coverage;
    this.cloudDensity = this.cur.density;
    this.visibilityMetres = this.cur.visibilityKm * 1000;
    this.rainMmHour = 0;
    this.activeScenario = null;
    this.year=2026;this.manualWeather=false;this.controls={};
  }

  setWeather(key, instant = false, manual = false) {
    if (!WEATHER[key]) return;
    this.weatherKey = key;
    this.target = { ...WEATHER[key] };
    this.manualWeather=manual;
    if (instant) {
      const sea=[this.waveWind,this.waveSwell,this.waveFetch];
      this.cur = { ...WEATHER[key] };
      this.waveWind = this.seaWind; this.waveSwell = this.cur.swell;
      this.waveFetch = this.cur.fetchKm*1000;
      this.rain=this.cur.rain;this.cloudCoverage=this.cur.coverage;this.cloudDensity=this.cur.density;
      if(manual&&sea.every(Number.isFinite))[this.waveWind,this.waveSwell,this.waveFetch]=sea;
    }
    this.weatherTimer = 2700 + Math.random()*4500;
  }

  setTimePreset(key) {
    if (key === 'realtime') { this.timeMode = 'realtime'; return; }
    if (key === 'cycle') { this.timeMode = 'cycle'; return; }
    if (TIMES[key] !== undefined) { this.timeMode = 'fixed'; this.hours = solarPresetHour(key, this); }
  }

  get seaWind() { return this.windOverride ?? this.cur.wind; }
  get wind() { return this.seaWind * this.gust; }

  applyScenario(sc) {
    if (this.activeScenario === sc) return;
    this.activeScenario = sc;
    if (sc) {
      this.latitude = sc.latitude;
      this.year=sc.year;
      this.longitude = sc.longitude; this.timezone = sc.timezone;
      this.dayOfYear = sc.dayOfYear;
      this.timeMode = 'fixed';
      this.hours = sc.hours;
      this.windDir = sc.windDir;
      this.weatherAuto = false;
      this.windOverride = null;
      this.setWeather(sc.weather, true);
    }
  }

  update(dt) {
    this.elapsed += dt;
    if (this.timeMode === 'realtime') {
      const d = new Date();
      this.hours = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
      const start = new Date(d.getFullYear(), 0, 0);
      this.dayOfYear = Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,0))/86400000);
      this.year=d.getFullYear();
    } else if (this.timeMode === 'cycle') {
      const next=this.hours+dt*24/(this.cycleMinutes*60);
      this.advanceDays(Math.floor(next/24));this.hours=next%24;
    } else if (this.timeMode === 'flow') {
      const hours = this.hours + dt * this.clockRate / 3600;
      this.advanceDays(Math.floor(hours/24));
      this.hours = hours % 24;
    }
    // weather blend
    const weatherDt = dt * this.weatherRate;
    this.weatherElapsed += weatherDt;
    const k = this.manualWeather&&this.transition<=0?1:1 - Math.exp(-weatherDt / (this.manualWeather?Math.max(.1,this.transition):240));
    for (const key of Object.keys(this.target)) {
      if (typeof this.target[key] === 'number') this.cur[key] += (this.target[key] - this.cur[key]) * k;
    }
    if (this.weatherAuto) {
      this.weatherTimer -= weatherDt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 2700 + Math.random() * 4500;
        const neighbours = { clear: ['fair'], fair: ['clear', 'cloudy'], cloudy: ['fair', 'overcast'], overcast: ['cloudy', 'rain', 'fog'], rain: ['overcast', 'gale'], gale: ['rain', 'storm'], storm: ['gale', 'rain'], fog: ['overcast', 'fair'] };
        const n = neighbours[this.weatherKey] || ['fair'];
        this.setWeather(n[Math.floor(Math.random() * n.length)]);
      }
    }
    // Fronts and rain bands evolve over minutes; short gusts only affect air and small surface detail.
    const t = this.elapsed;
    const bandNoise = .7*weatherNoise(this.weatherElapsed/260,4) + .3*weatherNoise(this.weatherElapsed/83,9);
    const band = THREE.MathUtils.smoothstep(bandNoise,.28,.76);
    const continuous = THREE.MathUtils.smoothstep(this.cur.rain,.4,.8);
    const precipitation = THREE.MathUtils.lerp(band,.45+.55*band,continuous)
      * THREE.MathUtils.smoothstep(this.cur.coverage,.62,.88);
    // A manual rain selection is a local condition, not a chance of a later squall.
    if(!this.activeScenario){
      if(this.controls.coverage>=0)this.cur.coverage=this.controls.coverage;
      if(this.controls.cloudBase>0)this.cur.base=this.controls.cloudBase;
    }
    this.rain = this.cur.rain * (this.manualWeather?Math.max(.65,precipitation):precipitation);
    if(!this.activeScenario&&this.controls.rain>=0)this.rain=this.controls.rain;
    this.rainMmHour = this.rain * 12; // estimated intensity scale for particles/audio, not historical rainfall
    this.gust = 1 + .045*(Math.sin(t*.23)+.55*Math.sin(t*.071+2.1)) + this.cur.rain*.22*band;
    this.cloudCoverage = THREE.MathUtils.clamp(this.cur.coverage + this.cur.rain*.035*(band-.5),0,1);
    this.cloudDensity = this.cur.density * (1+this.cur.rain*.12*band);
    if(!this.activeScenario&&this.controls.rain>0&&this.controls.coverage<0){this.cloudCoverage=Math.max(this.cloudCoverage,.65+.3*this.rain);this.cloudDensity=Math.max(this.cloudDensity,1.1);}
    this.visibilityMetres = 1000 / THREE.MathUtils.lerp(1/this.cur.visibilityKm,1/this.cur.rainVisibilityKm,precipitation);
    if(!this.activeScenario&&this.controls.visibility>0)this.visibilityMetres=this.controls.visibility*1000;
    else if(!this.activeScenario&&this.controls.rain>0)this.visibilityMetres=Math.min(this.visibilityMetres,1000/THREE.MathUtils.lerp(1/25,1/5,this.rain));
    // Sea-state memory: growing wind waves take time; an existing swell decays still more slowly.
    this.waveWind += (this.seaWind-this.waveWind)*(1-Math.exp(-weatherDt/(this.seaWind>this.waveWind?900:1800)));
    this.waveSwell += (this.cur.swell-this.waveSwell)*(1-Math.exp(-weatherDt/2400));
    this.waveFetch += (this.cur.fetchKm*1000-this.waveFetch)*(1-Math.exp(-weatherDt/1800));
    if(!this.activeScenario&&this.controls.swell>=0)this.waveSwell=this.controls.swell;
    if(!this.activeScenario&&this.controls.seaWind>=0)this.waveWind=this.controls.seaWind;
    // wind drives cloud drift
    const ws = this.wind;
    this.windOffset.x -= Math.cos(this.windDir) * ws * dt * 1.6;
    this.windOffset.y -= Math.sin(this.windDir) * ws * dt * 1.6;

    this.sunDir.copy(sunDirection(this.hours, this.dayOfYear, this.latitude, this.longitude, this.timezone));
    // optional fixed sun for a scene whose clock cannot be reconciled (none at present)
    if(this.activeScenario?.sunAltitude!==undefined){
      const e=THREE.MathUtils.degToRad(this.activeScenario.sunAltitude),a=THREE.MathUtils.degToRad(this.activeScenario.sunAzimuth);
      this.sunDir.set(Math.cos(e)*Math.sin(a),Math.sin(e),-Math.cos(e)*Math.cos(a));
    }
    const moon=moonAt(this.year,this.dayOfYear,this.hours,this.timezone??0,this.latitude,this.longitude??0);
    this.moonDir.copy(moon.direction);this.moonPhase=moon.phase;this.moonIllumination=moon.illumination;

    // lightning
    const L = this.lightning;
    L.intensity = 0;
    if (this.cur.lightning > 0.3) {
      L.next -= dt;
      if (L.next <= 0) {
        L.t = 0;
        L.next = 4 + Math.random() * 14;
        const a = Math.random() * Math.PI * 2, r = 2500 + Math.random() * 9000;
        L.pos.set(Math.cos(a) * r, 900 + Math.random() * 1500, Math.sin(a) * r);
        L.strikes = 1 + Math.floor(Math.random() * 3);
        L.bolt = Math.random() < 0.55;
        L.seed = Math.random() * 1000;
      }
      if (L.t >= 0) {
        L.t += dt;
        const f = (t) => Math.exp(-((L.t - t) ** 2) / 0.0012);
        let v = 0;
        for (let i = 0; i < L.strikes; i++) v += f(0.05 + i * 0.13) * (1 - i * 0.2);
        v += Math.exp(-L.t * 6) * 0.3;
        L.intensity = v * this.cur.lightning;
        if (L.t > 1.2) L.t = -1;
      }
    }
  }

  advanceDays(n){
    this.dayOfYear+=n;
    const days=y=>y%4===0&&(y%100!==0||y%400===0)?366:365;
    while(this.dayOfYear>days(this.year)){this.dayOfYear-=days(this.year);this.year++;}
  }
}
