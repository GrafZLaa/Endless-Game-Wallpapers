// Reconstructed zones, not an exact hit count. Sources and uncertainty are in
// research/BATTLE_RECONSTRUCTION_RU.md. Positions within a documented zone are inferred.
// fireZones / craterZones / splinters / debrisZones are filled by a seeded scatter onto the real model
// surfaces (battle-damage.js): the zone is the claim, the individual mark inside it is illustrative.
export const FINAL_DAMAGE = {
  // Lindemann's damage signal, transmitted by Prinz Eugen at 09:50: through-hit
  // in XX–XXI (port entry, starboard exit above the armoured deck), and XIII–XIV
  // below the port belt. Locations/sizes are fitted to the model, not measured holes.
  // No May 27 fire, casualties or frozen gun poses belong in the 24 May scene.
  may24after: {
    vessel:'bismarck',seed:24051941,preservePose:true,
    holes:[
      {side:1,y:2.6,z:106,r:[.45,.55],kind:'structure',depth:.6,label:'24 May bow port entry, XX–XXI'},
      {side:-1,y:2.8,z:105,r:[.65,.8],kind:'structure',depth:.6,label:'24 May bow starboard exit, XX–XXI'},
      {side:1,y:-4.5,z:36,r:[.5,.7],kind:'structure',depth:.6,label:'24 May port underwater hit, XIII–XIV'},
    ],
    fires:[],debris:[],char:[],splinters:[],craterZones:[],
  },
  bismarckLast: {
    vessel:'bismarck',seed:1941,
    // Sensitivity model about the imposed flooded equilibrium, not recovered
    // compartment loading or a measured roll-decay trial. Heave and pitch are damped by the waves the hull
    // radiates, which ~2 m of extra draught hardly changes: the intact ship's ratios (ship.js) are kept. The
    // water free in the flooded compartments damps roll (as an anti-rolling tank does): rollDamping is raised.
    motion:{massRatio:1.18,rollStiffnessRatio:.65,heaveDamping:.45,pitchDamping:.4,rollDamping:.25,quadraticRoll:2.5},
    evidence:'research/BATTLE_RECONSTRUCTION_RU.md#bismarck',
    fires:[
      {id:'bruno-rear',position:[2,10,56],width:4,height:6,intensity:1,smokeRate:5},
      {id:'bridge-port',position:[5,16,28],width:3.5,height:5,intensity:.85,smokeRate:3},
      {id:'bridge-starboard',position:[-5,12,29],width:3,height:4,intensity:.7,smokeRate:2},
      // the forward AA control positions above the bridge were destroyed (Garzke and Dulin); the admiral's
      // bridge below them had only minor damage
      {id:'aa-control-forward',position:[0,28,18],width:2,height:3,intensity:.6,smokeRate:2},
      {id:'fore-hangar-port',position:[7,10,12],width:5,height:7,intensity:1,smokeRate:6},
      {id:'fore-hangar-starboard',position:[-7,10,12],width:4,height:6,intensity:.8,smokeRate:4},
      {id:'funnel-base',position:[2,14,6],width:4,height:8,intensity:1,smokeRate:6},
      {id:'aft-superstructure',position:[3,11,-27],width:5,height:8,intensity:1,smokeRate:6},
      {id:'aft-deckhouse-starboard',position:[-6,10,-21],width:3,height:5,intensity:.8,smokeRate:3},
      {id:'dora-forward-port',position:[4,8,-61],width:3.5,height:4,intensity:.65,smokeRate:3},
      {id:'after-deck',position:[-3,6,-82],width:2.8,height:3.7,intensity:.5,smokeRate:2},
    ],
    // British and German accounts: a burning wreck by about 10:15, fires through the superstructure from
    // Bruno to the after control position, flames from holes in the superstructure. Webb's plan at sinking
    // shows the damage concentrated over that whole length, with lighter marks on the forecastle and quarterdeck.
    fireZones:[
      {c:[0,14.5,32],r:[9,5.5,10],n:6,width:[1,2.6],intensity:[.5,.95]},
      {c:[0,13,4],r:[12,5,14],n:7,width:[1,2.6],intensity:[.5,.95]},
      {c:[0,13,-27],r:[10,5,12],n:5,width:[1,2.4],intensity:[.5,.9]},
      {c:[0,9,52],r:[8,3,5],n:2,width:[.8,1.6],intensity:[.45,.8]},
      {c:[0,7,96],r:[8,2,26],n:2,width:[.6,1.2],intensity:[.35,.6]},
      {c:[0,7,-90],r:[8,2,18],n:2,width:[.6,1.2],intensity:[.35,.6]},
    ],
    // 300-400 hits are estimated from the British expenditure (USNI Proceedings, 1991); only marks on
    // surfaces still above water are drawn. Top hits = plunging fire and secondary shells, sides = close range.
    craterZones:[
      {c:[0,16,5],r:[13,9,42],n:24,dir:'top',size:[.6,2],core:[.15,.3],burning:.35,minY:8},
      {c:[0,15,5],r:[14,7,42],n:18,dir:'any',size:[.5,1.4],core:[.18,.3],burning:.2,minY:8},
      // forecastle and quarterdeck: 300-400 hits in all (USNI 1991) put many more on these open decks than the
      // few individually recorded; the number per zone is an estimate, each mark's place illustrative
      {c:[0,7,96],r:[9,2,30],n:14,dir:'top',size:[.5,1.8],core:[.15,.3],burning:.15},
      {c:[0,7,-92],r:[9,2,22],n:12,dir:'top',size:[.5,1.6],core:[.15,.3],burning:.2},
      {c:[0,4.5,0],r:[20,2.5,100],n:12,dir:'any',size:[.5,1.2],core:[.2,.35],burning:0,minY:2.5},
      // About 25 conning-tower strikes are NOT 25 proven armour penetrations.
      // These entries draw surface impacts; individual positions are inferred.
      {c:[0,11,35],r:[7,1.6,3.5],n:18,dir:'any',size:[.45,.9],core:[.35,.5],burning:0,minY:8},
      {c:[0,11,38],r:[4,1.6,1.5],n:7,dir:'fore',size:[.45,.9],core:[.35,.5],burning:0,minY:8},
    ],
    // the weather deck rises to ~11 m at the forecastle with its sheer; steel decks are told apart by colour
    // two hours of close-range fire through the masts: many stays and aerial wires cut (share; more near the hits)
    rigging:{share:.12,nearHit:.4},
    woodDeckBelow:12.5,
    // Where the teak was wrecked (plan: deck x across, z fore and aft; s planks blown out, char burnt): the
    // forecastle round Anton and Bruno, the decks either side amidships under the secondary battery and the
    // quarterdeck, as in Webb's plan and the survivors' accounts of a deck "torn up and burning".
    deckWreck:[
      {c:[0,80],r:[11,26],s:.5,char:.5},{c:[3,58],r:[9,8],s:.8,char:.9},{c:[0,104],r:[6,12],s:.35,char:.3},
      {c:[9,10],r:[6,30],s:.6,char:.8},{c:[-9,5],r:[6,28],s:.5,char:.7},
      {c:[0,-62],r:[10,10],s:.45,char:.6},{c:[0,-88],r:[10,20],s:.5,char:.55},
    ],
    // Light mounts near the bridge and hangar hits, barrels bent and left at odd angles (assignment illustrative;
    // the accounts agree that Bismarck's secondary and AA guns were silenced and wrecked).
    // 09:02 the forward main battery control post was hit and put out of action (KBismarck; Garzke and Dulin);
    // Webb draws the conning tower with its rangefinder hood gone, an open ring left on top
    lostDirectors:['conning'],
    wreckedMounts:[{id:'HT6',elev:[-8,31],bend:7},{id:'HT7',elev:[52,-3],bend:9,cant:{axis:[0,0,1],deg:4,sink:.06}}],
    // Pieces torn loose and hanging by what is left: the port motor launch knocked off its chocks (a 24 May
    // 14-in shell had already passed through one of the boats), a funnel searchlight tipped over its platform
    // edge, the main-mast yard cock-billed. Illustrative within the documented wreckage of boat deck and funnel.
    hanging:[
      {box:[[5,12.2,-16.5],[8.5,15.4,-4.6]],hinge:[5.1,13,-10.5],axis:[0.1,0,1],angle:34,drop:[.1,-.2,0],label:'port motor launch'},
      // boats by the forward funnel smashed off their chocks and fallen towards the low (port) side
      {box:[[-11.95,11.1,11.8],[-8.95,14.15,23.6]],hinge:[-9.05,11.25,17.7],axis:[0,0,1],angle:-27,drop:[0,-.15,0],label:'starboard 11.5 m motor boat'},
      {box:[[5.55,12.4,11.9],[8.25,14.55,20.35]],hinge:[8.15,12.55,16.1],axis:[.05,0,1],angle:-21,drop:[.1,-.25,0],label:'port 8 m pinnace, outboard'},
      {box:[[.05,14.45,-15.9],[5.1,17,-4.3]],hinge:[5,14.6,-10],axis:[0,0,1],angle:-13,drop:[.35,-.3,.2],label:'port centre launch, shoved off its chocks'},
      // the port boat crane's jib, its stowed head shot from its crutch by the funnel, dropped about its heel
      {capsule:[[12.6,11.9,6.6],[3.6,22.7,18],.75],hinge:[13.3,11,5.7],axis:[-.785,0,-.62],angle:-17,label:'port crane jib'},
      {box:[[3.6,19.8,8.3],[6.6,22.9,13.3]],hinge:[6.5,19.9,10.8],axis:[0,0,1],angle:-38,label:'port funnel searchlight'},
      {box:[[-4.2,38.8,-12.4],[4.2,39.4,-11.5]],hinge:[0,39.1,-11.95],axis:[0,0,1],angle:21,label:'main-mast yard'},
    ],
    // A British witness saw the back of B turret blow out (Spink lot 22001000285); the burning rear is kept,
    // the gunhouse itself stays seated on its barbette.
    craters:[{mount:'MT2',along:-13,up:2.6,R:1.4,core:.4,burning:1,label:'Bruno rear wall'},
      // USNI Proceedings 1991: a shell struck near the top of Bruno's barbette and tore away armour.
      {from:[0,8.6,48],dir:[0,0,1],far:16,R:1.5,core:.3,burning:0,label:'Bruno barbette top (USNI 1991)'}],
    // Splinters of 16-in, 14-in and 8-in shells riddled thin superstructure plating, the funnel and the boats.
    splinters:[{c:[0,18,5],r:[15,12,44],s:1},{c:[0,22,8],r:[6,7,6],s:1},{c:[0,7,0],r:[19,3,95],s:.35},{c:[0,14,5],r:[12,3,20],s:1}],
    // Some 300-400 hits: the superstructure from the bridge to the after control position was holed all over
    // (Rodney and King George V closed to 3-4 km); the holes in each zone are scattered, not individually known.
    holeZones:[
      // Garzke and Dulin (wreck survey): the gunfire was concentrated on the forward superstructure and the
      // conning tower; the lower bridge deck was hit by two 14-inch shells; the admiral's bridge above had only
      // very minor damage. The scatter is held below it.
      {c:[0,16,30],r:[0,4.5,10],n:14,size:[.35,1.15],burning:.2},{c:[0,22,26],r:[0,1.5,6],n:3,size:[.25,.5]},
      {c:[0,21,7],r:[0,6,5],n:9,size:[.3,.9]},
      {c:[0,13,2],r:[0,2.5,20],n:12,size:[.4,1.2],burning:.15},
      {c:[0,16,-27],r:[0,6,11],n:12,size:[.35,1.05],burning:.2},
      {c:[0,22,40],r:[6,8,0],n:9,size:[.4,1.1],face:'fore'},
      {c:[0,15,-38],r:[6,5,0],n:5,size:[.4,1],face:'aft'},
      // (no scatter of holes in the side armour: the wreck shows the belt pierced only four times, below)
    ],
    debrisZones:[{c:[0,14,5],r:[12,6,40],n:40},{c:[0,8,90],r:[8,2,25],n:8},{c:[0,8,-88],r:[8,2,18],n:8}],
    char:[
      {c:[0,22,28],r:[11,16,18],s:.9},{c:[0,22,7],r:[8,12,13],s:.85},
      {c:[7,11,2],r:[9,6,14],s:.95},{c:[-7,11,2],r:[8,6,12],s:.85},
      {c:[8,8,55],r:[11,5,20],s:.82},{c:[0,10,70],r:[11,6,13],s:.65},
      {c:[8,9,-68],r:[10,6,17],s:.75},{c:[0,11,-28],r:[12,6,15],s:.8},
      {c:[0,8,108],r:[13,4,17],s:.68},
      {c:[0,7,25],r:[17,9,35],s:.95},{c:[0,8,-30],r:[16,10,24],s:.95},
      {c:[0,12,58],r:[10,7,12],s:.95},{c:[0,7,-66],r:[10,6,14],s:.86},
      // a blackened wreck from the bridge to the after control position, boats burnt on their chocks
      {c:[0,24,10],r:[18,22,50],s:1},{c:[0,30,26],r:[9,12,12],s:.95},{c:[7,14,16],r:[6,3,8],s:.95},{c:[-7,14,16],r:[6,3,8],s:.9},
      {c:[0,15,-10],r:[10,4,9],s:.95},{c:[0,18,-30],r:[12,10,14],s:.9},
    ],
    folds:[
      // Open bridge port bulwark sagging beside the two torn deck openings
      // (Webb drawing / Statz account); keep the armoured tower itself seated.
      {c:[6.2,15.6,40],r:[2.4,1.4,5],shift:[-.6,-1.5,.3]},
      {c:[8,24,29],r:[5,5,9],shift:[1.1,-1.2,.5]},
      {c:[-7,23,28],r:[4,4,8],shift:[-.5,-.7,.3]},
      {c:[0,29,7.5],r:[4,3,5],shift:[.9,-.9,-.5]},
      {c:[7,10.3,12],r:[5,2,6],shift:[.3,-.8,0]},
      {c:[-7,10.3,12],r:[5,2,6],shift:[-.2,-.6,0]},
    ],
    holes:[
      // Webb: open bridge deck ripped in two places outside the conning tower.
      // Coordinates fitted to the model's actual ~15.6 m bridge platform.
      {top:true,x:5.8,z:35,r:[2.0,3.4],kind:'structure',depth:1.7,label:'open bridge port aft deck gash'},
      {top:true,x:5.4,z:42.5,r:[1.8,2.8],kind:'structure',depth:1.6,label:'open bridge port forward deck gash'},
      {top:true,x:1.8,z:38,r:[1.0,1.7],kind:'armor',depth:.55,thickness:.2,label:'conning tower roof penetration'},
      {side:1,y:12.8,z:35.5,r:[1.5,2.2],kind:'structure',depth:2,label:'below open bridge port wing'},
      // the two 14-inch hits on the lower bridge deck (Garzke and Dulin), not the admiral's bridge above it
      {side:1,y:16,z:27,r:[2.6,3.8],kind:'structure',depth:3,label:'port lower bridge',burning:.8},
      // Webb's "Open bridge - battle damage 27 May 1941": a large ragged hole in the forward face below the open
      // bridge, beside the conning tower (its place across the face read from the drawing, approximate)
      {face:1,x:-4.5,y:15,r:[2.4,1.7],kind:'structure',depth:2.6,label:'lower bridge front (Webb)',burning:.4},
      {side:-1,y:16.5,z:26,r:[1.7,2.6],kind:'structure',depth:2.6,label:'starboard lower bridge'},
      // "several 14-inch shells from King George V punched a large hole in the port conning tower armor"
      {side:1,y:13.5,z:46,r:[1.1,1.5],kind:'armor',label:'port conning tower armour breach'},
      {side:1,y:16,z:28,r:[1.1,1.5],label:'below port bridge wing'},
      {side:1,y:25,z:8,r:[1.2,1.6],label:'funnel shell damage'},
      {side:-1,y:20,z:8,r:[1.6,2.1],label:'funnel base damage',burning:.7},
      {side:1,y:9.8,z:12,r:[2.8,5.5],kind:'structure',depth:5,label:'forward port hangar',burning:1},
      {side:-1,y:9.8,z:12,r:[2.8,5.5],kind:'structure',depth:4.5,label:'forward starboard hangar',burning:.8},
      // The side armour, as seen on the wreck: pierced only four times - two holes in the 320 mm main belt and two
      // in the 145 mm upper belt above it (the 2001-2002 surveys, in "The Battleship Bismarck", Draminski 2018).
      // Which shells and the exact places are not known; these places are inferred.
      {side:1,y:6,z:38,r:[.45,.8],kind:'armor',label:'upper belt (145 mm) penetration 1 of 2'},
      {side:-1,y:7,z:-40,r:[.45,.7],kind:'armor',label:'upper belt (145 mm) penetration 2 of 2'},
      {side:1,y:1.8,z:14,r:[.5,.75],kind:'armor',label:'main belt (320 mm) penetration 1 of 2'},
      {side:-1,y:1.4,z:-22,r:[.5,.75],kind:'armor',label:'main belt (320 mm) penetration 2 of 2'},
      {top:true,x:9,z:5,r:[2.5,3.7],label:'port catapult deck rupture'},
      {top:true,x:-4,z:-84,r:[1.2,2.8],label:'after deck shell damage'},
      {top:true,x:6,z:61,r:[1.1,2.1],label:'fore deck shell damage'},
      {side:1,y:10,z:35,r:[.65,.9],kind:'armor',label:'conning position penetration'},
      {side:1,y:11.4,z:32,r:[.45,.7],kind:'armor',label:'conning position adjacent penetration'},
      {side:1,y:5,z:-90,r:[.7,1.6],label:'after upper hull damage'},
      {top:true,x:-4,z:104,r:[.5,1.5],label:'fore windlass deck penetration'},
      {top:true,x:4,z:55,r:[1.5,2.5],kind:'structure',depth:2.5,label:'bruno aft barbette deck rupture'},
      // 24 May, Prince of Wales: a 14-in shell through the bow from port to starboard, compartments XX-XXI,
      // just above the waterline, and one below the belt in compartment XIV (both well documented).
      {side:1,y:2.6,z:106,r:[.45,.55],label:'14-in hit 24 May, bow entry (port)'},
      {side:-1,y:2.8,z:105,r:[.65,.8],label:'14-in hit 24 May, bow exit (starboard)'},
      {side:1,y:-4.5,z:36,r:[.5,.7],label:'14-in hit 24 May below the belt, compartment XIV'},
      // Torpedoes: Ark Royal's Swordfish 26 May (amidships port below the belt; port quarter by the rudders),
      // Dorsetshire's final attacks do not establish three known through-holes.
      // The last port hit is not pre-cut before its animated arrival. Wreck shell
      // loss is modelled separately; it also includes bottom-impact/slide damage.
      {side:1,y:-5,z:15,r:[2.2,4.2],kind:'torpedo',depth:2.5,label:'Ark Royal torpedo 26 May, amidships port'},
      {side:1,y:-3,z:-98,r:[2,3.8],kind:'torpedo',depth:2.5,label:'Ark Royal torpedo 26 May, port quarter'},
    ],
    // Webb / Garzke-Dulin, overhead view at sinking (NavWeaps, section IX).
    // BOW IS AT THE LEFT of that drawing; lower edge is PORT, not starboard.
    // Read from barrel directions, rounded to degrees (drawing tolerance ~5°):
    // Anton aft-port, Bruno forward-port, Caesar forward-port, Dora aft-starboard.
    main:[[-132,[-5,-5.5]],[-40,[65,30]],[-43,[30,30]],[170,[18,8]]],
    mainPoseSource:{url:'https://www.navweaps.com/index_inro/no21993-pic6.jpg',author:'Thomas G. Webb',bearingToleranceDeg:5,elevation:'Bruno: damaged gun beyond normal elevation limit, approximate profile; Caesar at maximum elevation'},
    // The six 15 cm gunhouses in the same plan; less legible than the main
    // battery (~10 degrees). IDs map to the extracted model's barbette centres.
    secondaryBearings:{AT1:-38,AT2:0,AT3:-90,AT4:50,AT5:-45,AT6:45},
    // a surface action at 2-10 km: the 15 cm and 10.5 cm guns that still fired did so at low elevation
    gunElevation:{secondary:[0,12],aa:[-2,28]},
    // 3.7 cm and 2 cm mounts abandoned (their crews sheltered or were killed): trained anywhere, a fifth wrecked
    lightAA:{elevation:[0,22],wrecked:.2},
    debris:[[8,5],[-7,3],[8,24],[-8,28],[10,-25],[-7,-30],[6,55]],
    // About 2,200 aboard, 115 ultimately survived. Rescue tallies differ between
    // contemporary reports; these figures are not a count of people at 10:36. The order to
    // scuttle and abandon ship went out about 10:00; men killed by the shellfire lay all over the upper deck and
    // the superstructure, many of those gathering on the quarterdeck were cut down there; most of the living had
    // gone over the side by 10:36. Zones and numbers are drawn from the accounts, each man's place is not.
    casualties:{
      // at the action stations of the crew (fractions killed, wounded, still at the post; the rest gone): the
      // light AA crews had been ordered under cover and the abandon-ship order was half an hour old; the bridge
      // and its lookouts were wrecked by the hits from 09:02 onward
      posts:{gun:[.55,.08,.04],lookout:[.6,.1,.05],bridge:[.75,.1,.1],walk:[.6,.1,0]},
      stayActs:{cling:.55,stand:.25,wave:.2},
      // and men killed in the open between them
      dead:[{c:[0,20,30],r:[10,8,12],n:6,officers:.25},{c:[0,14,0],r:[12,4,22],n:6},{c:[0,12.5,-12],r:[12,2.5,12],n:4},
        {c:[0,9,72],r:[11,2.5,30],n:8},{c:[0,15,-28],r:[9,6,9],n:4},
        // (by 10:36 the quarterdeck is under the sea's crests, env.js: the dead there have been washed off; those
        // killed round the after superstructure still lie where the deck is clear of the water)
        {c:[-5,8,-48],r:[8,2.5,14],n:6}],
      nearHits:.35,
      wounded:[{c:[0,12,0],r:[12,6,30],n:12},{c:[-7,8,-40],r:[6,2.5,12],n:5}],
      // The last aboard at 10:36, where the deck is still clear of the sea (env.js: down by the stern ~3 degrees,
      // 20 degrees to port, the port deck edge under from the stern to the forecastle): along the high starboard
      // rail, where Müllenheim-Rechberg went over; on the forecastle, the highest deck left; round the after
      // superstructure; a few at the edge of the water on the port side, about to let go (yaw pi/2: facing +x,
      // port). Holding on at the rails and fittings, calling to the men in the water, standing before jumping.
      living:[{c:[-13,8,5],r:[3.5,2.5,40],n:24,face:-Math.PI/2,acts:{cling:.4,wave:.15,stand:.45}},
        {c:[-1,9,98],r:[8,2.5,18],n:16,face:Math.PI/2,acts:{cling:.35,wave:.15,stand:.5}},
        {c:[-6,8,-36],r:[6,2.5,12],n:8,face:-Math.PI/2,acts:{cling:.45,wave:.15,stand:.4}},
        {c:[3,8,40],r:[4,2,20],n:8,face:Math.PI/2,acts:{cling:.4,wave:.2,stand:.4}}],
      // some who had left their posts are still on the way to the low side; a shipmate with some of the wounded
      leaving:.18,toward:Math.PI/2,leavingActs:{cling:.4,stand:.45,wave:.15},helpers:.25,
      // Accounts estimate hundreds left in the water after rescue. That is not
      // an exact count at 10:36. These figures and the reserve are illustrative,
      // mostly off the low port side; not a crew-accounting model.
      swimmers:{n:420,dead:.35,port:.6,starboard:.15,range:[3,260],reserve:400},
    },
  },
  // Taihō at 16:25, 19 June 1944 (ship coordinates: +X port, +Z bow, Y up from the waterline; flight deck at
  // 12.5 m, island on the starboard side from z 5 to 35, No.1 elevator just ahead of it). The Albacore torpedo
  // (08:10, starboard forward abreast No.1 elevator); the 14:32 vapour explosion forward: the armoured flight deck
  // heaved up, the hangar sides blown out; fire from the island forward. Positions inside these described areas
  // are illustrative; no photograph of her last hours is known.
  taihoLast: {
    vessel:'taiho',seed:19061944,
    motion:{massRatio:1.15,rollStiffnessRatio:.7,heaveDamping:.4,pitchDamping:.35,rollDamping:.25,quadraticRoll:2},
    fires:[
      {id:'no1-elevator',position:[0,12.6,52],width:10,height:15,intensity:1,smokeRate:8},
      {id:'island-front',position:[-10,13,38],width:6,height:11,intensity:1,smokeRate:6},
      {id:'forward-deck',position:[2,13.5,85],width:8,height:12,intensity:.95,smokeRate:6},
      {id:'bow-deck',position:[0,13,108],width:5,height:8,intensity:.8,smokeRate:4},
    ],
    fireZones:[
      {c:[0,15,72],r:[12,4,38],n:9,width:[1.5,4],intensity:[.65,1]},
      {c:[-12,24,25],r:[5,8,10],n:3,width:[1,2.2],intensity:[.5,.8]},
    ],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:0,
    // the forward flight deck torn up and burnt, wreckage of aircraft and plating on it
    deckWreck:[{c:[0,72],r:[12,36],s:.85,char:.95},{c:[0,40],r:[8,10],s:.5,char:.7}],
    hanging:[],
    // the hangar sides torn open forward of the island, both sides (holes below), fire in each
    holeZones:[{c:[0,8,78],r:[0,3,24],n:10,size:[.5,1.4],burning:.4}],
    splinters:[],
    debrisZones:[{c:[0,13.5,72],r:[12,2,34],n:26},{c:[-6,13.5,30],r:[6,2,10],n:8}],
    debris:[],
    char:[
      {c:[0,12,72],r:[16,8,42],s:.97},{c:[-13,20,28],r:[8,11,12],s:.85},
      {c:[15,7,72],r:[4,7,34],s:.9},{c:[-15,7,72],r:[4,7,34],s:.9},{c:[0,14,108],r:[12,5,14],s:.7},
    ],
    // the armoured flight deck heaved up over the explosion forward, as the staff officer on the bridge saw it
    // ("the flight deck heave up. The sides blew out", WarHistory; Pacific Wrecks: "buckling the armored flight
    // deck upward"), most over the forward elevator, where the deck is open into the elevator well. A tear of the
    // armour itself at 14:32 is not described; the second explosion of 16:28 "tore" the ship.
    folds:[{c:[0,12.5,66],r:[13,3,34],shift:[0,2.2,0]},{c:[0,12.5,52],r:[9,2.5,10],shift:[0,1.6,.3]}],
    holes:[
      {side:-1,y:-3.5,z:47,r:[2.6,5.2],kind:'torpedo',depth:2.5,label:'08:10 Albacore torpedo, starboard abreast No.1 elevator'},
      {side:1,y:8,z:62,r:[3.5,6.5],kind:'structure',depth:4,label:'14:32 port hangar side blown out',burning:1},
      {side:1,y:8.5,z:88,r:[3,5.5],kind:'structure',depth:4,label:'14:32 port hangar side blown out, forward',burning:.9},
      {side:-1,y:8,z:66,r:[3.5,6],kind:'structure',depth:4,label:'14:32 starboard hangar side blown out',burning:1},
      {side:-1,y:8.5,z:92,r:[2.8,5],kind:'structure',depth:4,label:'14:32 starboard hangar side, forward',burning:.8},
      {top:true,x:0,z:52,r:[3.5,5],kind:'bomb',label:'No.1 elevator well, open to the hangar',burning:1},
    ],
  },
  yamatoLast: {
    vessel:'yamato',seed:1945,
    motion:{massRatio:1.22,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    evidence:'research/BATTLE_RECONSTRUCTION_RU.md#yamato',
    fires:[
      // Burning paint, bedding, wood and AA ammunition in the superstructure give grey smoke; the fire round the
      // wrecked after 15.5 cm turret and its handling rooms burned blackest. No burning oil on deck is recorded.
      {id:'aft-secondary',position:[2,14,-48],width:6,height:9,intensity:1,smokeRate:5},
      {id:'aft-mast',position:[-3,12,-38],width:4,height:7,intensity:.85,smokeRate:3,smoke:'grey'},
      {id:'aft-aa-port',position:[10,11,-45],width:3,height:5,intensity:.8,smokeRate:2,smoke:'grey'},
      {id:'aft-aa-starboard',position:[-10,11,-44],width:3,height:4,intensity:.7,smokeRate:2,smoke:'grey'},
      {id:'port-amidships',position:[11,12,-18],width:4,height:6,intensity:.85,smokeRate:2.5,smoke:'grey'},
      {id:'amidships-upper',position:[6,16,-9],width:3,height:5,intensity:.8,smokeRate:2,smoke:'grey'},
      {id:'fore-superstructure',position:[7,13,20],width:3,height:4,intensity:.65,smokeRate:2,smoke:'grey'},
    ],
    // Appendix 102: 12:41 two bombs near the after mast (after fire control, No. 2 auxiliary gun, No. 13 radar);
    // fires aft persisted to the end; bombs and strafing wrecked the open AA positions amidships.
    fireZones:[
      {c:[0,14,-42],r:[10,6,10],n:6,width:[1,2.6],intensity:[.55,.95],smoke:'grey'},
      {c:[3,12,-16],r:[11,4,14],n:6,width:[.8,2],intensity:[.45,.85],smoke:'grey'},
      {c:[7,12,22],r:[5,3,6],n:1,width:[.8,1.4],intensity:[.4,.6]},
      // the wrecked starboard after 12.7 cm mount and the bomb through the forecastle
      {c:[-7,13,-32],r:[4,3,4],n:2,width:[.8,1.6],intensity:[.5,.8]},
      {c:[-5,10,80],r:[3,2,3],n:1,width:[.8,1.2],intensity:[.4,.6]},
    ],
    craterZones:[
      {c:[0,14,-40],r:[13,6,14],n:7,dir:'top',size:[1,2.4],core:[.25,.4],burning:.5,minY:8},
      {c:[0,12,-14],r:[14,4,18],n:6,dir:'top',size:[.6,1.8],core:[.15,.3],burning:.35,minY:8},
      {c:[0,15,-22],r:[14,6,24],n:8,dir:'any',size:[.4,1],core:[.12,.25],burning:.15,minY:8},
      {c:[0,12,40],r:[12,4,25],n:3,dir:'top',size:[.6,1.6],core:[.2,.3],burning:.2,minY:7},
      // The fighters opened each attack on the AA positions with rockets and machine guns (Warfare History
      // Network, "Death of the Super Battleship Yamato and Musashi"): 5-in rocket bursts on platforms and sides.
      {c:[0,13,-20],r:[14,5,26],n:10,dir:'any',size:[.45,.85],core:[.35,.5],burning:.25,minY:9},
      {c:[0,12,-18],r:[14,3,26],n:5,dir:'top',size:[.45,.85],core:[.35,.5],burning:.3,minY:9},
    ],
    // ...and with the six 12.7 mm Brownings of each Hellcat and Corsair: bands of hits along their runs
    // (ship coordinates x0,z0 -> x1,z1; the runs themselves are illustrative).
    strafe:[[16,-50,4,10],[-16,-50,-4,10],[12,-45,-12,-5],[-12,-40,12,0],[15,20,5,-30],[-15,20,-5,-30],
      [8,-62,8,-20],[-8,-62,-8,-20],[3,40,10,-10],[-3,40,-10,-10]],
    // The after 15.5 cm turret was put out of action by the 12:41 hits; its burning rear is drawn, the
    // gunhouse shell is kept (no recovered evidence of its final shape).
    craters:[{mount:'secondary2',along:-9,up:1.8,R:1.4,core:0,burning:1,label:'after 15.5 cm turret'}],
    // rockets, strafing and bomb splinters over the AA positions and the after mast
    rigging:{share:.1,nearHit:.45},
    woodDeckBelow:12.2,
    // Bombs forward of No. 3 turret and round the after mast, rockets and bombs over the open AA decks
    // amidships, the bomb through the forecastle; fires aft burned for over an hour.
    deckWreck:[
      {c:[0,-56],r:[12,8],s:.7,char:.85},{c:[6,-40],r:[12,10],s:.6,char:.8},{c:[0,-92],r:[10,14],s:.25,char:.35},
      {c:[12,-12],r:[6,22],s:.55,char:.7},{c:[-11,-15],r:[5,18],s:.35,char:.5},{c:[-5,80],r:[5,6],s:.6,char:.6},
    ],
    // The third bomb of the first wave wrecked the radar room and the starboard after 12.7 cm mount; bombs and
    // strafing also wrecked the port after mount. Barrels bent, the starboard mount canted on its base.
    wreckedMounts:[{id:'dp13',elev:[-6,22],bend:11,cant:{axis:[1,0,0],deg:5,sink:.1}},{id:'dp8',elev:[38,2],bend:7}],
    // 12:41: two bombs by the after mast destroyed two triple 25 mm mounts and opened the deck; one mount is
    // tipped into the hole, the other knocked askew. A funnel searchlight is knocked off its seat (illustrative).
    hanging:[
      {box:[[9.2,10.6,-38.1],[13.4,13,-33.8]],hinge:[13.2,10.9,-36],axis:[0,0,1],angle:32,drop:[0,-.2,0],label:'port triple 25 mm by the after mast'},
      {box:[[5.6,11.5,-40.1],[9.8,13.8,-35.8]],hinge:[5.8,12.1,-38],axis:[1,0,.3],angle:16,drop:[0,-.15,0],label:'second triple 25 mm by the after mast'},
      {box:[[3.9,19.7,-27.8],[5.4,21.6,-25.7]],hinge:[4.6,19.8,-25.8],axis:[1,0,0],angle:28,label:'port after funnel searchlight'},
      {box:[[13.2,9.3,-4.4],[17.3,12.1,-0.2]],hinge:[17.1,9.5,-2.3],axis:[0,0,1],angle:-22,label:'port triple 25 mm amidships, tipped over the edge'},
    ],
    // 5-in rockets and bomb fragments holed the after superstructure, the funnel base and the lower tower.
    holeZones:[
      {c:[0,17,-41],r:[0,6,11],n:9,size:[.3,.9],burning:.2},
      {c:[0,16,-8],r:[0,5,12],n:8,size:[.25,.7]},
      {c:[0,24,12],r:[0,6,6],n:4,size:[.25,.6]},
    ],
    // Bomb splinters and strafing over the AA positions, after superstructure, funnel and lower tower.
    splinters:[{c:[0,13,-18],r:[15,6,22],s:1},{c:[0,18,-40],r:[9,10,10],s:1},{c:[0,22,-3],r:[8,14,8],s:.55},{c:[0,24,-24],r:[7,8,7],s:.7}],
    debrisZones:[{c:[0,12,-35],r:[12,5,16],n:22},{c:[0,11,-12],r:[13,3,14],n:14}],
    char:[
      {c:[0,17,-49],r:[15,13,20],s:.98},{c:[9,12,-25],r:[12,9,25],s:.85},
      {c:[-11,11,-15],r:[10,7,24],s:.65},{c:[6,14,3],r:[10,13,13],s:.62},
      {c:[17,-3,0],r:[7,8,72],s:.7},{c:[-17,-3,-24],r:[6,8,40],s:.65},
      {c:[0,11,-48],r:[20,9,24],s:.98},{c:[10,10,-10],r:[12,7,24],s:.95},
      {c:[6,10,28],r:[13,8,20],s:.88},{c:[10,7,70],r:[10,4,10],s:.8},
    ],
    folds:[{c:[0,19,-43],r:[8,11,12],shift:[1.1,-1.4,-.6]},
      {c:[12,12,-18],r:[7,5,12],shift:[.7,-.8,.3]},
      {c:[-12,12,-42],r:[7,5,10],shift:[-.6,-1,.4]}],
    holes:[
      {side:1,y:-2,z:11,r:[2.5,5],kind:'torpedo',depth:2.5,label:'port underwater amidships damage'},
      {side:1,y:-3,z:-14,r:[2.7,5.7],kind:'torpedo',depth:2.5,label:'port machinery spaces'},
      {side:1,y:-2,z:-46,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'port aft torpedo damage'},
      {side:-1,y:-2.5,z:-28,r:[2.8,5.8],kind:'torpedo',depth:2.5,label:'starboard underwater damage'},
      {side:-1,y:-3,z:2,r:[2.3,4.8],kind:'torpedo',depth:2.5,label:'starboard machinery damage'},
      {side:1,y:13,z:-48,r:[2.4,4],kind:'structure',depth:3.5,label:'aft secondary battery destruction',burning:1},
      {side:-1,y:13,z:-48,r:[1.8,3],kind:'structure',depth:3,label:'aft superstructure damage'},
      {top:true,x:5,z:-48,r:[2.8,4.2],kind:'bomb',label:'aft AA deck bomb damage',burning:.8},
      {top:true,x:12,z:-10,r:[1.5,2.7],kind:'bomb',label:'port amidships bomb damage',burning:.6},
      {top:true,x:-7,z:-53,r:[1.8,2.4],kind:'bomb',depth:2.5,label:'aft command deck bomb rupture'},
      {top:true,x:10,z:-37,r:[1.6,2.3],kind:'bomb',depth:2.4,label:'aft mast port deck rupture'},
      {top:true,x:8,z:24,r:[1.4,2],kind:'bomb',depth:2.2,label:'forward port superstructure bomb damage'},
      {top:true,x:9,z:70,r:[1.1,1.7],kind:'bomb',depth:2,label:'port forecastle bomb damage'},
      {top:true,x:13,z:4,r:[1.3,1.8],kind:'bomb',depth:2.3,label:'port AA platform bomb rupture'},
      {top:true,x:12,z:-24,r:[1.4,2.1],kind:'bomb',depth:2.5,label:'port amidships aft bomb rupture'},
      {side:1,y:14,z:16,r:[1.4,2.2],kind:'structure',depth:2.8,label:'forward port deckhouse blast damage'},
      // Ten torpedoes in most accounts; USSBS interrogation: 6-8 to port, 2-3 to starboard. Appendix 102:
      // 12:45 port forward, 13:37 three port amidships, 13:44 two port amidships. Seven port, three starboard.
      {side:1,y:-3,z:60,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'12:45 torpedo, port forward'},
      {side:1,y:-2.5,z:24,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'torpedo, port amidships'},
      {side:1,y:-3.5,z:-2,r:[2.5,5],kind:'torpedo',depth:2.5,label:'torpedo, port amidships'},
      {side:1,y:-3,z:-30,r:[2.5,5],kind:'torpedo',depth:2.5,label:'torpedo, port amidships aft'},
      {side:-1,y:-3,z:-58,r:[2.3,4.6],kind:'torpedo',depth:2.5,label:'torpedo, starboard aft'},
      // USSBS IJO-32: three bomb hits immediately forward of No. 3 main turret; Pacific Wrecks: a bomb through
      // the forecastle forward of, and to starboard of, the breakwater.
      {top:true,x:3,z:-57,r:[1.3,1.8],kind:'bomb',depth:2.3,label:'bomb forward of No. 3 turret'},
      {top:true,x:-3.5,z:-58.5,r:[1.1,1.5],kind:'bomb',depth:2.2,label:'bomb forward of No. 3 turret'},
      {top:true,x:-5,z:80,r:[1.2,1.8],kind:'bomb',depth:2.2,label:'bomb through the forecastle, starboard'},
    ],
    // Independent sleeves and separate turret training; illustrative stopped
    // settings, NOT claimed readings of nine guns from a final photograph.
    main:[[-22,[3,28,18]],[8,[34,12,41]],[-145,[16,3,27]]],
    // the forward 15.5 cm turret last engaged to port, where most attacks came from; the after one was put
    // out of action at 12:41 near its rest bearing. The 12.7 cm and 25 mm mounts were firing at aircraft to
    // the end: high elevations, every mount on its own bearing (illustrative), some wrecked.
    secondaryBearings:{secondary1:-64,secondary2:171},
    gunElevation:{secondary:[4,22],aa:[18,82]},
    lightAA:{elevation:[12,78],wrecked:.22},
    debris:[[8,-44],[-8,-45],[9,-32],[-9,-35],[6,-52],[-5,-58]],
    // 3,332 aboard, 269 saved by the destroyers (USSBS; other counts 276-280). The exposed 25 mm and 12.7 cm
    // crews were cut down by bombs, rockets and strafing; the after AA positions were a slaughter by 13:00.
    // Captain Aruga ordered the ship abandoned at about 14:20: the living climbed to the high starboard side.
    casualties:{
      // the AA crews fought to the end and were decimated at their mounts; Admiral Itō, Captain Aruga and the
      // officers on the bridge stayed there
      // After Captain Aruga's order to abandon ship (~14:20) the posts emptied: most of the living still at a mount
      // or with glasses are the officers on the bridges, who stayed (Itō, Aruga); the rest scramble for the high side.
      // The bridges were not spared: Helldivers claimed several hits in the bridge area, fighters strafed the
      // open posts (NHHC H-Gram 044-3). Aruga lashed himself to the binnacle, Itō went to his cabin.
      posts:{gun:[.5,.15,.08],lookout:[.35,.1,.15],bridge:[.4,.25,.25],walk:[.5,.15,0]},
      stayActs:{cling:.6,stand:.2,wave:.2},
      dead:[{c:[12,13,-12],r:[5,4,25],n:8},{c:[-12,13,-12],r:[5,4,25],n:6},{c:[0,13,-42],r:[12,6,12],n:10},
        {c:[0,22,2],r:[8,10,15],n:6,officers:.2},{c:[0,9,-72],r:[10,3,14],n:4},{c:[0,10,72],r:[8,3,20],n:3}],
      nearHits:.4,
      wounded:[{c:[0,12,-15],r:[13,5,30],n:20},{c:[-6,10,30],r:[6,3,20],n:10}],
      // The living climb the canted deck to the high starboard side (yaw -pi/2: facing -x): hanging on to the
      // rails, mounts and fittings against the slope, scrambling up on hands and feet, waving and shouting;
      // not a crowd waiting in rows. Some kneel by the wounded; others are on their way from their posts.
      living:[{c:[-13,9,10],r:[6,3,42],n:30,face:-Math.PI/2,acts:{cling:.45,climb:.2,wave:.15,stand:.2}},
        {c:[-4,10,75],r:[8,3,20],n:14,face:-Math.PI/2,acts:{cling:.25,climb:.4,wave:.15,stand:.2}},
        {c:[-5,11,-62],r:[9,3,22],n:12,face:-Math.PI/2,acts:{cling:.25,climb:.45,wave:.1,stand:.2}}],
      leaving:.5,toward:-Math.PI/2,leavingActs:{cling:.35,climb:.45,wave:.1,stand:.1},helpers:.4,
      // The order to abandon ship came at about 14:02 (too late, by most accounts): by 14:20 hundreds were in the
      // water off both sides; of 3,332 aboard 269-276 were saved. The number shown is illustrative.
      swimmers:{n:260,dead:.25,port:.45,starboard:.35,range:[3,160]},
    },
  },
};
