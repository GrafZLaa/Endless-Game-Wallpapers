// Visual reconstruction of two LAST AFLOAT snapshots. Hit positions and gun
// angles are illustrative within documented damaged areas, not an exact hit map.
// Fire sites are passed to the world-space effects module; no people or explosion.
import * as T from 'three';
import { copyMaterial } from './material-copy.js';

export { FINAL_DAMAGE } from './battle-damage-data.js';
import { FINAL_DAMAGE } from './battle-damage-data.js';
import { prepareCut, cutPlating, neutralColours, addInternalStructure } from './damage-geometry.js';
import { bakeBattleField, patchBattleSurface } from './battle-surface.js';
import { scatterDebris } from './battle-debris.js';
import { CUT_CODE, signature } from './damage-cache.js';
import { damageFittings } from './battle-fittings.js';
import { detachParts, detachCapsule } from './detach-parts.js';
import { trainLightGuns } from './battle-arms.js';
import { snapRigging } from './battle-rigging.js';
const D2R=Math.PI/180;
// stages on the load timeline (window.loadMarks, as ship.js mark(); not imported from there: ship.js imports this)
const mark=(n)=>(globalThis.loadMarks??=[]).push(['dmg:'+n,Math.round(performance.now())]);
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
// Deterministic scatter: the same reconstruction every time the scene is opened.
function random(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const lerp=(r,u)=>r[0]+(r[1]-r[0])*u;

function setPose(ship,profile){
  const turrets=ship.turrets;
  const main=turrets.mounts.filter(m=>turrets.groupOf(m)==='main').sort((a,b)=>b.pivot.z-a.pivot.z);
  for(const [i,m] of main.entries()){
    const [bearing,elev]=profile.main[i];turrets.train(m,bearing);m.rel=m.target;
    m.guns.forEach((g,j)=>{g.elev=g.target=elev[j]??elev[0];});
  }
  // Secondary and heavy AA mounts stand where each last fought or was abandoned: anywhere over its own side,
  // a few across the deck, each gun of an independently sleeved mount at its own elevation.
  const rng=random((profile.seed??1)+77);
  for(const m of turrets.mounts.filter(m=>turrets.groupOf(m)!=='main')){
    const side=Math.abs(m.pivot.x)<2?(rng()<.5?-1:1):(m.pivot.x>0?-1:1);
    turrets.train(m,profile.secondaryBearings?.[m.id]??side*(20+rng()*140));m.rel=m.target;
    const [lo,hi]=profile.gunElevation?.[turrets.groupOf(m)]??[0,40],e=lo+rng()*(hi-lo);
    m.guns.forEach(g=>{g.elev=g.target=T.MathUtils.clamp(m.data.independent?e+(rng()-.5)*14:e,m.data.min,m.data.max);});
  }
  // Every gunhouse stays seated on its barbette: a lifted or tilted turret is not supported by the evidence.
  turrets.update(0);wreckMounts(ship,profile.wreckedMounts);ship.damageFrozen=true;ship.model.updateMatrixWorld(true);
  ship.lightGuns=trainLightGuns(ship,random((profile.seed??1)+91),profile.lightAA);
  damageFittings(ship);
}

// Light gun mounts wrecked by a hit: barrels bent apart and left at odd angles; a mount blown off its
// roller path is canted a few degrees, its low edge sunk into the deck rather than left floating.
function wreckMounts(ship,list=[]){
  for(const w of list){
    const m=ship.turrets.mounts.find(m=>m.id===w.id);if(!m)continue;
    const up=new T.Vector3(0,1,0).transformDirection(m.node.matrixWorld);
    m.guns.forEach((g,j)=>{g.elev=g.target=w.elev[j%w.elev.length];});
    ship.turrets.update(0);
    m.guns.forEach((g,j)=>g.node.rotateOnWorldAxis(up,(j%2?1:-1)*w.bend*D2R*(1+.35*j)));
    if(w.cant){m.node.rotateOnWorldAxis(new T.Vector3(...w.cant.axis).normalize(),w.cant.deg*D2R);m.node.position.y-=w.cant.sink;}
  }
  ship.model.updateMatrixWorld(true);
}

// Structures torn loose and hanging by what is left of their fastenings: each piece turns about the edge
// that still holds it. Which particular boat, searchlight or mount is shown so is illustrative.
function hangParts(ship,list=[]){
  if(!list.length)return [];
  const skip=o=>armament(o)||!visible(o)||/flag|PROP_|propeller|rudder/i.test(o.name);
  const boxes=list.map(h=>h.box?new T.Box3(new T.Vector3(...h.box[0]),new T.Vector3(...h.box[1])):new T.Box3());
  const groups=detachParts(ship,boxes,skip,list.map(h=>h.minSize??0));
  // beams taken by a capsule round their axis
  list.forEach((h,i)=>{if(h.capsule)groups[i]=detachCapsule(ship,new T.Vector3(...h.capsule[0]),new T.Vector3(...h.capsule[1]),h.capsule[2],skip);});
  // separate gun objects (Yamato's light AA, and mounts already trained) go with the structure they stand on
  ship.model.updateMatrixWorld(true);
  const toModel=ship.model.matrixWorld.clone().invert(),arms=[];
  ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&armament(o)&&!/^(?:mount:|axis:)/.test(o.parent?.name??'')&&!o.userData.flexibleBlastBag){
    let gun=false;for(let p=o;p;p=p.parent)if(/^(?:mount:|axis:(?:MT|AT)|(?:MT|AT)\d+$)/.test(p.name))gun=true;
    if(!gun)arms.push({o,c:new T.Box3().setFromObject(o).getCenter(new T.Vector3()).applyMatrix4(toModel)});}});
  return list.map((h,i)=>{
    const hinge=new T.Vector3(...h.hinge),pivot=new T.Group();pivot.name='hanging:'+h.label;
    pivot.position.copy(hinge);ship.model.add(pivot);pivot.updateMatrixWorld(true);
    for(const a of arms)if(boxes[i].containsPoint(a.c))pivot.attach(a.o);
    for(const part of groups[i]){part.matrix.premultiply(new T.Matrix4().makeTranslation(-hinge.x,-hinge.y,-hinge.z));pivot.add(part);}
    pivot.position.copy(hinge).add(new T.Vector3(...(h.drop??[0,0,0])));
    pivot.quaternion.setFromAxisAngle(new T.Vector3(...h.axis).normalize(),h.angle*D2R);
    ship.model.add(pivot);
    return {label:h.label,parts:groups[i].length};
  });
}

