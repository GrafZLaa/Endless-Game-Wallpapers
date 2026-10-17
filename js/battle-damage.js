// Visual reconstruction of two LAST AFLOAT snapshots. Hit positions and gun
// angles are illustrative within documented damaged areas, not an exact hit map.
// Fire sites are passed to the world-space effects module; no people or explosion.
import * as T from 'three';

export { FINAL_DAMAGE } from './battle-damage-data.js';
import { FINAL_DAMAGE } from './battle-damage-data.js';
import { prepareCut, cutPlating, sootGeometry, addInternalStructure, patchScorch } from './damage-geometry.js';
import { damageFittings } from './battle-fittings.js';
const D2R=Math.PI/180;
const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
// Generic hull damage must never shift a gun relative to its mechanical pivot
// or silently erase a whole mount. Individual weapon damage needs its own data.
const armament=o=>{
  let mergedHull=false;
  for(let p=o;p;p=p.parent){
    if(/^(?:mount:|axis:(?:MT|AT)|(?:MT|AT)\d+$)/.test(p.name)||p.userData.flexibleBlastBag)return true;
    if(p.name==='HULL')mergedHull=true;
  }
  // Bismarck's combined HULL primitives retained the first source object's
  // aa_turret name. Only unmerged objects can be classified by that name;
  // the extracted gun rigs above already have their own mechanical parents.
  return !mergedHull&&/#(?:aa_turret|aa_gun|gun_barrel|gun_mask)_/.test(o.name);
};

function setPose(ship,profile){
  const turrets=ship.turrets;
  const main=turrets.mounts.filter(m=>turrets.groupOf(m)==='main').sort((a,b)=>b.pivot.z-a.pivot.z);
  for(const [i,m] of main.entries()){
    const [bearing,elev]=profile.main[i];turrets.train(m,bearing);m.rel=m.target;
    m.guns.forEach((g,j)=>{g.elev=g.target=elev[j]??elev[0];});
  }
  for(const [i,m] of turrets.mounts.filter(m=>turrets.groupOf(m)!=='main').entries()){
    const bearing=profile.secondaryBearings?.[m.id]??(m.pivot.x>0?-75+i%3*11:95-i%3*9);
    turrets.train(m,bearing);m.rel=m.target;
    m.guns.forEach((g,j)=>{g.elev=g.target=Math.min(m.data.max,6+(i*13+j*7)%46);});
  }
  if(ship.id==='bismarck'){
    const bruno=main[1];bruno.base.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.045));bruno.node.position.y+=.25;
  }
  turrets.update(0);ship.damageFrozen=true;ship.model.updateMatrixWorld(true);
  damageFittings(ship);
}

function anchorHoles(ship,profile){
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!armament(o)&&!o.material.transparent&&!/flag|PROP_|propeller/.test(o.name))meshes.push(o);});
  const ray=new T.Raycaster(),holes=[];
  for(const site of profile.holes){
    const origin=site.top?new T.Vector3(site.x,80,site.z):new T.Vector3(site.side*60,site.y,site.z);
    const dir=site.top?new T.Vector3(0,-1,0):new T.Vector3(-site.side,0,0);ray.set(origin,dir);ray.far=85;
    const hits=ray.intersectObjects(meshes,false);
    const hit=hits.find(h=>Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(dir))>.65)??hits[0];if(!hit)continue;
    const normal=dir.clone().negate();
    // Imported/mirrored primitives can report a back-facing stored normal.
    // The ray came from outside: cavities must recede into, never out of, plating.
    if(normal.dot(dir)>0)normal.negate();
    const centre=hit.point.clone(),r=site.top?new T.Vector3(site.r[0],1.4,site.r[1]):new T.Vector3(site.depth??1.8,site.r[0],site.r[1]);
    holes.push({site,centre,normal,r,removed:0});
  }
  return holes;
}

