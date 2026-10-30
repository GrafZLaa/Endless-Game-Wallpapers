// Scharnhorst, not the 1907 armoured cruiser. Expedition evidence: Norman Fenton (BBC/2000 search),
// https://www.bbc.co.uk/history/worldwars/wwtwo/scharnhorst_01.shtml . ROV excerpt inspected:
// https://www.youtube.com/watch?v=iSztbgj7pNM (re-upload labelled 2001; provenance not independently verified).
// Inverted hull, separated bow and poop deck, mast and rangefinders are documented. A georeferenced
// survey/complete mosaic was NOT available: headings, burial, fracture contour and debris spacing below
// are explicitly illustrative. Do not transplant Bismarck's 14.5° slope/slide or his missing stern.
import * as T from 'three';
import { splitWreckPlane, splitParts } from './wreck-cut.js';
import { tear, crush } from './wreck-tear.js';
import { darkenInteriors } from './wreck-hull.js';

const D=Math.PI/180,UP=new T.Vector3(0,1,0),IDENTITY=new T.Matrix4();
const BOW_BREAK=47.7; // ~70 m from this model's stem, ~170 m afterbody; not a recovered frame number.
const R=i=>{const n=Math.sin(i*73.153+19.97)*43758.5453;return n-Math.floor(n);};
const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
const groupOf=(parts,name)=>{
  const g=new T.Group();g.name=name;
  for(const m of parts){m.geometry.applyMatrix4(m.matrix);m.matrixAutoUpdate=true;m.matrix.identity();m.position.set(0,0,0);m.quaternion.identity();m.scale.set(1,1,1);g.add(m);}
  return g;
};
// Centre a real source fragment, then put its lowest steel into the sediment. Never float it above the floor.
function lay(abyss,keep,g,x,z,{roll=0,heading=0,sink=.35}={}){
  g.updateMatrixWorld(true);const box=new T.Box3().setFromObject(g);
  if(box.isEmpty())return null;
  const c=box.getCenter(new T.Vector3());
  for(const m of g.children){m.position.sub(c);m.updateMatrix();}
  g.quaternion.setFromAxisAngle(UP,heading*D).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),roll*D));
  g.position.set(abyss.origin.x+x,abyss.origin.y,abyss.origin.z+z);g.updateMatrixWorld(true);
  let low=Infinity;const p=new T.Vector3(),hull=[];
  g.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position,step=Math.max(1,Math.floor(a.count/1500));
    for(let i=0;i<a.count;i+=step){p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);const h=p.y-abyss.height(p.x,p.z);low=Math.min(low,h);
      if(/battleship_scharnhorst_/i.test(m.material?.userData?.mapFile??''))hull.push(h);}});
  // A heavy bow cannot balance above the bottom on the end of a thin gun barrel. Settle its shell plating,
  // allowing the projecting gun/rail fragments to penetrate the sediment instead of lifting the hull.
  if(g.name==='wreck-scharnhorst-bow'&&hull.length){hull.sort((a,b)=>a-b);low=hull[Math.floor(hull.length*.03)];}
  g.position.y-=low+sink;g.updateMatrixWorld(true);
  abyss.app.scene.add(g);keep.added.push(g);return g;
}
function bed(abyss,x,z){
  const dx=x-abyss.origin.x,dz=z-abyss.origin.z;
  // Low-relief bank, no invented kilometre-long landslide. The small-scale relief is unsurveyed.
  const n=.25*Math.sin(dx/83)*Math.cos(dz/107)+.09*Math.sin(dx/9+dz/13);
  return abyss.origin.y-abyss.tanS*(dx*abyss.down.x+dz*abyss.down.z)+n;
}
function fracture(g,side,cut=BOW_BREAK,band=13,flare=3.6){
  g.traverse(m=>{if(!m.isMesh)return;const old=m.geometry;
    const result=tear(old,IDENTITY,{cut,side,band,flare,crumple:.45,seed:43,edge:1.3});
    if(result){m.geometry=result;old.dispose();}});
}
// No fixed Bismarck barbettes here. Sample the Scharnhorst's actual exposed steel for small sessile colonies.
function colonies(abyss,keep){
  // (by area, not by vertex: the broad plating of the upturned bottom has few vertices and most of the growth;
  // in patches, as filmed)
  const roots=[abyss.app.ship.model,...keep.added],points=[],a0=new T.Vector3(),b0=new T.Vector3(),c0=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3();
  let k=0;
  for(const root of roots){root.updateMatrixWorld(true);root.traverse(m=>{
    if(!m.isMesh||m.isInstancedMesh||!visible(m))return;
    const pos=m.geometry.attributes.position,idx=m.geometry.index,tris=(idx?idx.count:pos.count)/3,at=i=>idx?idx.getX(i):i;
    const area=[];let sum=0;
    for(let t=0;t<tris;t++){a0.fromBufferAttribute(pos,at(3*t)).applyMatrix4(m.matrixWorld);b0.fromBufferAttribute(pos,at(3*t+1)).applyMatrix4(m.matrixWorld);c0.fromBufferAttribute(pos,at(3*t+2)).applyMatrix4(m.matrixWorld);
      sum+=b0.sub(a0).cross(c0.sub(a0)).length()/2;area.push(sum);}
    const count=Math.min(4000,Math.round(sum*.35));
    for(let i=0;i<count;i++,k++){
      const r=R(k*1.7+3)*sum;let lo=0,hi=area.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(area[mid]<r)lo=mid+1;else hi=mid;}
      a0.fromBufferAttribute(pos,at(3*lo)).applyMatrix4(m.matrixWorld);b0.fromBufferAttribute(pos,at(3*lo+1)).applyMatrix4(m.matrixWorld);c0.fromBufferAttribute(pos,at(3*lo+2)).applyMatrix4(m.matrixWorld);
      let u=R(k+11),v=R(k+13);if(u+v>1){u=1-u;v=1-v;}
      p.copy(a0).addScaledVector(b0.clone().sub(a0),u).addScaledVector(c0.clone().sub(a0),v);
      n.copy(b0).sub(a0).cross(c0.clone().sub(a0)).normalize();
      if(n.y<-.6||p.y<abyss.height(p.x,p.z)+.12)continue;
      // patches: thick in some places, bare in others
      if(Math.sin(p.x*.31+Math.sin(p.z*.17)*2)*Math.sin(p.z*.27+Math.cos(p.x*.13)*2)<.1-R(k+17)*.5)continue;
      points.push([p.clone().addScaledVector(n,.025),n.clone()]);
    }
  });}
  const g=new T.Group();g.name='scharnhorst-colonies';
  const geo=new T.SphereGeometry(1,9,5,0,Math.PI*2,0,Math.PI/2),mat=new T.MeshStandardMaterial({color:0xd8d2c0,roughness:1});
  const mesh=new T.InstancedMesh(geo,mat,points.length),M=new T.Matrix4(),q=new T.Quaternion(),col=new T.Color();
  // (the 2000 footage: pale sponges, hydroids and soft corals a hand to a forearm across, in patches)
  points.forEach(([p,n],i)=>{q.setFromUnitVectors(UP,n);const r=.05+.2*R(i+81)**2;
    M.compose(p,q,new T.Vector3(r,r*(.25+.5*R(i+93)),r*(.7+.6*R(i+95))));mesh.setMatrixAt(i,M);
    col.setRGB(.8+.2*R(i+7),.77+.2*R(i+3),.66+.2*R(i+4));mesh.setColorAt(i,col);});
  mesh.receiveShadow=true;g.add(mesh);abyss.colonyCount=points.length;
  lines(abyss,g);fish(abyss,g);
  abyss.app.scene.add(g);keep.added.push(g);return g;
}