// Shell holes scattered over the plating of a documented zone: the zone is the claim, each hole in it is not.
function zoneHoles(profile,rng){
  const sites=[];
  for(const z of profile.holeZones??[])for(let i=0;i<z.n;i++){
    const u=rng(),size=lerp(z.size,u**1.5),r=[size*(.8+.4*rng()),size*(1+.5*rng())];
    const site={r,kind:z.kind??'structure',depth:z.kind==='armor'?undefined:1+size*1.4,label:z.label??'zone hole',burning:rng()<(z.burning??0)?.6:0};
    if(z.face){Object.assign(site,{face:z.face==='fore'?1:-1,x:z.c[0]+(rng()*2-1)*z.r[0],y:z.c[1]+(rng()*2-1)*z.r[1]});}
    else Object.assign(site,{side:z.side??(rng()<.5?1:-1),y:z.c[1]+(rng()*2-1)*z.r[1],z:z.c[2]+(rng()*2-1)*z.r[2]});
    sites.push(site);
  }
  return sites;
}

function anchorHoles(ship,profile,extra=[]){
  // nets and railings (alpha-tested) are not plating to punch
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!armament(o)&&!o.material.transparent&&!o.material.alphaMap&&!/flag|PROP_|propeller/.test(o.name))meshes.push(o);});
  const ray=new T.Raycaster(),holes=[];
  for(const site of [...profile.holes,...extra]){
    const origin=site.top?new T.Vector3(site.x,80,site.z):site.face?new T.Vector3(site.x,site.y,site.face*200):new T.Vector3(site.side*60,site.y,site.z);
    const dir=site.top?new T.Vector3(0,-1,0):site.face?new T.Vector3(0,0,-site.face):new T.Vector3(-site.side,0,0);ray.set(origin,dir);ray.far=site.face?260:85;
    const hits=ray.intersectObjects(meshes,false);
    const hit=hits.find(h=>Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(dir))>.65)??hits[0];if(!hit)continue;
    const normal=dir.clone().negate();
    // Imported/mirrored primitives can report a back-facing stored normal.
    // The ray came from outside: cavities must recede into, never out of, plating.
    if(normal.dot(dir)>0)normal.negate();
    // a zone hole that strikes the edge of a structure at a glance is not drawn
    if(site.label==='zone hole'&&Math.abs(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(dir))<.6)continue;
    if(site.label==='zone hole'&&holes.some(h=>h.centre.distanceTo(hit.point)<Math.max(...h.site.r)+Math.max(...site.r)+.3))continue;
    const centre=hit.point.clone(),r=site.top?new T.Vector3(site.r[0],1.4,site.r[1]):site.face?new T.Vector3(site.r[0],site.r[1],site.depth??1.8):new T.Vector3(site.depth??1.8,site.r[0],site.r[1]);
    holes.push({site,centre,normal,r,removed:0});
  }
  return holes;
}