// Buckled bridge wings, funnel rim and hangar roofs. Do this BEFORE ray-anchoring
// penetrations so the recesses remain attached to the newly displaced plating.
function foldPlating(ship,folds=[]){
  let moved=0;
  ship.model.traverse(o=>{
    if(!o.isMesh||!visible(o)||armament(o)||/flag|PROP_|propeller|rudder/i.test(o.name)||!folds.length)return;
    const a=o.geometry.attributes.position,points=[],p=new T.Vector3(),q=new T.Vector3(),delta=new T.Vector3(),inv=o.matrixWorld.clone().invert();let affected=0;
    for(let i=0;i<a.count;i++){
      p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);delta.set(0,0,0);
      for(const f of folds){const r=q.copy(p).sub(new T.Vector3(...f.c)).divide(new T.Vector3(...f.r)).lengthSq(),w=Math.max(0,1-r)**2;if(w>0)delta.addScaledVector(new T.Vector3(...f.shift),w);}
      if(delta.lengthSq()>1e-10){affected++;p.add(delta);}
      p.applyMatrix4(inv);points.push(p.x,p.y,p.z);
    }
    if(affected){const g=o.geometry.clone();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();o.geometry=g;moved+=affected;}
  });
  ship.model.updateMatrixWorld(true);return moved;
}

export function applyBattleDamage(ship,id,patch){
  const profile=FINAL_DAMAGE[id];if(!profile||profile.vessel!==ship.id)throw Error('Invalid final-state profile');
  setPose(ship,profile);const foldedVertices=foldPlating(ship,profile.folds),holes=anchorHoles(ship,profile),materials=new Map(),report={profile:id,holes:[],removed:0,triangles:0,foldedVertices};
  ship.damageWorldInverse={value:ship.model.matrixWorld.clone().invert()};
  ship.damageResponse=profile.motion;
  holes.forEach(prepareCut);
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!armament(o)&&!/flag|PROP_|propeller|rudder/i.test(o.name))meshes.push(o);});
  for(const mesh of meshes){
    const stats=cutPlating(mesh,holes,profile.char);report.removed+=stats.removed;report.triangles+=stats.triangles;
    const base=mesh.material;if(!materials.has(base)){const m=base.clone();m.userData={...base.userData};m.vertexColors=true;patchScorch(m,ship,profile.char,patch);materials.set(base,m);}mesh.material=materials.get(base);
  }
  ship.skinMaterials=ship.skinMaterials.map(m=>materials.get(m)??m);
  report.structure=addInternalStructure(ship,holes,patch);
  // Soot does not remove gun meshes or disturb their pivots/cloth topology.
  ship.model.traverse(o=>{if(!o.isMesh||!visible(o)||!armament(o))return;sootGeometry(o,profile.char);const base=o.material;if(!materials.has(base)){const m=base.clone();m.userData={...base.userData};m.vertexColors=true;patchScorch(m,ship,profile.char,patch);materials.set(base,m);}o.material=materials.get(base);});
  ship.battleFireSites=profile.fires;
  const ray=new T.Raycaster(),scrapMat=new T.MeshStandardMaterial({color:0x3d4141,roughness:.94,metalness:.35});patch(scrapMat,ship.shared);
  for(const [i,p] of profile.debris.entries()){
    ray.set(new T.Vector3(p[0],32,p[1]),new T.Vector3(0,-1,0));ray.far=32;
    const h=ray.intersectObjects(meshes,false).find(h=>h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.7);if(!h)continue;
    const g=new T.BoxGeometry(1.2+i%3*.6,.12,1.9+i%2*.7),o=new T.Mesh(g,scrapMat);o.position.copy(h.point).add(new T.Vector3(0,.12,0));o.rotation.y=i*2.4;o.rotation.z=(i%3-1)*.07;o.castShadow=o.receiveShadow=true;o.name='battle-debris';ship.model.add(o);
  }
  report.holes=holes.map(h=>({name:h.site.label,point:h.centre.toArray(),removed:h.removed,kind:h.site.kind??'shell',edges:h.edges.length,rimTriangles:h.rimTriangles,interiorTriangles:h.interiorTriangles,confidence:'zone supported; contour inferred'}));ship.damageReport=report;
}
