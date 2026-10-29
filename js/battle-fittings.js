import * as T from 'three';
import { copyMaterial } from './material-copy.js';

// Dora's right gun, split open (the exact failure mechanism is disputed), as
// Thomas G. Webb drew it at the sinking. Do not identify an exact minute from its shape.
// (INRO; NavWeaps, "Bismarck" section IX): whole from the breech to about seven tenths of its length, and from
// there split along the tube into a few strips, each bent outward from where it still holds, the muzzle end
// frayed. It is the model's own barrel (and the rifled bore inside it), cut along the cracks and bent: the paint,
// the 38 cm bore and the 0.3 m wall are those of the gun. The cracks are faced with bare steel the thickness of
// the wall; the number of strips and their bends are read from the drawing, their exact shapes illustrative.

// cut a non-indexed geometry's triangles along the plane n.p = d (every attribute interpolated)
function slice(g,n,d){
  const keys=Object.keys(g.attributes),A=keys.map(k=>g.attributes[k]),size=A.map(a=>a.itemSize),pos=g.attributes.position;
  const out=keys.map(()=>[]),vert=(i)=>A.map((a,j)=>Array.from({length:size[j]},(_,c)=>a.getComponent(i,c)));
  const mix=(u,v,t)=>u.map((a,j)=>a.map((x,c)=>x+(v[j][c]-x)*t)),emit=(vs)=>{for(let k=1;k+1<vs.length;k++)for(const w of [vs[0],vs[k],vs[k+1]])w.forEach((a,j)=>out[j].push(...a));};
  for(let t=0;t<pos.count;t+=3){
    const vs=[vert(t),vert(t+1),vert(t+2)],ds=[0,1,2].map(k=>n.x*pos.getX(t+k)+n.y*pos.getY(t+k)+n.z*pos.getZ(t+k)-d);
    if(ds.every(x=>x>=-1e-6)||ds.every(x=>x<=1e-6)){emit(vs);continue;}
    for(const side of [1,-1]){
      const poly=[];
      for(let k=0;k<3;k++){const a=ds[k]*side,b=ds[(k+1)%3]*side;if(a>=0)poly.push(vs[k]);if((a>0&&b<0)||(a<0&&b>0))poly.push(mix(vs[k],vs[(k+1)%3],a/(a-b)));}
      if(poly.length>=3)emit(poly);
    }
  }
  // (values as read through the attribute: a normalized colour comes out 0-1, stored as plain floats)
  const r=new T.BufferGeometry();keys.forEach((k,j)=>r.setAttribute(k,new T.Float32BufferAttribute(out[j],size[j])));return r;
}

// the bend of one strip: s metres beyond the root of the split, a point rho out from the gun's axis toward the
// strip's middle -> how far out and how far along it now lies, and the turn of its surface (phi). The strip turns
// out by theta just past the root and curls further out towards its free end (curl at the muzzle): Webb draws
// the strips splayed like the petals of a peeled fruit, the ends bent well back
function bend(theta,s,rho,curl=0,span=1){
  const n=12,ramp=.7,ang=v=>theta*T.MathUtils.smoothstep(v,0,ramp)+curl*Math.min(1,Math.max(0,v/span))**2;
  let x=0,y=0;
  for(let q=0;q<n;q++){const phi=ang((q+.5)/n*s);x+=Math.sin(phi)*s/n;y+=Math.cos(phi)*s/n;}
  const phi=ang(s);
  return{out:x+rho*Math.cos(phi),along:y-rho*Math.sin(phi),phi};
}