// Buckled bridge wings, funnel rim and hangar roofs. Do this BEFORE ray-anchoring
// penetrations so the recesses remain attached to the newly displaced plating.
// A plate drawn as a few large polygons (the flight deck of a game model) has no vertices inside a fold to move:
// the triangles that reach into a fold are split at their longest edge until no edge is longer than maxEdge, the
// other attributes interpolated, so the plating can bend there. Meshes with material groups are left as they are.
function densify(o,folds,maxEdge=1.5){
  const g=o.geometry;if(g.groups.length>1)return;
  const W=o.matrixWorld,boxes=folds.map(f=>new T.Box3(new T.Vector3(...f.c).sub(new T.Vector3(...f.r)),new T.Vector3(...f.c).add(new T.Vector3(...f.r))));
  const src=g.index?g.toNonIndexed():g,names=Object.keys(src.attributes),pos=src.attributes.position,n=pos.count;
  const tri=new T.Box3(),P=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  const touches=(i)=>{tri.makeEmpty();for(let j=0;j<3;j++)tri.expandByPoint(P[j].fromBufferAttribute(pos,i+j).applyMatrix4(W));return boxes.some(x=>x.intersectsBox(tri));};
  let reach=false;for(let i=0;i<n&&!reach;i+=3)reach=touches(i);
  if(!reach)return;
  const out=Object.fromEntries(names.map(k=>[k,[]]));
  const copy=(i)=>{for(const nm of names){const at=src.attributes[nm],m=at.itemSize;for(let j=0;j<m;j++)out[nm].push(at.array[i*m+j]);}};
  const vert=(i)=>Object.fromEntries(names.map(k=>{const at=src.attributes[k],m=at.itemSize;return [k,Array.from(at.array.subarray(i*m,i*m+m))];}));
  const mid=(u,v)=>Object.fromEntries(names.map(k=>[k,u[k].map((x,j)=>(x+v[k][j])/2)]));
  const emit=(t,depth)=>{
    const Q=t.map(v=>new T.Vector3(...v.position).applyMatrix4(W)),L=[Q[0].distanceTo(Q[1]),Q[1].distanceTo(Q[2]),Q[2].distanceTo(Q[0])],k=L.indexOf(Math.max(...L));
    tri.makeEmpty().expandByPoint(Q[0]).expandByPoint(Q[1]).expandByPoint(Q[2]);
    if(L[k]<=maxEdge||depth>14||!boxes.some(x=>x.intersectsBox(tri))){for(const v of t)for(const nm of names)out[nm].push(...v[nm]);return;}
    const i0=t[k],i1=t[(k+1)%3],i2=t[(k+2)%3],m=mid(i0,i1);
    emit([i0,m,i2],depth+1);emit([m,i1,i2],depth+1);
  };
  let split=0;
  for(let i=0;i<n;i+=3){
    // only triangles reaching into a fold with an edge longer than maxEdge are split; the rest are copied as they are
    if(!touches(i)||Math.max(P[0].distanceTo(P[1]),P[1].distanceTo(P[2]),P[2].distanceTo(P[0]))<=maxEdge){copy(i);copy(i+1);copy(i+2);continue;}
    emit([vert(i),vert(i+1),vert(i+2)],0);split++;
  }
  if(!split)return;
  const ng=new T.BufferGeometry();
  for(const nm of names)ng.setAttribute(nm,new T.Float32BufferAttribute(out[nm],src.attributes[nm].itemSize));
  o.geometry=ng;
}

