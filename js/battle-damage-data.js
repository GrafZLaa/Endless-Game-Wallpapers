// Reconstructed zones, not an exact hit count. Sources and uncertainty are in
// research/BATTLE_RECONSTRUCTION_RU.md. Positions within a documented zone are inferred.
export const FINAL_DAMAGE = {
  bismarckLast: {
    vessel:'bismarck',
    // Sensitivity model about the imposed flooded equilibrium, not recovered
    // compartment loading or a measured roll-decay trial.
    motion:{massRatio:1.18,rollStiffnessRatio:.65,heaveDamping:.6,pitchDamping:.58,rollDamping:.25,quadraticRoll:2.5},
    evidence:'research/BATTLE_RECONSTRUCTION_RU.md#bismarck',
    fires:[
      {id:'bruno-rear',position:[2,10,56],width:4,height:6,intensity:1,smokeRate:5},
      {id:'bridge-port',position:[5,16,28],width:3.5,height:5,intensity:.85,smokeRate:3},
      {id:'bridge-starboard',position:[-5,12,29],width:3,height:4,intensity:.7,smokeRate:2},
      {id:'bridge-upper',position:[2,23,25],width:2.5,height:3,intensity:.65,smokeRate:2},
      {id:'fore-hangar-port',position:[7,10,12],width:5,height:7,intensity:1,smokeRate:6},
      {id:'fore-hangar-starboard',position:[-7,10,12],width:4,height:6,intensity:.8,smokeRate:4},
      {id:'funnel-base',position:[2,14,6],width:4,height:8,intensity:1,smokeRate:6},
      {id:'aft-superstructure',position:[3,11,-27],width:5,height:8,intensity:1,smokeRate:6},
      {id:'aft-deckhouse-starboard',position:[-6,10,-21],width:3,height:5,intensity:.8,smokeRate:3},
      {id:'dora-forward-port',position:[4,8,-61],width:3.5,height:4,intensity:.65,smokeRate:3},
      {id:'after-deck',position:[-3,6,-82],width:2.8,height:3.7,intensity:.5,smokeRate:2},
    ],
    char:[
      {c:[0,22,28],r:[11,16,18],s:.9},{c:[0,22,7],r:[8,12,13],s:.85},
      {c:[7,11,2],r:[9,6,14],s:.95},{c:[-7,11,2],r:[8,6,12],s:.85},
      {c:[8,8,55],r:[11,5,20],s:.82},{c:[0,10,70],r:[11,6,13],s:.65},
      {c:[8,9,-68],r:[10,6,17],s:.75},{c:[0,11,-28],r:[12,6,15],s:.8},
      {c:[0,8,108],r:[13,4,17],s:.68},
      {c:[0,7,25],r:[17,9,35],s:.95},{c:[0,8,-30],r:[16,10,24],s:.95},
      {c:[0,12,58],r:[10,7,12],s:.95},{c:[0,7,-66],r:[10,6,14],s:.86},
    ],
    folds:[
      {c:[8,24,29],r:[5,5,9],shift:[1.1,-1.2,.5]},
      {c:[-7,23,28],r:[4,4,8],shift:[-.5,-.7,.3]},
      {c:[0,29,7.5],r:[4,3,5],shift:[.9,-.9,-.5]},
      {c:[7,10.3,12],r:[5,2,6],shift:[.3,-.8,0]},
      {c:[-7,10.3,12],r:[5,2,6],shift:[-.2,-.6,0]},
    ],
    holes:[
      {side:1,y:23,z:27,r:[3.1,4.6],kind:'structure',depth:3.5,label:'port bridge plating'},
      {side:-1,y:23,z:26,r:[1.7,2.8],kind:'structure',depth:3,label:'starboard bridge splinters'},
      {side:1,y:16,z:28,r:[1.1,1.5],label:'below port bridge wing'},
      {side:1,y:25,z:8,r:[1.2,1.6],label:'funnel shell damage'},
      {side:-1,y:20,z:8,r:[1.6,2.1],label:'funnel base damage'},
      {side:1,y:9.8,z:12,r:[2.8,5.5],kind:'structure',depth:5,label:'forward port hangar'},
      {side:-1,y:9.8,z:12,r:[2.8,5.5],kind:'structure',depth:4.5,label:'forward starboard hangar'},
      {side:1,y:6,z:38,r:[.45,.8],kind:'armor',label:'upper belt hit'},
      {side:-1,y:7,z:-40,r:[.45,.7],kind:'armor',label:'upper hull shell hit'},
      {top:true,x:9,z:5,r:[2.5,3.7],label:'port catapult deck rupture'},
      {top:true,x:-4,z:-84,r:[1.2,2.8],label:'after deck shell damage'},
      {top:true,x:6,z:61,r:[1.1,2.1],label:'fore deck shell damage'},
      {side:1,y:10,z:35,r:[.65,.9],kind:'armor',label:'conning position penetration'},
      {side:1,y:11.4,z:32,r:[.45,.7],kind:'armor',label:'conning position adjacent penetration'},
      {side:-1,y:6.3,z:78,r:[.65,1.1],kind:'armor',label:'fore upper hull damage'},
      {side:1,y:5,z:-90,r:[.7,1.6],label:'after upper hull damage'},
      {top:true,x:-4,z:104,r:[.5,1.5],label:'fore windlass deck penetration'},
      {top:true,x:4,z:55,r:[1.5,2.5],kind:'structure',depth:2.5,label:'bruno aft barbette deck rupture'},
    ],
    // Webb / Garzke-Dulin, overhead view at sinking (NavWeaps, section IX).
    // BOW IS AT THE LEFT of that drawing; lower edge is PORT, not starboard.
    // Read from barrel directions, rounded to degrees (drawing tolerance ~5°):
    // Anton aft-port, Bruno forward-port, Caesar forward-port, Dora aft-starboard.
    main:[[-132,[-5,-5.5]],[-32,[30,16]],[-43,[24,28]],[170,[18,8]]],
    mainPoseSource:{url:'https://www.navweaps.com/index_inro/no21993-pic6.jpg',author:'Thomas G. Webb',bearingToleranceDeg:5,elevation:'profile approximation within intact mounting limits'},
    // The six 15 cm gunhouses in the same plan; less legible than the main
    // battery (~10 degrees). IDs map to the extracted model's barbette centres.
    secondaryBearings:{AT1:-38,AT2:0,AT3:-90,AT4:50,AT5:-45,AT6:45},
    debris:[[8,5],[-7,3],[8,24],[-8,28],[10,-25],[-7,-30],[6,55]],
  },
  yamatoLast: {
    vessel:'yamato',
    motion:{massRatio:1.22,rollStiffnessRatio:.55,heaveDamping:.6,pitchDamping:.58,rollDamping:.28,quadraticRoll:2.5},
    evidence:'research/BATTLE_RECONSTRUCTION_RU.md#yamato',
    fires:[
      {id:'aft-secondary',position:[2,14,-48],width:6,height:9,intensity:1,smokeRate:8},
      {id:'aft-mast',position:[-3,12,-38],width:4,height:7,intensity:.85,smokeRate:5},
      {id:'aft-aa-port',position:[10,11,-45],width:3,height:5,intensity:.8,smokeRate:3},
      {id:'aft-aa-starboard',position:[-10,11,-44],width:3,height:4,intensity:.7,smokeRate:3},
      {id:'port-amidships',position:[11,12,-18],width:4,height:6,intensity:.85,smokeRate:4},
      {id:'amidships-upper',position:[6,16,-9],width:3,height:5,intensity:.8,smokeRate:3},
      {id:'fore-superstructure',position:[7,13,20],width:3,height:4,intensity:.65,smokeRate:3},
    ],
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
      {side:1,y:13,z:-48,r:[2.4,4],kind:'structure',depth:3.5,label:'aft secondary battery destruction'},
      {side:-1,y:13,z:-48,r:[1.8,3],kind:'structure',depth:3,label:'aft superstructure damage'},
      {top:true,x:5,z:-48,r:[2.8,4.2],kind:'bomb',label:'aft AA deck bomb damage'},
      {top:true,x:12,z:-10,r:[1.5,2.7],kind:'bomb',label:'port amidships bomb damage'},
      {top:true,x:-7,z:-53,r:[1.8,2.4],kind:'bomb',depth:2.5,label:'aft command deck bomb rupture'},
      {top:true,x:10,z:-37,r:[1.6,2.3],kind:'bomb',depth:2.4,label:'aft mast port deck rupture'},
      {top:true,x:8,z:24,r:[1.4,2],kind:'bomb',depth:2.2,label:'forward port superstructure bomb damage'},
      {top:true,x:9,z:70,r:[1.1,1.7],kind:'bomb',depth:2,label:'port forecastle bomb damage'},
      {top:true,x:13,z:4,r:[1.3,1.8],kind:'bomb',depth:2.3,label:'port AA platform bomb rupture'},
      {top:true,x:12,z:-24,r:[1.4,2.1],kind:'bomb',depth:2.5,label:'port amidships aft bomb rupture'},
      {side:1,y:14,z:16,r:[1.4,2.2],kind:'structure',depth:2.8,label:'forward port deckhouse blast damage'},
    ],
    // Independent sleeves and separate turret training; illustrative stopped
    // settings, NOT claimed readings of nine guns from a final photograph.
    main:[[-22,[3,28,18]],[8,[34,12,41]],[-145,[16,3,27]]],
    debris:[[8,-44],[-8,-45],[9,-32],[-9,-35],[6,-52],[-5,-58]],
  },
};
