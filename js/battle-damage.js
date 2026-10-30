// Visual reconstruction of two LAST AFLOAT snapshots. Hit positions and gun
// angles are illustrative within documented damaged areas, not an exact hit map.
// Fire sites are passed to the world-space effects module; no people or explosion.
import * as T from 'three';
import { copyMaterial } from './material-copy.js';

export { FINAL_DAMAGE } from './battle-damage-data.js';
import { FINAL_DAMAGE } from './battle-damage-data.js';
import { prepareCut, cutPlating, neutralColours, addInternalStructure } from './damage-geometry.js';
import { buildInterior } from './ship-interior.js';
import { bakeBattleField, patchBattleSurface } from './battle-surface.js';
import { scatterDebris } from './battle-debris.js';
import { CUT_CODE, signature } from './damage-cache.js';
import { damageFittings } from './battle-fittings.js';
import { detachParts, detachCapsule } from './detach-parts.js';
import { trainLightGuns, lastEngagement } from './battle-arms.js';
import { snapRigging } from './battle-rigging.js';
import { compactIndexed } from './geometry-compact.js';
import { densify as splitLong, noise2 } from './blast-tear.js';
import { splitWreckPlane, cutOut } from './wreck-cut.js';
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
  // (the heavy AA mounts and the light ones share one list, so that no two neighbours point alike: battle-arms.js)
  const placed=[];
  for(const m of turrets.mounts.filter(m=>turrets.groupOf(m)!=='main')){
    const side=Math.abs(m.pivot.x)<2?(rng()<.5?-1:1):(m.pivot.x>0?-1:1);
    // a heavy AA mount still fighting: its last target (profile.engagement), within the arc it can bear
    if(profile.engagement&&turrets.groupOf(m)==='aa'&&!profile.secondaryBearings?.[m.id]){
      const arc=m.data.beamArc?[90-m.data.beamArc,90+m.data.beamArc]:[5,175],t=lastEngagement(rng,m.pivot,profile.engagement,placed,arc);
      turrets.train(m,t.bearing);m.rel=m.target;
      m.guns.forEach(g=>{g.elev=g.target=T.MathUtils.clamp(t.elevation,m.data.min,m.data.max);});
      continue;
    }
    // (a reconstruction that sets its mounts one by one: those it has no source for stay as built, at rest;
    // each listed one at its bearing and, if given, its guns' elevations - nothing drawn at random)
    if(profile.secondaryExplicit){
      const b=profile.secondaryBearings?.[m.id],el=profile.secondaryElevations?.[m.id];
      turrets.train(m,b??m.rest);m.rel=m.target;m.guns.forEach((g,j)=>{g.elev=g.target=el?el[j%el.length]:0;});
      continue;
    }
    turrets.train(m,profile.secondaryBearings?.[m.id]??side*(20+rng()*140));m.rel=m.target;
    const [lo,hi]=profile.gunElevation?.[turrets.groupOf(m)]??[0,40],e=lo+rng()*(hi-lo);
    m.guns.forEach(g=>{g.elev=g.target=T.MathUtils.clamp(m.data.independent?e+(rng()-.5)*14:e,m.data.min,m.data.max);});
  }
  // A gunhouse stays seated on its barbette unless the drawing at the sinking shows it shifted (Bruno, Webb):
  // profile.wreckedMounts lifts and cants it.
  turrets.update(0);wreckMounts(ship,profile.wreckedMounts);ship.damageFrozen=true;ship.model.updateMatrixWorld(true);
  ship.lightGuns=trainLightGuns(ship,random((profile.seed??1)+91),{...profile.lightAA,engagement:profile.engagement,placed});
  damageFittings(ship,{directorsAtRest:!!profile.directorsAtRest,doraBurst:profile.doraBurst!==false});
  // A disabled director retains its earlier bearing; it need not agree with the last surviving battery.
  // These are static reconstruction poses, never firing or target-tracking orders.
  for(const d of turrets.directors){
    const bearing=profile.directorBearings?.[d.node.name];if(bearing===undefined)continue;
    d.rel=((bearing-d.rest+540)%360)-180;
    d.node.quaternion.copy(d.base).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-d.rel*D2R));
  }
  ship.model.updateMatrixWorld(true);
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
    // a gunhouse partly blown away (cut): its triangles beyond a plane are dropped - the plane's normal in the
    // mount's own frame [to the guns' left, up, along the guns], d metres out from the training axis; the guns stay
    // (the plating left shows its dark inside: patchMaterial's darkBack)
    if(w.cut){
      ship.model.updateMatrixWorld(true);
      const fwd=gunDirection(m),[a,b,c]=w.cut.normal;
      const n=new T.Vector3(0,1,0).cross(fwd).normalize().multiplyScalar(a).add(new T.Vector3(0,b,0)).addScaledVector(fwd,c).normalize();
      const toModel=ship.model.matrixWorld.clone().invert(),gunNodes=new Set(m.guns.map(g=>g.node)),meshes=[];
      m.node.traverse(o=>{if(!o.isMesh)return;for(let q=o;q&&q!==m.node;q=q.parent)if(gunNodes.has(q))return;meshes.push(o);});
      // the torn edge wanders ~0.4 m either side of the plane
      const field=p=>p.clone().sub(m.pivot).dot(n)-w.cut.d-.4*Math.sin(p.x*2.3+p.y*3.1)*Math.cos(p.z*2.7-p.y*1.7);
      for(const o of meshes)o.geometry=cutAway(o.geometry,toModel.clone().multiply(o.matrixWorld),field)??o.geometry;
    }
  }
  ship.model.updateMatrixWorld(true);
}