function foldPlating(ship,folds=[]){
  let moved=0;
  ship.model.traverse(o=>{
    if(!o.isMesh||!visible(o)||armament(o)||/flag|PROP_|propeller|rudder/i.test(o.name)||!folds.length)return;
    densify(o,folds);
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

// Ray in ship coordinates against the damaged model; returns the first outward-facing surface.
function caster(ship,targets){
  const ray=new T.Raycaster(),W=ship.model.matrixWorld,inv=W.clone().invert();
  return (origin,dir,far=90,only=targets)=>{
    ray.set(origin.clone().applyMatrix4(W),dir.clone().transformDirection(W));ray.far=far;
    const hit=ray.intersectObjects(only,false)[0];if(!hit)return null;
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld).transformDirection(inv);
    if(normal.dot(dir)>0)normal.negate();
    return {point:hit.point.clone().applyMatrix4(inv),normal,object:hit.object};
  };
}
const gunDirection=m=>{const b=(m.rest+m.rel)*D2R;return new T.Vector3(-Math.sin(b),0,Math.cos(b));};

// Shell and bomb marks: blast soot of every cut hole, scattered hits inside documented zones, and the
// individually recorded hits on particular mounts. Marks keep a minimum spacing so that no two coincide.
function placeCraters(ship,profile,holes,cast,rng){
  const out=[],fit=c=>{for(const o of out)if(o.centre.distanceTo(c.centre)<.8*(o.R+c.R))return false;out.push(c);return true;};
  for(const h of holes)fit({centre:h.centre.clone(),normal:h.normal.clone(),R:Math.max(...h.site.r)*1.3,core:0,burning:0,reach:2.2,seed:rng()*60,top:!!h.site.top,hole:true});
  for(const c of profile.craters??[]){
    if(c.from){
      const hit=cast(new T.Vector3(...c.from),new T.Vector3(...c.dir).normalize(),c.far??20);
      if(hit&&!armament(hit.object))fit({centre:hit.point,normal:hit.normal,R:c.R,core:c.core,burning:c.burning,reach:2.4,seed:rng()*60,top:hit.normal.y>.6,label:c.label});
      continue;
    }
    const m=ship.turrets.mounts.find(m=>m.id===c.mount);if(!m)continue;
    const fwd=gunDirection(m),only=[];m.node.traverse(o=>{if(o.isMesh&&visible(o))only.push(o);});
    const origin=m.pivot.clone().addScaledVector(fwd,c.along).add(new T.Vector3(0,c.up,0)),dir=c.top?new T.Vector3(0,-1,0):fwd.clone();
    const hit=cast(origin,dir,40,only);if(!hit)continue;
    fit({centre:hit.point,normal:hit.normal,R:c.R,core:c.core,burning:c.burning,reach:2.4,seed:rng()*60,top:!!c.top,label:c.label});
  }
  for(const z of profile.craterZones??[]){
    let made=0;
    for(let tries=0;made<z.n&&tries<z.n*15;tries++){
      const x=z.c[0]+(rng()*2-1)*z.r[0],y=z.c[1]+(rng()*2-1)*z.r[1],zz=z.c[2]+(rng()*2-1)*z.r[2];
      const side=z.dir==='port'?1:z.dir==='starboard'?-1:rng()<.5?1:-1;
      const ahead=z.dir==='fore'?1:z.dir==='aft'?-1:0;
      const hit=z.dir==='top'?cast(new T.Vector3(x,z.c[1]+z.r[1]+1,zz),new T.Vector3(0,-1,0),2*z.r[1]+2)
        :ahead?cast(new T.Vector3(x,y,z.c[2]+ahead*(z.r[2]+2)),new T.Vector3(0,0,-ahead),2*z.r[2]+4)
        :cast(new T.Vector3(side*40,y,zz),new T.Vector3(-side,0,0),40+z.r[0]);
      if(!hit||armament(hit.object)||hit.point.y<(z.minY??1.5))continue;
      if(z.dir==='top'?hit.normal.y<.6:Math.abs(hit.normal.y)>.5)continue;
      const u=rng();
      if(fit({centre:hit.point,normal:hit.normal,R:lerp(z.size,u**1.6),core:lerp(z.core??[0,0],rng()),burning:rng()<(z.burning??0)?1:0,reach:2.2,seed:rng()*60,top:z.dir==='top'}))made++;
    }
  }
  return out;
}

// Documented big fires are kept where they were reconstructed but settled onto the structure below them;
// smaller fires are scattered on real upper surfaces inside the documented fire areas; burning hits and
// holes add flames where the blast opened the structure.
function placeFires(ship,profile,holes,craters,cast,rng){
  const sites=[];
  for(const f of profile.fires){
    const hit=cast(new T.Vector3(f.position[0],f.position[1]+1.5,f.position[2]),new T.Vector3(0,-1,0),7);
    sites.push({...f,position:hit&&!armament(hit.object)?hit.point.toArray():f.position});
  }
  for(const [k,z] of (profile.fireZones??[]).entries()){
    let made=0;
    for(let tries=0;made<z.n&&tries<z.n*15;tries++){
      const x=z.c[0]+(rng()*2-1)*z.r[0],zz=z.c[2]+(rng()*2-1)*z.r[2];
      const hit=cast(new T.Vector3(x,z.c[1]+z.r[1],zz),new T.Vector3(0,-1,0),2*z.r[1]);
      if(!hit||armament(hit.object)||hit.normal.y<.5||hit.point.y<2.5)continue;
      if(sites.some(s=>Math.hypot(s.position[0]-hit.point.x,s.position[2]-hit.point.z)<s.width*.6+1.2))continue;
      const width=lerp(z.width,rng()),intensity=lerp(z.intensity,rng());
      sites.push({id:`zone${k}-${made}`,position:hit.point.toArray(),width,height:width*(1.3+rng()*.6),intensity,smokeRate:width*.9*intensity,smoke:z.smoke});made++;
    }
  }
  for(const h of holes)if(h.site.burning)
    sites.push({id:'hole:'+h.site.label,position:h.centre.clone().addScaledVector(h.normal,.4).toArray(),width:Math.min(...h.site.r)*.9,height:Math.min(...h.site.r)*1.6,intensity:h.site.burning,smokeRate:Math.min(...h.site.r)*.8});
  for(const c of craters)if(c.burning&&!c.hole)
    sites.push({id:'hit'+sites.length,position:c.centre.clone().addScaledVector(c.normal,.15).toArray(),width:Math.max(.7,c.R*.6),height:Math.max(1,c.R*1.2),intensity:.55+rng()*.3,smokeRate:c.R*.5});
  return sites;
}

// cached: what an earlier visit stored of the cut (damage-cache.js), used only if its signature still matches
export function applyBattleDamage(ship,id,patch,cached=null,override=null){
  const profile=override??FINAL_DAMAGE[id];if(!profile||profile.vessel!==ship.id)throw Error('Invalid final-state profile');
  if(!profile.preservePose)setPose(ship,profile);mark('pose');
  // fire-control positions shot away: the hood with its rangefinder gone, the ring it turned on left open
  {const mains=(ship.turrets?.directors??[]).filter(d=>d.group==='main').sort((a,b)=>b.pivot.y-a.pivot.y);
    const pick={foretop:mains[0],conning:mains.find(d=>d.pivot.z>30&&d!==mains[0]),after:mains.find(d=>d.pivot.z<0)};
    for(const id of profile.lostDirectors??[])if(pick[id])pick[id].node.visible=false;}const hanging=hangParts(ship,profile.hanging);ship.model.updateMatrixWorld(true);mark('hang');
  const foldedVertices=foldPlating(ship,profile.folds),holes=anchorHoles(ship,profile,zoneHoles(profile,random((profile.seed??1)+13))),materials=new Map(),report={profile:id,holes:[],removed:0,triangles:0,foldedVertices};
  ship.damageWorldInverse={value:ship.model.matrixWorld.clone().invert()};
  ship.damageResponse=profile.motion;
  mark('holes');holes.forEach(prepareCut);
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!armament(o)&&!/flag|PROP_|propeller|rudder/i.test(o.name))meshes.push(o);});
  // the cut, or what a previous visit stored of it: the signature covers the profile, the cutting code, where each
  // hole landed on this model and the meshes as they are now
  const f3=v=>v.toArray().map(x=>x.toFixed(3)).join(',');
  const sig=signature(id+'|'+CUT_CODE+'|'+JSON.stringify(profile)+'|'+holes.map(h=>h.site.label+'@'+f3(h.centre)+'/'+f3(h.normal)).join(';')+'|'
    +meshes.map(m=>m.name+':'+(m.geometry.index?.count??m.geometry.attributes.position.count)).join(';'));
  if(cached?.sig===sig){
    holes.forEach((h,i)=>{const e=cached.edges[i];h.removed=cached.removed[i];
      for(let k=0;k<e.length;k+=6)h.edges.push([new T.Vector3(e[k],e[k+1],e[k+2]),new T.Vector3(e[k+3],e[k+4],e[k+5])]);});
    meshes.forEach((m,i)=>{const c=cached.meshes[i];if(!c){const stats=cutPlating(m,holes);report.triangles+=stats.triangles;return;}
      if(c.empty){m.visible=false;return;}
      const g=new T.BufferGeometry();for(const a of c.attributes)g.setAttribute(a.name,new T.BufferAttribute(a.array,a.itemSize));
      g.computeBoundingBox();g.computeBoundingSphere();m.geometry=g;report.triangles+=g.attributes.position.count/3;});
    report.removed=cached.removedTotal;report.cache='hit';
  }else{
    const store=[];
    for(const mesh of meshes){
      const stats=cutPlating(mesh,holes);report.removed+=stats.removed;report.triangles+=stats.triangles;
      // (only what the holes changed is worth keeping: a mesh with nothing cut is copied again in an instant)
      // (copies: the store is written a moment later, and nothing that happens to the hull meanwhile may reach it)
      store.push(stats.removed||stats.added?(mesh.visible?{attributes:Object.entries(mesh.geometry.attributes).map(([name,a])=>({name,itemSize:a.itemSize,array:a.array.slice()}))}:{empty:true}):null);
    }
    ship.damageCacheEntry={sig,meshes:store,removedTotal:report.removed,removed:holes.map(h=>h.removed),
      edges:holes.map(h=>{const a=new Float32Array(h.edges.length*6);h.edges.forEach(([u,v],k)=>{a.set(u.toArray(),k*6);a.set(v.toArray(),k*6+3);});return a;})};
    report.cache='miss';
  }
  mark('cut');
  // Rays see the cut plating (open holes) and the guns; flags, glass and propellers are ignored.
  const solid=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!o.material.transparent&&!/flag|PROP_|propeller|rudder/i.test(o.name))solid.push(o);});
  const rng=random(profile.seed??1),cast=caster(ship,solid);
  const craters=placeCraters(ship,profile,holes,cast,rng),fires=placeFires(ship,profile,holes,craters,cast,rng);
  mark('craters+fires');ship.battleUniforms={uDamageWorldInverse:ship.damageWorldInverse,...bakeBattleField(ship,{zones:profile.char,splinters:profile.splinters,fires,strafe:profile.strafe,
    deck:{wood:profile.woodDeckBelow??0,zones:profile.deckWreck??[]},
    craters:craters.map(c=>({...c,centre:c.centre.toArray(),normal:c.normal.toArray()}))})};
  mark('bake');const surface=(m,kind)=>patchBattleSurface(m,ship,patch,kind);
  const armour=new Map(),skin=(o,kind,map)=>{const base=o.material;if(!map.has(base)){const m=copyMaterial(base);m.vertexColors=true;surface(m,kind);map.set(base,m);}o.material=map.get(base);};
  for(const mesh of meshes)if(mesh.visible)skin(mesh,'plating',materials);mark('skin');
  // Weapons keep their meshes and pivots; they are blackened and marked but never perforated.
  ship.model.traverse(o=>{if(!o.isMesh||!visible(o)||!armament(o))return;neutralColours(o);skin(o,'armour',armour);});
  ship.skinMaterials=ship.skinMaterials.map(m=>materials.get(m)??m);
  report.structure=addInternalStructure(ship,holes,surface);mark('structure');
  // compartments the sea can reach (side holes from below the waterline to the low, awash side): the ocean
  // shader leaves its surface out inside them. Both ships lie with a heavy list to port (+x): the lowest first.
  ship.battleCavities=holes.filter(h=>!h.site.top&&h.centre.y<9&&h.edges.length).sort((a,b)=>(a.centre.y-.34*a.centre.x)-(b.centre.y-.34*b.centre.x)).slice(0,16)
    .map(h=>[new T.Vector4(...h.centre.toArray(),h.depth*.9),new T.Vector4(...h.normal.toArray(),h.site.r[0]*1.3),new T.Vector4(...h.tangent.toArray(),h.site.r[1]*1.3)]);
  ship.battleFireSites=fires;
  // the men aboard in the last minutes (crew.js places them once the hull is final)
  ship.battleHits=craters;ship.battleCasualties=profile.casualties?{seed:profile.seed,...profile.casualties}:null;
  const scrap=new T.MeshStandardMaterial({color:0x4a4c4b,roughness:.9,metalness:.4,vertexColors:true,side:T.DoubleSide});surface(scrap,'debris');
  const spots=[...profile.debris.map(p=>[p[0],p[1]])];
  for(const c of craters)if(c.top)for(let i=0;i<2+Math.floor(rng()*3);i++){const a=rng()*Math.PI*2,d=c.R*(1.2+rng()*2.5);spots.push([c.centre.x+Math.cos(a)*d,c.centre.z+Math.sin(a)*d,c.centre.y+3,8]);}
  // planking torn up round hits on the wooden weather decks (teak on Bismarck, hinoki on Yamato)
  for(const c of craters)if(c.top&&c.centre.y<(profile.woodDeckBelow??0))for(let i=0;i<3+Math.floor(rng()*5);i++){const a=rng()*Math.PI*2,d=c.R*(.6+rng()*1.6);spots.push([c.centre.x+Math.cos(a)*d,c.centre.z+Math.sin(a)*d,c.centre.y+3,8,'plank']);}
  for(const z of profile.debrisZones??[])for(let i=0;i<z.n;i++)spots.push([z.c[0]+(rng()*2-1)*z.r[0],z.c[2]+(rng()*2-1)*z.r[2],z.c[1]+z.r[1],2*z.r[1]]);
  const debris=scatterDebris(ship,spots,rng,(o,d,far)=>{const h=cast(o,d,far);return h&&!armament(h.object)?h:null;},scrap);
  if(debris)ship.model.add(debris.mesh);mark('debris');
  // stays and aerial wires cut by splinters and blast, their ends hanging (battle-rigging.js)
  report.rigging=snapRigging(ship,rng,craters,profile.rigging);
  report.hanging=hanging;report.craters=craters.length;report.fires=fires.length;report.debris=debris?.pieces??0;
  report.holes=holes.map(h=>({name:h.site.label,point:h.centre.toArray(),removed:h.removed,kind:h.site.kind??'shell',edges:h.edges.length,rimTriangles:h.rimTriangles,interiorTriangles:h.interiorTriangles,confidence:'zone supported; contour inferred'}));ship.damageReport=report;
}
