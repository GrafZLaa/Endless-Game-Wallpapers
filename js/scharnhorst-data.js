// North Cape, 26 December 1943. Evidence and explicit limits: SCHARNHORST_RECONSTRUCTION_RU.md.
// Fraser's despatch §§57, 64–77, Zone -1 (= UTC+1). NOT a recovered hit-by-hit damage plan.
const D = Math.PI / 180;

export const SCHARNHORST_VESSEL = {
  name:'Scharnhorst · 1943', shp:160050, base:'assets/scharnhorst/', model:'ship.glb', maxSpeed:31,
  displacementTonnes:38500, draft:9.1, gm:2.5, rollRadius:.38, heelLever:6,
  periods:[8.5,8,16], funnels:[[0,24,-4]], exhaustWidth:5.5, crew:'german', ensign:'flag_c.jpg', crewStations:false,
  propRpm:275, rudderMax:35, strictDeckViews:true, deckMaps:/battleship_scharnhorst/i,
  bridge:[-3.785,27.697,14.031], captainBridge:[3.785,27.697,14.031], bridgeName:'Верхняя площадка · правый борт', captainName:'Верхняя площадка · левый борт',
  forecastle:[4.646,7.891,90.354],
  deckViews:{
    bridgeBow:{name:'Мостик · на нос',eye:[-3.785,27.697,14.031],look:[0,8,115]},
    turretFwd:{name:'Бак · у «Антона»',eye:[4.646,7.891,90.354],look:[0,12,56]},
    turretAft:{name:'Ют · у «Цезаря»',eye:[4.646,7.15,-90.354],look:[0,10,-65]},
    sternWake:{name:'Ют · к корме',eye:[4.646,7.15,-90.354],look:[0,3,-200]},
    aaPost:{name:'Средняя палуба · у зениток',eye:[13,7.2,-12],look:[20,8,-12]},
    aircraftDeck:{name:'У катапульты',eye:[7,9,-35],look:[0,15,-28]},
  },
  externalViews:{finalOverview:{eye:[-220,52,95],look:[0,8,0],name:'Шарнхорст · полярная ночь у Нордкапа'}},
};

export const NORTH_CAPE_WEATHER = {
  name:'Нордкап · юго-западный ветер 7–8 баллов', coverage:.96,type:.35,density:1.3,
  base:600,thick:2800,cirrus:0,wind:18,haze:1.8,fog:.00010,rain:0,lightning:0,
  swell:2.1,foam:1.4,swellPeriod:11,visibilityKm:10,rainVisibilityKm:3,fetchKm:220,
};

export const SCHARNHORST_SCENE = {
  name:'26 декабря 1943 · Шарнхорст перед гибелью', vessel:'scharnhorst', region:'barents', damage:'scharnhorstLast',
  hudDate:'26 декабря 1943 · UTC+1',
  caption:['26 декабря 1943 · около 19:40 UTC+1','Нордкап · почти без хода, крен на правый борт · время гибели ≈19:45; форма погружения — реконструкция'],
  year:1943,latitude:72+16/60,longitude:28+41/60,timezone:1,dayOfYear:360,hours:19+40/60,
  weather:'northCape',windDir:-45*D,swellDir:-45*D,heading:Math.PI-225*D,
  // Last documented approximate course SW at the final destroyer attack, not a fix at 19:40.
  // Fraser §72: "almost stopped"; the survivors saw her screws still turning as she went (RN; USNI 1956):
  // the shafts keep a slow turn (rpm assumed, about what 3 knots would take) though she no longer makes way.
  speedKnots:0,shaftRpm:30,listDegrees:-16,trimMetres:3,immersionMetres:2,motion:'disabled',oilSlick:true,fireExposureMax:1024,
  // Fraser §76: "the starshell and searchlights of the surrounding ships" (no moon: new moon on 27 December 1943).
  // starshell.js: the photometry, the ballistics and the cadence are representative values, not a firing log.
  starshell:{interval:[4,11],burn:[32,42],candela:[2.5e5,4.5e5],height:[330,520],range:[250,1150],descent:4.5,drift:.85,
    tof:[7,13],max:7,smoke:.55},
};

