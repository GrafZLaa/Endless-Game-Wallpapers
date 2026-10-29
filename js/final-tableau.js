// Frozen surrounding vessels, observed from actual geometry. Positions, weapon
// attitudes and unrecorded damage contours are illustrative; see FINAL_MOMENTS.
import * as T from 'three';
import { applyBattleDamage } from './battle-damage.js';
import { trainLightGuns } from './battle-arms.js';
import { patchMaterial } from './ship.js';

const D = Math.PI / 180;
const weapon = o => /#(?:aa_|gun_|turret|tt_)|light-aa/.test(o.name);
const random = seed => () => { seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; };

export function prepareCompanion(ship, scenario) {
  if(ship.tableauPrepared)return;
  ship.tableauPrepared=true;
  const name=ship.callsign;
  // Late-war AA positions round Yamato under air attack, not a claimed bearing of any particular gun at 14:20.
  // By Taihō at 16:25 on 19 June 1944 no aircraft attacked (the American strike came on the 20th): the guns of
  // the ships standing by stay as stowed, fore and aft. So at Midway at 19:20 on 4 June and 05:00 on the 5th.
  if(ship.definition.crew==='japan'&&!['taihoLast','kagaLast','akagiLast'].includes(scenario))ship.lightGuns=trainLightGuns(ship,random(1945+name.length),
    {separateNodes:true,elevation:name==='Kasumi'?[4,28]:[20,65],wrecked:name==='Kasumi'?.12:0});
  const common={vessel:ship.id,preservePose:true,seed:1945,holes:[],fires:[],debris:[],char:[],splinters:[],craterZones:[]};
  let profile;
  if(name==='Kasumi'){
    // Two bomb hits are documented; exact impact coordinates on the stand-in
    // are NOT known. Keep the destruction local, with torn thin deck plating.
    profile={...common,holes:[
      {label:'Kasumi — inferred bomb damage A',top:true,z:4,x:2,r:[2.1,3.1],kind:'structure',depth:2.2},
      {label:'Kasumi — inferred bomb damage B',top:true,z:-24,x:-1,r:[1.9,2.6],kind:'structure',depth:2.0}],
      char:[{c:[1,5,4],r:[4,5,7],s:.8},{c:[-1,4,-24],r:[4,4,6],s:.7}],
      fires:[{id:'kasumi-forward',position:[2,5.5,4],width:2.8,height:4,intensity:.7,smokeRate:2.5},
        {id:'kasumi-aft',position:[-1,4.7,-24],width:2,height:3,intensity:.45,smokeRate:1.8}],
      debris:[[2,4],[-1,-24]]};
  }else if(name==='Akagi'&&scenario==='kagaLast'){
    // Akagi seen from Kaga's waters at 19:20 (vessels.js FINAL_FLEETS.kagaLast), 28 km off: her fires as they were
    // that evening - "Fierce fires now raging as low as the Middle Deck" since the 15:00 explosion forward, burning
    // "through the evening and next night" (TROM) - out of the lift well, the bomb hole and the forward flight
    // deck; at that range only the smoke, its glow and the flames over the deck edge show. Places as in akagiLast.
    profile={...common,seed:4061942,
      fires:[{id:'akagi-lift',position:[0,19.5,-10],width:10,height:14,intensity:1,smokeRate:12,lifeScale:4},
        {id:'akagi-forward',position:[0,20,28],width:10,height:12,intensity:1,smokeRate:10,lifeScale:4},
        {id:'akagi-bow',position:[0,20,50],width:8,height:10,intensity:.9,smokeRate:8,lifeScale:4},
        {id:'akagi-aft',position:[1,19.4,-19],width:6,height:8,intensity:.8,smokeRate:6,lifeScale:4}],
      char:[{c:[0,20,10],r:[16,8,60],s:.9}]};
  }else if(name==='Fuyutsuki'){
    profile={...common,craterZones:[{c:[0,6,24],r:[5,4,12],n:9,dir:'any',size:[.1,.3],core:[.12,.24]}]};
  }else if(name==='Rodney'&&scenario==='bismarckLast'){
    // Wellings: fragments from near misses at the starboard bow. No invented
    // direct heavy-shell hits or huge fires on the returning British ships.
    profile={...common,seed:1941,craterZones:[{c:[0,6,82],r:[13,3,14],n:10,dir:'starboard',size:[.08,.24],core:[.12,.24]}]};
  }
  if(profile)applyBattleDamage(ship,`companion:${name}`,patchMaterial,null,profile);
  ship.model.updateMatrixWorld(true);
}

export function freezeCompanion(ship, env) {
  // Save the historical speed as metadata; frozen geometry must not continuously
  // inject a bow wave and a propeller wash as though it were steaming in place.
  ship.snapshotSpeedKnots=ship.finalStation.speed;
  ship.speed=ship.targetSpeed=0;ship.velocity.set(0,0,0);
  ship.yawRate=ship.steeringYaw=0;ship.damageTrim=0;
  ship.curveDrop=0;ship.updateMotion(0,null,env);
  ship.engineLoad=ship.callsign==='Kasumi'?0:.08+.84*(ship.snapshotSpeedKnots/ship.definition.maxSpeed)**3;
  ship.frozenY=ship.root.position.y;ship.tableauFrozen=true;
  ship.root.updateMatrixWorld(true);
}