// A geometry with what lies where field(p) > 0 (p in the frame M takes it to) torn away: triangles across the edge
// are split into ~0.4 m pieces first, so that the edge follows the field's wander, then clipped on it. Every vertex
// attribute is carried over (interpolated on the cut), and the material groups. Null if nothing was lost.
function cutAway(g,M,field){
  const idx=g.index,count=idx?idx.count:g.attributes.position.count,names=Object.keys(g.attributes);
  const P=i=>new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(M);
  // a vertex is a blend of up to three source vertices: [[index, weight], ...]
  const value=(v,a,c)=>v.reduce((s,[i,wt])=>s+a.getComponent(i,c)*wt,0);
  const mix=(u,v,t)=>{const r=new Map();for(const [i,wt] of u)r.set(i,(r.get(i)??0)+wt*(1-t));for(const [i,wt] of v)r.set(i,(r.get(i)??0)+wt*t);return [...r];};
  const posOf=v=>v.reduce((s,[i,wt])=>s.addScaledVector(P(i),wt),new T.Vector3());
  const out=names.map(()=>[]),groups=g.groups.length?g.groups:[{start:0,count,materialIndex:0}],made=[];let lost=false;
  const emit=tri=>{for(const v of tri)names.forEach((k,j)=>{const a=g.attributes[k];for(let c=0;c<a.itemSize;c++)out[j].push(value(v,a,c));});};
  const clip=(tri,depth)=>{
    const p=tri.map(posOf),d=p.map(field);
    if(d.every(x=>x<=0)){emit(tri);return 3;}
    if(d.every(x=>x>0)&&Math.min(...d)>1.2){lost=true;return 0;}
    const edge=Math.max(p[0].distanceTo(p[1]),p[1].distanceTo(p[2]),p[2].distanceTo(p[0]));
    if(edge>.45&&depth<6){
      const m01=mix(tri[0],tri[1],.5),m12=mix(tri[1],tri[2],.5),m20=mix(tri[2],tri[0],.5);
      return clip([tri[0],m01,m20],depth+1)+clip([m01,tri[1],m12],depth+1)+clip([m20,m12,tri[2]],depth+1)+clip([m01,m12,m20],depth+1);
    }
    lost=true;
    // Sutherland-Hodgman against field <= 0, then a fan
    const poly=[];
    for(let k=0;k<3;k++){const a=tri[k],b=tri[(k+1)%3],da=d[k],db=d[(k+1)%3];
      if(da<=0)poly.push(a);if((da<=0)!==(db<=0))poly.push(mix(a,b,da/(da-db)));}
    let n=0;for(let k=1;k+1<poly.length;k++){emit([poly[0],poly[k],poly[k+1]]);n+=3;}
    return n;
  };
  for(const gr of groups){
    const start=out[0].length/g.attributes[names[0]].itemSize;let n=0;
    for(let t=gr.start;t<Math.min(count,gr.start+gr.count);t+=3)n+=clip([0,1,2].map(k=>[[idx?idx.getX(t+k):t+k,1]]),0);
    made.push({start,count:n,materialIndex:gr.materialIndex});
  }
  if(!lost)return null;
  const r=new T.BufferGeometry();
  names.forEach((k,j)=>{const a=g.attributes[k];r.setAttribute(k,new T.BufferAttribute(new Float32Array(out[j]),a.itemSize,a.normalized));});
  if(g.groups.length)for(const gr of made)r.addGroup(gr.start,gr.count,gr.materialIndex);
  r.computeBoundingBox();r.computeBoundingSphere();
  return r;
}