function burstBarrel(meshes,length,rOut,rIn){
  const root=.71*length,span=length-root,TAU=Math.PI*2,hash=x=>{const a=Math.sin(x*127.1+311.7)*43758.5453;return a-Math.floor(a);};
  // five strips of uneven width (cracks at these angles round the bore, radians), turned out 10-22 degrees at the
  // root and curling a further 20-45 degrees to the free end, as drawn
  const cracks=[.2,1.35,2.6,3.55,4.9].map((c,i)=>c+(hash(i+11)-.5)*.3);
  const strips=cracks.map((c,i)=>({a0:c,a1:cracks[(i+1)%5]+(i===4?TAU:0),theta:T.MathUtils.degToRad(10+12*hash(i+5)),curl:T.MathUtils.degToRad(20+25*hash(i+23))}));
  for(const S of strips)S.mid=(S.a0+S.a1)/2;
  const within=(S,a)=>{let b=a;while(b<S.a0)b+=TAU;while(b>=S.a0+TAU)b-=TAU;return b;};
  const stripOf=(a)=>strips.find(S=>within(S,a)<S.a1)??strips[0];
  // the frayed end: each strip's free end torn back unevenly (0.1-0.5 m), most at its edges
  const fray=(S,a)=>{const u=(within(S,a)-S.a0)/(S.a1-S.a0);return .08+.28*(1-Math.sin(Math.PI*Math.min(1,Math.max(0,u))))+.14*hash(Math.round(a*20));};
  const place=(p,nrm,S)=>{
    const s=-p.z-root;if(s<=0)return;
    const ux=Math.cos(S.mid),uy=Math.sin(S.mid),rho=p.x*ux+p.y*uy,lx=p.x-rho*ux,ly=p.y-rho*uy;
    const sf=s-fray(S,Math.atan2(p.y,p.x))*T.MathUtils.smoothstep(s,span-1.2,span),b=bend(S.theta,sf,rho,S.curl,span);
    p.set(lx+b.out*ux,ly+b.out*uy,-(root+b.along));
    if(nrm){
      const nr=nrm.x*ux+nrm.y*uy,lnx=nrm.x-nr*ux,lny=nrm.y-nr*uy,na=-nrm.z,c=Math.cos(b.phi),sn=Math.sin(b.phi);
      const r2=nr*c+na*sn,a2=-nr*sn+na*c;nrm.set(lnx+r2*ux,lny+r2*uy,-a2).normalize();
    }
  };
  for(const [mi,mesh] of meshes.entries()){
    let g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    // (the model's barrel has no vertex colours: white, for the soot to darken)
    if(!g.attributes.color)g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
    // enough rings along the split part to bend it, and cuts along the cracks
    for(let z=root;z<length;z+=.25)g=slice(g,new T.Vector3(0,0,-1),z);
    for(const c of cracks)g=slice(g,new T.Vector3(-Math.sin(c),Math.cos(c),0),0);
    const P=g.attributes.position,N=g.attributes.normal,C=g.attributes.color,p=new T.Vector3(),q=new T.Vector3();
    for(let t=0;t<P.count;t+=3){
      // each triangle goes with the strip its middle lies in
      let cx=0,cy=0;for(let k=0;k<3;k++){cx+=P.getX(t+k);cy+=P.getY(t+k);}
      const S=stripOf(Math.atan2(cy,cx));
      for(let k=0;k<3;k++){
        p.fromBufferAttribute(P,t+k);if(N)q.fromBufferAttribute(N,t+k);
        const z=-p.z;place(p,N?q:null,S);
        P.setXYZ(t+k,p.x,p.y,p.z);if(N)N.setXYZ(t+k,q.x,q.y,q.z);
        // smoke and flash on the paint from a metre short of the split; the bore black with cordite and the burst
        if(C){const f=1-(mi?.9:.6)*T.MathUtils.smoothstep(z,root-1.2,root+.4);C.setXYZ(t+k,C.getX(t+k)*f,C.getY(t+k)*f,C.getZ(t+k)*f);}
      }
    }
    g.computeBoundingBox();g.computeBoundingSphere();mesh.geometry=g;
  }
  // the faces of the cracks: the wall, bore to outside, along each strip's edges, bent with the strip
  const pos=[],nor=[],run=24;
  for(const S of strips)for(const [a,side] of [[S.a0,1],[S.a1,-1]]){
    const e=(j,inner)=>{const s=span*j/run,p=new T.Vector3(Math.cos(a),Math.sin(a),0).multiplyScalar(inner?rIn:rOut(root+s)).setZ(-(root+s));place(p,null,S);return p;};
    const n=new T.Vector3(-Math.sin(a)*side,Math.cos(a)*side,0);
    for(let j=0;j<run;j++){
      const v=[e(j,true),e(j,false),e(j+1,false),e(j+1,true)];
      for(const k of side>0?[0,1,2,0,2,3]:[0,2,1,0,3,2]){pos.push(v[k].x,v[k].y,v[k].z);nor.push(n.x,n.y,n.z);}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  return g;
}

export function damageFittings(ship,{directorsAtRest=false,doraBurst=true}={}){
  const report={burstBarrel:null,directors:[],removedAircraft:0};
  ship.model.traverse(o=>{if(/aircraft_/i.test(o.name)){o.visible=false;report.removedAircraft++;}});
  if(ship.id==='bismarck'&&doraBurst){
    const dora=ship.turrets.mounts.find(m=>m.id==='MT4');
    // At its aft-facing rest bearing, the right gun is on +X (ship's port).
    const gun=dora.guns.reduce((a,b)=>a.node.position.x>b.node.position.x?a:b);
    let barrel=null;gun.node.traverse(o=>{if(o.isMesh&&/gun_barrel/.test(o.name)){o.geometry.computeBoundingBox();if(!barrel||o.geometry.boundingBox.max.x-o.geometry.boundingBox.min.x>barrel.geometry.boundingBox.max.x-barrel.geometry.boundingBox.min.x)barrel=o;}});
    if(barrel){
      const length=barrel.geometry.boundingBox.max.z-barrel.geometry.boundingBox.min.z;
      // the rifled bore (the barrel's inner mesh) goes with it; its radius is the bore's
      const inner=[];gun.node.traverse(o=>{if(o!==barrel&&o.isMesh&&/gun_barrel/.test(o.name))inner.push(o);});
      const rIn=inner.length?(inner[0].geometry.computeBoundingBox(),inner[0].geometry.boundingBox.max.x):.19;
      // the outside of the tube as the model has it: its rings (radius at each station), straight between them
      const pos=barrel.geometry.attributes.position,ring=new Map();
      for(let i=0;i<pos.count;i++){const z=Math.round(-pos.getZ(i)*100)/100;ring.set(z,Math.max(ring.get(z)??0,Math.hypot(pos.getX(i),pos.getY(i))));}
      const st=[...ring].sort((a,b)=>a[0]-b[0]);
      const rOut=z=>{let i=0;while(i<st.length-2&&st[i+1][0]<z)i++;const [z0,r0]=st[i],[z1,r1]=st[Math.min(i+1,st.length-1)];return z1>z0?r0+(r1-r0)*Math.min(1,Math.max(0,(z-z0)/(z1-z0))):r0;};
      const faces=burstBarrel([barrel,...inner],length,rOut,rIn);
      for(const m of [barrel,...inner]){m.material=copyMaterial(m.material);m.material.side=T.DoubleSide;m.userData.burstBarrel=true;}
      const steel=new T.MeshStandardMaterial({color:0x3b3a38,roughness:.75,metalness:.55,side:T.DoubleSide});
      const crack=new T.Mesh(faces,steel);crack.name='burst-barrel-cracks';crack.userData.burstBarrel=true;barrel.add(crack);
      report.burstBarrel={turret:'MT4',gun:gun.node.name,length,split:.71};
    }
  }
  // Every director and rangefinder stands where it was last trained (on a target, or left when its crew was
  // killed): main-battery directors over the bow quarters, AA directors anywhere. Bearings are illustrative.
  const turn=new T.Quaternion(),up=new T.Vector3(0,1,0);
  if(!directorsAtRest)ship.turrets.directors.forEach((d,i)=>{
    const r=Math.abs(Math.sin(i*91.7+d.pivot.z*3.1)*43758.5453)%1,r2=Math.abs(Math.sin(i*17.3+d.pivot.x*7.7)*12543.21)%1;
    d.rel=d.group==='main'?(r<.5?-1:1)*(25+r2*110):(r-.5)*340;
    d.node.quaternion.copy(d.base).multiply(turn.setFromAxisAngle(up,-d.rel*Math.PI/180));
  });
  for(const d of directorsAtRest?[]:ship.turrets.directors){
    const p=d.pivot;
    const damaged=ship.id==='bismarck'?p.z>15&&p.y>26:p.z<-29;
    if(!damaged)continue;
    // Keep a damaged assembly/remnant rather than silently deleting the whole
    // rangefinder. Exact final displacement is uncertain, particularly the foretop.
    d.node.visible=true;d.node.traverse(o=>o.visible=true);
    d.node.rotation.x+=ship.id==='bismarck'?.16:.18;
    d.node.rotation.z+=p.x<0?-.18:.22;d.node.position.y-=ship.id==='bismarck'?.7:.45;
    report.directors.push({name:d.node.name,position:d.node.position.toArray(),interpretation:'damaged remnant; final angle uncertain'});
  }
  ship.model.updateMatrixWorld(true);ship.fittingDamage=report;
}