export function trainSnapshotTorpedoes(ship,target) {
  if(ship.callsign!=='Dorsetshire'||ship.snapshotTorpedoes)return;
  ship.root.updateMatrixWorld(true);
  const aim=target.root.position.clone().applyMatrix4(ship.model.matrixWorld.clone().invert());
  const bases=[],tubes=[];
  ship.model.traverse(o=>{
    if(!o.isMesh||!/^tt_/.test(o.material.userData.mapFile??''))return;
    if(/#turret_/.test(o.name))bases.push(o);else if(/#tt_/.test(o.name))tubes.push(o);
  });
  const reports=[];
  for(const base of bases){
    const box=new T.Box3().setFromBufferAttribute(base.geometry.attributes.position);
    const axis=box.getCenter(new T.Vector3());
    if(axis.x*aim.x<=0)continue; // only the bank facing Bismarck
    const members=tubes.filter(o=>new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).getCenter(new T.Vector3()).distanceTo(axis)<5);
    if(!members.length)continue;
    const tubeBox=new T.Box3();members.forEach(o=>tubeBox.union(new T.Box3().setFromBufferAttribute(o.geometry.attributes.position)));
    const size=tubeBox.getSize(new T.Vector3());
    const direction=size.x>size.z?Math.sign(axis.x)*Math.PI/2:(tubeBox.getCenter(new T.Vector3()).z>=axis.z?0:Math.PI);
    const pivot=new T.Group();pivot.name='snapshot-torpedo-bank';pivot.position.copy(axis);ship.model.add(pivot);pivot.updateMatrixWorld(true);
    for(const o of [base,...members])pivot.attach(o);
    pivot.rotation.y=Math.atan2(aim.x-axis.x,aim.z-axis.z)-direction;
    reports.push({axis:axis.toArray(),rotation:pivot.rotation.y,parts:members.length+1});
  }
  ship.snapshotTorpedoes=reports;ship.model.updateMatrixWorld(true);
}

// Pick a supported deck position on the side facing the subject. These are
// explicitly deck observation points, not unverified captain's bridge interiors.
export function deckObserver(ship, target) {
  ship.root.updateMatrixWorld(true);
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&o.visible&&!weapon(o)&&!o.material.transparent&&!/flag|propeller|rudder/i.test(o.name))meshes.push(o);});
  const local=target.root.position.clone().applyMatrix4(ship.root.matrixWorld.clone().invert());
  const side=Math.sign(local.x)||1, ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0).transformDirection(ship.root.matrixWorld);
  for(const z of [ship.length*.17,ship.length*.12,ship.length*.23,0])for(const w of [.78,.68,.57,.42]){
    const start=new T.Vector3(side*ship.halfBeam*w,35,z).applyMatrix4(ship.root.matrixWorld);
    ray.set(start,down);ray.far=38;
    for(const h of ray.intersectObjects(meshes,false)){
      const n=h.face.normal.clone().transformDirection(h.object.matrixWorld);
      const p=h.point.clone().applyMatrix4(ship.root.matrixWorld.clone().invert());
      if(n.dot(up)<.65||p.y<2||p.y>25)continue;
      const eye=p.clone().add(new T.Vector3(0,1.7,0));
      // Avoid a wall in front of a deck observer looking towards the wreck.
      const world=eye.clone().applyMatrix4(ship.root.matrixWorld),aim=target.root.position.clone().add(new T.Vector3(0,12,0)).sub(world).normalize();
      ray.set(world,aim);ray.far=ship.length;
      if(ray.intersectObjects(meshes,false).some(h=>h.distance<ship.length))continue;
      return {eye:eye.toArray(),deck:p.toArray(),support:h.object.name};
    }
  }
  return null;
}

export function observerViews(app) {
  const views={};
  if(app.layout!=='final')return views;
  app.fleet.slice(1).forEach((host,i)=>{
    if(host.finalStation?.observer===false)return;
    const measured=deckObserver(host,app.ship);
    if(measured)views[`observerShip${i+1}`]={host,eye:measured.eye,name:`${host.callsign} · с палубы`,support:measured};
  });
  for(const [i,type] of ['tbf1c','sb2c4','f6f5','f4u1d','swordfish1'].entries()){
    const a=app.aircraft?.planes.find(p=>p.plan.type===type);if(!a)continue;
    a.node.updateMatrixWorld(true);
    const local=app.ship.root.position.clone().applyMatrix4(a.node.matrixWorld.clone().invert());
    // Exterior viewing position above the inner wing: cockpit interiors in these
    // assets are incomplete. Do not label this as the pilot's eye position.
    views[`observerAir${i+1}`]={host:{root:a.node},eye:[Math.sign(local.x)*5.5,2.5,-1.5],aircraft:true,
      name:`${({tbf1c:'Avenger',sb2c4:'Helldiver',f6f5:'Hellcat',f4u1d:'Corsair',swordfish1:'Swordfish'})[type]} · над крылом`};
  }
  return views;
}