// Structures torn loose and hanging by what is left of their fastenings: each piece turns about the edge
// that still holds it. Which particular boat, searchlight or mount is shown so is illustrative.
// a sheet with a second face on its other side: every triangle again, wound the other way, its normals reversed
function twoFaced(g){
  const n=g.attributes.position.count,out=new T.BufferGeometry();
  for(const [name,a] of Object.entries(g.attributes)){
    const k=a.itemSize,v=new a.array.constructor(n*2*k);v.set(a.array.subarray(0,n*k));v.set(a.array.subarray(0,n*k),n*k);
    if(name==='normal')for(let i=n*k;i<2*n*k;i++)v[i]=-v[i];
    out.setAttribute(name,new T.BufferAttribute(v,k,a.normalized));
  }
  const ix=g.index?Array.from(g.index.array):[...Array(n).keys()],back=[];
  for(let t=0;t<ix.length;t+=3)back.push(ix[t]+n,ix[t+2]+n,ix[t+1]+n);
  out.setIndex([...ix,...back]);out.computeBoundingBox();out.computeBoundingSphere();g.dispose();
  return out;
}
// A lift platform thrown up by a bomb bursting under its edge is not a flat slab on a hinge: the burst domes it,
// it buckles across where it was bent up, its far side is ripped away round the hole and the torn lips are
// blown up and out, its free edges ragged, a few splinter holes. The plate's own triangles (geometry already in
// the model's coordinates) are split small enough to bend, moved, and those inside a tear dropped; their colours
// carry the char, blackest at the torn edges. Which crease and which lip is illustrative; the hole is where the
// bomb burst. c: {blast:[x,z], hole: radius (m), dome: height (m), bend: rise past the crease (m), seed}
// The bent and torn shape as a field over the plate (x, z in the model's coordinates): the rise of the plate at a
// point, how close it is to a torn lip, and whether the point was torn away - shared by the plate and its framing.
function plateField(h,box){
  const c=h.crumple,seed=c.seed??7,[bx,bz]=c.blast,R=c.hole??3.5,dome=c.dome??1.4,bend=c.bend??1.2;
  const z0=h.hinge[2],z1=Math.abs(box.min.z-z0)>Math.abs(box.max.z-z0)?box.min.z:box.max.z;
  const xc=(box.min.x+box.max.x)/2,hw=(box.max.x-box.min.x)/2,uc=.5+.12*noise2(seed,1,seed);
  const lipAt=(x,z)=>{const d=Math.hypot(x-bx,z-bz),a=Math.atan2(z-bz,x-bx),r=R*(1+.5*noise2(Math.cos(a)*2+5,Math.sin(a)*2+5,seed));return [d,r];};
  // a second, oblique fold from one free corner: sheet steel buckles along straight kinks, not in a smooth bowl
  const fa=.6+.5*noise2(seed,5,seed),fx=xc+hw*.35,fz=z0+(z1-z0)*.35,fnx=Math.cos(fa),fnz=Math.sin(fa);
  const holes=[0,1,2].map(k=>[box.min.x+hw*2*(.2+.6*(noise2(k*3.1,seed,seed)+.5)),z0+(z1-z0)*(.3+.4*(noise2(seed,k*2.7,seed)+.5)),.35+.3*(noise2(k,k,seed)+.5)]);
  const lip=(x,z)=>{const [d,r]=lipAt(x,z);return Math.min(1.4,Math.max(0,1-(d-r)/2.2));};
  return {seed,z0,z1,xc,hw,box,lip,hole:(x,z)=>{const [d,r]=lipAt(x,z);return d/r;},
    rise(x,z){
      const u=Math.min(1,Math.max(0,(z-z0)/(z1-z0))),[d]=lipAt(x,z),l=lip(x,z);
      return dome*Math.exp(-d*d/(2*16))+bend*Math.max(0,u-uc)                     // domed by the burst, bent past the crease
        -.45*Math.max(0,(x-fx)*fnx+(z-fz)*fnz)                                     // folded down past the oblique kink
        -.55*Math.pow(Math.min(1,Math.abs(x-xc)/hw),3)                             // the free sides sagging
        +.6*noise2(x/1.8,z/1.8,seed)+.22*noise2(x/.7,z/.7,seed+3)                  // buckled and dented
        +1.6*l*l;                                                                   // the torn lips blown up and out
    },
    // round the hole, along the free edges (not the hinge), and a few splinter holes
    torn(x,z,inset=0){
      const [d,r]=lipAt(x,z);if(d<r)return true;
      const edge=Math.min(x-box.min.x,box.max.x-x,Math.abs(z1-z)),rag=.2+.9*(noise2(x/1.3,z/1.3,seed+5)+.5);
      if(edge<rag+inset)return true;
      return holes.some(([hx,hz,hr])=>Math.hypot(x-hx,z-hz)<hr*(1+.6*noise2(x*3,z*3,seed)));
    }};
}
function crumplePlate(g,h,box){
  g=splitLong(g,new T.Matrix4(),[box],h.crumple.maxEdge??.6);
  if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()]);
  const p=g.attributes.position,n=p.count,F=plateField(h,box);
  // (lifted and tilted, the plate is no longer where the battle field chars the deck: the planking burnt
  // through to the steel, black at the torn lips, is carried by its own colours)
  const col=new Float32Array(n*3);let y=0;
  for(let i=0;i<n;i++){
    const x=p.getX(i),z=p.getZ(i);y+=p.getY(i);
    p.setY(i,p.getY(i)+F.rise(x,z));
    const ch=Math.min(.75,Math.max(.1,.35+.7*noise2(x/2.6,z/2.6,F.seed+9)))*(1-.6*F.lip(x,z));
    col[3*i]=ch*1.05;col[3*i+1]=ch;col[3*i+2]=ch*.92;
  }
  F.level=y/n;
  const ix=g.index.array,keep=[];
  for(let t=0;t<ix.length;t+=3){
    let x=0,z=0;for(let k=0;k<3;k++){x+=p.getX(ix[t+k])/3;z+=p.getZ(ix[t+k])/3;}
    if(!F.torn(x,z))keep.push(ix[t],ix[t+1],ix[t+2]);
  }
  g.setIndex(keep);g.setAttribute('color',new T.BufferAttribute(col,3));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  g.userData.field=F;
  return g;
}