export const SCHARNHORST_DAMAGE = {
  vessel:'scharnhorst',seed:26121943,evidence:'SCHARNHORST_RECONSTRUCTION_RU.md',
  motion:{massRatio:1.15,rollStiffnessRatio:.5,heaveDamping:.45,pitchDamping:.4,rollDamping:.3,quadraticRoll:2.5},
  // Static last-combat poses, not measured final angles. Anton was disabled earlier; Bruno was intermittent;
  // Caesar fought near the end. On the reconstructed SW course the northern enemy sector is ~135–150°.
  // Disabled and abandoned mounts retain earlier bearings rather than all tracking the final enemy position.
  main:[[20,[4,1,7]],[82,[8,3,6]],[142,[5,5,5]]],
  secondaryExplicit:true,
  secondaryBearings:{secondary1:-136,secondary2:140,secondary3:-82,secondary4:104,
    secondary5:-112,secondary6:128,secondary7:146,secondary8:-147,
    dp10:-92,dp11:86,dp12:-118,dp13:123,dp14:-141,dp15:144,dp16:151},
  secondaryElevations:{secondary1:[4],secondary2:[5],secondary3:[3],secondary4:[4],secondary5:[2],secondary6:[3],secondary7:[1],secondary8:[3],
    dp10:[6],dp11:[3],dp12:[4],dp13:[5],dp14:[3],dp15:[4],dp16:[5]},
  directorBearings:{'director:01':-65,'director:02':142,'director:03':-92,'director:04':86,
    'director:05':-141,'director:06':144,'director:07':82,'director:08':104},
  lightAA:{elevation:[0,12],wrecked:0},
  directorsAtRest:true,doraBurst:false,
  // The forward radar was disabled in the morning action. Region fitted to this mesh, not an eyewitness contour.
  missingParts:[{pattern:'^vehicle#antenna_target_location_01_',above:30,label:'forward radar disabled; missing antenna reconstructed'}],
  fires:[
    {id:'forward-superstructure',position:[-4,15,22],width:4,height:5,intensity:.8,smokeRate:5},
    {id:'bruno-smoke',position:[0,12,40],width:3,height:3,intensity:.08,smokeRate:2},
    {id:'funnel-base',position:[3,11,-4],width:5,height:6,intensity:1,smokeRate:6},
    // Preliminary interrogation p.10: the hangar fire was reportedly extinguished after ~10 minutes.
    // Its destroyed structure remains, without a permanent invented fire at 19:40.
    {id:'after-superstructure',position:[4,9,-45],width:4,height:4,intensity:.75,smokeRate:4},
    {id:'quarterdeck',position:[-4,6,-82],width:2.5,height:3,intensity:.5,smokeRate:2},
  ],
  // Representative breaches in reported sectors. Seven drawn ruptures do NOT assert seven total hits.
  holes:[
    {side:-1,y:-3,z:15,r:[2.1,4.6],depth:2.6,kind:'torpedo',label:'starboard machinery sector · representative rupture'},
    {side:-1,y:-3,z:-35,r:[2.3,5],depth:2.7,kind:'torpedo',label:'starboard after compartments · representative rupture'},
    {side:-1,y:-2.5,z:-68,r:[1.8,4.2],depth:2.3,kind:'torpedo',label:'starboard aft sector · representative rupture'},
    {side:1,y:-3,z:-7,r:[2.2,4.3],depth:2.6,kind:'torpedo',label:'port amidships · final destroyer attack sector'},
    {side:1,y:-3,z:-25,r:[2,4.1],depth:2.6,kind:'torpedo',label:'port between funnel and mainmast · representative rupture'},
    {side:1,y:13,z:24,r:[1.1,1.3],depth:1,kind:'structure',label:'forward superstructure · inferred shell damage'},
    {side:-1,y:9,z:-30,r:[1,1.4],depth:1,kind:'structure',label:'after superstructure · inferred shell damage'},
    {side:-1,y:14,z:-4,r:[.65,.95],depth:1,kind:'structure',label:'interrogation p.10: starboard near funnel; outline inferred'},
    {side:-1,y:11,z:-25,r:[1.5,2.1],depth:1.5,kind:'structure',label:'interrogation p.10: burnt aircraft hangar; outline inferred'},
    {side:1,y:10,z:-23,r:[1.1,1.8],depth:1.4,kind:'structure',label:'hangar blast damage, opposite wall inferred'},
  ],
  craterZones:[
    {c:[0,15,21],r:[7,9,11],n:11,dir:'any',size:[.35,1],core:[.15,.3],burning:0,minY:7},
    {c:[0,11,-18],r:[11,6,24],n:14,dir:'any',size:[.35,1.2],core:[.15,.4],burning:0,minY:5},
    {c:[0,7,-81],r:[8,3,14],n:4,dir:'top',size:[.5,1.2],core:[.15,.3],burning:0,minY:4},
  ],
  // Preliminary survivor interrogation pp.10–11: named hit mount -> corresponding imported rig.
  // These are visible scars/penetrations, not evidence for a gunhouse being torn off its roller path.
  craters:[
    {mount:'main9',along:-8,up:1.4,R:1.1,core:.22,burning:0,label:'Bruno hit; ventilation failed · contour inferred'},
    {from:[-5,22,26],dir:[0,-1,0],far:20,R:1.2,core:.3,burning:0,label:'bridge hit and fire, first evening engagement'},
    {from:[0,20,95],dir:[0,-1,0],far:20,R:1.1,core:.25,burning:0,label:'forward hit, first evening engagement'},
    {from:[-6,20,-85],dir:[0,-1,0],far:20,R:1.4,core:.35,burning:0,label:'quarterdeck hit near Caesar'},
  ],
  // Hit mounts are identified in ADM 1/16833 pp.10–11. Exact projectile paths are not known.
  // 0.06 m twin side / 0.025 m single shield / 0.012 m AA shield are render thickness assumptions,
  // not a penetration calculation. Do not turn a hit on a thick gunhouse into peeled sheet metal.
  weaponHoles:[
    {mount:'secondary3',along:-.5,across:8,up:1.6,r:[.29,.34],depth:.5,thickness:.06,kind:'armor',label:'forward port 150 mm twin hit; hoist disabled'},
    {mount:'secondary4',along:-.4,across:-8,up:1.7,r:[.3,.35],depth:.5,thickness:.06,kind:'armor',label:'forward starboard 150 mm twin hit'},
    {mount:'secondary7',along:0,across:-6,up:1.4,r:[.3,.38],depth:.4,thickness:.025,kind:'armor',label:'after starboard single 150 mm shield hit'},
    {mount:'dp11',along:0,across:-6,up:1.3,r:[.42,.48],depth:.35,thickness:.012,kind:'structure',label:'forward starboard 105 mm shield torn'},
  ],
  splinters:[{c:[0,16,20],r:[9,12,16],s:.85},{c:[0,12,-17],r:[13,8,27],s:.9},{c:[0,7,-82],r:[10,5,17],s:.5}],
  char:[{c:[0,15,24],r:[8,11,14],s:.85},{c:[0,12,-4],r:[12,9,15],s:.9},
    {c:[0,12,-27],r:[12,8,18],s:.9},{c:[0,8,-46],r:[12,7,14],s:.8},{c:[-4,6,-82],r:[7,4,9],s:.7}],
  folds:[{c:[-4,11,-25],r:[5,3,8],shift:[.45,-.7,-.3]},{c:[4,11,-25],r:[5,3,8],shift:[-.35,-.5,.2]}],
  holeZones:[],hanging:[],woodDeckBelow:8,
  deckWreck:[{c:[0,-30],r:[10,14],s:.5,char:.8},{c:[-3,-82],r:[6,9],s:.35,char:.5}],
  debris:[],debrisZones:[{c:[0,9,-25],r:[10,4,24],n:22},{c:[0,7,23],r:[9,3,12],n:10}],
  rigging:{share:.08,nearHit:.35},
  casualties:{
    // A visible subset, never the ship's complement or an alleged headcount at 19:40.
    awash:2.5,posts:{gun:[.6,.15,.05],lookout:[.35,.2,.1],bridge:[.3,.2,.2],walk:[.3,.2,.1]},
    dead:[{c:[0,9,-17],r:[11,4,24],n:30},{c:[0,13,24],r:[7,6,12],n:12},{c:[0,6,-82],r:[8,3,14],n:8}],
    wounded:[{c:[6,8,10],r:[5,3,23],n:14},{c:[5,6,-73],r:[5,2,14],n:8}],
    living:[{c:[9,7,-21],r:[4,3,32],n:50,face:Math.PI/2,acts:{cling:.5,climb:.25,wave:.1,stand:.15}},
      {c:[5,8,73],r:[5,3,18],n:22,face:Math.PI/2,acts:{cling:.4,climb:.3,wave:.1,stand:.2}},
      {c:[5,6,-84],r:[5,2,17],n:24,face:Math.PI/2,acts:{cling:.5,climb:.25,wave:.1,stand:.15}}],
    leaving:.4,toward:Math.PI/2,helpers:.3,nearHits:.25,
    swimmers:{n:110,dead:.15,port:.2,starboard:.55,range:[5,170],reserve:160},
  },
};

