// shp: installed shaft horsepower (sets acceleration and coasting: thrust against hull resistance)
import { SCHARNHORST_VESSEL } from './scharnhorst-data.js';
export const VESSELS = {
  scharnhorst: SCHARNHORST_VESSEL,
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
  taiho: { name:'Taihō', shp:160000, base:'assets/taiho/', model:'ship.glb', maxSpeed:33.3, noCrew:true, crewStations:false,
    // the funnel is canted out to starboard from the island (+X is port); eyes 1.70 m above the island decks
    // Ray-measured surviving platforms: lower gallery 21.075 m, upper 25.731 m.
    // The former x=-11 bridge position was outside the gallery, ten metres above the flight deck.
    // The island's upper platforms in the game model are small and boxed in by beams: the second view is the flight
    // deck beside the island instead, looking forward to the fires. The deck views stand well inside the flight
    // deck (it has no rail): a man turning round sees deck about his feet, not the sea under him. The forward
    // flight deck burns from the island to ~108 m forward: the bow view stands just ahead of the fires. The
    // looks go some 5 degrees down, as a man's gaze rests: the deck ahead in the lower part of the view.
    funnels:[[-19.6,29.8,12.5]], bridge:[-17.5,22.775,17.5], captainBridge:[-7,14.173,-8], bridgeName:'Площадка острова · к корме', captainName:'Полётная палуба · у острова',
    bridgeLook:[-3,13,-150],captainBridgeLook:[2,3,120],
    strictDeckViews:true,forecastle:[0,14.173,118.5],forecastleLook:[0,4,0],forecastleName:'Полётная палуба · нос',
    // room needed round the eye (deck-views.js): on the open flight deck 7 m to its edge in every direction (a
    // horizontal look shows the deck from ~6 m out), on the island's gallery 1.2 m or its rail
    deckViewMargin:{forecastle:7,sternWake:7,aircraftDeck:7,captainBridge:7,bridge:1.2},
    deckViews:{
      sternWake:{name:'Полётная палуба · корма',eye:[0,14.173,-98],look:[0,3,-230]},
      aircraftDeck:{name:'Полётная палуба · к носу',eye:[0,14.173,-45],look:[0,2,95]},
    },
    // Above the upwind beam: keep the fore/aft silhouette clear of the plume
    // and the water's solar glare. Only the observer changes, not wind or smoke.
    externalViews:{finalOverview:{eye:[-310,165,0],look:[0,10,5],name:'Последние минуты · с наветренного борта'}},
    displacementTonnes:34700, draft:9.6, gm:2.4, rollRadius:.38, heelLever:6,
    periods:[8.2,7.9,13.5], exhaustWidth:5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:300, rudderMax:35 },
  // Akagi as at Midway, 4 June 1942 (convert-akagi.py: the user's World of Warships rip of her 1941 fit, 260.67 m).
  // After the 1935-38 reconstruction: 36,500 t standard, 41,300 t full load, draught 8.71 m, 133,000 shp, 31.2 kn
  // (Wikipedia after Jentschura). The island stands to port amidships, the funnels over the starboard side.
  // GM and periods are estimates for a high-sided carrier hull (no measured values are known).
  // Measured on the model: the flight deck rises from 17.6 m over the waterline at the stern to 20.0 m from
  // amidships forward; the island's navigating bridge deck 25.3 m (roof 27.5 m) at x 13-17, z 4-10; the big
  // funnel trunked down over the starboard side at z 8-24, its mouth some 10 m up and 20 m out from the centre line.
  akagi: { name:'Akagi', shp:133000, base:'assets/akagi/', model:'ship.glb', maxSpeed:31.2, noCrew:true, crewStations:false,
    deckMaps:/akagi_1941|jm182_deck|signal_platform|grid_/i, funnels:[[-20,10.5,16]],
    bridge:[15,27,8], captainBridge:[4,21.35,-10], bridgeName:'Мостик острова', captainName:'Полётная палуба · у острова',
    bridgeLook:[8,18,160],captainBridgeLook:[0,6,130],
    strictDeckViews:true,forecastle:[0,21.69,100],forecastleLook:[0,4,0],forecastleName:'Полётная палуба · нос',
    deckViewMargin:{forecastle:7,sternWake:7,aircraftDeck:7,captainBridge:7,bridge:1.2},
    deckViews:{
      sternWake:{name:'Полётная палуба · корма',eye:[0,20.02,-100],look:[0,3,-230]},
      aircraftDeck:{name:'Полётная палуба · к носу',eye:[0,20.59,-60],look:[0,2,95]},
    },
    // (the final scene: from off her port quarter, high, across her towards the destroyers to starboard; her smoke
    // drifts off to port, clear of the line of sight)
    externalViews:{finalOverview:{eye:[420,200,-520],look:[-500,0,-50],name:'Последние минуты · с левой раковины, эсминцы за ним'}},
    displacementTonnes:40300, draft:8.7, gm:2.3, rollRadius:.38, heelLever:6,
    periods:[8.4,8.1,15], exhaustWidth:5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:210, rudderMax:35 },
  // Kaga as at Midway, 4 June 1942 (convert-kaga.py: the user's World of Warships rip of her 1942 fit, 247.65 m).
  // After the 1933-35 reconstruction: 38,200 t standard, 42,541 t full load, draught 9.48 m, 127,400 shp, 28.3 kn
  // (Wikipedia after Jentschura). A small island to starboard forward, the funnel trunked down over the starboard
  // side. GM and periods are estimates. Measured on the model: the flight deck 20.3 m over the waterline, level;
  // the island's bridge deck 24.3 m at x -15..-17, z 38-44 (headroom: the roof at 27.3 m over z 38); the funnel's mouth over the starboard side at z 12-16.
  kaga: { name:'Kaga', shp:127400, base:'assets/kaga/', model:'ship.glb', maxSpeed:28.3, noCrew:true, crewStations:false,
    deckMaps:/kaga_1942_(?:hull|deckhouse)|signal_platform|grid_/i, funnels:[[-20,13,14]],
    bridge:[-15,26,38], captainBridge:[-4,22.02,20], bridgeName:'Мостик острова', captainName:'Полётная палуба · у острова',
    bridgeLook:[-6,18,170],captainBridgeLook:[0,6,130],
    strictDeckViews:true,forecastle:[0,22.02,95],forecastleLook:[0,4,0],forecastleName:'Полётная палуба · нос',
    deckViewMargin:{forecastle:7,sternWake:7,aircraftDeck:7,captainBridge:7,bridge:1.2},
    deckViews:{
      sternWake:{name:'Полётная палуба · корма',eye:[0,22.02,-95],look:[0,3,-230]},
      aircraftDeck:{name:'Полётная палуба · к носу',eye:[0,22.02,-55],look:[0,2,95]},
    },
    externalViews:{finalOverview:{eye:[420,200,-520],look:[-500,0,-50],name:'Последние минуты · с левой раковины, эсминцы за ним'}},
    displacementTonnes:41000, draft:9.4, gm:2.3, rollRadius:.38, heelLever:6,
    periods:[8.6,8.2,15], exhaustWidth:5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:210, rudderMax:35 },
  // Shinano, the third Yamato-class hull completed as a carrier, as on 29 November 1944 (convert-shinano.py: the
  // user's World of Warships rip of her 1944 fit, 266 m; 265.8 m overall, beam 36.3 m, draught 10.3 m). The island
  // with its funnel stands out over the starboard side. Displacement 65,800 t standard, 69,151 t normal, 73,000 t
  // full (Wikipedia after Jentschura; Garzke & Dulin); her load on the day is not recorded: normal load taken.
  // GM and periods are estimates for the hull with a high flight deck (no measured values are known).
  shinano: { name:'Shinano', shp:150000, base:'assets/shinano/', model:'ship.glb', maxSpeed:27, noCrew:true, crewStations:false,
    deckMaps:/shinano_1944_(?:hull|deck|deckhouse)|signal_platform|grid_/i,
    // measured on the model: flight deck 14.21 m over the waterline (eyes 15.91), the island's compass bridge
    // 23.2 m, its top (the trunked funnel's cap) ~37 m at x -24. At 37 deg to starboard the island leans out over
    // the sea: the forward end of the compass bridge (x -21, z 7-11) is the one place on it with deck round a man
    // and the eye ~4.9 m over the water (the 28.4 m grating above is the Type 13 radar's, half a metre across)
    funnels:[[-24.5,36.5,0]], bridge:[-21,24.9,11], captainBridge:[-6,15.91,-30], bridgeName:'Мостик острова', captainName:'Полётная палуба · у острова',
    bridgeLook:[-10,10,150],captainBridgeLook:[0,4,130],
    strictDeckViews:true,forecastle:[0,15.91,100],forecastleLook:[0,4,0],forecastleName:'Полётная палуба · нос',
    deckViewMargin:{forecastle:7,sternWake:7,aircraftDeck:7,captainBridge:7,bridge:1.2},
    deckViews:{
      sternWake:{name:'Полётная палуба · корма',eye:[0,15.91,-100],look:[0,3,-230]},
      aircraftDeck:{name:'Полётная палуба · к носу',eye:[0,15.91,-60],look:[0,2,95]},
    },
    // from the low starboard side: the flight deck tilted towards the camera, the island leaning out over the sea
    externalViews:{finalOverview:{eye:[-330,95,-150],look:[0,4,0],name:'Последние минуты · с правого борта'}},
    displacementTonnes:69000, draft:10.3, gm:2.2, rollRadius:.38, heelLever:7,
    periods:[9.4,9.2,18.6], exhaustWidth:6, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:225, rudderMax:35 },
  // Ships added 30 October 2026 from the user's downloads (tools/prepare_download_assets.py --pack ships-1030 for
  // the War Thunder exports; convert-hiryu.py and convert-sekiryu.py for the WoWS/Lesta rips). Full-load
  // displacement, draught, power and speed from Wikipedia (after Jentschura, Garzke & Dulin, Whitley, Friedman);
  // GM, radii and periods are estimates for hulls of the type. The eyes stand 1.7 m over platforms found by rays
  // with 2.2 m clear above them and nothing for 12-18 m ahead and 25 deg to either side (tools/blender/probe_eye.py); funnel tops from the same probes
  // (the carriers' downturned funnels: mouths by the starboard side, placed by eye). From the bridges the gaze
  // rests on the sea some way past the bow, the forecastle in the lower part of the view. No crews.
  shokaku: { name:'Shōkaku', shp:160000, base:'assets/japanese/shokaku/', model:'ship.glb', maxSpeed:34.2, noCrew:true, crewStations:false,
    funnels:[[-16,10,20],[-16,10,26]], bridge:[-14,23.8,41], captainBridge:[-7,16.6,30], bridgeName:'Мостик острова', captainName:'Полётная палуба · у острова',
    forecastle:[0,16.6,105], forecastleLook:[0,4,0], forecastleName:'Полётная палуба · нос',
    displacementTonnes:32100, draft:8.9, gm:2.1, rollRadius:.38, heelLever:6, periods:[8.0,7.8,14], exhaustWidth:4.5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:300, rudderMax:35 },
  hiryu: { name:'Hiryū', shp:153000, base:'assets/hiryu/', model:'ship.glb', maxSpeed:34.6, noCrew:true, crewStations:false,
    funnels:[[-18,10,0],[-18,10,8]], bridge:[14,22.2,2], captainBridge:[9,14.4,-10], bridgeName:'Мостик острова', captainName:'Полётная палуба · у острова',
    forecastle:[0,14.4,92], forecastleLook:[0,4,0], forecastleName:'Полётная палуба · нос',
    displacementTonnes:20250, draft:7.7, gm:1.9, rollRadius:.38, heelLever:5, periods:[7.4,7.2,13], exhaustWidth:4.5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:340, rudderMax:35 },
  sekiryu: { name:'Sekiryū (WoWS)', shp:180000, base:'assets/sekiryu/', model:'ship.glb', maxSpeed:32, noCrew:true, crewStations:false,
    funnels:[[-24,27,11]], bridge:[-22,27.2,26], captainBridge:[-14,16.2,10], bridgeName:'Мостик острова', captainName:'Полётная палуба · у острова',
    forecastle:[0,16.2,135], forecastleLook:[0,4,0], forecastleName:'Полётная палуба · нос',
    displacementTonnes:62000, draft:10, gm:2.4, rollRadius:.38, heelLever:7, periods:[9.6,9.4,18.6], exhaustWidth:6, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:220, rudderMax:35 },
  fuso: { name:'Fusō · 1944', shp:75000, base:'assets/japanese/fuso/', model:'ship.glb', maxSpeed:24.7, noCrew:true, crewStations:false,
    funnels:[[0,25,-11]], bridge:[-2,31.6,31], captainBridge:[0,25.3,32], bridgeName:'Пагода · мостик', captainName:'Пагода · нижняя площадка',
    bridgeLook:[-2,7.0,204], captainBridgeLook:[0,7.0,202], forecastle:[0,8.7,92], forecastleLook:[0,10,0],
    displacementTonnes:39150, draft:9.7, gm:2.4, rollRadius:.38, heelLever:6, periods:[8.6,8.0,15], exhaustWidth:5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:240, rudderMax:35 },
  kongo: { name:'Kongō · 1944', shp:136000, base:'assets/japanese/kongo/', model:'ship.glb', maxSpeed:30.3, noCrew:true, crewStations:false,
    funnels:[[0,37,-9],[0,30,3]], bridge:[0,33.8,34], captainBridge:[0,25.2,34], bridgeName:'Пагода · мостик', captainName:'Пагода · нижняя площадка',
    bridgeLook:[0,8.3,209], captainBridgeLook:[0,8.3,209], forecastle:[0,10,96], forecastleLook:[0,10,0],
    displacementTonnes:36600, draft:9.7, gm:2.2, rollRadius:.38, heelLever:6, periods:[8.4,7.9,15], exhaustWidth:5, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:280, rudderMax:35 },
  shimakaze: { name:'Shimakaze', shp:79240, base:'assets/japanese/shimakaze/', model:'ship.glb', maxSpeed:39, noCrew:true, crewStations:false,
    funnels:[[0,17,-3],[0,19.5,10]], bridge:[0,16.3,24], captainBridge:[0,15.2,25], bridgeName:'Мостик · верхняя площадка', captainName:'Мостик',
    bridgeLook:[0,6.1,109], captainBridgeLook:[0,6.1,108], forecastle:[0,7.8,50], forecastleLook:[0,9,0],
    displacementTonnes:3050, draft:4.1, gm:.9, rollRadius:.38, heelLever:3, periods:[5.4,5.2,9.1], exhaustWidth:2.6, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:400, rudderMax:35 },
  akizuki44: { name:'Akizuki · 1944', shp:52000, base:'assets/japanese/akizuki/', model:'ship.glb', maxSpeed:33, noCrew:true, crewStations:false,
    funnels:[[0,11.5,8]], bridge:[0,17,21], captainBridge:[-2,13.9,25], bridgeName:'Мостик · верхняя площадка', captainName:'Мостик',
    bridgeLook:[0,5.2,126], captainBridgeLook:[-2,5.2,120], forecastle:[0,6.9,55], forecastleLook:[0,9,0],
    displacementTonnes:3760, draft:4.2, gm:1.2, rollRadius:.38, heelLever:3, periods:[5.8,5.6,9.6], exhaustWidth:3.4, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, propRpm:360, rudderMax:35 },
  iowa: { name:'Iowa · 1944', shp:212000, base:'assets/american/iowa/', model:'ship.glb', maxSpeed:32.5, noCrew:true, crewStations:false,
    funnels:[[0,27,-3],[0,27.5,-27]], bridge:[0,34,12], captainBridge:[0,25.5,13], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,9.3,307], captainBridgeLook:[0,9.3,306], forecastle:[0,11,122], forecastleLook:[0,12,0],
    displacementTonnes:57500, draft:11, gm:2.6, rollRadius:.38, heelLever:7, periods:[8.8,8.4,16], exhaustWidth:5.5, ensign:'us_ensign_48.svg', ensignAspect:1.9, propRpm:200, rudderMax:35 },
  roma: { name:'Roma', shp:130000, base:'assets/italian/roma/', model:'ship.glb', maxSpeed:30, noCrew:true, crewStations:false,
    funnels:[[0,23.5,-16],[0,23.5,-6]], bridge:[0,25.9,16], captainBridge:[0,17.6,20], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,9.6,258], captainBridgeLook:[0,9.6,252], forecastle:[0,11.3,105], forecastleLook:[0,12,0],
    displacementTonnes:45500, draft:9.6, gm:2.4, rollRadius:.38, heelLever:6, periods:[8.6,8.1,15.5], exhaustWidth:5, ensign:'regia_marina_ensign.svg', ensignAspect:1.5, propRpm:250, rudderMax:35 },
  zara: { name:'Zara', shp:95000, base:'assets/italian/zara/', model:'ship.glb', maxSpeed:32, noCrew:true, crewStations:false,
    funnels:[[0,19,-10],[0,19,2]], bridge:[0,24.8,21], captainBridge:[-2,18.3,23], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,7.0,184], captainBridgeLook:[-2,7.0,180], forecastle:[0,8.7,78], forecastleLook:[0,10,0],
    displacementTonnes:14300, draft:7.2, gm:1.3, rollRadius:.38, heelLever:4, periods:[6.8,6.6,12.5], exhaustWidth:3.2, ensign:'regia_marina_ensign.svg', ensignAspect:1.5, propRpm:300, rudderMax:35 },
  pola: { name:'Pola', shp:95000, base:'assets/italian/pola/', model:'ship.glb', maxSpeed:32, noCrew:true, crewStations:false,
    funnels:[[0,19,-9],[0,19,1]], bridge:[0,25.2,21], captainBridge:[0,18.2,24], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,6.4,184], captainBridgeLook:[0,6.4,179], forecastle:[0,8.1,78], forecastleLook:[0,10,0],
    displacementTonnes:14130, draft:7.2, gm:1.3, rollRadius:.38, heelLever:4, periods:[6.8,6.6,12.5], exhaustWidth:3.2, ensign:'regia_marina_ensign.svg', ensignAspect:1.5, propRpm:300, rudderMax:35 },
  grafspee: { name:'Admiral Graf Spee', shp:52050, base:'assets/german/graf_spee/', model:'ship.glb', maxSpeed:28.5, noCrew:true, crewStations:false,
    funnels:[[0,18,-8]], bridge:[0,26,25], captainBridge:[-4,17.7,23], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,6.8,178], captainBridgeLook:[-4,6.8,180], forecastle:[0,8.5,78], forecastleLook:[0,10,0],
    displacementTonnes:16000, draft:7.3, gm:1.4, rollRadius:.38, heelLever:4, periods:[7.0,6.8,13], exhaustWidth:3.6, propRpm:250, rudderMax:35 },
  richelieu: { name:'Richelieu', shp:155000, base:'assets/french/richelieu/', model:'ship.glb', maxSpeed:31, noCrew:true, crewStations:false,
    funnels:[[0,34,-30]], bridge:[0,31.2,1], captainBridge:[0,23.2,6], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,9.8,294], captainBridgeLook:[0,9.8,286], forecastle:[0,11.5,110], forecastleLook:[0,12,0],
    displacementTonnes:47500, draft:9.6, gm:2.4, rollRadius:.38, heelLever:6, periods:[8.6,8.1,15.5], exhaustWidth:5.5, ensign:'french_ensign.svg', ensignAspect:1.5, propRpm:250, rudderMax:35 },
  sovsoyuz: { name:'Sovetsky Soyuz', shp:201000, base:'assets/soviet/sovetsky_soyuz/', model:'ship.glb', maxSpeed:28, noCrew:true, crewStations:false,
    funnels:[[0,25,-30],[0,23,-16]], bridge:[0,32.2,9], captainBridge:[0,27.6,9], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,8.4,306], captainBridgeLook:[0,8.4,306], forecastle:[0,10.1,120], forecastleLook:[0,12,0],
    displacementTonnes:65150, draft:10.4, gm:2.8, rollRadius:.38, heelLever:7, periods:[9.2,8.8,17], exhaustWidth:6, ensign:'soviet_naval_ensign.svg', ensignAspect:1.5, propRpm:230, rudderMax:35 },
  lion: { name:'Lion (проект 1939)', shp:120000, base:'assets/british/lion/', model:'ship.glb', maxSpeed:30, noCrew:true, crewStations:false,
    funnels:[[0,26,-27],[0,26,-3]], bridge:[0,32.1,20], captainBridge:[-2,28.1,17], bridgeName:'Мостик', captainName:'Мостик · нижний ярус',
    bridgeLook:[0,8.1,252], captainBridgeLook:[-2,8.1,257], forecastle:[0,9.8,105], forecastleLook:[0,11,0],
    displacementTonnes:46400, draft:10.3, gm:2.4, rollRadius:.38, heelLever:6, periods:[8.6,8.1,15.5], exhaustWidth:5, ensign:'white_ensign.svg', ensignAspect:2, propRpm:240, rudderMax:35 },
  h39: { name:'H-39 (проект 1939)', shp:165000, base:'assets/german/h39/', model:'ship.glb', maxSpeed:30, noCrew:true, crewStations:false,
    funnels:[[0,26.7,4],[0,25.2,-23]], bridge:[0,37.9,19], captainBridge:[0,25.9,22], bridgeName:'Мостик', captainName:'Нижний мостик',
    bridgeLook:[0,8,280], captainBridgeLook:[0,8,280], forecastle:[0,9.4,125], forecastleLook:[0,11,0],
    displacementTonnes:62600,draft:10,gm:2.5,rollRadius:.38,heelLever:7,periods:[9,8.5,16],exhaustWidth:5,propRpm:200,rudderMax:35 },
  takao: { name:'Takao', shp:130000, base:'assets/japanese/takao/', model:'ship.glb', maxSpeed:35.5, noCrew:true, crewStations:false,
    funnels:[[0,24.4,-36],[0,26.5,17]], bridge:[0,23.3,32], captainBridge:[0,25.6,30], bridgeName:'Мостик', captainName:'Нижний мостик',
    bridgeLook:[0,6.5,210], captainBridgeLook:[0,6.5,210], forecastle:[0,8,90], forecastleLook:[0,9,0],
    displacementTonnes:15200,draft:6.3,gm:1.3,rollRadius:.38,heelLever:4,periods:[7,6.7,12.5],exhaustWidth:3.5,ensign:'naval_ensign_1889.svg',ensignAspect:1.5,propRpm:300,rudderMax:35 },
  ford: { name:'Gerald R. Ford · CVN-78', shp:260000, base:'assets/american/ford/', model:'ship.glb', maxSpeed:30, noCrew:true, crewStations:false,
    funnels:[], bridge:[-24,38.6,-89], captainBridge:[-24,35.9,-88], bridgeName:'Ходовой мостик', captainName:'Остров · нижний ярус',
    bridgeLook:[-20,19,200], captainBridgeLook:[-20,19,200], forecastle:[0,20,140], forecastleLook:[-24,38.6,-89],
    displacementTonnes:101600,draft:12,gm:3.5,rollRadius:.38,heelLever:8,periods:[11,10,20],exhaustWidth:0,ensign:'us_ensign_50.svg',ensignAspect:1.9,propRpm:180,rudderMax:35 },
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
  // War Thunder exports of 20 October 2026 (gamemodels3d.com, tools/prepare_download_assets.py --pack final-scenes).
  // Funnel tops read off orthographic side views (tools/glb-shot.cjs): Haguro's trunked fore funnel has two
  // mouths. Haguro in her 1944 fit; Hood as in 1941; Maori by her sister Eskimo (Tribal class, 1941 model).
  haguro: { name:'Haguro', shp:130000, escort:true, base:'assets/japanese/haguro/', model:'ship.glb', maxSpeed:34,
    displacementTonnes:15900, gm:1.3,
    funnels:[[0,18,12.1],[0,17.1,8.1],[0,16.6,-6.9]], periods:[6.9,6.7,12.8], exhaustWidth:3.2, ensign:'naval_ensign_1889.svg', ensignAspect:1.5, crew:'japan', propRpm:320, rudderMax:35 },
  hood: { name:'Hood', shp:144000, escort:true, base:'assets/british/hood/', model:'ship.glb', maxSpeed:29,
    displacementTonnes:48400, gm:1.2,
    funnels:[[0,23.8,21.4],[0,23.8,1.9]], periods:[8.8,8.2,16], exhaustWidth:5.2, ensign:'white_ensign.svg', ensignAspect:2, propRpm:200, rudderMax:35 },
  tribal: { name:'Tribal-class', shp:44000, escort:true, base:'assets/british/eskimo/', model:'ship.glb', maxSpeed:36,
    displacementTonnes:2500, gm:.8,
    funnels:[[0,12.8,8.7],[0,12.3,-3.9]], periods:[5.2,5.0,8.8], exhaustWidth:2.4, ensign:'white_ensign.svg', ensignAspect:2, propRpm:350, rudderMax:35 },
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
  // Fraser §76: Duke of York to the north, Norfolk among the nearby ships. Sectors/ranges are illustrative;
  // Duke of York is a distant KGV-class sister-model (Prince of Wales), NOT an exact December 1943 fit.
  // No aircraft or German destroyers: they did not accompany the ship at her end.
  scharnhorstLast:[
    {name:'Duke of York',model:'kgv',bearing:5,range:7000,course:0,speed:0},
    {name:'Norfolk',model:'norfolk',bearing:285,range:4600,course:270,speed:0},
  ],
  bismarckLast: [
    // Dorsetshire fired her last torpedo into the port side from ~2,200 m (KBismarck) at 10:36 and stayed
    // to pick up survivors with the destroyer Maori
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
    // Maori, of Vian's flotilla, closing to pick up survivors with Dorsetshire (she took 25 of the 115 saved);
    // shown by her sister Eskimo. Bearing, range and course illustrative: astern of Dorsetshire, closing.
    { name:'Maori', model:'tribal', bearing:205, range:4200, course:25, speed:10 },
  ],
  // 24 May 1941 (UTC+2), after Jurens, "The Loss of HMS Hood - A Re-Examination" (INRO; NavWeaps): at 05:35 the
  // Germans were sighted bearing 335° from the British, then on 240° at 28 kn; "altered course 40 degrees towards
  // at 0537" and "20 degrees towards at 0549, putting the British on a course of 300 degrees"; Hood opened fire
  // at 05:52 at ~25,000-26,500 yd with her forward turrets only ("too far forward of the beam": 10 of 18 heavy guns,
  // Wikipedia). Reckoned from the sighting at ~38 km (Jurens; the 17 mi often quoted gives only 13 km at 05:52) on
  // those courses, the German line on 220° at 28 kn: at 05:45 the range is 27.5 km, the British bear 154° from
  // Bismarck, the Germans 54° on their starboard bow - their after turrets do not bear. Prince of Wales "4 cables
  // distant, bearing 135 degrees from the flagship" (relative: on Hood's starboard quarter). Both steam (`live`)
  // on 280° holding that bearing and range (main.js updateFleet): the scene is that one moment. (Before
  // 20.10.2026: 05:35, 130°, course 240° - the British broadside-on, as at the very sighting.)
  may24: [
    { name:'Hood', model:'hood', bearing:154, range:27540, course:280, speed:28, live:true },
    { name:'Prince of Wales', model:'kgv', bearing:152.5, range:27430, course:280, speed:28, live:true },
  ],
  // 27 May 1941, 08:43 (UTC+2). Tovey's despatch, para. 81 (London Gazette 38098, p. 4859): "at 0843 she came in
  // sight, bearing 118°, 25,000 yards, steering directly towards us, our course at this time being 110°"; Rodney
  // "stationed on a bearing of 010° ... not to close within six cables of me". The INRO chart (Garzke, Dulin,
  // Jurens) agrees: KGV at 08:48 some 298° and 23 km from Bismarck, Rodney 2.5 km north of her, Norfolk shadowing
  // from the north (08:08-08:54 on 081°, ~9.5 kn; at 08:43 ~340°, 21 km). Speeds of the battleships illustrative.
  // All hold their 08:43 bearing and range while steaming (`live`): the scene is that one moment.
  may27: [
    { name:'King George V', model:'kgv', bearing:298, range:22860, course:110, speed:19, live:true },
    { name:'Rodney', model:'rodney', bearing:303.5, range:23710, course:110, speed:19, live:true },
    { name:'Norfolk', model:'norfolk', bearing:340, range:21300, course:81, speed:10, live:true },
  ],
  // Taihō at 16:25: the destroyers taking off her men (Pacific Wrecks: Isokaze, Wakatsuki and Hatsuzuki, over
  // 1,000 saved), stopped or creeping close by; Haguro had tried to take her in tow. Bearings and ranges
  // are illustrative. Wakatsuki and Hatsuzuki are Akizuki-class; Isokaze, Kagerō-class, by the 1945 Kagerō model.
  // 15:30-16:20 "Isokaze came alongside the stern and evacuated many men by direct transfer"; Isokaze, Wakatsuki
  // and Akizuki rescued survivors, Hatsuzuki probably too, Haguro's boats took part (combinedfleet TROM; Pacific
  // Wrecks: Isokaze, Wakatsuki, Hatsuzuki; Haguro nearby). Isokaze lies against her starboard quarter, parallel,
  // her stern clear of the carrier's (Taihō on course 045: 95 m aft, 26 m to starboard of her centre); the three
  // Akizuki-class boats a few hundred metres off, picking men up. Bearings and ranges apart from Isokaze's are
  // illustrative. (Haguro last: the fleet keeps its order, saved views name ships by their place in it.)
  taihoLast: [
    { name:'Isokaze', model:'kagero45', bearing:209.7, range:98.5, course:45, speed:0 },
    { name:'Wakatsuki', model:'akizuki', bearing:290, range:520, course:150, speed:0 },
    { name:'Hatsuzuki', model:'akizuki', bearing:120, range:700, course:30, speed:0 },
    { name:'Akizuki', model:'akizuki', bearing:345, range:900, course:250, speed:0 },
    // Haguro, Ozawa's flagship from 16:06 (combinedfleet TROM), standing by: illustrative 1.6 km off the
    // carrier's starboard bow, to windward of her smoke, bows to the south-easterly wind
    { name:'Haguro', model:'haguro', bearing:75, range:1600, course:135, speed:0 },
  ],
  // Shinano at 10:50: Yukikaze, which came alongside after 10:25 to take men off (TROM), lies against her high port
  // quarter, parallel, bows the same way; Hamakaze and Isokaze, whose tow by the bow had parted, stand off ahead
  // and on the low starboard bow picking men out of the water. Ranges and bearings apart from Yukikaze's are
  // illustrative. All three by the Kagerō-class 1945 model (Yukikaze herself; the 1944 fits differed in light AA).
  // The hypothetical scenes (env.js): A-150 north-west of Okinawa by night, H-44 in the Gulf of Gdańsk at dawn.
  satsumaLast: [
    // her two surviving escorts standing by in the dark, as Yamato's did (Fuyutsuki and Yukikaze came through Ten-Go);
    // TF 54 itself is beyond the horizon, seen by its gun flashes and star shell. Bearings and ranges illustrative.
    { name:'Fuyutsuki', model:'akizuki', bearing:70, range:900, course:320, speed:3 },
    { name:'Yukikaze', model:'kagero45', bearing:160, range:1500, course:300, speed:2 },
  ],
  hannoverLast: [
    // Prinz Eugen gave gunfire support in the Gulf of Gdańsk until 20 April 1945; here off the landward bow
    { name:'Prinz Eugen', model:'eugen', bearing:300, range:4200, course:245, speed:5 },
  ],
  romaLast: [
    // her sisters of the 9th Division, Italia (ex-Littorio, herself hit forward by a Fritz X at ~16:29) and Vittorio
    // Veneto, held on westward; the cruisers and three destroyers turned back for survivors later (bearings, ranges
    // and speeds illustrative). No Italian destroyer or cruiser model: they are not shown.
    { name:'Italia', model:'roma', bearing:250, range:5200, course:268, speed:18 },
    { name:'Vittorio Veneto', model:'roma', bearing:236, range:7800, course:268, speed:18 },
  ],
  zaraLast: [
    // Pola, stopped since the aerial torpedo of the evening, a few kilometres off (the wrecks' geotags ~3.5 km apart);
    // Jervis (J class: drawn by the Tribal-class model) moving off after her torpedoes. Places illustrative.
    { name:'Pola', model:'pola', bearing:125, range:3600, course:110, speed:0 },
    { name:'Jervis', model:'tribal', bearing:300, range:2600, course:120, speed:6 },
  ],
  polaLast: [
    // Jervis (J class: drawn by the Tribal-class model) lighting her, Nubian (Tribal class) firing (places illustrative)
    { name:'Jervis', model:'tribal', bearing:75, range:700, course:200, speed:0 },
    { name:'Nubian', model:'tribal', bearing:165, range:1300, course:250, speed:4 },
  ],
  grafspeeLast: [
    // Cumberland (County class: drawn by the Norfolk model) of Harwood's squadron off the estuary; Ajax and Achilles
    // (Leander class) have no model and are not shown. Bearing and range illustrative.
    { name:'Cumberland', model:'norfolk', bearing:120, range:17000, course:250, speed:10 },
  ],
  shokakuLast: [
    // the ships that picked up her survivors (Wikipedia): Yahagi, Urakaze (Kagero class), Wakatsuki and Hatsuzuki
    // (Akizuki class, drawn by the Hatsuzuki model). Places illustrative.
    { name:'Yahagi', model:'yahagi', bearing:80, range:1800, course:60, speed:4 },
    { name:'Urakaze', model:'kagero45', bearing:150, range:900, course:30, speed:3 },
    { name:'Wakatsuki', model:'akizuki', bearing:250, range:2400, course:60, speed:4 },
    { name:'Hatsuzuki', model:'akizuki', bearing:320, range:3200, course:60, speed:4 },
  ],
  fusoLast: [
    // Yamashiro, her sister (drawn by the Fuso model), going on north towards Oldendorf's line (place illustrative)
    { name:'Yamashiro', model:'fuso', bearing:20, range:9000, course:20, speed:12 },
  ],
  kongoLast: [
    // her escorts Hamakaze and Isokaze (Kagero class), standing by; Yamato and the rest of the force gone on north
    // (Wikipedia). Places illustrative; Nagato has no model.
    { name:'Hamakaze', model:'kagero45', bearing:270, range:900, course:30, speed:3 },
    { name:'Isokaze', model:'kagero45', bearing:200, range:1400, course:30, speed:3 },
    { name:'Yamato', model:'yamato', bearing:15, range:16000, course:30, speed:16 },
  ],
  shimakazeLast: [
    // Asashimo (Yugumo class, drawn by the Kiyoshimo model), the convoy's one surviving escort, leaving with survivors
    // (illustrative)
    { name:'Asashimo', model:'kiyoshimo', bearing:330, range:5000, course:330, speed:18 },
  ],
  akizuki44Last: [
    // Zuikaku (drawn by the Shokaku model, her sister) and a sister destroyer of the screen; places illustrative
    { name:'Zuikaku', model:'shokaku', bearing:300, range:3500, course:20, speed:20 },
    { name:'Wakatsuki', model:'akizuki', bearing:150, range:2200, course:20, speed:22 },
  ],
  // Hiryu at 09:02 on 5 June 1942: alone, her destroyers gone since 05:10 (Wikipedia)
  hiryuLast: [],
  shinanoLast: [
    // (110 deg to port of Shinano's bow, 33 m from her centre: clear of the port bilge lifted out by the list)
    { name:'Yukikaze', model:'kagero45', bearing:181, range:33, course:291, speed:0 },
    { name:'Hamakaze', model:'kagero45', bearing:300, range:620, course:200, speed:0 },
    { name:'Isokaze', model:'kagero45', bearing:20, range:520, course:150, speed:2 },
  ],
  // Kaga at 19:20, 4 June 1942 (Midway time): by 17:15 all her people were aboard Hagikaze and Maikaze, who stayed
  // by her; at 19:25 Hagikaze "fires two torpedoes into her starboard side amidships aft" (combinedfleet TROM).
  // Hagikaze abaft Kaga's starboard beam, beam-on to her, tubes trained; Maikaze further off, crowded with
  // survivors. Kaga drifting beam-on to the south-easterly breeze, her starboard side to windward (env.js): the
  // destroyers upwind of her smoke. Bearings, ranges and courses illustrative; both by the Kagerō-class 1945 model
  // (in 1942 without radar, with fewer AA guns and the No.2 turret still aboard).
  kagaLast: [
    { name:'Hagikaze', model:'kagero45', bearing:125, range:1400, course:215, speed:0 },
    { name:'Maikaze', model:'kagero45', bearing:70, range:2600, course:160, speed:0 },
    // Akagi at the same minute, burning, dead in the water since 13:50 (final-tableau.js: her fires). How far off is
    // not recorded and the sources disagree: the sinking positions of the TROMs lie 60 km apart (Kaga 30°23.3'N
    // 179°17.2'W, Akagi next morning 30°30'N 178°40'W, both dead reckoning); the wrecks "some 18 nautical miles"
    // (Baird Maritime, 2019; one later article has 1.6 km). Akagi drifted for ten hours more, and in the morning
    // Kaga had been moving at 5-8 kn until 11:30. Taken: 28 km on the bearing of the recorded positions - hull down,
    // her flight deck and the island just over the horizon, her smoke and its glow plain. Destroyers Arashi and
    // Nowaki by her are left out: their hulls would be under the horizon. Soryū sank at 19:12, some 28 km to the
    // north by the TROM positions: gone by 19:20. No view from her deck (observer: false): she is the far ship.
    { name:'Akagi', model:'akagi', bearing:75, range:28000, course:45, speed:0, list:-1, immersion:1, observer:false },
  ],
  // Akagi at 05:00, 5 June 1942 (Midway time): ordered scuttled at 04:50; "two or three torpedo hits out of four
  // fired into her starboard side" by Arashi, Hagikaze, Maikaze and Nowaki, one each (TROM). The four of the 4th
  // Destroyer Division off her starboard side, beam-on to her, upwind of her smoke. Order of firing, bearings,
  // ranges and courses illustrative; all by the Kagerō-class 1945 model (as above).
  akagiLast: [
    { name:'Arashi', model:'kagero45', bearing:140, range:1300, course:225, speed:0 },
    { name:'Nowaki', model:'kagero45', bearing:115, range:1700, course:205, speed:0 },
    { name:'Hagikaze', model:'kagero45', bearing:165, range:1900, course:255, speed:0 },
    { name:'Maikaze', model:'kagero45', bearing:95, range:2300, course:185, speed:0 },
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
  if(settings.scenario==='bismarckLast')return 'bismarck';if(settings.scenario==='yamatoLast')return 'yamato';if(settings.scenario==='taihoLast')return 'taiho';if(settings.scenario==='shinanoLast')return 'shinano';
  if(settings.scenario==='akagiLast')return 'akagi';if(settings.scenario==='kagaLast')return 'kaga';
  if(settings.scenario==='scharnhorstLast')return 'scharnhorst';
  if(settings.scenario==='hannoverLast')return 'hannover';if(settings.scenario==='satsumaLast')return 'satsuma';
  if(settings.scenario==='romaLast')return 'roma';
  if(settings.scenario==='zaraLast')return 'zara';
  if(settings.scenario==='polaLast')return 'pola';
  if(settings.scenario==='takaoLast')return 'takao';
  if(settings.scenario==='grafspeeLast')return 'grafspee';
  if(settings.scenario==='shokakuLast')return 'shokaku';
  if(settings.scenario==='hiryuLast')return 'hiryu';
  if(settings.scenario==='fusoLast')return 'fuso';
  if(settings.scenario==='kongoLast')return 'kongo';
  if(settings.scenario==='shimakazeLast')return 'shimakaze';
  if(settings.scenario==='akizuki44Last')return 'akizuki44';
  if(settings.scenario==='yamato45') return 'yamato';
  if(settings.scenario==='may27'||settings.scenario==='may26'||settings.scenario==='may24'||settings.scenario==='may24after') return 'bismarck';
  return FOCUS_VESSELS.includes(settings.vessel) ? settings.vessel : 'bismarck';
}
// historical scenes available for a focus ship
export const VESSEL_SCENARIOS = { scharnhorst:['scharnhorstLast'], bismarck:['may24','may24after','may26','may27','bismarckLast'], yamato:['yamato45','yamatoLast'], taiho:['taihoLast'], shinano:['shinanoLast'], akagi:['akagiLast'], kaga:['kagaLast'], hannover:['hannoverLast'], satsuma:['satsumaLast'], re2005:[], roma:['romaLast'], zara:['zaraLast'], pola:['polaLast'], takao:['takaoLast'], grafspee:['grafspeeLast'], shokaku:['shokakuLast'], hiryu:['hiryuLast'], fuso:['fusoLast'], kongo:['kongoLast'], shimakaze:['shimakazeLast'], akizuki44:['akizuki44Last'] };
export function sceneLayout(settings) {
  if(VESSELS[sceneVessel(settings)]?.aircraft)return 'solo';
  if(['bismarckLast','yamatoLast','taihoLast','shinanoLast','scharnhorstLast','akagiLast','kagaLast','hannoverLast','satsumaLast','akizuki44Last','shimakazeLast','kongoLast','fusoLast','hiryuLast','shokakuLast','takaoLast','grafspeeLast','polaLast','zaraLast','romaLast'].includes(settings.scenario))return settings.finalFleet===false?'solo':'final';
  if(settings.scenario==='may24'||settings.scenario==='may24after')return 'pair';if(settings.scenario==='yamato45')return 'ring';
  if(settings.freeFormation==='ring'&&settings.vessel==='yamato')return 'ring';
  if(settings.freeFormation==='pair'&&settings.vessel==='bismarck')return 'pair';
  if(settings.freeFormation==='compare')return 'compare';
  return 'solo';
}
export function comparisonIds(settings){return FOCUS_VESSELS.filter(id=>id!==sceneVessel(settings)&&!VESSELS[id].aircraft&&(settings.compareVessels??[]).includes(id));}
// Stable battle-column order, independent of small differences in model length. Ships not named here (the carriers)
// follow in the order of the vessel list: every ship chosen gets her place in the column.
export const COMPARISON_ORDER = ['hannover','satsuma','yamato','bismarck','scharnhorst'];
export function comparisonOrder(settings){const selected=new Set([sceneVessel(settings),...comparisonIds(settings)]);
  return [...COMPARISON_ORDER.filter(id=>selected.has(id)),...FOCUS_VESSELS.filter(id=>selected.has(id)&&!COMPARISON_ORDER.includes(id))];}
export function comparisonGap(settings,id){const value=Number(settings.comparisonGaps?.[id]);return Number.isFinite(value)?Math.max(50,Math.min(10000,value)):200;}
export function sceneLoadKey(settings) { const layout=sceneLayout(settings),damage=['may24','may24after','may26','may27','bismarckLast','yamatoLast','taihoLast','shinanoLast','scharnhorstLast','akagiLast','kagaLast','hannoverLast','satsumaLast','akizuki44Last','shimakazeLast','kongoLast','fusoLast','hiryuLast','shokakuLast','takaoLast','grafspeeLast','polaLast','zaraLast','romaLast'].includes(settings.scenario)?'/'+settings.scenario:'';return `${sceneVessel(settings)}/${layout}${layout==='compare'?'/'+comparisonIds(settings).join(','):''}${damage}`; }
