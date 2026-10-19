// shp: installed shaft horsepower (sets acceleration and coasting: thrust against hull resistance)
export const VESSELS = {
  bismarck: { name:'Bismarck', shp:150000, base:'assets/', model:'bismarck.glb', maxSpeed:30,
    funnels:[[0,26.6,8.4]], bridge:[0,23.56,33.6],
    // captain's bridge: on the bridge shelter walkway (Dramiński C2/7, item 16) in front of the bridge-house windows
    captainBridge:[0,15.1,44.6],
    deckViews:{
      bridgeBow:{name:'Адмиральский мостик · на нос',eye:[0,23.56,33.6],look:[0,-30,500]},
      sternWake:{name:'Кормовой КДП · на след',eye:[0,16.6,-38],look:[0,2,-420]},
      turretFwd:{name:'Бак · у «Антона»',eye:[5,7.9,100],look:[0,14,50]},
      turretAft:{name:'Ют · у «Доры»',eye:[5,8.8,-90],look:[0,14,-50]},
      aaPost:{name:'У 10,5-см установки',eye:[8.5,10.5,-3.5],look:[40,6,-30]},
      aircraftDeck:{name:'У катапульты и Arado',eye:[-10,10.432,12],look:[-6,10.8,-1.5]},
    },
    // final scene (20° list to port, NW wind and sea on the port bow): the port forecastle goes under the crests
    // (camera under water within 20 s) and is taken on the starboard side (deck-views.js). The port quarterdeck
    // kept >3 m clear and stays.
    wreckMirror:['turretFwd'],
    displacementTonnes:50300, draft:10.2, gm:4.0, rollRadius:.38, heelLever:6,
    periods:[8.8,8.2,16.5], exhaustWidth:6, crew:'german', propRpm:265, rudderMax:35,
    // open decks where lookouts stood with binoculars (Dramiński C2): Brückendeck wings, Admiralbrücke,
    // searchlight deck - [deck height, from z, to z, number of lookouts]
    lookoutDecks:[[13.4,26,46,2],[21.41,16,32,3],[28.09,14,30,2]] },
  // companion of Bismarck in the Denmark Strait scene and in the free 'pair' formation; not a focus ship
  eugen: { name:'Prinz Eugen', shp:132000, companion:true, base:'assets/eugen/', model:'ship.glb', maxSpeed:32,
    funnels:[[0,27.3,4]], bridge:[0.5,21.06,24], captainBridge:[7,19.69,19], bridgeName:'Мостик',
    displacementTonnes:18600, gm:1.6, rollRadius:.38,
    periods:[7.4,7.2,13], exhaustWidth:4.5, crew:'german', propRpm:320, rudderMax:35 },
  yamato: { name:'Yamato · 1945', shp:150000, base:'assets/yamato/', model:'ship.glb', maxSpeed:27,
    // Eyes 1.70 m above the decks of Skulski, Anatomy of the Ship "The Battleship Yamato", C1/1: level X combat
    // bridge (first bridge, model deck 32.47 m) and level XI air defence combat post (34.79 m, open, where
    // Captain Aruga commanded on 7 April 1945). The model's tower decks agree with the drawing within 0.3 m.
    funnels:[[0,31.8,-24]], bridge:[0,34.17,1.3], captainBridge:[0,36.49,1.5], bridgeName:'Боевой (первый) мостик', captainName:'Пост ПВО на мостике',
    // eyes on the centreline: 0.35 m behind the combat-bridge windows (level X), at the front of the AA post
    // (level XI, open); "на нос" looks down onto the forecastle and turrets No. 1 and 2
    deckViews:{
      bridgeBow:{name:'Боевой мостик · на нос',eye:[0,34.17,1.3],look:[0,-110,470]},
      sternWake:{name:'Авиапалуба · на след',eye:[-8,10.7,-110],look:[0,2,-420]},
      turretFwd:{name:'Бак · у башни № 1',eye:[6,9.4,75],look:[0,22,20]},
      turretAft:{name:'Ют · у башни № 3',eye:[5,10.7,-85],look:[0,20,-40]},
      aaPost:{name:'У 25-мм автоматов',eye:[6,10.783,14],look:[10.48,10.2,20.19]},
      aircraftDeck:{name:'Авиапалуба · у гидросамолёта',eye:[-8,10.7,-101],look:[-9.93,12,-115.5]},
    },
    displacementTonnes:72800, draft:10.8, gm:2.6, rollRadius:.38, heelLever:7,
    periods:[10.5,9.8,18.5], exhaustWidth:7, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:225, rudderMax:35,
    // the open air defence post (level XI) and level VIII of the tower, where the big binoculars stood (Skulski C1)
    lookoutDecks:[[34.79,-10,4,6]] },
  // H-44 envelope refitted from WoWs Hannover. Rigid fittings keep their shape
  // and original 483-mm guns. The source details remain a game interpretation.
  hannover: { name:'H-44', shp:266000, base:'assets/hannover/', model:'ship.glb', maxSpeed:29.8, noCrew:true,
    // Measured eyes 1.70 m above the refitted platforms. The upper eye stands
    // beside the centreline equipment, so the forecastle is not hidden by it.
    funnels:[[0,32.84128,6],[0,32.72564,-24]], bridge:[1.73457,33.71828,34.1], captainBridge:[-0.5,42.197,33.75], bridgeName:'Мостик · левое крыло', captainName:'Верхний мостик · на нос', captainBridgeLook:[0,3,170],
    forecastle:[4.62553,11.85251,140],
    deckViews:{
      bridgeBow:{name:'Мостик · на нос',eye:[1.73457,33.71828,34.1],look:[0,-34.69149,500]},
      sternWake:{name:'Ют · на след',eye:[6.9383,9.95633,-140],look:[0,2.31277,-400]},
      turretFwd:{name:'Бак · у носовых башен',eye:[6.36011,12.33826,113],look:[0,19.65851,85]},
      turretAft:{name:'Ют · у кормовых башен',eye:[8.09468,9.92557,-119],look:[0,19.65851,-95]},
      aaPost:{name:'У зенитных установок',eye:[15.61117,16.84251,-0.5],look:[23.12766,17.34574,-5]},
      aircraftDeck:{name:'Средняя палуба',eye:[15.03298,9.8209,-55],look:[15.03298,10.40745,-90]},
    },
    displacementTonnes:122611.25, draft:12.7, gm:4.5, rollRadius:.38, heelLever:8,
    periods:[9.38,9.77,20.24], exhaustWidth:7, propRpm:230, rudderMax:35 },
  satsuma: { name:'A-150', shp:200000, base:'assets/satsuma/', model:'ship.glb', maxSpeed:30.5, noCrew:true,
    funnels:[[0,28.41662,-9.73084]],bridge:[-2.64568,34.64911,19.70493],captainBridge:[-2,34.6491,19.98132],bridgeName:'Передний мостик',captainName:'Верхний пост ПВО',
    forecastle:[3.79169,9.64038,121.63541],
    deckViews:{
      bridgeBow:{name:'Мостик · на нос',eye:[-2.64568,34.64911,19.70493],look:[0,-77.58802,457.34915]},
      sternWake:{name:'Авиапалуба · на след',eye:[6.87244,8.90574,-132.09606],look:[0,1.9397,-389.23332]},
      turretFwd:{name:'Бак · у носовых башен',eye:[7.58339,8.49513,95.36216],look:[0,17.45731,72.98125]},
      turretAft:{name:'Ют · у кормовых башен',eye:[7.58339,10.0738,-108.01224],look:[0,17.45731,-77.84666]},
      aaPost:{name:'У 25-мм автоматов',eye:[11.61206,9.22688,38.92334],look:[14.21885,9.6985,42.81567]},
      aircraftDeck:{name:'Авиапалуба',eye:[9.47923,10.36049,-113.54744],look:[0,12.60806,-121.63541]},
    },
    displacementTonnes:79124.45,draft:11.2,gm:2.6,rollRadius:.38,heelLever:7,
    periods:[9.36,9.36,19.40],exhaustWidth:7,propRpm:225,rudderMax:35 },
  // Taihō, armoured fleet carrier, flagship of the Mobile Fleet at the Philippine Sea (convert-taiho.py: the user's
  // World of Warships rip, 260.6 m; the rip's Bofors replaced by 25 mm triples). Displacement from the rip's
  // submerged hull (~34,700 t) between standard (~30,250 t) and full load: loaded for the battle.
  taiho: { name:'Taihō', shp:160000, base:'assets/taiho/', model:'ship.glb', maxSpeed:33.3, noCrew:true,
    // the funnel is canted out to starboard from the island (+X is port); eyes 1.70 m above the island decks
    // Ray-measured surviving platforms: lower gallery 21.075 m, upper 25.731 m.
    // The former x=-11 bridge position was outside the gallery, ten metres above the flight deck.
    funnels:[[-19.6,29.8,12.5]], bridge:[-17.5,22.775,17.5], captainBridge:[-17.5,27.431,19], bridgeName:'Площадка острова · к корме', captainName:'Верхняя площадка острова',
    bridgeLook:[-3,13,-150],captainBridgeLook:[-8,19,130],
    strictDeckViews:true,forecastle:[8,14.173,115],forecastleName:'Полётная палуба · нос',
    deckViews:{
      sternWake:{name:'Полётная палуба · корма',eye:[6,14.173,-105],look:[6,12,-230]},
      aircraftDeck:{name:'Полётная палуба · к носу',eye:[-5,14.173,-45],look:[0,15,95]},
    },
    // Upwind of the large forward fires in the held 16:25 scene. This changes
    // the observer, not the historically uncertain wind or the smoke opacity.
    externalViews:{finalOverview:{eye:[-245,82,145],look:[0,10,5],name:'Последние минуты · с наветренного борта'}},
    displacementTonnes:34700, draft:9.6, gm:2.4, rollRadius:.38, heelLever:6,
    periods:[8.2,7.9,13.5], exhaustWidth:5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:300, rudderMax:35 },
  // Ten-Go escorts (War Thunder models; see HISTORICAL_NOTES for the stand-ins). Funnel tops measured on
  // validation/side-view.html. Not selectable as the focus ship: there are no bridge views for them.
  yahagi: { name:'Yahagi', shp:100000, escort:true, base:'assets/tengo/agano/', model:'ship.glb', maxSpeed:35, scale:1.065,
    displacementTonnes:8500,gm:1.2,
    funnels:[[0,17.5,2.7]], periods:[6.4,6.2,11], exhaustWidth:4.5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:330, rudderMax:35 },
  kagero45: { name:'Kagerō-class 1945', shp:52000, escort:true, base:'assets/tengo/yukikaze/', model:'ship.glb', maxSpeed:35,
    displacementTonnes:2500,gm:.9,
    funnels:[[0,11.1,14.6],[0,10.4,-1.8]], periods:[5.4,5.2,9.1], exhaustWidth:2.6, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:380, rudderMax:35 },
  akizuki: { name:'Akizuki-class', shp:52000, escort:true, base:'assets/tengo/hatsuzuki/', model:'ship.glb', maxSpeed:33,
    displacementTonnes:3750,gm:1.2,
    funnels:[[0,10.5,8]], periods:[5.8,5.6,9.6], exhaustWidth:3.4, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:360, rudderMax:35 },
  suzutsuki: { name:'Suzutsuki · 1945', shp:52000, escort:true, base:'assets/tengo/suzutsuki/', model:'ship.glb', maxSpeed:33,
    displacementTonnes:3750,gm:1.2,
    funnels:[[0,10.5,8]], periods:[5.8,5.6,9.6], exhaustWidth:3.4, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:360, rudderMax:35 },
  hatsuharu: { name:'Hatsuharu-class', shp:42000, escort:true, base:'assets/tengo/hatsuharu/', model:'ship.glb', maxSpeed:36,
    displacementTonnes:2000,gm:.9,
    funnels:[[0,11.4,11.8],[0,10.4,-3.4]], periods:[5.2,5.0,8.6], exhaustWidth:2.5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:390, rudderMax:35 },
  // Ships of the final scenes (game models from assets/british and assets/tengo, IMPORTED_ASSETS_RU.md); the
  // funnel tops measured on the geometry. King George V is shown by her sister Prince of Wales (the model's
  // 1941 fit), Dorsetshire by her sister Norfolk, Kasumi (Asashio class) by Kiyoshimo, a Yugumo-class destroyer
  // in the same late-war fit (the after twin 12.7 cm mount landed for 25 mm guns). No British crews.
  kgv: { name:'King George V', shp:110000, escort:true, base:'assets/british/prince_of_wales/', model:'ship.glb', maxSpeed:28,
    displacementTonnes:42200, gm:2.0,
    funnels:[[0,25.9,0.5],[0,25.9,-24]], periods:[8.6,8.0,16], exhaustWidth:4.6, ensign:'white_ensign.svg', ensignAspect:2, propRpm:230, rudderMax:35 },
  rodney: { name:'Rodney', shp:45000, escort:true, base:'assets/british/rodney/', model:'ship.glb', maxSpeed:23,
    displacementTonnes:41250, gm:2.6,
    funnels:[[0,23.6,-47.2]], periods:[8.7,8.1,15], exhaustWidth:5.5, ensign:'white_ensign.svg', ensignAspect:2, propRpm:200, rudderMax:35 },
  norfolk: { name:'Norfolk-class', shp:80000, escort:true, base:'assets/british/norfolk/', model:'ship.glb', maxSpeed:32,
    displacementTonnes:13400, gm:1.2,
    funnels:[[0,23.3,18.6],[0,23.3,8.1],[0,23.3,-1.9]], periods:[6.8,6.6,12.5], exhaustWidth:3.2, ensign:'white_ensign.svg', ensignAspect:2, propRpm:300, rudderMax:35 },
  kiyoshimo: { name:'Yūgumo-class 1944', shp:52000, escort:true, base:'assets/tengo/kiyoshimo/', model:'ship.glb', maxSpeed:35,
    displacementTonnes:2500, gm:.9,
    funnels:[[0,12,16.3],[0,10.5,-.2]], periods:[5.4,5.2,9.1], exhaustWidth:2.6, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:380, rudderMax:35 },
};