export const SCHARNHORST_SINKING = {
  clock:[19,40,0],date:'26 декабря 1943',reset:'⟲ С ≈19:40',start:0,approximateClock:true,
  hint:'Фрейзер, §§70–77: почти без хода, крен на правый борт; последний раз британские корабли видели её около 19:38, дальше густой дым скрыл её даже от осветительных снарядов и прожекторов. Около 19:45 услышан сильный подводный взрыв; в 19:48 Belfast при свете снарядов увидел обломки. Спасённые из воды видели конец: корабль лёг на борт и ушёл носом, винты ещё вращались, выходя из воды (Royal Navy; USNI Proceedings, 1956). На дне нос оторван — взрыв носовых погребов возможен, но не доказан. Углы, скорость и момент взрыва между этими точками — реконструкция.',
  // Seconds after the reconstructed 19:40 snapshot: list (deg, + to port: here negative, to starboard), trim by the
  // stern (deg; negative: by the bow), immersion (m). "Heeled over on her side and sank by the bow. The screw
  // propellers were still turning as they came out of the water" (a survivor, USNI Proceedings 1956); "she went
  // down by the bow, her propellers still turning" (Royal Navy). So: over to starboard to past the beam ends while
  // the bow goes under, the stern lifting her screws clear, then down by the bow, rolling on towards keel-up (the
  // wreck lies upside down). The angles between the anchors are reconstructions.
  keys:[[0,null,null,null],[90,-19,-1.2,2.6],[170,-26,-2,3.4],[220,-36,-2.8,4.4],[250,-52,-3.6,5.6],
    [270,-72,-4.5,6.8],[283,-92,-5.5,8],[293,-106,-7,9.2],[303,-116,-9,10.5],[313,-124,-11,13],
    [323,-130,-13,19],[333,-136,-15,30],[345,-144,-17,55],[365,-156,-18,120],[400,-170,-15,250],[440,-178,-10,400]],
  turrets:{}, // No claimed observed gunhouse fall, airborne bow detachment or surface magazine fireball.
  // Heard and felt at about 19:45 (Fraser §76). On the bottom the bow is torn off: an explosion of the forward
  // magazines as she went is one reading (not proven), so the event sits under Anton's magazines.
  underwaterEvents:[{t:300,along:58,label:'heavy underwater explosion heard by nearby ships; forward magazines possible'}],
  gone:352,end:440,
  phases:[[0,'Около 19:40 · почти без хода, винты ещё вращаются · крен на правый борт · осветительные снаряды над дымом'],
    [170,'Крен и осадка носом растут · темп погружения условен'],
    [265,'Ложится на правый борт · нос уходит под воду'],
    [292,'Корма поднимается · винты выходят из воды и ещё вращаются (по спасённым)'],
    [300,'Около 19:45 · сильный подводный взрыв, услышанный британскими кораблями'],
    [352,'Скрылся под водой носом вперёд · приблизительное место 72°16′ с. ш. 28°41′ в. д.'],
    [480,'19:48 · Belfast при свете осветительных снарядов видит на месте гибели обломки']],
};