// What is under a lift platform and holds it in its trunk, after Hiryū's (Draminski, Anatomy of the Ship: The
// Aircraft Carrier Hiryū, 2022, B1/31-34 and p.19): the platform a shallow closed box - its plate on internal
// girders, plated underneath, deep (~1.1 m) at its fore and after ends and ~0.7 m at its sides where the wire
// ropes are made fast at the corners, ~0.3 m in the middle; steel ropes from those corners up to pulleys at the
// top of the trunk and down to counterweights running in guides on the trunk's side walls, wound on drums with the
// motors in the pit under the lower hangar. ASSUMED the same for Akagi's amidships lift (added in the 1935-38
// reconstruction; no drawing of it found). Thrown up and torn: the bottom plating ripped open wider than the top
// round the burst, showing the girders inside; the ropes snapped at the platform and at the pulleys; the after
// guides torn off the wall. Spacing of the girders and guides illustrative.
const quad=(P,C,a,b,c,d,v)=>{for(const t of [[a,b,c],[a,c,d],[a,c,b],[a,d,c]])for(const q of t){P.push(q.x,q.y,q.z);C.push(v,v*.62,v*.45);}};
function strip(P,C,line,off,v){   // a two-sided ribbon along a polyline, each point offset by off(i) for its other edge
  for(let i=0;i+1<line.length;i++)if(line[i]&&line[i+1])quad(P,C,line[i],line[i+1],line[i+1].clone().add(off(i+1)),line[i].clone().add(off(i)),v);
}
function steelMesh(P,C,material,name){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const m=new T.Mesh(g,material);m.name=name;m.matrixAutoUpdate=false;m.castShadow=m.receiveShadow=true;m.userData.crumpled=true;
  return m;
}
// the box's depth under its plate at a point: deep at the ends and the sides, shallow in the middle (B1/32-33)
function boxDepth(F,x,z){
  const {box,z0,z1}=F,sm=(t)=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
  const ends=Math.min(Math.abs(z-z0),Math.abs(z-z1)),sides=Math.min(x-box.min.x,box.max.x-x);
  return Math.max(1.1-.8*sm((ends-2.5)/1.5),.7-.4*sm((sides-1.5)/1));
}
function plateFraming(F,material){
  const P=[],C=[],{box,z0,z1,xc,hw}=F,zl=Math.min(z0,z1),zh=Math.max(z0,z1);
  const top=(x,z)=>new T.Vector3(x,F.level+F.rise(x,z)-.01,z);
  const at=(x,z)=>F.torn(x,z,-.15)?null:top(x,z);
  const bottom=(x,z)=>top(x,z).add(new T.Vector3(0,-boxDepth(F,x,z),0));
  const shade=(x,z)=>Math.max(.16,Math.min(.55,.36+.35*noise2(x/1.6,z/1.6,F.seed+41)))*(1-.5*F.lip(x,z));
  // the bottom plating, ripped open wider than the top round the burst and along the torn edges
  const keepBottom=(x,z)=>!F.torn(x,z,.35)&&F.hole(x,z)>1.3;
  for(let x=box.min.x;x<box.max.x;x+=.4)for(let z=zl;z<zh;z+=.4){
    const c=[[x,z],[x+.4,z],[x+.4,z+.4],[x,z+.4]];
    if(c.every(([a,b])=>keepBottom(a,b))){const [p,q,r,t]=c.map(([a,b])=>bottom(a,b));quad(P,C,p,q,r,t,shade(x,z)*.8);}
  }
  // girders inside the box, top plate to bottom plate: fore and aft every ~3 m, athwartships every ~1.5 m
  const web=(pts)=>strip(P,C,pts,(i)=>pts[i]?bottom(pts[i].x,pts[i].z).sub(pts[i]):new T.Vector3(),.3);
  for(let x=xc-hw+1.5;x<xc+hw-.5;x+=3){const pts=[];for(let z=zl;z<=zh;z+=.25)pts.push(at(x,z));web(pts);}
  for(let k=1;;k++){const z=z0+Math.sign(z1-z0)*1.5*k;if(Math.abs(z-z0)>Math.abs(z1-z0))break;
    const pts=[];for(let x=box.min.x;x<=box.max.x;x+=.25)pts.push(at(x,z));web(pts);}
  // the box's sides along its edges, torn where the edge is
  for(const x of [box.min.x+.25,box.max.x-.25]){const pts=[];for(let z=zl;z<=zh;z+=.25)pts.push(at(x,z));web(pts);}
  for(const z of [z0+Math.sign(z1-z0)*.25,z1-Math.sign(z1-z0)*.25]){const pts=[];for(let x=box.min.x;x<=box.max.x;x+=.25)pts.push(at(x,z));web(pts);}
  return steelMesh(P,C,material,'lift-framing');
}
// a wire rope from where it was made fast at a corner of the box, snapped: it hangs down (in the plate's frame
// before it was thrown up: `down`), its broken end swinging out
function rope(P,p0,down,L,swing){
  const pts=[];for(let i=0;i<=10;i++){const s=i/10;pts.push(p0.clone().addScaledVector(down,L*s).addScaledVector(swing,s*s));}
  const g=new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.022,5,false).toNonIndexed(),pos=g.attributes.position.array;
  for(let i=0;i<pos.length;i++)P.push(pos[i]);
}
function hoistRopes(F,down,material){
  const P=[],{box,z0,z1,seed}=F;let k=0;
  for(const [cx,cz] of [[box.min.x,z0],[box.max.x,z0],[box.min.x,z1],[box.max.x,z1]]){
    // the corner itself may be torn away: the rope stays with what is left nearest it
    let p=null;for(let s=0;s<1&&!p;s+=.04){const x=cx+(F.xc-cx)*s,z=cz+((z0+z1)/2-cz)*s;if(!F.torn(x,z,.3))p=new T.Vector3(x,F.level+F.rise(x,z)-boxDepth(F,x,z),z);}
    if(!p)continue;k++;
    rope(P,p,down,2.5+3*(noise2(k*1.7,seed,seed+50)+.5),new T.Vector3(noise2(k,1,seed+51),0,noise2(1,k,seed+52)).multiplyScalar(1.6));
  }
  if(!P.length)return null;
  const C=[];for(let i=0;i<P.length;i+=3)C.push(.16,.12,.1);
  return steelMesh(P,C,material,'lift-ropes');
}
// the trunk's side walls: counterweight guides (channels) from the flight deck down past the upper hangar, a pulley
// at the top of each, its rope snapped and hanging; the after guides, by the burst, torn off the wall at the top
// and bent out into the trunk (ship coordinates: they stay with the hull)
function wellRails(F,material){
  const P=[],C=[],{box,z0,z1,level,seed}=F,down=new T.Vector3(0,-1,0),along=new T.Vector3(0,0,1);
  let k=0;
  for(const u of [.15,.38,.62,.85])for(const s of [-1,1]){
    k++;
    const z=z0+(z1-z0)*u,x=s<0?box.min.x-.05:box.max.x+.05,torn=u>.5,inward=new T.Vector3(-s,0,0),pts=[];
    for(let i=0;i<=16;i++){const d=6.5*i/16,free=torn?Math.max(0,1-d/2.6):0;
      pts.push(new T.Vector3(x-s*1.5*free*free,level-.45-d+.25*free*free,z+(z1-z0)*.06*free));}
    // the channel: its back against the wall, two flanges standing out into the trunk
    strip(P,C,pts.map(p=>p.clone().addScaledVector(along,-.18)),()=>along.clone().multiplyScalar(.36),.12);
    for(const o of [-.18,.18])strip(P,C,pts.map(p=>p.clone().addScaledVector(along,o)),()=>inward.clone().multiplyScalar(.22),.1);
    // the pulley at its head, and the rope off it, snapped
    const head=pts[0].clone().addScaledVector(inward,.35),wheel=new T.CylinderGeometry(.24,.24,.1,16).toNonIndexed();
    wheel.rotateZ(Math.PI/2);wheel.translate(head.x,head.y,head.z);
    const wp=wheel.attributes.position.array;for(let i=0;i<wp.length;i+=3){P.push(wp[i],wp[i+1],wp[i+2]);C.push(.1,.062,.045);}
    const r0=P.length;rope(P,head.clone().add(new T.Vector3(0,-.24,0)),down,1.5+3.5*(noise2(k*2.3,seed,seed+60)+.5),new T.Vector3(-s*.6,0,noise2(k,2,seed+61)*.8));
    for(let i=r0;i<P.length;i+=3)C.push(.16,.12,.1);
  }
  return steelMesh(P,C,material,'lift-rails');
}
// The underside of a crumpled platform: the same torn sheet facing down, bare steel without the deck's planking -
// red-lead primer scorched black and rust, the shadow lines of its framing (frames every ~1.5 m athwartships,
// girders every ~3 m fore and aft; the spacing illustrative). The deck's texture would show planks under it.
const UNDER=new Map();
function undersidePlate(part){
  const g=part.geometry.clone(),p=g.attributes.position,nr=g.attributes.normal,ix=g.index.array,col=new Float32Array(p.count*3);
  for(let k=0;k<nr.array.length;k++)nr.array[k]=-nr.array[k];
  for(let t=0;t<ix.length;t+=3){const s=ix[t+1];ix[t+1]=ix[t+2];ix[t+2]=s;}
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),fx=Math.abs(((z/1.5)%1+1)%1-.5),gx=Math.abs(((x/3)%1+1)%1-.5);
    const frame=(fx>.42?.45:1)*(gx>.44?.5:1),m=.5+.45*noise2(x/1.4,z/1.4,31)+.25*noise2(x/.4,z/.4,37);
    const v=Math.max(.12,Math.min(1,m))*frame;
    col[3*i]=v*1.0;col[3*i+1]=v*.62;col[3*i+2]=v*.45;
  }
  g.setAttribute('color',new T.BufferAttribute(col,3));g.index.needsUpdate=true;
  const base=part.material;
  if(!UNDER.has(base)){const m=copyMaterial(base);m.onBeforeCompile=base.onBeforeCompile;m.customProgramCacheKey=base.customProgramCacheKey;
    m.map=null;m.normalMap=null;m.aoMap=null;m.roughnessMap=null;m.color.setRGB(1,1,1);m.roughness=1;m.metalness=0;m.vertexColors=true;
    m.side=T.FrontSide;UNDER.set(base,m);}
  const u=new T.Mesh(g,UNDER.get(base));u.name=part.name+':underside';u.matrixAutoUpdate=false;u.matrix.copy(part.matrix);
  u.castShadow=u.receiveShadow=true;u.userData.crumpled=true;
  return u;
}
function hangParts(ship,list=[]){
  if(!list.length)return [];
  const skip=o=>armament(o)||!visible(o)||/flag|PROP_|propeller|rudder/i.test(o.name);
  const boxes=list.map(h=>h.box?new T.Box3(new T.Vector3(...h.box[0]),new T.Vector3(...h.box[1])):new T.Box3());
  const groups=detachParts(ship,boxes.map((b,i)=>list[i].cut?new T.Box3():b),skip,list.map(h=>h.minSize??0));
  // a plate that is one mesh with the plating round it (a carrier's lift platform) is cut out by planes (cut: true);
  // lifted, its underside is in view: given one of its own, the same plate facing the other way with its normals
  // turned (a back face would be drawn as the dark inside of torn plating). soot: how black the fire left it
  // (applyBattleDamage); burnt steel is matte.
  const matte=new Map();
  list.forEach((h,i)=>{if(!h.cut)return;
    const keep={geometry:new Map()};ship.model.traverse(o=>{if(o.isMesh)keep.geometry.set(o,o.geometry);});
    groups[i]=cutOut(ship,boxes[i],skip,keep);
    const unders=[];let framed=false;
    for(const part of groups[i]){
      if(h.crumple){part.geometry.applyMatrix4(part.matrix);part.matrix.identity();part.geometry=crumplePlate(part.geometry,h,boxes[i]);part.userData.crumpled=true;
        const F=part.geometry.userData.field;delete part.geometry.userData.field;
        const under=undersidePlate(part);unders.push(under);
        // (its framing, ropes and the well's rails once per platform: inferred, see plateFraming)
        if(h.crumple.framing!==false&&!framed){framed=true;
          const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(...h.axis).normalize(),h.angle*D2R).invert();
          unders.push(plateFraming(F,under.material));
          const ropes=hoistRopes(F,new T.Vector3(0,-1,0).applyQuaternion(tilt),under.material);if(ropes)unders.push(ropes);
          // (the trunk's guides and pulleys, wellRails, wait for the trunk's walls: the hangar interior has none, and
          // standing free in the hangar they read as posts)
          if(h.crumple.trunk)ship.model.add(wellRails(F,under.material));}}
      else part.geometry=twoFaced(part.geometry);
      if(!h.soot)continue;
      if(!matte.has(part.material)){const m=copyMaterial(part.material);m.onBeforeCompile=part.material.onBeforeCompile;
        m.customProgramCacheKey=part.material.customProgramCacheKey;m.roughnessMap=null;m.roughness=.95;m.metalness=0;m.vertexColors=true;matte.set(part.material,m);}
      part.material=matte.get(part.material);if(h.crumple)part.material.side=T.FrontSide;
    }
    groups[i].push(...unders);});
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
    return {label:h.label,parts:groups[i].length,pivot,soot:h.soot??0};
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