// Ten-Go ring at 12:20 JST, 7 April 1945: Yamato in the centre, Yahagi leading, destroyers on a 1,500 m circle.
// Corrected against USSBS Campaigns of the Pacific War, Appendix 102, p.334
// (PDF 368), No.3 alert cruising disposition. Asashimo's 320° station is vacant
// after engine trouble at 06:57. Bearings clockwise from the original course.
export const TENGO_RING = { radius:1500, ships:[
  { name:'Yahagi', model:'yahagi', bearing:0 },
  { name:'Isokaze', model:'kagero45', bearing:40 },
  { name:'Hamakaze', model:'kagero45', bearing:80 },
  { name:'Yukikaze', model:'kagero45', bearing:120 },
  { name:'Fuyutsuki', model:'akizuki', bearing:160 },
  { name:'Suzutsuki', model:'suzutsuki', bearing:200 },
  { name:'Hatsushimo', model:'hatsuharu', bearing:240 },
  { name:'Kasumi', model:'kagero45', bearing:280 },
] };

// Not a ship: the Re.2005 Sagittario flying over the sea (aircraft.js). A small destroyer, hidden and at rest,
// anchors the sea, sky and camera code that is built around a ship.
VESSELS.re2005 = { ...VESSELS.kagero45, escort:false, name:'Re.2005 Sagittario', aircraft:'re2005', deckViews:null };