// Lost fishing lines and ropes over the upturned hull, as in the 2000 footage (a rope across the plating, lines
// trailing off the wreck): each drawn across her from the bottom on one side over the keel to the other, resting on
// the steel (rays from above) and lying out on the bottom at each end. How many and where: ILLUSTRATIVE.
function lines(abyss,g){
  const s=abyss.app.ship,model=s.model,ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),pts=[],mat=new T.MeshStandardMaterial({color:0x3b3a33,roughness:1});
  const targets=[];model.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&visible(o))targets.push(o);});
  for(let k=0;k<9;k++){
    const z0=s.zMin+18+(BOW_BREAK-s.zMin-30)*R(k+211),skew=(R(k+223)-.5)*30,w=s.halfBeam+9,curve=[];
    for(let i=0;i<=36;i++){const t=i/36,x=-w+2*w*t,p=model.localToWorld(new T.Vector3(x,0,z0+skew*(t-.5)));
      ray.set(new T.Vector3(p.x,abyss.origin.y+80,p.z),down);ray.far=120;const hit=ray.intersectObjects(targets,false)[0];
      const ground=abyss.height(p.x,p.z)+.06,y=Math.max(ground,hit?hit.point.y+.09:ground);curve.push(new T.Vector3(p.x,y,p.z));}
    // (slack between the points it rests on: no taut line through the air)
    for(let i=1;i<curve.length-1;i++)curve[i].y=Math.max(curve[i].y,Math.min(curve[i-1].y,curve[i+1].y)-.3);
    const tube=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(curve),180,.025+.03*R(k+5),5,false),mat);
    tube.name='scharnhorst-line';g.add(tube);
  }
}