// Only explicitly identified hit mounts may lose weapon plating. Never cut the trunnions, barrels,
// blast bags or neighbouring AA riders with a hull-wide damage zone. Armour gets a small rigid rim;
// a light shield can curl. The projectile's exact entry surface is a documented reconstruction limit.
function cutWeaponPlating(ship,profile){
  const holes=[];
  for(const site of profile.weaponHoles??[]){
    const m=ship.turrets.mounts.find(m=>m.id===site.mount);if(!m)continue;
    const meshes=[];m.node.traverse(o=>{
      if(!o.isMesh||!visible(o)||o.userData.flexibleBlastBag)return;
      if(!site.anyPart&&!/#(?:auxiliary_caliber_turret|main_caliber_turret|aa_turret)_/.test(o.name))return;
      for(let p=o.parent;p&&p!==m.node;p=p.parent)if(m.guns.some(g=>g.node===p))return;
      // A small AA gun riding on a secondary turret is a separate weapon, not its armoured shell.
      if(site.kind==='armor'&&/#aa_turret_/.test(o.name))return;
      meshes.push(o);
    });
    const fwd=gunDirection(m),left=new T.Vector3(0,1,0).cross(fwd).normalize();
    let origin=m.pivot.clone().addScaledVector(fwd,site.along??0).addScaledVector(left,site.across??0).add(new T.Vector3(0,site.up??0,0));
    let dir=left.multiplyScalar(-Math.sign(site.across||1));
    // along a gun's own bore from its trunnion: where a gun left beyond its travel goes through the plate
    if(site.gun!=null){
      const g=m.guns[site.gun],inv=ship.model.matrixWorld.clone().invert(),box=new T.Box3();ship.model.updateMatrixWorld(true);
      origin=g.node.getWorldPosition(new T.Vector3()).applyMatrix4(inv);
      g.node.traverse(o=>{if(o.isMesh)box.expandByObject(o);});
      dir=box.getCenter(new T.Vector3()).applyMatrix4(inv).sub(origin).normalize();
    }
    const hit=caster(ship,meshes)(origin,dir,20);if(!hit)continue;
    const h={site,centre:hit.point,normal:hit.normal,r:new T.Vector3().setScalar(Math.max(...site.r,site.depth)*1.5),removed:0,mount:m};
    prepareCut(h,100+holes.length);
    for(const mesh of meshes)cutPlating(mesh,[h]);
    if(h.removed)holes.push(h);
  }
  return holes;
}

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
    // in the gunhouse's own frame: along its guns (- behind), across (+ to the guns' left), up; cast from behind
    // at the rear wall (default), down onto the roof (top), back at the face (face) or in at a side (side)
    const left=new T.Vector3(0,1,0).cross(fwd).normalize();
    const origin=m.pivot.clone().addScaledVector(fwd,c.along).addScaledVector(left,c.across??0).add(new T.Vector3(0,c.up,0));
    const dir=c.top?new T.Vector3(0,-1,0):c.face?fwd.clone().negate():c.side?left.clone().multiplyScalar(-Math.sign(c.across||1)):fwd.clone();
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
  ship.model.updateMatrixWorld(true);
  const modelInverse=ship.model.matrixWorld.clone().invert();
  for(const part of profile.missingParts??[]){
    const re=new RegExp(part.pattern);
    ship.model.traverse(o=>{if(!o.isMesh||!re.test(o.name))return;
      // Imported meshes are recentered locally and may now ride on a rotated director.
      // A local geometry bound is not its height above the ship's baseline.
      o.geometry.computeBoundingBox();
      const box=o.geometry.boundingBox.clone().applyMatrix4(modelInverse.clone().multiply(o.matrixWorld));
      // (part.box: only the parts whose middle lies in it - one turret of several named alike, Roma's No.2)
      if(part.box){const c=box.getCenter(new T.Vector3()),[lo,hi]=part.box;if(c.x<lo[0]||c.x>hi[0]||c.y<lo[1]||c.y>hi[1]||c.z<lo[2]||c.z>hi[2])return;}
      if(box.min.y>=(part.above??-Infinity))o.visible=false;
    });
  }
  // Structures shot away whole, inside a box of the model (Bismarck's foremast above the tower top, Webb): the
  // triangles of the hull's own meshes whose middle lies in it are dropped; what stands below the box stays, a stump.
  for(const part of profile.missingRegions??[]){
    const [lo,hi]=part.box,c=new T.Vector3(),p=new T.Vector3(),meshes=[];
    const inside=v=>v.x>lo[0]&&v.x<hi[0]&&v.y>lo[1]&&v.y<hi[1]&&v.z>lo[2]&&v.z<hi[2];
    ship.model.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!armament(o)&&!o.userData.flexibleBlastBag)meshes.push(o);});
    // a long member (a pole modelled as a few triangles from its foot to its truck) is cut through at a level, not
    // judged by its middle: what is above the plane goes, the stump below stays
    if(part.plane!=null){const keep={geometry:new Map(meshes.map(o=>[o,o.geometry])),visible:new Map()};
      splitWreckPlane(ship,'y',part.plane,inside,o=>armament(o)||!!o.userData.flexibleBlastBag,keep);continue;}
    for(const o of meshes){
      const g=o.geometry,pos=g.attributes.position,ix=g.index,n=ix?ix.count:pos.count,W=modelInverse.clone().multiply(o.matrixWorld),kept=[];let cut=0;
      for(let t=0;t<n;t+=3){
        const v=[0,1,2].map(j=>ix?ix.getX(t+j):t+j);c.set(0,0,0);for(const i of v)c.add(p.fromBufferAttribute(pos,i).applyMatrix4(W));
        if(inside(c.multiplyScalar(1/3))){cut++;continue;}kept.push(...v);
      }
      if(cut)o.geometry=compactIndexed(g,kept);
    }
  }
  // fire-control positions shot away: the hood with its rangefinder gone, the ring it turned on left open
  {const mains=(ship.turrets?.directors??[]).filter(d=>d.group==='main').sort((a,b)=>b.pivot.y-a.pivot.y);
    const pick={foretop:mains[0],conning:mains.find(d=>d.pivot.z>30&&d!==mains[0]),after:mains.find(d=>d.pivot.z<0)};
    for(const id of profile.lostDirectors??[])if(pick[id])pick[id].node.visible=false;}const hanging=hangParts(ship,profile.hanging);ship.model.updateMatrixWorld(true);mark('hang');
  const foldedVertices=foldPlating(ship,profile.folds),holes=anchorHoles(ship,profile,zoneHoles(profile,random((profile.seed??1)+13))),materials=new Map(),report={profile:id,holes:[],removed:0,triangles:0,foldedVertices};
  ship.damageWorldInverse={value:ship.model.matrixWorld.clone().invert()};
  ship.damageResponse=profile.motion;
  mark('holes');holes.forEach(prepareCut);
  // (a crumpled plate thrown up keeps its own torn edges and char: crumplePlate)
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!armament(o)&&!o.userData.crumpled&&!/flag|PROP_|propeller|rudder/i.test(o.name))meshes.push(o);});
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
  const weaponHoles=cutWeaponPlating(ship,profile);
  mark('cut');
  // Rays see the cut plating (open holes) and the guns; flags, glass and propellers are ignored.
  const solid=[];ship.model.traverse(o=>{if(o.isMesh&&visible(o)&&!o.material.transparent&&!/flag|PROP_|propeller|rudder/i.test(o.name))solid.push(o);});
  const rng=random(profile.seed??1),cast=caster(ship,solid);
  const craters=placeCraters(ship,profile,[...holes,...weaponHoles],cast,rng),fires=placeFires(ship,profile,holes,craters,cast,rng);
  mark('craters+fires');ship.battleUniforms={uDamageWorldInverse:ship.damageWorldInverse,...bakeBattleField(ship,{zones:profile.char,splinters:profile.splinters,fires,strafe:profile.strafe,
    deck:{wood:profile.woodDeckBelow??0,zones:profile.deckWreck??[]},
    craters:craters.map(c=>({...c,centre:c.centre.toArray(),normal:c.normal.toArray()}))})};
  mark('bake');const surface=(m,kind)=>patchBattleSurface(m,ship,patch,kind);
  const armour=new Map(),skin=(o,kind,map)=>{const base=o.material;if(!map.has(base)){const m=copyMaterial(base);m.vertexColors=true;surface(m,kind);map.set(base,m);}o.material=map.get(base);};
  for(const mesh of meshes)if(mesh.visible)skin(mesh,'plating',materials);mark('skin');
  // a part thrown up out of a fire black with soot (hanging soot: 0..1), through its vertex colours (a copy: the
  // damage cache may hold the arrays)
  for(const h of hanging)if(h.soot)h.pivot.traverse(o=>{const c=o.geometry?.attributes?.color;if(!o.isMesh||!c)return;
    const d=c.clone();for(let k=0;k<d.array.length;k++)d.array[k]*=1-.85*h.soot;o.geometry.setAttribute('color',d);});
  // Generic damage keeps weapon topology. Only profile.weaponHoles above cuts explicitly named gun shields.
  ship.model.traverse(o=>{if(!o.isMesh||!visible(o)||!armament(o))return;neutralColours(o);skin(o,'armour',armour);});
  ship.skinMaterials=ship.skinMaterials.map(m=>materials.get(m)??m);
  report.structure=addInternalStructure(ship,holes,surface);mark('structure');
  report.weapons=weaponHoles.map(h=>({mount:h.mount.id,label:h.site.label,point:h.centre.toArray(),removed:h.removed,
    kind:h.site.kind,thickness:h.thickness,structure:addInternalStructure(ship,[h],surface,h.mount.node),
    confidence:'hit mount reported; entry surface and contour inferred'}));
  // the decks and compartments behind the plating, where the sides and decks are open (ship-interior.js)
  if(profile.interior){ship.interiorSpec=profile.interior;ship.interior=buildInterior(ship,profile.interior,m=>surface(m,'interior'));report.interior=ship.interior.triangles;}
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
  report.hanging=hanging.map(({label,parts})=>({label,parts}));report.craters=craters.length;report.fires=fires.length;report.debris=debris?.pieces??0;
  report.holes=holes.map(h=>({name:h.site.label,point:h.centre.toArray(),removed:h.removed,kind:h.site.kind??'shell',edges:h.edges.length,rimTriangles:h.rimTriangles,interiorTriangles:h.interiorTriangles,confidence:'zone supported; contour inferred'}));ship.damageReport=report;
}
