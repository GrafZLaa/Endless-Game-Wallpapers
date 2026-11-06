import { SCHARNHORST_DAMAGE } from './scharnhorst-data.js';
// Reconstructed zones, not an exact hit count. Sources and uncertainty are in
// research/BATTLE_RECONSTRUCTION_RU.md. Positions within a documented zone are inferred.
// fireZones / craterZones / splinters / debrisZones are filled by a seeded scatter onto the real model
// surfaces (battle-damage.js): the zone is the claim, the individual mark inside it is illustrative.
export const FINAL_DAMAGE = {
  takaoLast:{vessel:'takao',seed:29101946,
    motion:{massRatio:1.08,rollStiffnessRatio:.8,heaveDamping:.4,pitchDamping:.4,rollDamping:.3,quadraticRoll:2},
    fires:[],fireZones:[],craterZones:[],strafe:[],craters:[],woodDeckBelow:6,deckWreck:[],hanging:[],holeZones:[],splinters:[],debrisZones:[],debris:[],char:[],
    // INFERRED illustrative shell openings, not a historical hit plan/count. No live fire or blast added.
    holes:[-36,-8,28].map(z=>({side:-1,y:1,z,r:[.35,.45],kind:'armor',depth:.6,label:'Newfoundland shell hole (placement/count inferred)'})),
    main:[[0,[0]],[180,[0]]],gunElevation:{secondary:[0,0],aa:[0,0]},lightAA:{elevation:[0,0],wrecked:0},casualties:null,
  },
  scharnhorstLast:SCHARNHORST_DAMAGE,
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
    // Webb draws the conning tower with its rangefinder hood gone, an open ring left on top. About 09:13 the after
    // control station was knocked out "by a 14-inch shell that destroyed the cupola" (KBismarck, last battle):
    // its hood is gone too. The foretop rangefinder, "disabled" by the 09:02 hits, keeps its hood, holed
    // (craters below).
    lostDirectors:['conning','after'],
    // The foremast: 09:02 shells "struck the forecastle, foremast and disabled the foretop rangefinder" (KBismarck),
    // and Webb draws the tower at sinking with no pole above the foretop - only the main mast stands, its aerials
    // hanging. The pole and its yards are gone from just above the foretop roof, with the aerials that ran from it
    // aft to the main mast; the funnel cap and the foretop director stay below and ahead of the box.
    missingRegions:[{box:[[-6.5,20,14.5],[6.5,45,19.5]],plane:32,label:'foremast above the foretop, shot away'},
      {box:[[-6.5,31.5,-8],[6.5,45,14.5]],label:'aerials from the foremast to the main mast, fallen'}],
    wreckedMounts:[{id:'HT6',elev:[-8,31],bend:7},{id:'HT7',elev:[52,-3],bend:9,cant:{axis:[0,0,1],deg:4,sink:.06}},
      // Bruno, re-read 24 Oct 2026: Webb draws its two barrels far apart, ~55 and ~35 deg in the port profile (the
      // higher one is the second gun). Corrected for the 40 deg training that is ~48 and ~28 deg - beyond the +30 deg
      // travel and the top of the gun-port slot for the higher one. A barrel cannot stand above the slot without
      // going through the roof, so the higher gun is at the slot's top (32 deg in the gunhouse) and the other is set
      // as far below it as Webb draws the gap (~16 deg lower): the two read as one cocked up, one down, without
      // either passing through armour. The lower gun's angle is thereby a reconstruction, not Webb's 28 deg.
      // Bruno lifted ~0.5 m and its back raised ~4 deg (Webb's profile). Its guns cannot stand higher in the
      // gunhouse than the top of the gun-port slot, +30 deg: the wrecked gun is run up against that stop (the
      // 55 deg read off the drawing would put a 15 m barrel through the 13 cm roof - checked in side close-ups,
      // the barrel leaves the slot from 33 deg). The other at the 24 deg measured, +4 for the cant. Trained 40 deg
      // to port of the bow: the tilt is about the horizontal axis across its guns, up x (sin 40, 0, cos 40).
      {id:'MT2',elev:[16,32],bend:0,cant:{axis:[.766,0,-.643],deg:4,sink:-.5}}],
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
    // The main turrets as Webb draws them at the time of sinking (outboard profile from port and plan, NavWeaps
    // INRO pic. 6; bow to the left in both), turret by turret:
    // - Bruno: blackened over the face and down the barbette, the back gone (a British witness saw the back of B
    //   turret blow out: Spink lot 22001000285; USNI 1991: a shell tore armour off the top of the barbette), one
    //   gun cocked up far beyond its travel - only a hit that wrecked its cradle and elevating gear could leave it
    //   there. Burning inside. The gunhouse is drawn lifted a little off its barbette, its back higher than its
    //   face: shifted on its roller path by the blast that blew the back out (wreckedMounts below).
    // - Anton: the guns depressed; the right side wall of the gunhouse, toward its back, holed and blackened (the
    //   dark patch on the plan, the dark end on the profile); the roof clean.
    // - Caesar: the face and the front of the roof wrecked and blackened; the guns at their limit.
    // - Dora: the rear blackened and holed, the roof clean; the right gun burst (battle-fittings.js).
    // The size of each hit is read from a 1:800 drawing: a reconstruction, not a survey of the turrets.
    craters:[{mount:'MT2',along:-13,up:2.6,R:1.4,core:.4,burning:1,label:'Bruno rear wall'},
      {mount:'MT2',along:12,up:.9,face:true,R:1.25,core:.3,burning:.6,label:'Bruno face (Webb)'},
      // USNI Proceedings 1991: a shell struck near the top of Bruno's barbette and tore away armour.
      {from:[0,8.6,48],dir:[0,0,1],far:16,R:1.5,core:.3,burning:0,label:'Bruno barbette top (USNI 1991)'},
      // 09:02 shells "struck the forecastle, foremast and disabled the foretop rangefinder" (KBismarck)
      {from:[0,31.2,70],dir:[0,0,-1],far:46,R:1.1,core:.3,burning:0,label:'foretop rangefinder hood, 09:02 (KBismarck)'},
      {from:[22,30.6,24],dir:[-1,0,0],far:24,R:.9,core:.3,burning:0,label:'foretop rangefinder hood, port side'},
      {mount:'MT1',along:-3.5,up:1.8,across:-12,side:true,R:1.4,core:.3,burning:0,label:'Anton right side wall (Webb)'},
      {mount:'MT3',along:12,up:.9,face:true,R:1.2,core:.3,burning:.5,label:'Caesar face (Webb)'},
      {mount:'MT3',along:3,up:9,top:true,R:1.3,core:.3,burning:.5,label:'Caesar roof front (Webb)'},
      {mount:'MT4',along:-13,up:2.2,R:1.3,core:.35,burning:.5,label:'Dora rear (Webb)'}],
    // Splinters of 16-in, 14-in and 8-in shells riddled thin superstructure plating, the funnel and the boats.
    splinters:[{c:[0,18,5],r:[15,12,44],s:1},{c:[0,22,8],r:[6,7,6],s:1},{c:[0,7,0],r:[19,3,95],s:.35},{c:[0,14,5],r:[12,3,20],s:1}],
    // Some 300-400 hits: the superstructure from the bridge to the after control position was holed all over
    // (Rodney and King George V closed to 3-4 km); the holes in each zone are scattered, not individually known.
    // Holes do not close on the seabed: the starboard face of the superstructure, whole on the wreck (Schmid's 2003
    // reconstruction from the 2001-2002 surveys; the survey footage), was whole at 10:36. The scatter stays on the
    // port side (KBismarck: King George V "always kept herself on Bismarck's portside"); the starboard holes once put there by
    // symmetry (lower bridge, hangar, funnel base) are gone, the belt penetrations' inferred places moved to port.
    holeZones:[
      // Garzke and Dulin (wreck survey): the gunfire was concentrated on the forward superstructure and the
      // conning tower; the lower bridge deck was hit by two 14-inch shells; the admiral's bridge above had only
      // very minor damage. The scatter is held below it.
      {c:[0,16,30],r:[0,4.5,10],side:1,n:14,size:[.35,1.15],burning:.2},{c:[0,22,26],r:[0,1.5,6],side:1,n:3,size:[.25,.5]},
      {c:[0,21,7],r:[0,6,5],side:1,n:9,size:[.3,.9]},
      {c:[0,13,2],r:[0,2.5,20],side:1,n:12,size:[.4,1.2],burning:.15},
      {c:[0,16,-27],r:[0,6,11],side:1,n:12,size:[.35,1.05],burning:.2},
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
      {c:[0,29,7.5],r:[4,3,5],shift:[.9,-.9,-.5]},
      {c:[7,10.3,12],r:[5,2,6],shift:[.3,-.8,0]},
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
      // Webb's "Open bridge - battle damage 27 May 1941": a large ragged hole low in the forward face below the open
      // bridge. Read from the drawing (seen from ahead on the port bow): 58% of the face's width from its starboard
      // corner, 63% of its height down from the bridge deck, ~23% wide and ~26% high - so just to port of the
      // centre line, ~11.4 m up, some 4 x 1.8 m (re-read 24 Oct 2026; it had been put at the starboard edge, at the
      // deck's edge, where the face stayed whole). A ragged hole there shows on the wreck footage too.
      {face:1,x:1.5,y:11.4,r:[2.1,1.0],kind:'structure',depth:2.6,label:'lower bridge front (Webb)',burning:.4},
      // "several 14-inch shells from King George V punched a large hole in the port conning tower armor"
      {side:1,y:13.5,z:46,r:[1.1,1.5],kind:'armor',label:'port conning tower armour breach'},
      {side:1,y:16,z:28,r:[1.1,1.5],label:'below port bridge wing'},
      {side:1,y:25,z:8,r:[1.2,1.6],label:'funnel shell damage'},
      {side:1,y:9.8,z:12,r:[2.8,5.5],kind:'structure',depth:5,label:'forward port hangar',burning:1},
      // The side armour, as seen on the wreck: pierced only four times - two holes in the 320 mm main belt and two
      // in the 145 mm upper belt above it (the 2001-2002 surveys, in "The Battleship Bismarck", Draminski 2018).
      // Which shells and the exact places are not known; these places are inferred.
      {side:1,y:6,z:38,r:[.45,.8],kind:'armor',label:'upper belt (145 mm) penetration 1 of 2'},
      {side:1,y:7,z:-40,r:[.45,.7],kind:'armor',label:'upper belt (145 mm) penetration 2 of 2'},
      {side:1,y:1.8,z:14,r:[.5,.75],kind:'armor',label:'main belt (320 mm) penetration 1 of 2'},
      {side:1,y:1.4,z:-22,r:[.5,.75],kind:'armor',label:'main belt (320 mm) penetration 2 of 2'},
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
    // Elevations measured on the profile and corrected for each turret's training (a gun trained 40 deg off the
    // bow shows steeper in profile than it is): Bruno's wrecked gun drawn far above the rest (~55 deg), but no
    // gun can leave its slot: it stands at the +30 stop (wreckedMounts), the other ~24; Caesar at its +30 limit;
    // Dora ~28 and, the burst right gun (the first, on the port side facing aft), ~22. Travel -5.5..+30 deg.
    main:[[-132,[-5,-5.5]],[-40,[12,32]],[-43,[30,30]],[170,[22,28]]],
    mainPoseSource:{url:'https://www.navweaps.com/index_inro/no21993-pic6.jpg',author:'Thomas G. Webb',bearingToleranceDeg:5,elevation:'Bruno: damaged gun drawn beyond the +30 deg limit (~55 deg after correcting for training), shown at the +30 stop of its gun-port slot; Caesar at maximum elevation; Dora ~28/22'},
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
      dead:[{c:[0,20,30],r:[10,8,12],n:6,officers:.25},{c:[0,14,0],r:[12,4,22],n:12},{c:[0,12.5,-12],r:[12,2.5,12],n:6},
        {c:[0,9,72],r:[11,2.5,30],n:14},{c:[0,15,-28],r:[9,6,9],n:6},
        // (by 10:36 the quarterdeck is under the sea's crests, env.js: the dead there have been washed off; those
        // killed round the after superstructure still lie where the deck is clear of the water)
        {c:[-5,8,-48],r:[8,2.5,14],n:10}],
      nearHits:.35,
      wounded:[{c:[0,12,0],r:[12,6,30],n:18},{c:[-7,8,-40],r:[6,2.5,12],n:7}],
      // The last aboard at 10:36, where the deck is still clear of the sea (env.js: down by the stern ~3 degrees,
      // 20 degrees to port, the port deck edge under from the stern to the forecastle): along the high starboard
      // rail, where Müllenheim-Rechberg went over; on the forecastle, the highest deck left; round the after
      // superstructure; a few at the edge of the water on the port side, about to let go (yaw pi/2: facing +x,
      // port). Holding on at the rails and fittings, calling to the men in the water, standing before jumping.
      // Several hundred were still on the upper deck when she went over and many of them were seen on her bottom
      // (Dorsetshire's officers; the survivors' accounts): a crowd, not a few figures. The numbers per place are
      // an estimate of what the open decks above the sea could hold at the rail and round the turrets.
      living:[{c:[-13,8,5],r:[3.5,2.5,40],n:70,face:-Math.PI/2,acts:{cling:.4,wave:.15,stand:.45}},
        {c:[-1,9,98],r:[8,2.5,18],n:45,face:Math.PI/2,acts:{cling:.35,wave:.15,stand:.5}},
        {c:[-6,8,-36],r:[6,2.5,12],n:22,face:-Math.PI/2,acts:{cling:.45,wave:.15,stand:.4}},
        {c:[3,8,40],r:[4,2,20],n:16,face:Math.PI/2,acts:{cling:.4,wave:.2,stand:.4}},
        // on the high side of the superstructure decks, holding on until she is past the vertical
        {c:[-8,13,-4],r:[5,3,20],n:14,face:-Math.PI/2,acts:{cling:.6,wave:.15,stand:.25}}],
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
  // Shinano, 29 November 1944, about 10:50 (combinedfleet TROM, Tully; Wikipedia after Enright & Ryan): four of
  // Archerfish's torpedoes in the starboard side aft of the island at 03:09-03:20, run shallow and bursting at the
  // joint of the belt and the bulge, ~4.3 m down. The forward-most "right about frame 104" (No.2 damage control
  // station, the air compressor room, the AA magazines beside it); one into No.3 boiler room; one where the
  // starboard outboard shaft leaves the hull (the outboard engine room); one aft into the refrigerated stores.
  // Their places along the hull apart from the first are illustrative. No bomb, no shell, no fire on deck: a column
  // of smoke from the No.2 lift well, its platform down (Kuboki's drawing from Yukikaze, TROM note 2). The model's
  // lifts are at deck level: the well is not cut, the smoke rises where it was.
  shinanoLast: {
    vessel:'shinano',seed:29111944,
    motion:{massRatio:1.25,rollStiffnessRatio:.35,heaveDamping:.45,pitchDamping:.4,rollDamping:.3,quadraticRoll:2},
    fires:[{id:'no2-lift-smoke',position:[0,12.8,-88],width:7,height:3,intensity:.15,smokeRate:5}],
    fireZones:[],craterZones:[],strafe:[],craters:[],woodDeckBelow:0,deckWreck:[],hanging:[],holeZones:[],splinters:[],
    debrisZones:[],debris:[],char:[],
    holes:[
      {side:-1,y:-4.3,z:4,r:[2.6,5.2],kind:'torpedo',depth:2.5,label:'frame 104: No.2 damage control station, air compressor room, AA magazines'},
      {side:-1,y:-4.3,z:-18,r:[2.6,5.2],kind:'torpedo',depth:2.5,label:'No.3 boiler room'},
      {side:-1,y:-4.3,z:-48,r:[2.6,5.2],kind:'torpedo',depth:2.5,label:'starboard outboard shaft, outboard engine room'},
      {side:-1,y:-4.3,z:-82,r:[2.6,5.2],kind:'torpedo',depth:2.5,label:'refrigerated stores'},
    ],
    // 2,515 aboard (2,175 crew, 300 yard workers, 40 civilians); 1,080 saved, 1,435 lost (Wikipedia; TROM). At 10:18
    // the crew were released to save themselves; from 10:25 Yukikaze lay alongside taking men off (TROM). No enemy
    // fire: nobody lies dead on the open decks; those killed by the hits died below. On a deck canted ~40 deg
    // nobody stands: the last aboard hold on along the high port side of the flight deck and its galleries, crowd
    // aft where Yukikaze lies, climb up the slope; hundreds are already in the water, most off the low starboard
    // side where they slid and jumped, others round the destroyer. The numbers are illustrative.
    casualties:{
      posts:{},
      dead:[],
      wounded:[{c:[14,14.2,-40],r:[6,1,50],n:6}],
      living:[{c:[16,14.2,-10],r:[5,1.2,70],n:55,face:Math.PI/2,acts:{cling:.6,climb:.3,wave:.1,stand:0}},
        {c:[16,14.2,-95],r:[5,1.2,18],n:30,face:Math.PI/2,acts:{cling:.5,climb:.2,wave:.3,stand:0}},
        {c:[6,14.2,40],r:[8,1.2,50],n:25,face:Math.PI/2,acts:{cling:.5,climb:.5,wave:0,stand:0}}],
      leaving:0,helpers:.3,
      swimmers:{n:380,dead:.08,port:.3,starboard:.5,range:[3,320],reserve:300},
    },
  },
  taihoLast: {
    vessel:'taiho',seed:19061944,
    motion:{massRatio:1.15,rollStiffnessRatio:.7,heaveDamping:.4,pitchDamping:.35,rollDamping:.25,quadraticRoll:2},
    fires:[
      {id:'no1-elevator',position:[0,12.6,52],width:10,height:15,intensity:1,smokeRate:8},
      {id:'island-front',position:[-10,13,38],width:6,height:11,intensity:1,smokeRate:6},
      {id:'forward-deck',position:[2,13.5,85],width:8,height:12,intensity:.95,smokeRate:6},
      {id:'bow-deck',position:[0,13,108],width:5,height:8,intensity:.8,smokeRate:4},
      // the fire ran from the island forward without a break, and out of the blown-out hangar sides: the smoke of
      // the whole burning length rolls together into one mass, not separate columns
      {id:'deck-68',position:[3,13,68],width:11,height:14,intensity:1,smokeRate:8},
      {id:'deck-96',position:[-2,13.2,96],width:9,height:11,intensity:.9,smokeRate:6},
      {id:'hangar-port-62',position:[15.5,8,62],width:7,height:8,intensity:.9,smokeRate:6},
      {id:'hangar-stbd-66',position:[-16.5,8,66],width:6,height:7,intensity:.85,smokeRate:5},
      // the second explosion at 16:28 (sinking.js) sets the hangar abreast the island ablaze through the torn deck
      // and the blown-out port side (after: seconds into the sinking)
      {id:'blast-1628-deck',position:[3,12.6,18],width:14,height:18,intensity:1,smokeRate:10,after:180},
      {id:'blast-1628-side',position:[15.8,7.5,16],width:9,height:10,intensity:1,smokeRate:7,after:180},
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
    // The two hangars behind the torn sides and deck (ship-interior.js), from the description of her structure
    // (armouredcarriers.com, after Lengerer and Ahlberg): enclosed, about 150 m long, the upper 18 m wide, the
    // lower 17 m, about 5 m clear; the flight deck 12.5 m above the waterline on 70 cm box beams; fire curtains,
    // upper five sections, lower four; foam pipes along the walls; blast-relief slits in the sides; the forward
    // lift (13.6 m) jammed part way down, partly collapsed, a Zero on it. Here the lower hangar's clear height is
    // a little under 5 m to keep its floor above the waterline. The hangars run from the after lift to the bow
    // compartments (the forward end beyond the forward lift is an assumption). 14:32 "blew out the light hangar
    // walls" forward on both sides; 16:28 (as placed in sinking.js) to port abreast the island: walls left out
    // there. Both hangars "charred ruins" after 14:32. The wrecks' places are illustrative.
    interior:{name:'hangars',aircraftModel:'a6m5',z:[-97,96],flightDeckUnder:11.8,beamDepth:.7,beamSpacing:2.4,upperFloor:6.1,deckThickness:.15,
      lowerFloor:.6,upperHalfWidth:9,lowerHalfWidth:8.5,centreX:.5,shellHalfWidth:15,curtains:[5,4],envLight:.45,
      // (the walls blown out behind the 14:32 holes in the plating and over the lift; the length of wall that
      // went is not recorded)
      wallGaps:[{side:1,z:[46,96],y:[6,12]},{side:-1,z:[58,72],y:[6,12]},{side:1,z:[56,70],y:[0,6]},
        {side:1,z:[-1,37],y:[6,12]},{side:-1,z:[5,27],y:[6,12]},{side:1,z:[5,29],y:[0,6]}],
      char:[{c:[0,6,45],r:[17,9,70],s:.95},{c:[0,6,-40],r:[17,9,45],s:.45},{c:[5,8,18],r:[15,8,24],s:1}],
      lift:{x:0,width:13.6,z:[45.4,59],bottom:-3,platform:10.4,tilt:[.2,-.07]},
      // decks open: the lift well through all of them; the flight deck over the 16:28 blast (its rupture with the
      // petals bent back, sinking.js) and the deck between the hangars under it (the blast went off just above it)
      openings:[{rect:[-6.8,6.8,45.4,59],levels:['deck','mid','bottom']},{c:[3,18],r:[7.2,10.5],rough:.3,levels:['deck']},
        {c:[3,18],r:[5,7.5],rough:.35,levels:['mid']}],
      wrecks:[{at:[0,10.8,51],broken:true,yaw:.3},{at:[-3,6.1,32],folded:true},{at:[4,6.1,40],broken:true},{at:[-2,6.1,14],broken:true},
        {at:[3.5,6.1,-6],folded:true},{at:[-4,6.1,66],broken:true},{at:[-2,.6,36],broken:true},{at:[3,.6,20],folded:true}],
      debris:[{c:[2,30],r:[8,34],y:6.1,n:46},{c:[0,40],r:[7,26],y:.6,n:26}]},
    // the armoured flight deck heaved up over the explosion forward, as the staff officer on the bridge saw it
    // ("the flight deck heave up. The sides blew out", WarHistory; Pacific Wrecks: "buckling the armored flight
    // deck upward"), most over the forward elevator, where the deck is open into the elevator well. A tear of the
    // armour itself at 14:32 is not described; the second explosion of 16:28 "tore" the ship.
    folds:[{c:[0,12.5,66],r:[13,3,34],shift:[0,2.2,0]},{c:[0,12.5,52],r:[9,2.5,10],shift:[0,1.6,.3]}],
    holes:[
      {side:-1,y:-3.5,z:47,r:[2.6,5.2],kind:'torpedo',depth:2.5,label:'08:10 Albacore torpedo, starboard abreast No.1 elevator'},
      {side:1,y:8,z:62,r:[3.5,6.5],kind:'structure',depth:4,label:'14:32 port hangar side blown out',open:true,burning:1},
      {side:1,y:8.5,z:88,r:[3,5.5],kind:'structure',depth:4,label:'14:32 port hangar side blown out, forward',open:true,burning:.9},
      {side:-1,y:8,z:66,r:[3.5,6],kind:'structure',depth:4,label:'14:32 starboard hangar side blown out',open:true,burning:1},
      {side:-1,y:8.5,z:92,r:[2.8,5],kind:'structure',depth:4,label:'14:32 starboard hangar side, forward',open:true,burning:.8},
      {top:true,x:0,z:52,r:[3.5,5],kind:'bomb',label:'No.1 elevator well, open to the hangar',open:true,burning:1},
    ],
    // Her people at 16:25 (combinedfleet TROM after the Japanese records; Pacific Wrecks): abandoning ship since the
    // 14:32 explosion; "Isokaze came alongside the stern and evacuated many men by direct transfer" (15:30-16:20),
    // Wakatsuki, Hatsuzuki and Akizuki picked men up, Haguro's boats took part; over 1,000 saved. At a list of
    // ~8 deg men still stand. They crowd the open quarterdeck under the after end of the flight deck (6.6 m over
    // the water, z -127..-101; the zone's height keeps them off the boats' canopies), towards its starboard side where Isokaze lies; more wait on the after flight deck,
    // aft of and upwind from the fires; the burnt and injured of 14:32 laid out there, shipmates by some; a few
    // dead where the blast and the fire caught them by the island. Men in the water off the stern and the starboard
    // quarter, about the destroyers. Numbers and places illustrative.
    casualties:{
      posts:{},
      dead:[{c:[-2,14.2,22],r:[10,1,12],n:6}],
      wounded:[{c:[0,14.2,-58],r:[11,1,26],n:24}],
      living:[{c:[-5,6,-114],r:[8.5,1.3,12],n:60,face:-Math.PI/2,acts:{cling:0,climb:0,wave:.25,stand:.75}},
        {c:[-6,14.2,-84],r:[8,1.2,18],n:45,face:-Math.PI/2,acts:{cling:0,climb:0,wave:.2,stand:.8}},
        {c:[3,14.2,-30],r:[10,1.2,16],n:25,face:Math.PI,acts:{cling:0,climb:0,wave:.1,stand:.9}}],
      leaving:0,helpers:.2,
      // settled 2.6 m and down by the stern, the quarterdeck stands ~3.3 m over the water at her starboard quarter:
      // in the low sea of that afternoon (USS Cavalla: "fairly calm") crests of ~1 m wash only below 1.5 m
      awash:1.5,
      swimmers:{n:170,dead:.04,port:.15,starboard:.5,range:[3,220],reserve:120},
    },
  },
  // Akagi at 05:00, 5 June 1942, Midway time (ship coordinates: +X port, +Z bow, Y up from the waterline; flight
  // deck 17.6 m at the stern rising to 20.0 m from z 40; island to port at z 3-12; lifts at z ~46, -16..-3.5 and
  // ~-74). combinedfleet TROM: at 10:26 "One direct hit is scored amidships in the vicinity of the island, starting a
  // fire in both hangar levels"; the bomb "slices through the net-guards of the fantail and explodes under the port
  // quarter" (rudder jammed at 20 deg); a "near-miss port-side amidships-forward". Shattered Sword (Parshall & Tully)
  // puts the hit at the aft edge of the amidships lift, bursting in the upper hangar among the armed B5Ns; the plan
  // by Kolyadko (2020, the user's reference), measured on the model, agrees: Best's hit at z ~-18 on the profile
  // (-22 on the plan view), Kroeger's near miss off the port side at z ~+20, forward of the island, Weber's off the
  // port quarter at z ~-114.
  // 11:20 "Fire is pouring out of the amidships elevator and surrounding the bridge"; 11:40 "Fire spreads forward on
  // flight deck"; 15:00 a large explosion "blows open the fire-protection bulkheads forward", fires "as low as the
  // Middle Deck"; she "burns through the evening and next night". Nobody aboard: the last men left by 21:30. What
  // eighteen hours of fire left of the wooden flight deck, the lift and the aircraft is not described: reconstructed.
  akagiLast: {
    vessel:'akagi',seed:5061942,
    motion:{massRatio:1.2,rollStiffnessRatio:.6,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2},
    // still burning, lower than the day before: fire in the hangars forward, out of the lift well and the hole aft of
    // it; the smoke of the whole length one mass, drifting off to port before the breeze
    fires:[
      {id:'amidships-lift',position:[0,19,-10],width:8,height:7,intensity:.55,smokeRate:9},
      {id:'forward-deck',position:[0,20,28],width:7,height:5,intensity:.45,smokeRate:7},
      {id:'forward-lift',position:[0,20,46],width:6,height:5,intensity:.4,smokeRate:6},
    ],
    // (the fire low by now: a few flames out of the broken deck forward, much smoke)
    fireZones:[
      {c:[0,21,20],r:[10,3,36],n:3,width:[1.2,2.4],intensity:[.3,.5]},
    ],
    // (one bomb hit her: no spread of craters over the deck)
    craterZones:[],
    // (the wooden flight deck - planking on steel - up to 20.04 m: its burnt and blown-out planks are shaded)
    strafe:[],craters:[],woodDeckBelow:20.3,splinters:[],debris:[],
    // The amidships lift's platform thrown up out of its well by the burst under its after edge, standing on its
    // forward edge, the after end up. Not described for Akagi; inferred from Hiryū, hit the same way that day and
    // photographed from Hōshō's aircraft at sunrise on 5 June: "part of the forward elevator is standing upright
    // just in front of the island, where it had been thrown by an explosion in the hangar" (NH 73064). And at
    // 11:20 "Fire is pouring out of the amidships elevator" (TROM): the well was open. The angle is illustrative.
    // A platform blown up by a 1,000 lb bomb bursting under its after edge does not stay a flat slab: domed by the
    // burst, buckled where it bent up, its after part ripped away round the burst, the torn lips curled up and its
    // free edges ragged (crumplePlate; the shape illustrative, the hole where Best's bomb burst).
    hanging:[{cut:true,box:[[-6.25,19.2,-16.05],[5.45,20.3,-3.45]],hinge:[-.4,19.65,-3.45],axis:[1,0,0],angle:42,drop:[0,-.8,0],soot:.8,
      crumple:{blast:[.8,-17.2],hole:4.6,dome:1.5,bend:1.3,seed:26},
      label:'amidships lift platform, thrown up and torn'}],
    // the wooden flight deck burnt through and broken over the burning hangars, from the lift forward
    deckWreck:[{c:[0,-12],r:[12,16],s:.85,char:.95},{c:[0,30],r:[12,34],s:.7,char:.9},{c:[0,-32],r:[11,10],s:.75,char:.95}],
    // the near miss to port forward of the island: splinter holes in the side; and where the fire vented out of the
    // hangars forward (Japanese hangar sides were light plating with openings: where, not recorded)
    holeZones:[
      {c:[0,9,20],r:[0,4,11],side:1,n:9,size:[.2,.55],burning:0,label:'near miss to port, splinters'},
      // Weber's bomb, through the fantail's net guards, burst under the port quarter
      {c:[0,6,-112],r:[0,2.5,8],side:1,n:4,size:[.15,.4],burning:0,label:'bomb under the port quarter, splinters'},
      {c:[0,15,40],r:[0,2.5,26],n:5,size:[.6,1.3],burning:.3,label:'hangar side burnt through'},
    ],
    debrisZones:[{c:[0,20.5,-12],r:[11,2,18],n:22},{c:[0,20.5,30],r:[11,2,30],n:18}],
    char:[
      {c:[0,19,-10],r:[16,7,24],s:.97},{c:[0,20,32],r:[16,6,40],s:.9},{c:[14.5,24,7],r:[5,8,8],s:.9},
      {c:[15,14,30],r:[3,6,40],s:.75},{c:[-15,14,30],r:[3,6,40],s:.75},{c:[0,19,-50],r:[14,5,14],s:.55},
      {c:[7,19.5,-26],r:[6,3,6],s:.95},{c:[-7,19.4,-31],r:[6,3,6],s:.95},
    ],
    // The flight deck over the forward hangar, burning since 11:40 and blasted at 15:00 ("blows open the fire-
    // protection bulkheads forward"), collapsed into it - as Hiryū's over her forward hangar ("collapsed flight deck
    // over the forward hangar", NH 73065); and sagging by the lift.
    folds:[{c:[0,20,26],r:[12.5,3.5,24],shift:[0,-2.6,0]},{c:[0,19.6,-22],r:[9,2.5,8],shift:[0,-.7,0]}],
    // the amidships lift: open - at 11:20 "Fire is pouring out of the amidships elevator" (TROM). Whether its platform
    // was down at the hangar for the strike being readied or thrown in by the burst at its aft edge is not recorded:
    // here it lies tilted in the upper hangar. (The plate's outline from the model: x -6.2..5.4, z -16..-3.5; the
    // plate is part of the deck's mesh, so the well is a rupture cut through it.)
    holes:[
      {top:true,x:1,z:-19,r:[3,3.4],kind:'bomb',label:'10:26 Best, 1,000 lb: aft edge of the amidships lift',open:true,burning:.4},
    ],
    // The hangars behind the deck (ship-interior.js): Akagi had three hangar decks forward and two aft; two are
    // drawn. Heights from the model's freeboard and the published hangar heights (~4.5-5 m clear), approximate; the
    // flight deck slopes, so the ceiling is set under its lowest point aft. Every aircraft's place illustrative:
    // B5N2 torpedo bombers being rearmed in the upper hangar (where the bomb burst), D3A1s below, burnt Zeros on
    // the deck aft where the CAP was being recovered; after eighteen hours of fire the airframes sagged.
    interior:{name:'hangars',z:[-72,72],flightDeckUnder:18.3,beamDepth:.6,beamSpacing:2.4,upperFloor:12.8,deckThickness:.15,
      lowerFloor:7.6,upperHalfWidth:11,lowerHalfWidth:10.5,centreX:0,shellHalfWidth:15,curtains:[4,3],envLight:.4,seed:5061942,
      wallGaps:[{side:1,z:[18,64],y:[12,18]},{side:-1,z:[18,64],y:[12,18]}],
      char:[{c:[0,13,0],r:[17,9,80],s:1},{c:[0,8,-50],r:[17,6,30],s:.6}],
      lift:{x:-.4,width:11.6,z:[-16,-3.5],bottom:7.6,platform:null,tilt:[0,0]},
      // (the hangar's deckhead left out under the collapsed deck forward: the deck lies down in the hangar there)
      openings:[{rect:[-6.2,5.4,-16,-3.5],levels:['deck','mid']},{c:[1,-19],r:[3.2,3.6],rough:.3,levels:['deck']},
        {c:[0,26],r:[12.5,20],rough:.25,levels:['deck']},
        {c:[0,-19],r:[2.4,2.8],rough:.35,levels:['mid']}],
      wrecks:[
        {at:[1,12.8,-30],model:'b5n2',yaw:Math.PI+.1,broken:true,melt:.8},{at:[-1.5,12.8,-43],model:'b5n2',yaw:Math.PI-.15,melt:.7},
        {at:[0,12.8,4],model:'b5n2',yaw:.12,broken:true,melt:.8},{at:[1.5,12.8,17],model:'b5n2',yaw:-.1,melt:.75},
        {at:[-1,12.8,30],model:'b5n2',yaw:.2,broken:true,melt:.85},
        {at:[0,7.6,-30],model:'d3a1',yaw:Math.PI,melt:.6},{at:[1,7.6,-45],model:'d3a1',yaw:Math.PI+.2,broken:true,melt:.6},
        {at:[-.5,7.6,12],model:'d3a1',yaw:.1,melt:.7},
        // two of the CAP Zeros on the deck abaft the hole, burnt where they stood when the fire came up out of it
        {at:[7,19.42,-26],model:'a6m2',yaw:.15,broken:true,melt:.8},{at:[-7,19.35,-31],model:'a6m2',yaw:-.25,broken:true,melt:.75},
      ],
      debris:[{c:[0,-15],r:[9,30],y:12.8,n:40},{c:[0,20],r:[9,30],y:12.8,n:30},{c:[0,-20],r:[8,30],y:7.6,n:20}]},
    // nobody aboard: the last left her before midnight (TROM); her 263 dead lie below
    casualties:{posts:{},dead:[],wounded:[],living:[],leaving:0,helpers:0,nearHits:0,swimmers:{n:0,dead:0,port:0,starboard:0,range:[3,10],reserve:0}},
  },
  // Kaga at 19:20, 4 June 1942, Midway time (flight deck level at 20.3 m; island to starboard at z 36-45, the
  // forward lift abreast it at z 32.7-43.3; the aft lift about z -80; the hinomaru z 80-99). TROM: at 10:22 "struck
  // by a minimum of one 1,000-pound (450-kg) and three 500-pound (230-kg) bombs", "inducing explosions among armed
  // and fueled torpedo planes on the hangar decks", "One of the bombs destroyed the bridge", killing Captain Okada
  // and most there; the fires "soon out of control"; dead in the water at 13:00; at 14:10 Nautilus's torpedo "hits
  // the starboard quarter, but fails to explode". The hits' places after the plan by Kolyadko (2020; the user's
  // reference): five, four of 500 lb from VS-6 and one of 1,000 lb from VB-6, measured off it on the model -
  //   #1 Gallaher, aft, a little to starboard, just forward of the after lift (he hit the plane standing there and
  //      its fuel); #5 Goldsmith (1,000 lb) amidships aft, to port; #4 Dickinson on the deck at the island's front,
  //      the starboard edge (the refuelling cart: the bridge destroyed); #3 Dexter forward of it, to starboard;
  //   #2 Kleiss forward on the centre line at the edge of the red circle ("went four decks below before exploding").
  // Each is a hole into the hangar. Where the hangar sides gave to the explosions is not recorded: reconstructed.
  kagaLast: {
    vessel:'kaga',seed:4061942,
    motion:{massRatio:1.2,rollStiffnessRatio:.6,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2},
    // nine hours on, the fires still out of control: flames out of the bomb holes, out of the blown hangar sides;
    // the fiercest forward, where three bombs and the fuel of the cart went in; red in the dusk
    fires:[
      {id:'hit-2-forward',position:[1,20.5,75],width:9,height:11,intensity:1,smokeRate:9},
      {id:'hit-3-island',position:[-10,20.5,57],width:9,height:11,intensity:1,smokeRate:9},
      {id:'hit-4-bridge',position:[-12,21,47],width:6,height:8,intensity:.9,smokeRate:6},
      {id:'hit-5-amidships',position:[8,20.5,-19],width:9,height:10,intensity:.95,smokeRate:8},
      {id:'hit-1-aft',position:[-7,20.5,-69],width:8,height:10,intensity:.9,smokeRate:8},
    ],
    // (lower flames between, through the burnt-through planking: the fire is in the hangars under the deck)
    fireZones:[
      {c:[0,21.5,0],r:[11,2,75],n:5,width:[1.2,2.6],intensity:[.45,.8]},
      {c:[-15,26,40],r:[3,4,5],n:2,width:[1,2],intensity:[.5,.8]},
    ],
    // (five bombs, each a hole below: only the blast-scorched front of the island besides)
    craterZones:[
      {c:[-17,25,44],r:[3,4,3],n:4,dir:'any',size:[.5,1.1],core:[.2,.35],burning:.3,minY:20},
    ],
    // (the wooden flight deck at 20.32 m: its burnt and blown-out planks are shaded)
    strafe:[],craters:[],woodDeckBelow:20.6,splinters:[],debris:[],
    // The forward lift's platform, beside the island, thrown up by the bursts in the hangar forward of it (#4 and #3
    // a few metres ahead of its forward edge) and left standing near upright on its after edge. Inferred from Hiryū
    // (NH 73064: her forward lift "standing upright just in front of the island, where it had been thrown by an
    // explosion in the hangar"); for Kaga no account or photograph says so. The angle is illustrative.
    hanging:[{cut:true,box:[[-6.55,19.9,32.65],[4.45,20.7,43.35]],hinge:[-1.05,20.32,32.65],axis:[1,0,0],angle:-72,drop:[0,-.4,-.5],soot:.7,
      label:'forward lift platform, thrown up'}],
    deckWreck:[{c:[0,62],r:[13,20],s:.9,char:.95},{c:[4,-19],r:[12,14],s:.85,char:.95},{c:[-4,-69],r:[12,14],s:.85,char:.95},
      {c:[0,20],r:[12,14],s:.6,char:.85},{c:[0,-45],r:[12,12],s:.6,char:.85}],
    // the hangar sides blown out by the explosions of the armed aircraft (where: reconstruction)
    holeZones:[{c:[0,16,0],r:[0,2.5,60],n:8,size:[.7,1.5],burning:.7,label:'hangar side burnt through'}],
    debrisZones:[{c:[0,21,62],r:[11,2,16],n:20},{c:[3,21,-19],r:[10,2,10],n:14},{c:[-3,21,-69],r:[10,2,10],n:14}],
    char:[
      {c:[0,20,0],r:[17,7,85],s:.95},{c:[-17,25,41],r:[5,8,8],s:1},
      {c:[15,15,0],r:[3,6,70],s:.8},{c:[-15,15,0],r:[3,6,70],s:.8},
    ],
    // The flight deck over the forward hangar, where three bombs burst, collapsed into it (as Hiryū's: "collapsed
    // flight deck over the forward hangar", NH 73065); sagging amidships; the bridge front stove in by the blast
    folds:[{c:[0,20.3,62],r:[12.5,3.5,17],shift:[0,-3,0]},{c:[0,20.3,-19],r:[11,3,14],shift:[0,-.9,0]},
      {c:[-17,25,45],r:[3,3,2.5],shift:[0,-.3,-.8]}],
    holes:[
      {top:true,x:1,z:75,r:[2.4,2.8],kind:'bomb',label:'10:22 #2 Kleiss, 500 lb: forward, at the edge of the red circle',open:true,burning:1},
      {top:true,x:-10.5,z:57,r:[2.4,2.8],kind:'bomb',label:'10:22 #3 Dexter, 500 lb: forward of the island, starboard',open:true,burning:1},
      {top:true,x:-12.5,z:47.5,r:[2.2,2.6],kind:'bomb',label:'10:22 #4 Dickinson, 500 lb: by the island, the refuelling cart',open:true,burning:.8},
      {top:true,x:8,z:-19,r:[3,3.4],kind:'bomb',label:'10:22 #5 Goldsmith, 1,000 lb: amidships aft, port',open:true,burning:1},
      {top:true,x:-7,z:-69,r:[2.4,2.8],kind:'bomb',label:'10:22 #1 Gallaher, 500 lb: forward of the after lift',open:true,burning:.9},
      {face:1,x:-17.5,y:25.6,r:[1.5,.9],kind:'structure',depth:1.6,label:'bridge windows blown in',open:true,burning:.3},
      {side:-1,y:16.5,z:56,r:[3,5],kind:'structure',depth:4,label:'starboard hangar side blown out, forward',open:true,burning:1},
      {side:1,y:16.5,z:-20,r:[3,5.5],kind:'structure',depth:4,label:'port hangar side blown out, amidships',open:true,burning:1},
      {side:-1,y:16.5,z:-66,r:[3,5],kind:'structure',depth:4,label:'starboard hangar side blown out, aft',open:true,burning:.9},
      {side:1,y:11,z:68,r:[2.6,4],kind:'structure',depth:4,label:'port lower hangar side blown out, forward',open:true,burning:.8},
    ],
    interior:{name:'hangars',z:[-88,86],flightDeckUnder:19.6,beamDepth:.6,beamSpacing:2.4,upperFloor:13.8,deckThickness:.15,
      lowerFloor:8.4,upperHalfWidth:11,lowerHalfWidth:10.5,centreX:0,shellHalfWidth:16,curtains:[4,3],envLight:.4,seed:4061942,
      wallGaps:[{side:-1,z:[48,64],y:[13.8,20]},{side:1,z:[-28,-12],y:[13.8,20]},{side:-1,z:[-74,-58],y:[13.8,20]},{side:1,z:[62,74],y:[8.4,13.8]}],
      char:[{c:[0,13,0],r:[17,9,100],s:1}],
      // the forward lift's well, its platform thrown out of it
      lift:{x:-1.05,width:10.9,z:[32.7,43.3],bottom:8.4,platform:null,tilt:[0,0]},
      // the decks holed under each bomb; Kleiss's went "four decks below": the deck between the hangars too; the
      // hangar's deckhead left out under the collapsed deck forward
      openings:[{rect:[-6.5,4.4,32.7,43.3],levels:['deck','mid']},{c:[0,62],r:[12.5,14],rough:.25,levels:['deck']},{c:[1,75],r:[2.6,3],rough:.3,levels:['deck']},{c:[1,75],r:[2,2.4],rough:.35,levels:['mid']},
        {c:[-10.5,57],r:[2.6,3],rough:.3,levels:['deck']},{c:[-12.5,47.5],r:[2.4,2.8],rough:.3,levels:['deck']},
        {c:[8,-19],r:[3.2,3.6],rough:.3,levels:['deck']},{c:[8,-19],r:[2.4,2.8],rough:.35,levels:['mid']},
        {c:[-7,-69],r:[2.6,3],rough:.3,levels:['deck']}],
      wrecks:[
        {at:[0,13.8,-48],model:'b5n2',yaw:Math.PI+.12,broken:true,melt:.75},{at:[1.5,13.8,-30],model:'b5n2',yaw:Math.PI-.1,melt:.7},
        {at:[-1,13.8,8],model:'b5n2',yaw:.15,broken:true,melt:.8},{at:[1,13.8,21],model:'b5n2',yaw:-.1,melt:.75},
        {at:[0,13.8,60],model:'b5n2',yaw:.05,broken:true,melt:.8},
        {at:[0,8.4,-20],model:'d3a1',yaw:Math.PI,melt:.6},{at:[-1,8.4,-2],model:'d3a1',yaw:Math.PI+.25,broken:true,melt:.65},
        {at:[.5,8.4,20],model:'d3a1',yaw:.1,melt:.6},
        // the Zero Gallaher's bomb struck, standing on the deck aft (his account), and one amidships (the plan)
        {at:[-9,20.32,-64],model:'a6m2',yaw:.2,broken:true,melt:.85},{at:[3,20.32,-30],model:'a6m2',yaw:-.15,broken:true,melt:.75},
      ],
      debris:[{c:[0,0],r:[9,60],y:13.8,n:60},{c:[0,-10],r:[8,40],y:8.4,n:30}]},
    // all her people off by 17:15, aboard Hagikaze and Maikaze (TROM); her 814 dead lie where they fell, below and
    // in the burnt hangars - none drawn on the open deck after nine hours of fire
    casualties:{posts:{},dead:[],wounded:[],living:[],leaving:0,helpers:0,nearHits:0,swimmers:{n:0,dead:0,port:0,starboard:0,range:[3,10],reserve:0}},
  },
  // HYPOTHESES (env.js): the two unbuilt designs, each at its own end. No record exists; the places of the hits are
  // fitted to each model (deck ~7.9 m and beam +-20 m on A-150, ~8.2 m and +-25.8 m on H-44).
  // A-150, 8 April 1945, a night battle with TF 54: 14 and 16-inch AP from 18-20 km, falling at 20-30 deg, do not get
  // through the 46 cm belt; a few strike the deck and the turret roofs and stop in the 20+ cm of armour, the rest
  // wreck what stands above it - the tower, the funnel, the 20.3 cm and 10 cm turrets, the AA - and 5-inch shells
  // from the cruisers and destroyers pepper it; nine Mk 15 torpedoes (seven to starboard). Which hits where: invented.
  // Roma at 16:04, 9 September 1943 (UTC+2): the two Fritz X hits and the fires forward. Frames 100-108 (the first,
  // burst under the keel) and 123-136 (the second, forward; No.2 turret blown over the side) are Wikipedia's (after
  // Bagnasco & de Toro); on this model they are placed amidships and by No.2 turret - the frame spacing is not
  // known here. Which side, the extent of each opening and of the wrecked tower: INFERRED.
  romaLast: {
    vessel:'roma',seed:9091943,
    motion:{massRatio:1.2,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    fires:[
      {id:'no2-magazine',position:[-2,14,28],width:12,height:20,intensity:1,smokeRate:10},
      {id:'forward-tower',position:[-2,22,14],width:8,height:14,intensity:1,smokeRate:8},
      {id:'stbd-side-forward',position:[-15,7,30],width:6,height:9,intensity:.95,smokeRate:5},
      {id:'forecastle',position:[0,11,44],width:6,height:8,intensity:.8,smokeRate:4},
      {id:'first-hit-amidships',position:[-9,13,-24],width:5,height:7,intensity:.8,smokeRate:4},
    ],
    fireZones:[
      {c:[-2,14,28],r:[10,6,14],n:8,width:[1.2,3.5],intensity:[.6,1]},
      {c:[-2,22,12],r:[6,8,8],n:4,width:[1,2.5],intensity:[.5,.9]},
    ],
    craterZones:[
      {c:[-3,15,24],r:[12,8,20],n:14,dir:'any',size:[.4,1],core:[.25,.5],burning:.3,minY:9},
    ],
    strafe:[],
    craters:[],
    rigging:{share:.3,nearHit:.6},
    woodDeckBelow:13,
    deckWreck:[{c:[-2,30],r:[11,14],s:.9,char:.95},{c:[-8,-24],r:[4,5],s:.5,char:.6}],
    hanging:[],
    holeZones:[{c:[-8,8,28],r:[0,5,10],n:8,size:[.5,1.4],burning:.4}],
    splinters:[{c:[-2,18,24],r:[14,10,20],s:1}],
    debrisZones:[{c:[-2,12,30],r:[12,3,18],n:24}],
    debris:[[-6,40],[4,36],[-10,20],[2,22]],
    char:[
      {c:[-2,14,28],r:[14,10,16],s:.98},{c:[-2,24,12],r:[8,14,10],s:.9},{c:[-15,6,30],r:[4,8,14],s:.9},
      {c:[-8,13,-24],r:[5,4,5],s:.7},
    ],
    // No.2 turret (1,600 t) thrown overboard by its magazine: its gunhouse, guns and barrels gone
    missingParts:[{pattern:'#(?:main_caliber_turret|main_caliber_gun|gun_barrel|gun_mask)_',box:[[-4.5,12.5,18],[4.5,22,42]],label:'No.2 turret, blown overboard'}],
    // the forward tower above its lower levels wrecked by the blast (INFERRED extent)
    missingRegions:[{box:[[-9,27,4],[9,48,21]],label:'forward tower above ~27 m, wrecked by the magazine explosion (extent inferred)'}],
    holes:[
      // 15:46: through the deck amidships, starboard, and out under the keel
      {top:true,x:-8.5,z:-24,r:[1.2,1.6],kind:'armor',depth:3,label:'Fritz X 1, ~15:52: through the deck amidships (frames 100-108; side inferred)'},
      {side:-1,y:-8,z:-24,r:[3,5],kind:'torpedo',depth:3,label:'Fritz X 1: burst under the keel (where the side opened: inferred)'},
      // 15:52: forward by No.2 turret, starboard; the magazine blast opened the side and the deck
      {top:true,x:-5,z:30,r:[4,6],kind:'structure',depth:4,burning:1,label:'Fritz X 2, ~16:02: forward (frames 123-136; side inferred)'},
      {side:-1,y:4,z:28,r:[4,7],kind:'structure',depth:4,burning:1,label:'the blast forward: side opened (inferred)'},
    ],
    main:[[0,[0]],[0,[0]],[180,[0]]],
    gunElevation:{secondary:[4,25],aa:[40,80]},
    engagement:{low:{side:-1,share:.2,elevation:[25,45]},dive:{share:.6,elevation:[55,82],along:.3},
      strafe:{elevation:[30,60]},stowed:{z:[-45,-15],share:.2},spread:{radius:9,bearing:16,elevation:12}},
    lightAA:{elevation:[40,80],wrecked:.4},
    casualties:null,
  },
  // Zara at 02:27, 29 March 1941: the 15-inch broadsides of Warspite and Valiant at 3-4 km (~22:30), hours of fire. The
  // number and the places of the hits are not recorded; the hits below are spread over the side the battleships
  // fired at, its side (starboard) INFERRED, each place illustrative.
  zaraLast: {
    vessel:'zara',seed:29031941,
    motion:{massRatio:1.15,rollStiffnessRatio:.6,heaveDamping:.4,pitchDamping:.35,rollDamping:.25,quadraticRoll:2},
    // (hours after the gunfire the fires have burnt down to the glow of a gutted ship: the accounts saw her burning
    // from miles off, not a blaze from end to end)
    fires:[
      {id:'amidships',position:[-2,12,-2],width:6,height:8,intensity:.55,smokeRate:6},
      {id:'bridge',position:[0,18,18],width:4,height:6,intensity:.5,smokeRate:4},
      {id:'stbd-side',position:[-9,6,8],width:3,height:4,intensity:.45,smokeRate:3},
      {id:'aft',position:[-2,9,-28],width:3,height:5,intensity:.45,smokeRate:3},
    ],
    fireZones:[{c:[-2,11,0],r:[8,5,30],n:6,width:[.6,1.6],intensity:[.3,.6]}],
    craterZones:[{c:[-6,10,0],r:[6,6,40],n:12,dir:'any',size:[.5,1.2],core:[.3,.6],burning:.3,minY:3}],
    strafe:[],
    craters:[],
    rigging:{share:.35,nearHit:.6},
    woodDeckBelow:9,
    deckWreck:[{c:[-2,0],r:[8,26],s:.8,char:.95},{c:[0,18],r:[6,6],s:.6,char:.8}],
    hanging:[],
    holeZones:[{c:[-10,5,0],r:[0,4,36],n:12,size:[.6,1.6],burning:.4}],
    splinters:[{c:[-2,12,0],r:[10,8,40],s:1}],
    debrisZones:[{c:[-2,8,0],r:[8,3,30],n:20}],
    debris:[[-4,10],[2,-14],[-6,24],[4,-30]],
    char:[{c:[-2,11,0],r:[11,9,36],s:.97},{c:[0,18,18],r:[6,9,8],s:.9},{c:[-10,5,0],r:[2,6,36],s:.9}],
    holes:[
      ...[[5,30],[6,10],[4,-6],[5,-26],[3,40]].map(([y,z],i)=>({side:-1,y,z,r:[1.6,2.4],kind:'armor',depth:2.4,burning:i%2?.6:1,label:'15-inch shell '+(i+1)+' (~22:30; place illustrative)'})),
      ...[[0,18],[-3,4],[2,-14]].map(([x,z],i)=>({top:true,x,z,r:[1.6,2.2],kind:'armor',depth:2.2,burning:1,label:'15-inch shell on the upper works '+(i+1)+' (place illustrative)'})),
    ],
    main:[[0,[0]],[0,[0]],[180,[0]],[180,[0]]],
    gunElevation:{secondary:[0,20],aa:[0,40]},
    lightAA:{elevation:[0,40],wrecked:.6},
    casualties:null,
  },
  // Pola at 03:59, 29 March 1941: the aerial torpedo of the evening amidships (side and place INFERRED from her loss of
  // power), no gunfire damage - the battleships did not fire on her. The fires come with the magazine explosion.
  polaLast: {
    vessel:'pola',seed:2903041,
    motion:{massRatio:1.25,rollStiffnessRatio:.5,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2},
    fires:[
      {id:'magazine-fwd',position:[0,9,32],width:10,height:14,intensity:1,smokeRate:8,after:62},
      {id:'forecastle',position:[-3,7,40],width:6,height:8,intensity:.9,smokeRate:4,after:64},
    ],
    fireZones:[],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:9,
    deckWreck:[],
    hanging:[],
    holeZones:[],
    splinters:[],
    debrisZones:[],
    debris:[],
    char:[{c:[-10,-2,-4],r:[2,4,8],s:.6}],
    holes:[
      {side:-1,y:-3,z:-4,r:[2.4,4.6],kind:'torpedo',depth:2.4,label:'aerial torpedo, 28 March evening, amidships (side and place inferred)'},
    ],
    main:[[0,[0]],[0,[0]],[180,[0]],[180,[0]]],
    gunElevation:{secondary:[0,8],aa:[0,30]},
    lightAA:{elevation:[0,30],wrecked:.1},
    casualties:null,
  },
  // Admiral Graf Spee at 20:52, 17 December 1939: the damage of the River Plate (13 December) - about 20 hits of 8- and
  // 6-inch shells - patched over in Montevideo; the fires after the scuttling charges. Which hits are drawn and where:
  // illustrative (the forward hole and the hit amidships that wrecked the fuel-cleaning plant are the ones the accounts
  // name; their sides INFERRED).
  grafspeeLast: {
    vessel:'grafspee',seed:17121939,
    motion:{massRatio:1.1,rollStiffnessRatio:.7,heaveDamping:.4,pitchDamping:.35,rollDamping:.25,quadraticRoll:2},
    fires:[
      {id:'aft-magazine',position:[0,10,-40],width:10,height:16,intensity:1,smokeRate:9,after:180},
      {id:'fwd-magazine',position:[0,10,44],width:9,height:14,intensity:1,smokeRate:8,after:183},
      {id:'amidships',position:[0,14,-6],width:8,height:14,intensity:1,smokeRate:8,after:189},
      {id:'tower',position:[0,20,20],width:6,height:10,intensity:.9,smokeRate:5,after:200},
    ],
    // (no fire zones: they burn from the start, and she was not burning before 20:55)
    fireZones:[],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:10,
    deckWreck:[],
    hanging:[],
    holeZones:[],
    splinters:[{c:[0,13,10],r:[8,8,30],s:.5}],
    debrisZones:[],
    debris:[],
    char:[{c:[1,3,62],r:[2,3,3],s:.4}],
    holes:[
      {side:1,y:2.5,z:62,r:[1.2,2],kind:'armor',depth:2,label:'Exeter 8-inch, 13 December: forward, at the waterline (side inferred)'},
      {top:true,x:-3,z:-8,r:[1,1.4],kind:'armor',depth:2,label:'8-inch, 13 December: amidships, the fuel-cleaning plant (place inferred)'},
      ...[[2,-30],[-4,14],[3,30]].map(([x,z],i)=>({top:true,x,z,r:[.6,.9],kind:'armor',depth:1.2,label:'6-inch, 13 December '+(i+1)+' (place illustrative)'})),
    ],
    main:[[0,[0]],[180,[0]]],
    gunElevation:{secondary:[0,5],aa:[0,10]},
    lightAA:{elevation:[0,10],wrecked:0},
    casualties:null,
  },
  shokakuLast: {
    vessel:'shokaku',seed:19061945,

    motion:{massRatio:1.15,rollStiffnessRatio:.7,heaveDamping:.4,pitchDamping:.35,rollDamping:.25,quadraticRoll:2},
    // fire in the hangars from the torpedoed side forward; the flight deck above it scorched; after 12:10 the blast
    fires:[
      {id:'hangar-fwd',position:[-8,10,40],width:10,height:12,intensity:1,smokeRate:8},
      {id:'hangar-stbd',position:[-13,8,20],width:7,height:9,intensity:.95,smokeRate:6},
      {id:'deck-fwd',position:[0,15,55],width:7,height:9,intensity:.8,smokeRate:5},
      {id:'blast-1210',position:[0,14,30],width:16,height:22,intensity:1,smokeRate:10,after:300},
    ],
    fireZones:[{c:[-6,10,35],r:[8,3,22],n:6,width:[1,3],intensity:[.5,.9]}],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:0,
    deckWreck:[{c:[-2,40],r:[10,20],s:.5,char:.8}],
    hanging:[],
    holeZones:[{c:[-13,8,35],r:[0,3,16],n:6,size:[.5,1.2],burning:.4}],
    splinters:[],
    debrisZones:[],
    debris:[],
    char:[{c:[-8,10,38],r:[12,6,24],s:.9},{c:[-13,7,20],r:[3,6,14],s:.8}],
    holes:[
      ...[[36,-5],[18,-5.5],[-2,-5]].map(([z,y],i)=>({side:-1,y,z,r:[2.6,5],kind:'torpedo',depth:2.6,label:'Cavalla torpedo '+(i+1)+', 11:22 (side as usually told; places illustrative)'})),
    ],
    main:[[-100,[6]],[100,[6]],[-100,[6]],[100,[6]],[-100,[6]],[-100,[6]],[100,[6]],[100,[6]]],
    gunElevation:{secondary:[0,15],aa:[0,30]},
    lightAA:{elevation:[0,30],wrecked:.1},
    casualties:null,
  },
  hiryuLast: {
    vessel:'hiryu',seed:5061942,

    motion:{massRatio:1.2,rollStiffnessRatio:.6,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2},
    // burnt out forward; the last fires smouldering in the hangars (Hosho's photographs: smoke, no flames visible)
    fires:[
      {id:'hangar-fwd',position:[0,8,55],width:6,height:7,intensity:.55,smokeRate:5},
      {id:'lift-well-fwd',position:[0,12,62],width:5,height:6,intensity:.5,smokeRate:4},
    ],
    fireZones:[],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:0,
    // the forward flight deck burnt and fallen in over the hangars; the four bombs (Wikipedia: three on the forward
    // flight deck, one on the forward lift)
    deckWreck:[{c:[0,62],r:[11,30],s:.95,char:1},{c:[0,30],r:[9,12],s:.5,char:.8}],
    hanging:[],
    holeZones:[{c:[0,7,55],r:[0,3,26],n:10,size:[.6,1.4],burning:.2}],
    splinters:[],
    debrisZones:[{c:[0,13,60],r:[10,2,24],n:20}],
    debris:[],
    char:[{c:[0,10,58],r:[13,8,34],s:.98},{c:[0,10,25],r:[11,6,14],s:.8}],
    holes:[
      ...[[-3,82],[2,70],[-2,52]].map(([x,z],i)=>({top:true,x,z,r:[3,4.5],kind:'bomb',depth:3,label:'1,000 lb bomb '+(i+1)+', 4 June (forward flight deck; places illustrative)'})),
      {top:true,x:0,z:62,r:[4,6],kind:'bomb',depth:3,label:'1,000 lb bomb on the forward lift, 4 June'},
      {side:-1,y:-4,z:84,r:[2.4,4.6],kind:'torpedo',depth:2.4,label:'Makigumo torpedo, 05:10 (near the bow; side inferred)'},
    ],
    main:[[-90,[0]],[90,[0]],[-90,[0]],[90,[0]],[90,[0]],[-90,[0]]],
    gunElevation:{secondary:[0,10],aa:[0,20]},
    lightAA:{elevation:[0,20],wrecked:.4},
    casualties:null,
  },
  fusoLast: {
    vessel:'fuso',seed:25101944,

    motion:{massRatio:1.2,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    // fuel oil burning on the water by the torn side and on the low starboard deck (the survivors: she "caught fire when
    // her fuel bunkers spilled open")
    fires:[
      {id:'oil-stbd-amidships',position:[-17,1,0],width:12,height:9,intensity:1,smokeRate:8},
      {id:'oil-stbd-aft',position:[-16,1,-20],width:9,height:7,intensity:.9,smokeRate:6},
      {id:'deck-stbd',position:[-13,7,-4],width:6,height:7,intensity:.8,smokeRate:4},
    ],
    fireZones:[],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:8,
    deckWreck:[],
    hanging:[],
    holeZones:[],
    splinters:[],
    debrisZones:[],
    debris:[],
    char:[{c:[-15,4,-6],r:[3,7,24],s:.8}],
    holes:[
      {side:-1,y:-5,z:2,r:[2.8,5.4],kind:'torpedo',depth:2.8,label:'destroyer torpedo, 03:09, amidships starboard'},
      {side:-1,y:-5.5,z:-14,r:[2.6,5],kind:'torpedo',depth:2.6,label:'a second torpedo (one or two hit: Wikipedia)'},
    ],
    main:[[0,[2]],[0,[2]],[0,[2]],[180,[2]],[180,[2]],[180,[2]]],
    gunElevation:{secondary:[0,10],aa:[0,30]},
    lightAA:{elevation:[0,30],wrecked:.1},
    casualties:null,
  },
  kongoLast: {
    vessel:'kongo',seed:21111944,

    motion:{massRatio:1.2,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    fires:[{id:'magazine-fwd',position:[0,12,52],width:12,height:20,intensity:1,smokeRate:10,after:360}],
    fireZones:[],
    craterZones:[],
    strafe:[],
    craters:[],
    woodDeckBelow:8,
    deckWreck:[],
    hanging:[],
    holeZones:[],
    splinters:[],
    debrisZones:[],
    debris:[],
    char:[],
    holes:[
      {side:1,y:-5,z:6,r:[2.8,5.4],kind:'torpedo',depth:2.8,label:'Sealion torpedo 1, ~02:46, port (boiler rooms; place illustrative)'},
      {side:1,y:-5,z:-12,r:[2.8,5.4],kind:'torpedo',depth:2.8,label:'Sealion torpedo 2, ~02:46, port (place illustrative)'},
    ],
    main:[[0,[0]],[0,[0]],[180,[0]],[180,[0]]],
    gunElevation:{secondary:[0,5],aa:[0,20]},
    lightAA:{elevation:[0,20],wrecked:0},
    casualties:null,
  },
  shimakazeLast: {
    vessel:'shimakaze',seed:11111944,

    motion:{massRatio:1.1,rollStiffnessRatio:.7,heaveDamping:.35,pitchDamping:.3,rollDamping:.22,quadraticRoll:2},
    fires:[
      {id:'amidships',position:[0,7,2],width:6,height:8,intensity:1,smokeRate:6},
      {id:'bridge',position:[0,11,22],width:4,height:6,intensity:.85,smokeRate:4},
      {id:'aft',position:[0,6,-20],width:4,height:5,intensity:.8,smokeRate:3},
    ],
    fireZones:[{c:[0,7,0],r:[4,3,20],n:5,width:[.6,1.6],intensity:[.5,.9]}],
    // strafing and the splinters of near misses all over her upper works and sides
    craterZones:[{c:[0,8,0],r:[6,5,50],n:24,dir:'any',size:[.2,.45],core:[.12,.25],burning:.15,minY:3}],
    strafe:[[3,-40,2,30],[-3,-10,2,30],[2,20,2,25],[-2,40,2,-20]],
    craters:[],
    rigging:{share:.3,nearHit:.6},
    woodDeckBelow:6,
    deckWreck:[{c:[0,2],r:[5,14],s:.6,char:.8}],
    hanging:[],
    holeZones:[{c:[0,3,0],r:[0,2,40],n:20,size:[.25,.7],burning:.2}],
    splinters:[{c:[0,6,0],r:[6,6,55],s:1}],
    debrisZones:[{c:[0,6,0],r:[5,2,30],n:14}],
    debris:[],
    char:[{c:[0,7,2],r:[6,6,16],s:.9},{c:[0,11,22],r:[4,6,6],s:.8},{c:[0,6,-20],r:[4,4,8],s:.7}],
    holes:[],
    main:[[30,[40]],[150,[35]],[160,[40]]],
    gunElevation:{secondary:[20,70],aa:[30,85]},
    engagement:{low:{side:1,share:.3,elevation:[10,30]},dive:{share:.5,elevation:[50,80],along:.4},
      strafe:{elevation:[15,40]},stowed:{z:[-30,-10],share:.2},spread:{radius:6,bearing:16,elevation:12}},
    lightAA:{elevation:[30,85],wrecked:.4},
    casualties:null,
  },
  akizuki44Last: {
    vessel:'akizuki44',seed:25101945,

    motion:{massRatio:1.1,rollStiffnessRatio:.7,heaveDamping:.35,pitchDamping:.3,rollDamping:.22,quadraticRoll:2},
    fires:[{id:'blast',position:[0,6,6],width:8,height:14,intensity:1,smokeRate:8,after:60}],
    fireZones:[],
    craterZones:[{c:[0,8,0],r:[5,4,50],n:10,dir:'any',size:[.2,.4],core:[.12,.22],burning:.1,minY:3}],
    strafe:[[3,-30,2,30],[-2,20,2,-20]],
    craters:[],
    woodDeckBelow:6,
    deckWreck:[],
    hanging:[],
    holeZones:[],
    splinters:[{c:[0,6,0],r:[5,5,50],s:.6}],
    debrisZones:[],
    debris:[],
    char:[],
    holes:[{side:1,y:-2.5,z:6,r:[2.2,4.2],kind:'torpedo',depth:2.2,label:'torpedo (aircraft or Halibut), side and place inferred'}],
    main:[[60,[60]],[90,[70]],[110,[65]],[150,[55]]],
    gunElevation:{secondary:[40,85],aa:[45,85]},
    engagement:{low:{side:1,share:.3,elevation:[8,25]},dive:{share:.5,elevation:[55,85],along:.4},
      strafe:{elevation:[15,40]},stowed:{z:[-30,-10],share:.1},spread:{radius:6,bearing:16,elevation:12}},
    lightAA:{elevation:[35,85],wrecked:.1},
    casualties:null,
  },
  satsumaLast: {
    vessel:'satsuma',seed:8041945,
    motion:{massRatio:1.22,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    fires:[
      {id:'funnel',position:[0,16,-12],width:6,height:8,intensity:.95,smokeRate:5},
      {id:'tower',position:[0,22,14],width:5,height:7,intensity:.85,smokeRate:4},
      {id:'stbd-secondary',position:[-12,11,-30],width:4,height:5,intensity:.8,smokeRate:2.5,smoke:'white'},
      {id:'stbd-amidships',position:[-14,10,2],width:4,height:5,intensity:.75,smokeRate:2,smoke:'white'},
      {id:'aft-superstructure',position:[0,14,-42],width:4,height:6,intensity:.7,smokeRate:2.5},
    ],
    fireZones:[
      {c:[-4,13,-10],r:[12,5,18],n:6,width:[.8,2.2],intensity:[.45,.9]},
      {c:[0,18,14],r:[6,6,6],n:3,width:[.8,1.6],intensity:[.4,.75]},
      {c:[-8,11,-34],r:[8,4,10],n:3,width:[.8,1.6],intensity:[.4,.75],smoke:'white'},
    ],
    // 5-inch and splinter damage all over the upper works and the decks
    craterZones:[
      {c:[0,14,-6],r:[16,8,34],n:16,dir:'any',size:[.35,.75],core:[.25,.45],burning:.2,minY:8},
      {c:[0,10,60],r:[14,3,40],n:6,dir:'top',size:[.4,1],core:[.2,.35],burning:.1,minY:6},
      {c:[0,10,-80],r:[14,3,30],n:5,dir:'top',size:[.4,1],core:[.2,.35],burning:.1,minY:6},
    ],
    strafe:[],
    craters:[],
    rigging:{share:.25,nearHit:.55},
    woodDeckBelow:10,
    deckWreck:[
      {c:[-6,-10],r:[12,16],s:.55,char:.7},{c:[0,14],r:[8,8],s:.5,char:.75},{c:[-8,-34],r:[8,10],s:.45,char:.6},
      {c:[4,60],r:[10,12],s:.3,char:.3},{c:[0,-80],r:[10,10],s:.3,char:.3},
    ],
    hanging:[],
    holeZones:[
      {c:[0,20,14],r:[0,9,7],n:9,size:[.3,1],burning:.2},
      {c:[0,15,-12],r:[0,6,10],n:7,size:[.3,.9],burning:.2},
      {c:[0,13,-40],r:[0,5,8],n:5,size:[.3,.8]},
    ],
    splinters:[{c:[0,14,-6],r:[18,8,34],s:1},{c:[0,22,14],r:[8,12,8],s:.9},{c:[0,12,-40],r:[12,6,10],s:.8}],
    debrisZones:[{c:[0,9,-15],r:[14,4,24],n:22},{c:[0,9,50],r:[12,3,20],n:8}],
    char:[
      {c:[0,16,-12],r:[14,11,16],s:.95},{c:[0,22,14],r:[10,14,10],s:.85},{c:[-12,11,-30],r:[9,7,12],s:.8},
      {c:[-18,-2,10],r:[5,7,80],s:.6},
    ],
    folds:[{c:[0,20,14],r:[6,8,6],shift:[-.6,-1.2,.3]},{c:[-10,11,-30],r:[6,4,8],shift:[-.6,-.7,.3]}],
    holes:[
      // nine Mk 15 torpedoes: seven to starboard, two to port
      ...[112,86,48,10,-28,-66,-104].map((z,i)=>({side:-1,y:-3.6-((i*5)%3)*.5,z,r:[2.5,5],kind:'torpedo',depth:2.5,label:'torpedo '+(i+1)+', starboard'})),
      ...[70,-50].map((z,i)=>({side:1,y:-4,z,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'torpedo '+(i+8)+', port'})),
      // heavy shells into the upper works: the tower, the funnel, the starboard 20.3 cm turret's position, aft
      {side:-1,y:20,z:16,r:[1.6,2.6],kind:'structure',depth:3,label:'16-inch, tower',burning:1},
      {side:-1,y:15,z:-12,r:[2,3.2],kind:'structure',depth:3,label:'14-inch, funnel base',burning:1},
      {side:-1,y:12,z:-32,r:[1.6,2.6],kind:'structure',depth:2.8,label:'14-inch, starboard secondary turret'},
      {side:1,y:14,z:-42,r:[1.4,2.4],kind:'structure',depth:2.6,label:'14-inch, after superstructure'},
      // (the belt hits that did not get through leave no hole: none drawn)
      // plunging hits on the deck and the turret roofs, stopped by the armour; and the superstructure deck
      ...[[4,78],[-6,58],[2,38],[-8,-58],[6,-76],[-3,-96],[8,-4],[-10,20]]
        .map(([x,z],i)=>({top:true,x,z,r:[1.2+(i%3)*.3,1.9+(i%3)*.4],kind:'bomb',depth:1.6,label:'shell '+(i+1)+', from above',...(i%3===0?{burning:.5}:{})})),
    ],
    // the four twin 51 cm turrets on the battleships to starboard, at the low angle of a 20 km night action
    main:[[-38,[6,4]],[-44,[7,6]],[-128,[6,5]],[-136,[5,5]]],
    gunElevation:{secondary:[2,12],aa:[2,30]},
    engagement:{low:{side:-1,share:.6,elevation:[1,10]},dive:{share:.1,elevation:[20,40],along:.4},
      strafe:{elevation:[5,20]},stowed:{z:[-40,-20],share:.2},spread:{radius:9,bearing:16,elevation:8}},
    lightAA:{elevation:[2,30],wrecked:.4},
    debris:[[-8,-30],[-10,-8],[4,14],[-6,18],[0,-42],[6,-12]],
    casualties:null,
  },
  // H-44, 12 April 1945, the Gulf of Gdańsk: three submarine torpedoes aft (53-39, ~300 kg) and five aerial torpedoes
  // (45-36AN, ~200 kg) into the port side; two FAB-1000 skip-bombed into the hull above the belt; Il-2s with rockets
  // and PTAB over the AA positions and the superstructure. The 33 cm of deck keeps everything out of the vitals.
  hannoverLast: {
    vessel:'hannover',seed:12041945,
    motion:{massRatio:1.2,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    fires:[
      {id:'aa-port-amidships',position:[18,12,0],width:4,height:5,intensity:.85,smokeRate:2.5,smoke:'white'},
      {id:'aa-port-aft',position:[18,12,-42],width:3,height:5,intensity:.8,smokeRate:2,smoke:'white'},
      {id:'port-side-bomb',position:[24,6,36],width:4,height:6,intensity:.9,smokeRate:3},
      {id:'tower-base',position:[4,16,30],width:4,height:6,intensity:.7,smokeRate:3},
      {id:'aft-superstructure',position:[2,15,-48],width:4,height:6,intensity:.7,smokeRate:2.5},
    ],
    fireZones:[
      {c:[14,12,-10],r:[10,3,30],n:6,width:[.8,2],intensity:[.4,.85],smoke:'white'},
      {c:[4,16,30],r:[7,4,7],n:3,width:[.8,1.5],intensity:[.4,.7]},
    ],
    // rockets and PTAB: many small craters over the AA positions and the upper works, mostly to port
    craterZones:[
      {c:[10,13,-10],r:[16,5,40],n:18,dir:'any',size:[.3,.6],core:[.2,.35],burning:.2,minY:9},
      {c:[6,11,60],r:[14,3,30],n:6,dir:'top',size:[.3,.6],core:[.2,.3],burning:.1,minY:8},
    ],
    strafe:[[22,-60,8,30],[20,-30,4,30],[22,20,6,20],[18,60,4,-20],[10,-80,2,20]],
    craters:[],
    rigging:{share:.15,nearHit:.45},
    woodDeckBelow:12,
    deckWreck:[
      {c:[14,0],r:[9,26],s:.45,char:.6},{c:[12,-42],r:[8,10],s:.4,char:.6},{c:[4,30],r:[8,8],s:.35,char:.5},
    ],
    hanging:[],
    holeZones:[
      {c:[0,16,30],r:[0,6,6],n:4,size:[.25,.6]},
      {c:[0,14,-48],r:[0,5,8],n:4,size:[.25,.6]},
    ],
    splinters:[{c:[12,13,-10],r:[16,6,40],s:1},{c:[4,18,30],r:[8,10,8],s:.7}],
    debrisZones:[{c:[12,10,-10],r:[12,4,30],n:18}],
    char:[
      {c:[18,12,0],r:[10,7,26],s:.85},{c:[18,12,-42],r:[8,6,10],s:.75},{c:[24,6,36],r:[5,8,10],s:.8},
      {c:[26,-2,-60],r:[5,7,60],s:.6},
    ],
    folds:[{c:[22,6,36],r:[5,5,7],shift:[-.8,-.4,.2]}],
    holes:[
      // the submarine's three, aft (shafts, steering), and the five aerial torpedoes, all port
      ...[-150,-128,-104].map((z,i)=>({side:1,y:-6-(i%2)*.6,z,r:[2.6,5.2],kind:'torpedo',depth:2.6,label:'submarine torpedo '+(i+1)+', port'})),
      ...[96,58,18,-26,-62].map((z,i)=>({side:1,y:-3.2-((i*5)%3)*.4,z,r:[2.2,4.2],kind:'torpedo',depth:2.2,label:'aerial torpedo '+(i+1)+', port'})),
      // two FAB-1000 skip-bombed into the side above the belt
      {side:1,y:6,z:36,r:[2.2,3.6],kind:'structure',depth:3.2,label:'FAB-1000, skip-bombed, forward',burning:1},
      {side:1,y:5.5,z:-18,r:[2.2,3.6],kind:'structure',depth:3.2,label:'FAB-1000, skip-bombed, amidships',burning:1},
      // Il-2 bombs and rockets on the decks and upper works: small, mostly to port
      ...[[16,10],[14,-6],[18,-24],[12,-40],[20,-52],[8,22],[10,64],[-6,-30]]
        .map(([x,z],i)=>({top:true,x,z,r:[.8+(i%3)*.2,1.3+(i%3)*.3],kind:'bomb',depth:1.4,label:'Il-2 bomb '+(i+1),...(i%3===0?{burning:.5}:{})})),
    ],
    // the four twin turrets on the seaward side, where the aircraft came from: low, for the barrage
    main:[[70,[4,3]],[82,[6,5]],[108,[5,6]],[118,[3,3]]],
    gunElevation:{secondary:[4,25],aa:[10,70]},
    engagement:{low:{side:1,share:.6,elevation:[1,14]},dive:{share:.2,elevation:[30,60],along:.5},
      strafe:{elevation:[10,35]},stowed:{z:[-45,-15],share:.2},spread:{radius:9,bearing:16,elevation:12}},
    lightAA:{elevation:[8,60],wrecked:.3},
    debris:[[16,-10],[18,-30],[14,10],[20,-50]],
    casualties:null,
  },
  yamatoLast: {
    vessel:'yamato',seed:1945,
    motion:{massRatio:1.22,rollStiffnessRatio:.55,heaveDamping:.45,pitchDamping:.4,rollDamping:.28,quadraticRoll:2.5},
    evidence:'research/BATTLE_RECONSTRUCTION_RU.md#yamato',
    fires:[
      // Burning paint, bedding, wood and AA ammunition in the superstructure, and steam: the photographs taken
      // from the aircraft (NH 62580, NH 62581) show whitish smoke over her amidships and aft, no black plume.
      // No burning oil on deck is recorded.
      {id:'aft-secondary',position:[2,14,-48],width:6,height:9,intensity:1,smokeRate:5,smoke:'white'},
      {id:'aft-mast',position:[-3,12,-38],width:4,height:7,intensity:.85,smokeRate:3,smoke:'white'},
      {id:'aft-aa-port',position:[10,11,-45],width:3,height:5,intensity:.8,smokeRate:2,smoke:'white'},
      {id:'aft-aa-starboard',position:[-10,11,-44],width:3,height:4,intensity:.7,smokeRate:2,smoke:'white'},
      {id:'port-amidships',position:[11,12,-18],width:4,height:6,intensity:.85,smokeRate:2.5,smoke:'white'},
      {id:'amidships-upper',position:[6,16,-9],width:3,height:5,intensity:.8,smokeRate:2,smoke:'white'},
      {id:'fore-superstructure',position:[7,13,20],width:3,height:4,intensity:.65,smokeRate:2,smoke:'white'},
    ],
    // Appendix 102: 12:41 two bombs near the after mast (after fire control, No. 2 auxiliary gun, No. 13 radar);
    // fires aft persisted to the end; bombs and strafing wrecked the open AA positions amidships.
    fireZones:[
      {c:[0,14,-42],r:[10,6,10],n:6,width:[1,2.6],intensity:[.55,.95],smoke:'white'},
      {c:[3,12,-16],r:[11,4,14],n:6,width:[.8,2],intensity:[.45,.85],smoke:'white'},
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
      // The hits by Yamato's own action report (USSBS, Campaigns of the Pacific War, App. 102, pp. 335-336),
      // ten torpedoes, nine to port: 12:45 one port forward; 13:37 three and 13:44 two port amidships; 14:07 one
      // starboard amidships; 14:12 two port, amidships and aft; 14:17 one port amidships. Pacific Wrecks: seven to
      // nine of them "within about 150 ft of each other" on the port side amidships. (The survivors' interrogation,
      // IJO-32, gave 6-8 to port and 2-3 to starboard; the ship's report is taken.) Below the waterline to port at
      // the 20 deg list; the starboard one, abreast the machinery, is lifted clear of the sea and shows.
      {side:1,y:-3,z:60,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'12:45 torpedo, port forward'},
      {side:1,y:-2.5,z:24,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'13:37 torpedo, port amidships'},
      {side:1,y:-2,z:11,r:[2.5,5],kind:'torpedo',depth:2.5,label:'13:37 torpedo, port amidships'},
      {side:1,y:-3.5,z:-2,r:[2.5,5],kind:'torpedo',depth:2.5,label:'13:37 torpedo, port amidships'},
      {side:1,y:-4,z:17,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'13:44 torpedo, port amidships'},
      {side:1,y:-3,z:-14,r:[2.7,5.7],kind:'torpedo',depth:2.5,label:'13:44 torpedo, port machinery spaces'},
      {side:-1,y:-3,z:2,r:[2.3,4.8],kind:'torpedo',depth:2.5,label:'14:07 torpedo, starboard amidships'},
      {side:1,y:-2.2,z:-21,r:[2.5,5],kind:'torpedo',depth:2.5,label:'14:12 torpedo, port amidships'},
      {side:1,y:-2,z:-46,r:[2.4,4.8],kind:'torpedo',depth:2.5,label:'14:12 torpedo, port aft'},
      {side:1,y:-3,z:-30,r:[2.5,5],kind:'torpedo',depth:2.5,label:'14:17 torpedo, port amidships aft'},
      {side:1,y:13,z:-48,r:[2.4,4],kind:'structure',depth:3.5,label:'aft secondary battery destruction',burning:1},
      {side:-1,y:13,z:-48,r:[1.8,3],kind:'structure',depth:3,label:'aft superstructure damage'},
      {side:1,y:14,z:16,r:[1.4,2.2],kind:'structure',depth:2.8,label:'forward port deckhouse blast damage'},
      // Bombs. The ship's report: 12:41 two "near aft mast" (the after fire control room, the after 15.5 cm turret,
      // No.13 radar wrecked) and 14:02 three port amidships. IJO-32 places the first ones "immediately forward of
      // No.3 main turret"; combinedfleet (Hackett, Kingsepp) a Corsair's bomb on the port bow superstructure at
      // 13:22; Pacific Wrecks one on the port capstan and one through the forecastle to starboard of the breakwater.
      // Nine in all, against five in the ship's report and six to eight in later counts: each a separately
      // described place, not a claimed total.
      {top:true,x:10,z:-37,r:[1.6,2.3],kind:'bomb',depth:2.4,label:'12:41 bomb near the after mast'},
      {top:true,x:5,z:-48,r:[2.8,4.2],kind:'bomb',label:'12:41 bomb, after 15.5 cm turret and after fire control',burning:.8},
      {top:true,x:3,z:-57,r:[1.3,1.8],kind:'bomb',depth:2.3,label:'bomb forward of No. 3 turret (IJO-32)'},
      {top:true,x:8,z:24,r:[1.4,2],kind:'bomb',depth:2.2,label:'13:22 bomb, port bow superstructure'},
      {top:true,x:12,z:-10,r:[1.5,2.7],kind:'bomb',label:'14:02 bomb, port amidships',burning:.6},
      {top:true,x:13,z:4,r:[1.3,1.8],kind:'bomb',depth:2.3,label:'14:02 bomb, port AA platform'},
      {top:true,x:12,z:-24,r:[1.4,2.1],kind:'bomb',depth:2.5,label:'14:02 bomb, port amidships aft'},
      {top:true,x:9,z:70,r:[1.1,1.7],kind:'bomb',depth:2,label:'bomb on the port capstan'},
      {top:true,x:-5,z:80,r:[1.2,1.8],kind:'bomb',depth:2.2,label:'bomb through the forecastle, starboard'},
    ],
    // Where the three guns of each turret stopped: no photograph of 14:20 shows them. The forward turrets had fired
    // Type 3 shells at the attacking aircraft until power and hydraulics failed. Each 46 cm gun was in its own
    // sleeve and was loaded only at the fixed +3 deg loading angle (NavWeaps, 46 cm/45 Type 94): after every
    // salvo each gun ran down to +3, was rammed, and climbed back on its own. When the power went, the three
    // guns of a turret were caught at different points of that cycle - one at the loading angle, the others on
    // their way up or laid. The angles are illustrative, within the mounts' -5..+45 deg.
    main:[[-22,[3,28,18]],[8,[34,12,41]],[-145,[16,3,27]]],
    // the forward 15.5 cm turret last engaged to port, where most attacks came from; the after one was put
    // out of action at 12:41 near its rest bearing.
    secondaryBearings:{secondary1:-64,secondary2:171},
    gunElevation:{secondary:[4,22],aa:[18,82]},
    // The 12.7 cm and 25 mm mounts fired at aircraft until their crews were killed or the order to abandon ship
    // came; each is left on its last target (battle-arms.js lastEngagement). The last waves (13:37-14:17) put nine
    // of their ten torpedoes into the port side: the Avengers ran in low on the port beam and bow and pulled
    // away over the ship - the port mounts are left low to port, a few on the starboard side low across the bow
    // or quarter; Helldivers dove from above, most along her length (high elevations, bow or stern); Hellcats
    // and Corsairs strafed ahead of each attack (middle heights). The AA crews round the after mast were killed by
    // the 12:41 bombs: half those mounts stand as they were stowed. A fifth are wrecked. No two neighbours alike.
    // Shares and heights are a reconstruction from the attack pattern, not a record of any one mount.
    engagement:{low:{side:1,share:.42,elevation:[1,14]},dive:{share:.33,elevation:[48,86],along:.6},
      strafe:{elevation:[16,42]},stowed:{z:[-62,-30],share:.5},spread:{radius:9,bearing:16,elevation:12}},
    lightAA:{elevation:[12,78],wrecked:.2},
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
      // The open 25 mm and 12.7 cm positions held some 800 men (50 triple 25 mm mounts with about nine men each,
      // twelve 12.7 cm twins with about twelve, the directors and lookouts). Survivors describe the AA crews as
      // annihilated (Yoshida, "Requiem for Battleship Yamato"; NHHC H-Gram 044-3: "appalling casualties" among the
      // unprotected gun crews): the dead lie thickest on the port AA platforms amidships, round the after mast
      // and on the bridge levels. The visible open decks show about two hundred; the figure is an estimate.
      dead:[{c:[12,13,-12],r:[6,4,26],n:30},{c:[-12,13,-12],r:[6,4,25],n:16},{c:[0,13,-42],r:[13,6,13],n:30},
        {c:[9,10,15],r:[4,2,10],n:8},{c:[-9,10,15],r:[4,2,10],n:6},
        {c:[0,22,2],r:[8,10,15],n:10,officers:.2},{c:[0,9,-72],r:[10,3,14],n:7},{c:[0,10,72],r:[8,3,20],n:4}],
      nearHits:.4,
      wounded:[{c:[0,12,-15],r:[13,5,30],n:30},{c:[-6,10,30],r:[6,3,20],n:12},{c:[0,13,-40],r:[10,5,10],n:8}],
      // The living climb the canted deck to the high starboard side (yaw -pi/2: facing -x): hanging on to the
      // rails, mounts and fittings against the slope, scrambling up on hands and feet, waving and shouting;
      // not a crowd waiting in rows. Some kneel by the wounded; others are on their way from their posts.
      // (hundreds on deck at the order to abandon ship, crowding to the high side and later onto her bottom, by
      // the survivors' memoirs; the numbers per place are estimates of what the open decks held)
      living:[{c:[-13,9,10],r:[6,3,42],n:80,face:-Math.PI/2,acts:{cling:.45,climb:.2,wave:.15,stand:.2}},
        {c:[-4,10,75],r:[8,3,20],n:40,face:-Math.PI/2,acts:{cling:.25,climb:.4,wave:.15,stand:.2}},
        {c:[-5,11,-62],r:[9,3,22],n:30,face:-Math.PI/2,acts:{cling:.25,climb:.45,wave:.1,stand:.2}}],
      leaving:.5,toward:-Math.PI/2,leavingActs:{cling:.35,climb:.45,wave:.1,stand:.1},helpers:.4,
      // The order to abandon ship came at about 14:02 (too late, by most accounts): by 14:20 hundreds were in the
      // water off both sides; of 3,332 aboard 269-276 were saved. The number shown is illustrative.
      swimmers:{n:260,dead:.25,port:.45,starboard:.35,range:[3,160]},
    },
  },
};