// Redfish (Sebastes), filmed in shoals over the plating and round the hatches in 2000: a few hundred, ~35 cm,
// circling slowly a few metres over the wreck. Numbers and places ILLUSTRATIVE.
function fish(abyss,g){
  const box=new T.Box3();abyss.app.ship.model.updateMatrixWorld(true);box.setFromObject(abyss.app.ship.model);
  const body=new T.SphereGeometry(1,8,6).scale(.045,.075,.17),tail=new T.PlaneGeometry(.11,.09).rotateY(Math.PI/2).translate(0,0,-.2);
  const geo=mergeTwo(body,tail),mat=new T.MeshStandardMaterial({color:0xd8572a,roughness:.6,side:T.DoubleSide});
  const N=320,mesh=new T.InstancedMesh(geo,mat,N);mesh.name='scharnhorst-redfish';mesh.frustumCulled=false;
  const sh=abyss.app.ship,schools=[...Array(9)].map((_,k)=>{const w=sh.model.localToWorld(new T.Vector3((R(k+301)-.5)*sh.halfBeam*2.4,0,T.MathUtils.lerp(sh.zMin+10,BOW_BREAK,R(k+311)))),x=w.x,z=w.z;
    const top=topAt(abyss,x,z);return {c:new T.Vector3(x,top+1.5+3*R(k+321),z),r:3+6*R(k+331),dir:R(k+341)<.5?1:-1};});
  abyss.fishSchools=schools.map(s=>s.c.toArray().map(Math.round));
  const fishes=[...Array(N)].map((_,i)=>({s:schools[i%schools.length],a:R(i+401)*6.283,rr:.4+.6*R(i+411),h:(R(i+421)-.5)*3,v:.04+.05*R(i+431)}));
  const M=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),one=new T.Vector3(1,1,1);
  mesh.onBeforeRender=()=>{const t=performance.now()/1000;
    fishes.forEach((f,i)=>{const a=f.a+f.s.dir*f.v*t,r=f.s.r*f.rr;
      pos.set(f.s.c.x+Math.cos(a)*r,f.s.c.y+f.h+.3*Math.sin(t*.7+i),f.s.c.z+Math.sin(a)*r);
      q.setFromAxisAngle(UP,-a+(f.s.dir>0?0:Math.PI));M.compose(pos,q,one);mesh.setMatrixAt(i,M);});
    mesh.instanceMatrix.needsUpdate=true;};
  mesh.onBeforeRender();g.add(mesh);
}
// the highest steel (or the bottom) under a point: rays from above
function topAt(abyss,x,z){
  const targets=[];abyss.app.ship.model.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&visible(o))targets.push(o);});
  const ray=new T.Raycaster(new T.Vector3(x,abyss.origin.y+80,z),new T.Vector3(0,-1,0),0,120),hit=ray.intersectObjects(targets,false)[0];
  return Math.max(abyss.height(x,z),hit?hit.point.y:-Infinity);
}
function mergeTwo(a,b){
  const g=new T.BufferGeometry(),pa=a.toNonIndexed(),pb=b.toNonIndexed();
  for(const k of ['position','normal']){const A=pa.attributes[k].array,B=pb.attributes[k].array,C=new Float32Array(A.length+B.length);C.set(A);C.set(B,A.length);g.setAttribute(k,new T.BufferAttribute(C,3));}
  return g;
}