// The last minutes: who was where at 10:36 on 27 May 1941 and at 14:20 JST on 7 April 1945. True bearing (deg)
// and range (m) from the sinking ship, true course (deg) and speed (kn). `circle` keeps a ship standing by on a
// circle round her (+1 turning to port, -1 to starboard; the course is then the tangent); `hold` (s) is how long
// a ship steaming away may run before she is put back on her place at the next cut of the camera, so that the
// moment can last. list (deg, + to port) and immersion (m) for the crippled. See FINAL_MOMENTS.md for sources;
// bearings and ranges not given there are illustrative.
export const FINAL_FLEETS = {
  bismarckLast: [
    // Dorsetshire fired her last torpedo into the port side from ~2,200 m (KBismarck) at 10:36 and stayed
    // to pick up survivors with the destroyer Maori (no model)
    // 2,600 yd in the action account; the sector/course are a reconstruction of
    // a reciprocal pass off the port beam, not a logged fix at 10:36.
    { name:'Dorsetshire', model:'norfolk', bearing:250, range:2380, course:160, speed:8 },
    // Norfolk was leaving as Dorsetshire's torpedoes went in; King George V and Rodney had broken off at
    // ~10:15-10:20, short of fuel, and were steaming home to the north-east
    { name:'Norfolk', model:'norfolk', bearing:40, range:7000, course:30, speed:20, hold:300 },
    // at 10:36 on the digitized chart of the battle (assets/map/bismarck-final-battle.json): KGV ~10 km north of
    // the sinking, heading away north-north-east (10:45 some 13 km), Rodney with her
    { name:'Rodney', model:'rodney', bearing:6, range:9000, course:27, speed:19, hold:300 },
    // KGV log: 10:22 course 027°, 19 knots. Relative positions remain estimates.
    { name:'King George V', model:'kgv', bearing:356, range:10000, course:27, speed:19, hold:300 },
  ],
  // Taihō at 16:25: the destroyers taking off her men (Pacific Wrecks: Isokaze, Wakatsuki and Hatsuzuki, over
  // 1,000 saved), stopped or creeping close by; Haguro (no model) had tried to take her in tow. Bearings and ranges
  // are illustrative. Wakatsuki and Hatsuzuki are Akizuki-class; Isokaze, Kagerō-class, by the 1945 Kagerō model.
  taihoLast: [
    { name:'Wakatsuki', model:'akizuki', bearing:250, range:650, course:120, speed:0 },
    { name:'Hatsuzuki', model:'akizuki', bearing:95, range:850, course:15, speed:0 },
    { name:'Isokaze', model:'kagero45', bearing:330, range:1100, course:200, speed:3 },
  ],
  yamatoLast: [
    // the three destroyers that rescued Yamato's 269 survivors, still under air attack and standing by;
    // Kasumi, crippled by bombs and later scuttled. Isokaze and Yahagi lay far astern, Suzutsuki was
    // making for Sasebo stern first, Asashimo and Hamakaze had been sunk.
    { name:'Yukikaze', model:'kagero45', bearing:110, range:2000, speed:12, circle:1 },
    { name:'Fuyutsuki', model:'akizuki', bearing:245, range:2700, speed:14, circle:-1 },
    { name:'Hatsushimo', model:'hatsuharu', bearing:350, range:3500, speed:10, circle:1 },
    { name:'Kasumi', model:'kiyoshimo', bearing:60, range:6500, course:140, speed:0, list:-7, immersion:.5 },
  ],
};

