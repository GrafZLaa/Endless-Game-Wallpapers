// Light AA guns left where their crews were killed or driven off: every mount trained its own way and its
// guns at their own elevation, not the parade-ground rest of the model. Yamato's 25 mm and 13 mm mounts are
// separate objects (mount, gun cradle, barrels); Bismarck's 3.7 cm and 2 cm mounts were
// joined into HULL and are separated here by material and connectivity. Bearings and angles are illustrative.
import * as T from 'three';
import { compactIndexed } from './geometry-compact.js';

const D2R=Math.PI/180;

// connected pieces (by shared vertex positions) of a mesh's triangles, in model coordinates
function pieces(mesh,toModel){
  const g=mesh.geometry,pos=g.attributes.position,index=g.index,n=index?index.count:pos.count,vertex=t=>index?index.getX(t):t;
  const W=new T.Matrix4().multiplyMatrices(toModel,mesh.matrixWorld),p=new T.Vector3();
  const key=i=>{p.fromBufferAttribute(pos,i).applyMatrix4(W);return `${Math.round(p.x*500)},${Math.round(p.y*500)},${Math.round(p.z*500)}`;};
  const parent=new Map(),find=k=>{while(parent.get(k)!==k){parent.set(k,parent.get(parent.get(k)));k=parent.get(k);}return k;};
  const roots=[];
  for(let t=0;t<n;t+=3){
    const ks=[key(vertex(t)),key(vertex(t+1)),key(vertex(t+2))];
    for(const k of ks)if(!parent.has(k))parent.set(k,k);
    parent.set(find(ks[1]),find(ks[0]));parent.set(find(ks[2]),find(ks[0]));roots.push(ks[0]);
  }
  const by=new Map();
  for(let t=0;t<n;t+=3){
    const r=find(roots[t/3]);if(!by.has(r))by.set(r,{mesh,list:[],box:new T.Box3(),W});
    const e=by.get(r);for(let j=0;j<3;j++){const v=vertex(t+j);e.list.push(v);e.box.expandByPoint(p.fromBufferAttribute(pos,v).applyMatrix4(W));}
  }
  return [...by.values()];
}

// sampled vertices of a piece in model coordinates
function points(piece,max=400){
  const pos=piece.mesh.geometry.attributes.position,ids=piece.list??Array.from({length:pos.count},(_,i)=>i),step=Math.max(1,Math.floor(ids.length/max)),out=[];
  for(let i=0;i<ids.length;i+=step)out.push(new T.Vector3().fromBufferAttribute(pos,ids[i]).applyMatrix4(piece.W));
  return out;
}

// horizontal direction of the barrels: principal axis of the gun points, pointing to the end farther from the axis
function heading(pts,axis){
  if(pts.length<3)return null;
  let cx=0,cz=0;for(const v of pts){cx+=v.x;cz+=v.z;}cx/=pts.length;cz/=pts.length;
  let xx=0,zz=0,xz=0;for(const v of pts){const a=v.x-cx,b=v.z-cz;xx+=a*a;zz+=b*b;xz+=a*b;}
  const ang=.5*Math.atan2(2*xz,xx-zz),u=new T.Vector3(Math.cos(ang),0,Math.sin(ang));
  let lo=Infinity,hi=-Infinity;for(const v of pts){const s=(v.x-axis.x)*u.x+(v.z-axis.z)*u.z;lo=Math.min(lo,s);hi=Math.max(hi,s);}
  return hi>=-lo?u:u.negate();
}

// a separated piece becomes a mesh of its own (the template geometry is shared between ships: copies only)
function own(piece,frame){
  const m=new T.Mesh(compactIndexed(piece.mesh.geometry,piece.list),piece.mesh.material);
  m.name='vehicle#aa_turret_light_'+piece.mesh.name;m.castShadow=piece.mesh.castShadow;m.receiveShadow=piece.mesh.receiveShadow;
  m.matrixAutoUpdate=false;m.matrix.copy(frame).multiply(piece.W);return m;
}

function underMount(o){for(let p=o.parent;p;p=p.parent)if(/^(?:mount:|axis:)/.test(p.name))return true;return false;}

function collectYamato(model,toModel){
  // mounts (aa_turret), cradles (aa_gun) and loose barrels that no trainable mount owns; which barrel belongs
  // to which mount is decided by distance, not by file order
  const base=[],guns=[];
  model.traverse(o=>{
    if(!o.isMesh||!o.visible||underMount(o))return;const m=/#(aa_turret|aa_gun|gun_barrel)_/.exec(o.name);if(!m)return;
    const W=new T.Matrix4().multiplyMatrices(toModel,o.matrixWorld),box=new T.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(W);
    (m[1]==='aa_turret'?base:guns).push({mesh:o,list:null,W,box});
  });
  return cluster(base,guns,3.2);
}