export const SCHARNHORST_WRECK={
  depth:290,slope:.35,downslope:90,heading:300,roll:180,rise:5.6,hullEnd:BOW_BREAK,
  title:'Шарнхорст',states:{fresh:1943,found:2000,now:2026},marine:.65,
  years:{fresh:'26 декабря 1943 · после оседания на дно',found:'2000 · реконструкция по обследованию',now:'2026 · предположение о старении'},
  hint:'Около 290 м. По описанию экспедиции BBC/NRK: перевёрнутый корпус, отделённый нос, мачта, дальномеры и кормовая палуба с якорем. Две короткие копии съёмки 2000 года (YouTube iSztbgj7pNM и qMznYLwzryM) показывают тёмную сохранившуюся обшивку в пятнах светлого обрастания (губки, гидроиды, мягкие кораллы — от ладони до предплечья), канаты и рыболовные снасти поверх корпуса и стаи морского окуня у люков и над обшивкой; в сцене они есть, их число и места — иллюстрация. Эта сцена восстанавливает общую конфигурацию: точная карта, азимут частей, микрорельеф, глубина заиления и контуры разрушений не опубликованы в использованных материалах. Позиция в боевом донесении отличается от места находки. Состояние 2026 года — оценка, не новая экспедиционная съёмка.',
  floor:{base:[.39,.39,.35],churned:[.33,.32,.29]},height:bed,
  build(abyss,ship,plan,keep){
    const model=ship.model,hide=o=>{keep.visible.set(o,keep.visible.get(o)??o.visible);o.visible=false;};
    const skip=o=>o.isInstancedMesh||/crew|fallen|blood|^battle-debris|^hanging:/i.test(o.name);
    model.traverse(o=>{if(!o.isMesh||/propeller|rudder/i.test(o.name))return;
      if(/lifeboat|lifebuoy|life_buoy|airplane|rope|flag/i.test(o.material?.userData?.mapFile??o.material?.name??'')||/lifebuoy|life_buoy/i.test(o.name))hide(o);});
    model.traverse(o=>{if(/^battle-debris|^hanging:/.test(o.name))hide(o);});
    darkenInteriors(model,keep);
    const armed=o=>{for(let p=o;p&&p!==model;p=p.parent)if(/^mount:/.test(p.name))return true;return false;};
    // Separate the actual forward source geometry, including the forward gunhouses, before stripping the
    // above-deck structures. It is crushed wreckage, not an intact second floating ship.
    keep.fractureEdges=false;
    const bow=groupOf(splitWreckPlane(ship,'z',BOW_BREAK,()=>true,o=>skip(o)||armed(o),keep,true),'wreck-scharnhorst-bow');
    const bowBase=new T.Box3().setFromObject(bow).min.y;
    fracture(bow,1);crush(bow,{squash:.6,shear:.08,bend:.02,crumple:.3,seed:43});
    // A hull fracture plane must not slice Bruno's gunhouse or leave a roof on the severed superstructure.
    // The forward mount belongs wholly to the bow fragment; other mounts remain wholly with the inverted hull.
    const toModel=model.matrixWorld.clone().invert();
    for(const m of ship.turrets.mounts.filter(m=>m.kind==='main'&&m.pivot.z>BOW_BREAK)){
      const parts=[];m.node.traverse(o=>{if(!o.isMesh||!visible(o))return;
        const p=new T.Mesh(o.geometry.clone(),o.material);p.matrixAutoUpdate=false;p.matrix.multiplyMatrices(toModel,o.matrixWorld);parts.push(p);
      });
      const whole=groupOf(parts,'wreck-bow-gunhouse');
      // Move with the shortened source bow, without flattening the thick gunhouse into thin sheet.
      for(const p of whole.children){p.geometry.translate(0,-.4*(m.pivot.y-bowBase),0);bow.add(p);}
      hide(m.node);
    }
    // Remove the high superstructure down to its surviving base. These source pieces go to the floor;
    // they must not hang below an inverted hull or protrude through the sediment as an intact bridge.
    const mastParts=splitWreckPlane(ship,'y',16,p=>p.z< -28&&p.z> -60,o=>skip(o)||armed(o),keep);
    const mast=groupOf(mastParts,'wreck-scharnhorst-mast');
    const high=splitWreckPlane(ship,'y',10,()=>true,o=>skip(o)||armed(o),keep);
    const [aft,fore]=splitParts(high,'z',0);
    const bridge=groupOf(fore,'wreck-scharnhorst-forward-superstructure');
    const superstructure=groupOf(aft,'wreck-scharnhorst-funnel-and-hangar');
    crush(bridge,{squash:.32,shear:.06,bend:.01,crumple:.35,seed:11});
    crush(superstructure,{squash:.24,shear:.05,bend:.01,crumple:.4,seed:12});
    // The expedition describes the detached poop deck with its stern anchor, not the Bismarck stern break.
    const poop=groupOf(splitWreckPlane(ship,'y',4.8,p=>p.z< -94,o=>skip(o)||armed(o),keep),'wreck-scharnhorst-poop-deck');
    fracture(poop,-1,-94,3,.4);
    // Ragged edges confined to the actual break. Preserve thick hull sides and the three-shaft stern.
    const inv=model.matrixWorld.clone().invert();
    model.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!visible(m)||armed(m))return;
      const W=inv.clone().multiply(m.matrixWorld),old=m.geometry;
      const cut=tear(old,W,{cut:BOW_BREAK,side:-1,band:8,flare:1.7,crumple:.25,seed:43,edge:1.3});
      if(cut){m.geometry=cut;if(keep.geometry.get(m)!==old)old.dispose();}
    });
    // Positions below preserve separation and orientation changes, not a claimed metre-accurate survey.
    abyss.fragments={};
    const put=(key,g,x,z,pose)=>{const p=lay(abyss,keep,g,x,z,pose);if(p)abyss.fragments[key]=p;};
    put('bow',bow,-98,-82,{roll:155,heading:-23,sink:.8});
    put('mast',mast,52,28,{roll:85,heading:35,sink:.2});
    put('bridge',bridge,38,-35,{roll:15,heading:35,sink:.45});
    put('superstructure',superstructure,-42,22,{roll:10,heading:-35,sink:.55});
    put('poop',poop,68,84,{roll:0,heading:75,sink:.3});
    // Small nearby fragments from the actual cut, not hundreds of generic invented large ship sections.
    abyss.colonies=colonies(abyss,keep);abyss.colonies.visible=abyss.state!=='fresh';
    const bounds=new T.Box3();for(const root of [model,...keep.added])root.traverse(o=>{if(o.isMesh&&visible(o)&&!o.isInstancedMesh)bounds.expandByObject(o);});abyss.scharnhorstBounds=bounds;
    abyss.cleanReport={configuration:'inverted hull / detached bow and poop deck',surveyMap:false};
  },
  views(abyss){
    const s=abyss.app.ship,near=d=>abyss.lighting==='lamps'?Math.min(d,22):d,of=(name,dist)=>{
      const g=abyss.fragments[name],world=g?new T.Box3().setFromObject(g).getCenter(new T.Vector3()):abyss.origin.clone();
      return {world,dist:near(dist),pitch:.65,yaw:1.3};
    };
    return {overview:{world:abyss.scharnhorstBounds.getCenter(new T.Vector3()),dist:near(450),pitch:.55,yaw:1.2},
      main:{world:s.model.localToWorld(new T.Vector3(0,-5,-15)),dist:near(220),pitch:.6,yaw:1.4},
      props:{world:s.model.localToWorld(new T.Vector3(0,-6,-98)),dist:near(65),pitch:.5,yaw:Math.PI},
      bow:of('bow',125),mast:of('mast',60),bridge:of('bridge',68),stern:of('poop',60)};
  },
};