// ships that can be chosen as the focus (the camera and the controls follow them)
export const FOCUS_VESSELS = Object.keys(VESSELS).filter((k) => !VESSELS[k].escort && !VESSELS[k].companion);
export function sceneVessel(settings) {
  if(settings.scenario==='bismarckLast')return 'bismarck';if(settings.scenario==='yamatoLast')return 'yamato';if(settings.scenario==='taihoLast')return 'taiho';
  if(settings.scenario==='yamato45') return 'yamato';
  if(settings.scenario==='may27'||settings.scenario==='may24'||settings.scenario==='may24after') return 'bismarck';
  return FOCUS_VESSELS.includes(settings.vessel) ? settings.vessel : 'bismarck';
}
// historical scenes available for a focus ship
export const VESSEL_SCENARIOS = { bismarck:['may24','may24after','may27','bismarckLast'], yamato:['yamato45','yamatoLast'], taiho:['taihoLast'], re2005:[] };
export function sceneLayout(settings) {
  if(VESSELS[sceneVessel(settings)]?.aircraft)return 'solo';
  if(['bismarckLast','yamatoLast','taihoLast'].includes(settings.scenario))return settings.finalFleet===false?'solo':'final';
  if(settings.scenario==='may24'||settings.scenario==='may24after')return 'pair';if(settings.scenario==='yamato45')return 'ring';
  if(settings.freeFormation==='ring'&&settings.vessel==='yamato')return 'ring';
  if(settings.freeFormation==='pair'&&settings.vessel==='bismarck')return 'pair';
  if(settings.freeFormation==='compare')return 'compare';
  return 'solo';
}
export function comparisonIds(settings){return FOCUS_VESSELS.filter(id=>id!==sceneVessel(settings)&&!VESSELS[id].aircraft&&(settings.compareVessels??[]).includes(id));}
// Stable battle-column order, independent of small differences in model length.
export const COMPARISON_ORDER = ['hannover','satsuma','yamato','bismarck'];
export function comparisonOrder(settings){const selected=new Set([sceneVessel(settings),...comparisonIds(settings)]);return COMPARISON_ORDER.filter(id=>selected.has(id));}
export function comparisonGap(settings,id){const value=Number(settings.comparisonGaps?.[id]);return Number.isFinite(value)?Math.max(50,Math.min(10000,value)):200;}
export function sceneLoadKey(settings) { const layout=sceneLayout(settings),damage=['may24after','bismarckLast','yamatoLast','taihoLast'].includes(settings.scenario)?'/'+settings.scenario:'';return `${sceneVessel(settings)}/${layout}${layout==='compare'?'/'+comparisonIds(settings).join(','):''}${damage}`; }