// pieces of one mounting lie within a couple of metres of each other; guns go to the nearest mounting
function cluster(base,guns,reach){
  const mounts=[],c=new T.Vector3(),d=new T.Vector3();
  for(const p of base.sort((a,b)=>b.box.getSize(c).length()-a.box.getSize(d).length())){
    const pc=p.box.getCenter(new T.Vector3());
    const m=mounts.find(m=>{const mc=m.box.getCenter(c);return Math.hypot(mc.x-pc.x,mc.z-pc.z)<1.6&&Math.abs(mc.y-pc.y)<1.6;});
    if(m){m.base.push(p);m.box.union(p.box);}else mounts.push({base:[p],guns:[],box:p.box.clone()});
  }
  for(const p of guns){
    if(p.box.getSize(c).length()>7)continue;
    const pc=p.box.getCenter(new T.Vector3());let best=null,bd=reach;
    for(const m of mounts){const mc=m.box.getCenter(c),dd=Math.hypot(mc.x-pc.x,mc.z-pc.z)+Math.abs(mc.y-pc.y)*.5;if(dd<bd){bd=dd;best=m;}}
    if(best)best.guns.push(p);
  }
  return mounts;
}

function collectBismarck(model,toModel){
  const BASE=/turret_sockellafette30|turret_vierlingslafette|turret_skc30_lc30/,GUN=/gun_37mm_skc30|mg_c38|mg_c30|rifled_barrel/;
  const base=[],guns=[];
  model.traverse(o=>{
    if(!o.isMesh||!o.visible)return;let hull=false;for(let p=o;p;p=p.parent)if(p.name==='HULL')hull=true;if(!hull)return;
    const f=o.material.userData.mapFile??'';
    if(BASE.test(f))base.push(...pieces(o,toModel));else if(GUN.test(f))guns.push(...pieces(o,toModel));
  });
  return cluster(base,guns,2.6);
}

// The last target of a mount still fighting (profile.engagement): where its guns were pointing when its crew was
// killed, driven off or ordered off. kinds (shares in spec): 'low' - torpedo bombers running in low on one side
// (spec.low.side: +1 port, -1 starboard), followed by the mounts on that side and, over the bow and the
// quarter, by a few on the other; 'dive' - dive bombers above, most of them diving along the ship; 'strafe' -
// fighters at middle heights; 'stowed' - a mount abandoned early (spec.stowed.z: the stretch of deck where the
// crews were killed at the start), left fore and aft and level. Neighbouring mounts never point alike: a mount
// within spec.spread.radius of another is re-aimed until it differs by spec.spread.bearing or .elevation.
// Returns { bearing (deg from the bow, starboard +), elevation (deg) }. at: the mount in ship coordinates
// (+x port). arc: [lo, hi] degrees off the bow over its own side that the mount can bear (default 5-175).
export function lastEngagement(rng,at,spec,placed=[],arc=[5,175]){
  const side=at.x>2?-1:at.x<-2?1:0;   // bearing sign of the mount's own side (port negative)
  const own=(lo,hi)=>{const b=lo+rng()*(hi-lo);return side?side*b:(rng()<.5?-1:1)*b;};
  const clampArc=b=>side?side*Math.min(arc[1],Math.max(arc[0],Math.abs(b))):b;
  const pick=()=>{
    if(spec.stowed&&at.z>spec.stowed.z[0]&&at.z<spec.stowed.z[1]&&rng()<spec.stowed.share)
      return {bearing:clampArc((rng()<.5?0:180)+(rng()-.5)*20),elevation:-2+rng()*10};
    const r=rng(),low=spec.low,lowSide=low.side>0?-1:1;
    if(r<low.share){
      const e=low.elevation[0]+rng()*(low.elevation[1]-low.elevation[0]);
      // a mount on the attacked side bears on them anywhere abeam; one on the far side only across the bow or stern
      if(!side||side===lowSide)return {bearing:clampArc(lowSide*(25+rng()*130)),elevation:e};
      return {bearing:clampArc(side*(rng()<.5?5+rng()*30:145+rng()*30)),elevation:e+4};
    }
    if(r<low.share+spec.dive.share){
      const e=spec.dive.elevation[0]+rng()*(spec.dive.elevation[1]-spec.dive.elevation[0]);
      const b=rng()<spec.dive.along?(rng()<.5?5+rng()*35:140+rng()*35):arc[0]+rng()*(arc[1]-arc[0]);
      return {bearing:clampArc(side?side*b:own(0,180)),elevation:e};
    }
    const e=spec.strafe.elevation[0]+rng()*(spec.strafe.elevation[1]-spec.strafe.elevation[0]);
    return {bearing:clampArc(own(arc[0],arc[1])),elevation:e};
  };
  const sp=spec.spread??{radius:9,bearing:14,elevation:10};
  let t=pick();
  for(let i=0;i<8;i++){
    const clash=placed.some(o=>Math.hypot(o.x-at.x,o.z-at.z)<sp.radius&&Math.abs(((o.bearing-t.bearing+540)%360)-180)<sp.bearing&&Math.abs(o.elevation-t.elevation)<sp.elevation);
    if(!clash)break;t=pick();
  }
  placed.push({x:at.x,z:at.z,...t});
  return t;
}

export function trainLightGuns(ship,rng,{elevation=[0,25],wrecked=.15,engagement=null,placed=[],atRest=false}={}){
  // (a reconstruction with no source for them leaves them as built rather than choose for them)
  if(atRest)return {trained:0,atRest:true};
  const model=ship.model;model.updateMatrixWorld(true);
  const toModel=model.matrixWorld.clone().invert();
  const mounts=ship.id==='yamato'?collectYamato(model,toModel):ship.id==='bismarck'?collectBismarck(model,toModel):[];
  for(const m of mounts)for(const p of [...m.base,...m.guns])if(!p.W)p.W=new T.Matrix4().multiplyMatrices(toModel,p.mesh.matrixWorld);
  const taken=new Map(),up=new T.Vector3(0,1,0);let trained=0;
  for(const m of mounts){
    const box=new T.Box3();for(const p of m.base)box.union(p.box??new T.Box3().setFromBufferAttribute(p.mesh.geometry.attributes.position).applyMatrix4(p.W));
    const axis=box.getCenter(new T.Vector3()),gunPts=m.guns.flatMap(p=>points(p));
    const u=heading(gunPts.length?gunPts:m.base.flatMap(p=>points(p)),axis);if(!u)continue;
    // outboard mounts are found trained anywhere over their own side and towards bow or stern; mounts on the
    // centre line anywhere at all. A few are left square fore and aft.
    let target,aim=null;
    const isWrecked=rng()<wrecked;
    if(engagement&&!isWrecked){aim=lastEngagement(rng,axis,engagement,placed);target=-aim.bearing*D2R;}
    else if(Math.abs(axis.x)<2)target=rng()*Math.PI*2;
    else if(rng()<.18)target=(rng()<.5?0:Math.PI)+(rng()-.5)*.4;
    else target=Math.atan2(Math.sign(axis.x),0)+(rng()*2-1)*80*D2R;
    const turn=target-Math.atan2(u.x,u.z);
    const pivot=new T.Group();pivot.name='light-aa';pivot.position.copy(axis);model.add(pivot);
    const frame=new T.Matrix4().makeTranslation(-axis.x,-axis.y,-axis.z);
    const place=(p,group,f)=>{
      if(p.list){const mesh=own(p,f);group.add(mesh);if(!taken.has(p.mesh))taken.set(p.mesh,new Set());for(const v of p.list)taken.get(p.mesh).add(v);}
      else{group.updateMatrixWorld(true);group.attach(p.mesh);}
    };
    for(const p of m.base)place(p,pivot,frame);
    if(m.guns.length){
      // the guns elevate about a horizontal trunnion across the mount axis at the height of their bores
      let y=0;for(const v of gunPts)y+=v.y;y/=gunPts.length;
      const trunnion=new T.Vector3(axis.x,y,axis.z),elev=new T.Group();elev.position.copy(trunnion).sub(axis);pivot.add(elev);
      const f2=new T.Matrix4().makeTranslation(-trunnion.x,-trunnion.y,-trunnion.z);
      for(const p of m.guns)place(p,elev,f2);
      const e=aim?aim.elevation:isWrecked?(rng()<.5?-6+rng()*4:elevation[1]+rng()*(80-elevation[1])):elevation[0]+rng()**.8*(elevation[1]-elevation[0]);
      elev.quaternion.setFromAxisAngle(new T.Vector3().crossVectors(u,up).normalize(),e*D2R);
    }
    pivot.rotation.y=turn;trained++;
  }
  // what was separated out of HULL is removed from it
  for(const [mesh,set] of taken){
    const g=mesh.geometry,index=g.index,n=index?index.count:g.attributes.position.count,kept=[];
    for(let t=0;t<n;t+=3){const a=index?index.getX(t):t,b=index?index.getX(t+1):t+1,c=index?index.getX(t+2):t+2;if(set.has(a)&&set.has(b)&&set.has(c))continue;kept.push(a,b,c);}
    mesh.geometry=compactIndexed(g,kept);
  }
  model.updateMatrixWorld(true);
  return {mounts:mounts.length,trained};
}
