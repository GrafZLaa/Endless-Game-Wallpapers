import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rigGeometry,animateMaterial } from './crew-rig.js';
import { Swimmers } from './survivors.js';
import { CrewSinking } from './crew-sinking.js';
import { simplifyCrew } from './crew-lod.js';
const cache=new Map();
async function template(nation,rank,shared,patch){
  const key=nation+'_'+rank;
  if(!cache.has(key))cache.set(key,(async()=>{
    const gltf=await new GLTFLoader().loadAsync('assets/crew/'+key+'.glb'),scene=gltf.scene;scene.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(scene),scale=1.75/(b.max.y-b.min.y),matrix=new THREE.Matrix4().makeRotationY(Math.PI/2).multiply(new THREE.Matrix4().makeScale(scale,scale,scale));matrix.setPosition(0,-b.min.y*scale,0);
    const nodes=await gltf.parser.getDependencies('node');
    const joints=[17,18,19,27,28,29,5,6,7,9,10,11].map(i=>nodes[i].getWorldPosition(new THREE.Vector3()).applyMatrix4(matrix));
    const parts=new Map(),time=shared.uTime;
    scene.traverse(o=>{if(!o.isMesh)return;const id=o.material.uuid;
      if(!parts.has(id)){const material=o.material.clone();material.roughness=.88;material.metalness=0;material.envMapIntensity=.8;patch(material,shared);animateMaterial(material,joints,time);parts.set(id,{material,geometries:[]});}
      const g=o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(matrix);
      // Baking a mirrored GLB node loses the renderer's automatic front-face
      // reversal. Preserve its winding, otherwise PBR flips visible normals inward.
      if(o.matrixWorld.determinant()*matrix.determinant()<0){
        if(g.index){const ix=g.index.array;for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];}
        else for(const attr of Object.values(g.attributes)){const a=attr.array,n=attr.itemSize;for(let i=0;i<attr.count;i+=3)for(let k=0;k<n;k++){const t=a[(i+1)*n+k];a[(i+1)*n+k]=a[(i+2)*n+k];a[(i+2)*n+k]=t;}}
      }
      for(const a of Object.keys(g.attributes))if(!['position','normal','uv','uv1'].includes(a))g.deleteAttribute(a);
      if(!g.attributes.normal)g.computeVertexNormals();parts.get(id).geometries.push(g);
    });
    const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});animateMaterial(depth,joints,time);
    // (the simplified models for men further off, crew-lod.js: about a quarter and a twelfth of the triangles)
    return {parts:[...parts.values()].map(p=>{const geometry=mergeGeometries(p.geometries,false);rigGeometry(geometry,joints);
      geometry.userData.crewLods=[simplifyCrew(geometry,.05),simplifyCrew(geometry,.11)];return {material:p.material,geometry};}),depth,joints};
  })());return cache.get(key);
}

// Placing the crew casts tens of thousands of rays (13 s for Bismarck). The result depends only on the model, so
// it is computed once (build-crew.cjs) and kept next to the model as crew-<ship>.json; CREW_VERSION must be
// raised whenever the placement below changes, and the files rebuilt. ?crewcache=0 places afresh.
export const CREW_VERSION=16;
export class Crew{
  constructor(ship,shared,patch){Object.assign(this,{ship,shared,patch});this.group=new THREE.Group();this.group.name='Экипаж';ship.root.add(this.group);this.stations=[];this.instances=[];this.routes=[];this.enabled=true;this.density=1;this.time=0;}
  async load(){
    const s=this.ship,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);s.root.updateMatrixWorld(true);
    // The placement casts tens of thousands of short rays. Bismarck's hull is one mesh of ~200 000 triangles,
    // so the model is cut once into 6 m cells of world-space triangles (ray proxies, never drawn), and a ray
    // tests only the cells its segment touches.
    const meshes=[],CELL=6,cells=new Map(),pa=new THREE.Vector3(),pb=new THREE.Vector3(),pc=new THREE.Vector3();
    s.model.updateMatrixWorld(true);
    s.model.traverse(o=>{
      if(!o.isMesh||!o.visible)return;
      const pos=o.geometry.attributes.position,ix=o.geometry.index,n=ix?ix.count:pos.count;
      for(let t=0;t<n;t+=3){
        const i0=ix?ix.getX(t):t,i1=ix?ix.getX(t+1):t+1,i2=ix?ix.getX(t+2):t+2;
        pa.fromBufferAttribute(pos,i0).applyMatrix4(o.matrixWorld);pb.fromBufferAttribute(pos,i1).applyMatrix4(o.matrixWorld);pc.fromBufferAttribute(pos,i2).applyMatrix4(o.matrixWorld);
        const k=Math.floor((pa.x+pb.x+pc.x)/3/CELL)+','+Math.floor((pa.y+pb.y+pc.y)/3/CELL)+','+Math.floor((pa.z+pb.z+pc.z)/3/CELL);
        let c=cells.get(k);if(!c){c=[];cells.set(k,c);}
        c.push(pa.x,pa.y,pa.z,pb.x,pb.y,pb.z,pc.x,pc.y,pc.z);
      }
    });
    for(const arr of cells.values()){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.computeBoundingBox();g.computeBoundingSphere();
      const proxy=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));proxy.updateMatrixWorld(true);
      meshes.push({o:proxy,b:g.boundingBox.clone()});
    }
    s.rayCells=meshes;   // the camera's clearance field and the lamp mountings use the same cells
    // the final-state scenes: the dead, the wounded and the last men still aboard instead of a working crew
    if(s.battleCasualties){await this.loadCasualties(meshes);return;}
    // a ship shown without people (the H-44 study): the cells above still serve the camera
    if(s.definition.noCrew)return;
    if(await this.restore()){await this.makeInstances();return;}
    const seg=new THREE.Box3(),end=new THREE.Vector3();
    const cast=()=>{ray.ray.at(ray.far,end);seg.makeEmpty().expandByPoint(ray.ray.origin).expandByPoint(end);return ray.intersectObjects(meshes.filter(m=>m.b.intersectsBox(seg)).map(m=>m.o),false);};
    const horizontal=h=>h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.94;
    const floor=(x,z,top=11.5,bottom=3,head=1.78)=>{
      ray.set(new THREE.Vector3(x,top,z),down);ray.far=top-bottom;const hit=cast().find(horizontal);if(!hit)return null;
      const y=hit.point.y;ray.set(new THREE.Vector3(x,y+.12,z),new THREE.Vector3(0,1,0));ray.far=head;if(cast().length)return null;
      for(const dx of [-.22,.22]){ray.set(new THREE.Vector3(x+dx,y+.25,z),down);ray.far=.45;if(!cast().some(h=>Math.abs(h.point.y-y)<.12&&horizontal(h)))return null;}
      return new THREE.Vector3(x,y+.025,z);
    };
    // nothing within ~0.2 m of the body at the given heights: not inside a wall, a shield or a gun
    const clearAround=(p,heights=[.9,1.4],r=.2)=>{
      for(const h of heights)for(let i=0;i<8;i++){const a=i*Math.PI/4;ray.set(new THREE.Vector3(p.x,p.y+h,p.z),new THREE.Vector3(Math.sin(a),0,Math.cos(a)));ray.far=r;if(cast().length)return false;}
      return true;
    };
    // duty: 'gun' (AA crews), 'post' (lookouts at directors and rangefinders), 'aircraft' (handling party),
    // 'bridge' (officers, lookouts), 'rail' (off-duty at the rails, free mode), 'walk' (messengers)
    const eyes=[...['bridge','captainBridge'].map(k=>s.definition[k]),...Object.values(s.definition.deckViews??{}).map(v=>v.eye)].filter(Boolean);
    const add=(p,role=0,rank='sailor',yaw=0,spacing=3.5,duty='rail')=>{
      if(!p||this.stations.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<spacing&&Math.abs(q.y-p.y)<2))return null;
      // nobody idles on a turret roof, and nobody but a mount's own crew stands where a turret or mount trains
      if((duty==='rail'||duty==='walk')&&s.turrets?.carrierAt(p))return null;
      if(duty!=='gun'&&duty!=='bridge'&&s.turrets?.inSweep(p))return null;
      // the onboard cameras are someone's eyes: nobody stands in that place or right in front of it
      for(const e of eyes)if(Math.abs(p.y+1.6-e[1])<1.6&&Math.hypot(p.x-e[0],p.z-e[2])<1.3)return null;
      const id=this.stations.length,actor={x:p.x,y:p.y,z:p.z,rank,role,yaw,baseYaw:yaw,duty,phase:id*2.399,position:p.clone(),walk:0,distance:0,sit:0};this.stations.push(actor);return actor;
    };
    // escorts are merged meshes without named mounts, so they have no stations.json
    let spec={mounts:[],posts:[],aircraft:[]};if(!s.definition.escort)try{spec={...spec,...await fetch(s.definition.base+'stations.json').then(r=>r.ok?r.json():{})};}catch{/* no stations */}
    // Gun crews at the open AA mounts (build-stations.cjs). Layer and trainer sit on the seats either side of the
    // cradle of a 25 mm triple, a 3.7 cm or a 10.5 cm twin, facing along the barrels; loaders and the mount
    // captain stand behind. A single 2 cm gun has one gunner, standing in its shoulder rests right behind it.
    // The blast-shielded mounts along Yamato's sides are manned inside, out of sight: no figures there.
    // A seat is a horizontal surface 0.25-0.8 m above the platform the feet rest on (0.45 m forward), with room
    // above it; the pelvis comes down onto it (hip ~0.1 m above the surface).
    const seatAt=(x,z,top,dx,dz,minSeat=.25,headroom=.95,feetCheck=true)=>{
      ray.set(new THREE.Vector3(x,top,z),down);ray.far=3.2;
      const ys=[...new Set(cast().filter(horizontal).map(h=>+h.point.y.toFixed(3)))].sort((a,b)=>b-a);
      for(let i=0;i<ys.length;i++)for(let j=i+1;j<ys.length;j++){
        const seat=ys[i],deck=ys[j],h=seat-deck;if(h<minSeat)continue;if(h>.8)break;
        ray.set(new THREE.Vector3(x,seat+.05,z),new THREE.Vector3(0,1,0));ray.far=headroom;if(cast().length)continue;
        if(feetCheck){const feet=floor(x+dx*.45,z+dz*.45,deck+.2,deck-.2,.16);if(!feet||Math.abs(feet.y-deck)>.15)continue;}
        return {p:new THREE.Vector3(x,deck+.025,z),drop:THREE.MathUtils.clamp(.92-(h+.1),.1,.6)};
      }
      return null;
    };
    const seated=(cx,cy,cz,dx,dz,lat,back,facing)=>{
      const actors=[];
      const rx=-dz,rz=dx;
      for(const sg of [1,-1])for(const [l,bk] of [[lat,back],[lat*.85,back+.15],[lat*1.15,back],[lat,back+.35],[lat*.75,back]]){
        const st=seatAt(cx+sg*rx*l-dx*bk,cz+sg*rz*l-dz*bk,cy+1.6,dx,dz);
        if(!st||st.p.y>cy+.35||st.p.y<cy-.65||!clearAround(st.p,[.75,1.05],.12))continue;
        const a=add(st.p,1,'sailor',facing,.5,'gun');if(a){a.sit=st.drop;actors.push(a);break;}
      }
      return actors;
    };
    // mounts that train (turrets.js) get their crews below, on their own platforms
    const trained=(c)=>(s.turrets?.mounts??[]).some(t=>t.open&&Math.abs(t.pivot.y-c[1])<2.5&&Math.hypot(t.pivot.x-c[0],t.pivot.z-c[2])<3);
    for(const m of spec.mounts){
      if(m.enclosed||trained(m.c))continue;
      const [cx,cy,cz]=m.c,dx=m.dir[0],dz=m.dir[1],rx=-dz,rz=dx,facing=Math.atan2(dx,dz);
      const barrels=m.barrels||1,japanese=s.definition.crew==='japan';
      // Only the working positions belong next to the weapon. A full assigned
      // detachment also includes ammunition supply away from this platform.
      const operatorCount=barrels===1||(!japanese&&barrels===4)?1:2;
      const loaderCount=barrels===1?1:barrels===3?3:2;
      const complement=operatorCount+loaderCount;
      const mark=(a,job)=>{if(a){a.postId=m.id;a.assignment=job;a.complement=complement;}return a;};
      const operators=operatorCount===2?seated(cx,cy,cz,dx,dz,Math.max(.68,m.size*.34),.3,facing):[];
      operators.forEach(a=>mark(a,'operator'));
      const place=(lat,back,role,job)=>{
        for(const [dl,db] of [[0,0],[.15,0],[-.15,0],[0,.25],[0,-.2]]){
          const x=cx+rx*(lat+dl)-dx*(back+db),z=cz+rz*(lat+dl)-dz*(back+db);
          const p=floor(x,z,cy+.35,cy-.65);if(!p||!clearAround(p,role===1?[1,1.45]:[.7,1.35],.15))continue;
          const a=add(p,role,'sailor',role===1?facing:Math.atan2(cx-p.x,cz-p.z),.8,'gun');if(a)return mark(a,job);
        }
      };
      // Operating numbers stay at the handwheels/breech; loaders and ammunition
      // handlers occupy the working arc behind them, rather than a pair of ranks.
      if(operatorCount===1)place(0,m.reach*.35+.35,1,'operator');
      else for(const lat of [-Math.max(.68,m.size*.34),Math.max(.68,m.size*.34)]){
        if(!operators.some(a=>(((a.x-cx)*rx+(a.z-cz)*rz)>0)===(lat>0)))place(lat,.45,1,'operator');
      }
      const ideal=barrels===1?[[.95,1.4],[-.95,1.6]]:
        barrels===3?[[-1,1.5],[0,1.85],[1,1.5]]:
        [[-.9,1.6],[.9,1.6]];
      // the ideal places first, then the nearest free spots on the platform behind the mount, so that every
      // mount of a kind gets its whole crew even where a bulkhead or a locker takes an ideal place
      const spaces=[...ideal];
      for(let lat=-1.5;lat<=1.51;lat+=.3)for(let back=.5;back<=2.71;back+=.3)spaces.push([lat,back]);
      const near=(q)=>Math.min(...ideal.map(([l,b])=>Math.hypot(q[0]-l,q[1]-b)));
      spaces.splice(ideal.length,Infinity,...spaces.slice(ideal.length).sort((a,b)=>near(a)-near(b)));
      let loaders=0;
      for(const [lat,back] of spaces){
        if(loaders>=loaderCount)break;
        if(place(lat,back,1,'loader'))loaders++;
      }
      // Bismarck's 3.7 cm twins: six men on the mount (layer, trainer, two loaders and two ammunition numbers
      // passing the clips up from the ready-use lockers)
      if(!japanese&&barrels===2){let n=0;for(const [lat,back] of [[-1.3,2.4],[1.3,2.4],[-.6,2.8],[.6,2.8],[-1.6,2.0],[1.6,2.0]]){if(n>=2)break;
        for(const [dl,db] of [[0,0],[.2,0],[-.2,0],[0,.3]]){const x=cx+rx*(lat+dl)-dx*(back+db),z=cz+rz*(lat+dl)-dz*(back+db);
          const p=floor(x,z,cy+.35,cy-.65);if(!p||!clearAround(p))continue;
          const a=add(p,3,'sailor',Math.atan2(cx-p.x,cz-p.z),.8,'gun');if(a){mark(a,'ammunition');a.complement=6;n++;break;}}}}
    }
    // Bismarck's 10.5 cm twins (Dop. L. C/31 forward, C/37 aft): the crew works on the mount's own platform,
    // inside the shield, and trains with it. Places are measured from the cradle's trunnions: layer and
    // trainer either side of the cradle at their handwheels, facing along the barrels; two loaders behind the
    // breeches; an ammunition number behind them at the fuze-setting machine.
    for(const m of s.turrets?.mounts??[]){
      if(!m.open||(m.kind!=='C31'&&m.kind!=='C37'))continue;
      const dx=-Math.sin(m.rest*Math.PI/180),dz=Math.cos(m.rest*Math.PI/180),facing=Math.atan2(dx,dz),rx=-dz,rz=dx;
      const tr=m.guns[0].node.getWorldPosition(new THREE.Vector3()),c=m.pivot;
      // the trunnions projected on the mount's training axis line
      const along=(tr.x-c.x)*dx+(tr.z-c.z)*dz,ox=c.x+dx*along,oz=c.z+dz*along;
      const place=(lat,back,role,tries)=>{
        for(const [dl,db] of tries){
          const x=ox+rx*(lat+dl)-dx*(back+db),z=oz+rz*(lat+dl)-dz*(back+db);
          const st=role===1&&Math.abs(lat)>.5?seatAt(x,z,tr.y+.6,dx,dz):null;
          if(st&&clearAround(st.p,[.75,1.05],.1)){const a=add(st.p,1,'sailor',facing,.45,'gun');if(a){a.sit=st.drop;return a;}}
          const f=floor(x,z,tr.y+.9,c.y-1.2,1.45);if(!f||Math.abs(f.y-c.y)>1.6||!clearAround(f,[.95,1.3],.11))continue;
          const a=add(f,role,'sailor',facing,.45,'gun');if(a)return a;
        }
        return null;
      };
      const side=[[0,0],[.12,0],[-.1,0],[0,.2],[.15,.25],[0,-.15]];
      const start=this.stations.length;
      // Seats are abaft the trunnions, under the shield, not at the exposed rear
      // rim of the platform. The footwell lies beneath the cradle.
      const lat=m.kind==='C31'?1:.7,back=m.kind==='C31'?.6:1.5;
      place(lat,back,1,side);place(-lat,back,1,side);
      const behind=[[0,0],[0,.25],[.15,.1],[-.15,.1],[0,.5]];
      place(.48,1.75,1,behind);place(-.48,1.75,1,behind);
      place(0,2.55,0,[[0,0],[.3,0],[-.3,0],[0,.3]]);
      for(const a of this.stations.slice(start)){a.postId=m.id;a.assignment=a.sit?'operator':'loader';a.complement=10;}
    }
    // Yamato's open 12.7 cm Type 89 twins (Conway, Anatomy of the Ship: Yamato, E14): layer and trainer sit
    // on either side of the cradle at their sights and handwheels, on seats ~0.4 m high (not on the 0.28 m
    // base plate of the carriage); two loaders stand behind the breeches at the shell trays; the mount captain
    // and an ammunition number at the rear of the tub. They train with the mount.
    for(const m of s.turrets?.mounts??[]){
      if(!m.open||m.kind!=='dp')continue;
      const dx=-Math.sin(m.rest*Math.PI/180),dz=Math.cos(m.rest*Math.PI/180),facing=Math.atan2(dx,dz),c=m.pivot,rx=-dz,rz=dx;
      const start=this.stations.length;
      for(const sg of [1,-1]){
        let best=null;
        // the trainer's seat is open; the layer's is under the hood of his sight, his head up in it (0.7 m above
        // the seat) and his feet under the carriage's base plate: that seat is taken on a looser test
        for(const loose of [false,true]){if(best)break;
          for(let lat=.8;lat<=1.86;lat+=.1)for(let back=-.8;back<=.71;back+=.1){
            const st=loose?seatAt(c.x+sg*rx*lat-dx*back,c.z+sg*rz*lat-dz*back,c.y+.75,dx,dz,.33,.68,false):seatAt(c.x+sg*rx*lat-dx*back,c.z+sg*rz*lat-dz*back,c.y+.75,dx,dz,.36,.8);
            if(!st||st.p.y>c.y+.35||st.p.y<c.y-.65||(!loose&&!clearAround(st.p,[.75,1.05],.06)))continue;
            const score=Math.abs(.82-st.drop-.45)+.15*Math.abs(back)+.1*Math.abs(lat-1.2);
            if(!best||score<best.score)best={st,score};
          }
        }
        let a=best?add(best.st.p,1,'sailor',facing,.5,'gun'):null;
        if(a)a.sit=best.st.drop;
        else for(const [lat,back] of [[1.15,.2],[1.3,.4],[1.0,.5]]){
          const p=floor(c.x+sg*rx*lat-dx*back,c.z+sg*rz*lat-dz*back,c.y+1.0,c.y-.6);if(!p||!clearAround(p,[1,1.45],.15))continue;
          if((a=add(p,1,'sailor',facing,.5,'gun')))break;
        }
        if(a)a.assignment='operator';
      }
      const put=(spots,role,job,yaw)=>{for(const [lat,back] of spots){
        const p=floor(c.x+rx*lat-dx*back,c.z+rz*lat-dz*back,c.y+1.0,c.y-.6);if(!p||!clearAround(p,[.9,1.3],.15))continue;
        const a=add(p,role,'sailor',yaw??Math.atan2(c.x-p.x,c.z-p.z),.7,'gun');if(a){a.assignment=job;return a;}}};
      for(const sg of [1,-1])put([[sg*.85,1.4],[sg*.95,1.7],[sg*.7,1.9],[sg*1.1,1.3]],1,'loader',facing);
      put([[0,2.5],[.4,2.4],[-.4,2.4],[0,2.2]],2,'mount captain',facing);
      put([[1.3,2.2],[-1.3,2.2],[1.5,1.9],[-1.5,1.9]],3,'ammunition');
      for(const a of this.stations.slice(start)){a.postId=m.id;a.complement=6;}
    }
    // the aircraft handling party by each floatplane on its catapult
    for(const q of spec.aircraft){
      const [ax,ay,az]=q.c,hx=q.size[0]/2+.7,hz=q.size[1]/2+.8;
      for(const [ox,oz] of [[hx*.6,-hz*.55],[-hx*.6,-hz*.55],[0,-hz]]){
        const p=floor(ax+ox,az+oz,ay+1.5,ay-6);if(!p||!clearAround(p))continue;
        add(p,0,'sailor',Math.atan2(ax-p.x,az-p.z),1.2,'aircraft');
      }
    }
    const lanes=[[],[]],centre=(s.zMax+s.zMin)/2;
    for(let row=0;row<34;row++){
      const z=centre+(row-16.5)*s.length*.0255,wi=THREE.MathUtils.clamp(Math.round((s.zMax-z)/s.length*(s.meta.waterline.halfBeam.length-1)),0,s.meta.waterline.halfBeam.length-1),hb=s.meta.waterline.halfBeam[wi];
      if(hb<4)continue;
      for(let side=0;side<2;side++){
        const x=(side?1:-1)*hb*.79,p=floor(x,z);if(p)lanes[side].push(p);
        // Vary the station spacing and setback, rather than placing paired ranks.
        if((row*7+side*11)%9<3){const q=floor((side?1:-1)*hb*(.62+.13*((row*13%7)/7)),z+Math.sin(row*4.3+side)*2.0);add(q,row%7===0?2:0,'sailor',(side?1:-1)*Math.PI/2+.35*Math.sin(row));}
      }
    }
    // Use measured AA mount centres where metadata is available. One working
    // figure faces the mounting, on the actual surrounding deck.
    // without extracted mounts, fall back to the metadata's auxiliary turrets
    if(!spec.mounts.length)for(const t of s.meta.turrets??[])if(/^AT/.test(t.id)){
      const [x,z,y]=t.pivot;
      for(const sign of [1,-1]){const p=floor(x*.98,-z+sign*1.8,y+.15,Math.max(3,y-3));if(p){const yaw=Math.atan2(x-p.x,-z-p.z);if(add(p,1,'sailor',yaw,1.8))break;}}
    }
    for(const key of ['bridge','captainBridge']){
      const p=s.definition[key];if(!p)continue;
      // Search the actual deck behind the front screen. Keep the middle clear for
      // the camera and give the watch separate stations along the windows.
      let placed=0;
      for(const dx of [-2,2,-3.1,3.1]){
        for(const back of [1.2,1.7,2.2,.5]){
          const q=floor(p[0]+dx,p[2]-back,p[1]-.8,p[1]-2.2);if(!q||!clearAround(q,[.7,1.3],.16))continue;
          const a=add(q,placed%3===0?2:0,'officer',.08*Math.sin(placed),1.35,'bridge');
          if(a){a.postId=key;a.assignment=placed%3===0?'lookout':'watch';placed++;break;}
        }
      }
    }
    // Lookouts with binoculars along the open edges of the bridge decks, facing outboard or ahead
    // (definition.lookoutDecks: [deck height, from z, to z, number])
    for(const [deckY,z0,z1,count] of s.definition.lookoutDecks??[]){
      const found=[];
      for(let z=z1;z>=z0;z-=.6)for(let x=-15;x<=15;x+=.6){
        const p=floor(x,z,deckY+.35,deckY-.35,2.0);if(!p)continue;
        ray.set(new THREE.Vector3(p.x,p.y+.12,p.z),new THREE.Vector3(0,1,0));ray.far=6;if(cast().length)continue;   // open above
        for(const [ox,oz] of [[0,1],[1,0],[-1,0],[.7,.7],[-.7,.7]]){
          if(floor(p.x+ox*.9,p.z+oz*.9,deckY+.4,deckY-.8,1.0))continue;   // the deck goes on: not an edge
          const q=floor(p.x-ox*.35,p.z-oz*.35,deckY+.35,deckY-.35,2.0);if(!q||!clearAround(q,[.9,1.4],.18))continue;
          found.push({q,yaw:Math.atan2(ox,oz),score:oz*2+Math.abs(ox)});break;
        }
      }
      found.sort((a,b)=>b.score-a.score);
      let n=0;for(const f of found){if(n>=count)break;if(add(f.q,2,'sailor',f.yaw,3,'lookout'))n++;}
    }
    const clearSegment=(a,b)=>{
      // the deck's sheer and camber change the height along a lane by tens of centimetres: allowed; a step
      // between deck levels is caught below, where the deck must follow the straight line within 14 cm
      if(a.distanceTo(b)<3||a.distanceTo(b)>16||Math.abs(a.y-b.y)>.8)return false;
      const d=b.clone().sub(a),length=d.length();d.normalize();
      for(const h of [.45,1.1,1.65]){ray.set(a.clone().add(new THREE.Vector3(0,h,0)),d);ray.far=length;if(cast().length)return false;}
      for(let t=0;t<=length;t+=.7){const p=a.clone().addScaledVector(d,t),q=floor(p.x,p.z,p.y+.35,p.y-.3);if(!q||Math.abs(q.y-p.y)>.14)return false;if(this.stations.some(s=>Math.abs(s.y-p.y)<1&&Math.hypot(s.x-p.x,s.z-p.z)<.95))return false;if(s.turrets?.inSweep(p))return false;}
      return true;
    };
    // Independent short messenger rounds, shared between both sides of the ship.
    const maxWalkers=s.definition.escort?1:8;
    const candidates=[],routeLanes=[...lanes];
    for(const lane of lanes)for(const scale of [.92,1.05])routeLanes.push(lane.map(p=>floor(p.x*scale,p.z,p.y+.35,p.y-.3)).filter(Boolean));
    for(let i=0;i<Math.max(...routeLanes.map(l=>l.length))-1;i+=2)for(const lane of routeLanes)if(lane[i+1])candidates.push({lane,i});
    for(const {lane,i} of candidates){if(this.routes.length>=maxWalkers)break;
      const a=lane[i];let b=lane[Math.min(i+2,lane.length-1)];if(!clearSegment(a,b)){b=lane[i+1];if(!clearSegment(a,b))continue;}
      const actor=add(a,0,'sailor',0,2.2,'walk');if(!actor)continue;
      const route={a:a.clone(),b:b.clone(),length:a.distanceTo(b),phase:this.routes.length*7.73,speed:.62+(this.routes.length%5)*.085,pause:4+(this.routes.length%4)*2.3};
      actor.route=route;this.routes.push(route);
    }
    // Small maintenance parties face deck fittings. Their hand and upper-body
    // cycles are staggered and are hidden during historical action stations.
    if(!s.definition.escort)for(const lane of lanes)for(let i=2;i<lane.length-2;i+=5){
      const base=lane[i],p=floor(base.x*.86,base.z+1.1,base.y+.5,base.y-.4);
      if(!p||!clearAround(p)||s.turrets?.inSweep(p))continue;
      const a=add(p,3,'sailor',Math.atan2(-p.x,0),2,'maintenance');if(a)a.assignment='deck work';
    }
    if(!s.definition.escort)for(const z of [s.zMax-14,s.zMax-24,s.zMin+15])for(const x of [-5,5,-8,8]){
      const p=floor(x,z);if(!p||!clearAround(p)||s.turrets?.inSweep(p))continue;
      // A fitting has to be within arm's reach ahead; don't mime work in empty space.
      for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI]){
        ray.set(p.clone().add(new THREE.Vector3(0,.95,0)),new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)));ray.far=1.4;
        const h=cast()[0];if(!h||h.distance<.45)continue;
        const a=add(p,3,'sailor',yaw,2,'maintenance');if(a)a.assignment='deck fitting';break;
      }
    }
    // Scrubbing parties (free mode only, like all deck work): men abreast across the planking of the forecastle
    // and the quarterdeck, working aft with long-handled deck brushes
    if(!s.definition.escort)for(const z0 of [s.zMax-28,s.zMin+18,s.zMin+30]){
      const row=[];for(let x=-6.5;x<=6.51;x+=1.3){const p=floor(x,z0+.25*Math.sin(x*1.7));if(p&&clearAround(p)&&!s.turrets?.inSweep(p)&&!s.turrets?.carrierAt(p))row.push(p);}
      if(row.length<4)continue;
      for(const p of row.slice(0,6)){const a=add(p,3,'sailor',Math.PI+.15*Math.sin(p.x),1.1,'maintenance');if(a)a.assignment='scrubbing';}
    }
    if(!this.stations.some(p=>p.rank==='sailor'))for(const lane of lanes)for(let i=0;i<lane.length;i+=4)add(lane[i]);
    // Last check of every figure, so that nobody stands unnaturally: both soles on a deck (not hovering over an
    // edge, not sunk into it), the body clear of walls, rails and fittings, and no face pressed against metal.
    // A gun number at his handwheels or shoulder rests may stand closer.
    const audit=(a)=>{
      const p=new THREE.Vector3(a.x,a.y,a.z),fx=Math.sin(a.yaw),fz=Math.cos(a.yaw),rx=fz,rz=-fx,gun=a.duty==='gun';
      // a seated man's seat and footing were measured when the seat was chosen (seatAt)
      if(a.sit)return null;
      for(const sd of [-.12,.12]){ray.set(new THREE.Vector3(p.x+rx*sd,p.y+.3,p.z+rz*sd),down);ray.far=.42;const h=cast().find(horizontal);if(!h||Math.abs(h.point.y-p.y)>.06)return 'feet';}
      for(const hgt of gun?[.55,1.05]:[.55,1.05,1.4])for(let i=0;i<8;i++){const t=i*Math.PI/4;ray.set(new THREE.Vector3(p.x,p.y+hgt,p.z),new THREE.Vector3(Math.sin(t),0,Math.cos(t)));ray.far=gun?.1:.14;if(cast().length)return 'body';}
      ray.set(new THREE.Vector3(p.x,p.y+1.6,p.z),new THREE.Vector3(fx,0,fz));ray.far=gun?.18:a.duty==='lookout'?.3:.4;if(cast().length)return 'face';
      return null;
    };
    this.audit={kept:0};
    for(let i=this.stations.length-1;i>=0;i--){
      const a=this.stations[i];if(a.route)continue;
      const why=audit(a);if(why){this.audit[why]=(this.audit[why]??0)+1;this.stations.splice(i,1);}else this.audit.kept++;
    }
    // men standing on a turret roof (the 25 mm crews on Yamato's No. 2 and 3 turrets) train with the turret
    for(const a of this.stations){
      let m=s.turrets?.carrierAt(a);
      if(!m&&a.duty==='gun')m=s.turrets?.mounts.find(t=>t.open&&Math.abs(a.y-t.pivot.y)<1.6&&Math.hypot(a.x-t.pivot.x,a.z-t.pivot.z)<Math.max(3.2,t.reach*.7))??null;
      if(m)a.carrier={m,dx:a.x-m.pivot.x,dz:a.z-m.pivot.z,yaw:a.yaw};
    }
    this.placed=this.exportCache();
    await this.makeInstances();
  }
  // The last minutes aboard (battle-damage-data.js, casualties): the dead lying where they fell, at the guns,
  // on the bridge decks and round the hits; wounded sitting against bulkheads; the last of the living gathering
  // to leave the ship. Zones and numbers follow the losses and the accounts; each man's place is illustrative.
  async loadCasualties(cells){
    const s=this.ship,spec=s.battleCasualties,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),up=new THREE.Vector3(0,1,0);
    const seg=new THREE.Box3(),end=new THREE.Vector3();
    const cast=()=>{ray.ray.at(ray.far,end);seg.makeEmpty().expandByPoint(ray.ray.origin).expandByPoint(end);return ray.intersectObjects(cells.filter(m=>m.b.intersectsBox(seg)).map(m=>m.o),false);};
    const horizontal=h=>h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.9;
    // Deck the sea washes over at the ship's steady list, trim and settling: the crests of a 6-7 m sea, with the
    // ship's own pitch and heave (up to ±2 m at the ends), sweep deck less than ~4 m above the mean level
    // (seen: men drawn at 2.5-2.7 m stood in the passing crests). Nobody stays there; the sea has taken them off.
    // (spec.awash: that height for the scene's own sea - Taihō's "fairly calm" one washes far less deck)
    const pose=s.battlePose,L=THREE.MathUtils.degToRad(pose?.listDegrees??0),washed=spec.awash??4;
    const awash=q=>pose&&q.y*Math.cos(L)-q.x*Math.sin(L)-q.z*(pose.trimMetres??0)/s.length-(pose.immersionMetres??0)<washed;
    const floorAt=(x,z,top,bottom)=>{ray.set(new THREE.Vector3(x,top,z),down);ray.far=Math.max(.1,top-bottom);const h=cast().find(horizontal);return h&&!awash(h.point)?h.point.clone():null;};
    const free=(p,height)=>{ray.set(p.clone().add(new THREE.Vector3(0,.04,0)),up);ray.far=height;return !cast().length;};
    const clearAround=(p,h,r)=>{for(let i=0;i<8;i++){const a=i*Math.PI/4;ray.set(new THREE.Vector3(p.x,p.y+h,p.z),new THREE.Vector3(Math.sin(a),0,Math.cos(a)));ray.far=r;if(cast().length)return false;}return true;};
    let seed=(spec.seed??7)>>>0;const rnd=()=>{seed=seed+0x6D2B79F5>>>0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
    const men=[],near=(p,d)=>men.some(m=>Math.abs(m.p.y-p.y)<1.2&&Math.hypot(m.p.x-p.x,m.p.z-p.z)<d);
    const onMount=p=>(s.turrets?.mounts??[]).some(m=>p.y>m.pivot.y+.6&&p.y<m.yMax+.3&&Math.hypot(p.x-m.pivot.x,p.z-m.pivot.z)<Math.max(1.5,(m.house?Math.max(...m.house):m.reach)*.95));
    const fires=s.battleFireSites??[],burnt=p=>{let b=0;for(const f of fires){const d=Math.hypot(f.position[0]-p.x,f.position[2]-p.z);if(Math.abs(f.position[1]-p.y)<4)b=Math.max(b,1-d/(f.width*1.5+3));}return Math.max(0,b);};
    const lying=(p)=>{
      for(let t=0;t<6;t++){
        const yaw=rnd()*Math.PI*2,dir=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),across=new THREE.Vector3(dir.z,0,-dir.x);
        const ok=[.85,1.65].every(k=>{const q=p.clone().addScaledVector(dir,k),f=floorAt(q.x,q.z,p.y+.35,p.y-.35);return f&&Math.abs(f.y-p.y)<.12&&free(f,.5);});
        if(!ok)continue;
        const mid=p.clone().addScaledVector(dir,.85);let blocked=false;
        for(const sd of [-1,1]){ray.set(mid.clone().add(new THREE.Vector3(0,.15,0)),across.clone().multiplyScalar(sd));ray.far=.32;if(cast().length)blocked=true;}
        if(!blocked)return yaw;
      }
      return null;
    };
    const sitting=(p)=>{
      for(let i=0;i<8;i++){const a=i*Math.PI/4+rnd()*.3,d=new THREE.Vector3(Math.sin(a),0,Math.cos(a));ray.set(p.clone().add(new THREE.Vector3(0,.5,0)),d);ray.far=.55;const h=cast()[0];
        if(!h)continue;const q=p.clone().addScaledVector(d,h.distance-.24),f=floorAt(q.x,q.z,p.y+.3,p.y-.3);if(!f||Math.abs(f.y-p.y)>.1||!free(f,.95))continue;
        return {p:f,yaw:Math.atan2(-d.x,-d.z)};}
      return null;
    };
    const place=(zone,kind)=>{
      for(let tries=0,made=0;made<zone.n&&tries<zone.n*25;tries++){
        const x=zone.c[0]+(rnd()*2-1)*zone.r[0],z=zone.c[2]+(rnd()*2-1)*zone.r[2],p=floorAt(x,z,zone.c[1]+zone.r[1],zone.c[1]-zone.r[1]-1);
        // nobody on the roof of a turret, a gunhouse or a shielded mount
        if(!p||near(p,kind==='living'?.75:1.1)||s.turrets?.carrierAt?.(p)||onMount(p))continue;
        if(kind==='dead'?fallen(p,{rank:rnd()<(zone.officers??.05)?'officer':'sailor'}):kind==='wounded'?hurt(p,{}):act(p,zone.acts,zone.face!==undefined?zone.face+(rnd()-.5)*1.2:rnd()*Math.PI*2,rnd()<(zone.officers??.04)?'officer':'sailor'))made++;
      }
    };
    const lostLimbs=(r=rnd())=>r<.07?[3,9,6,12][Math.floor(rnd()*4)]:r<.27?[1,2,4,8][Math.floor(rnd()*4)]:0;
    // killed where he stood: lying beside his post, or slumped against the nearest bulkhead where there is no room
    const fallen=(p,o)=>{
      for(const reach of [0,.6,1.1]){
        const a=rnd()*Math.PI*2,q=reach?floorAt(p.x+Math.cos(a)*reach,p.z+Math.sin(a)*reach,p.y+.3,p.y-.3):p;
        if(!q||Math.abs(q.y-p.y)>.15||!free(q,.5)||near(q,.9))continue;
        const yaw=lying(q);if(yaw===null)continue;
        men.push({p:q,yaw,kind:'dead',pose:5+Math.floor(rnd()*10)/10,lost:lostLimbs(),soot:Math.min(.95,.12+.25*rnd()+burnt(q)*.8),rank:o.rank??'sailor',roll:(rnd()-.5)*.35});return true;
      }
      const st=sitting(p);
      if(st&&!near(st.p,.6)){men.push({p:st.p,yaw:st.yaw,kind:'dead',pose:6,lost:lostLimbs(),soot:.12+.25*rnd()+burnt(st.p)*.8,rank:o.rank??'sailor',roll:0});return true;}
      return false;
    };
    // the wounded: sitting against a bulkhead, or lying where they fell; some with a shipmate kneeling by them
    // (spec.helpers: the share that has one)
    const hurt=(p,o)=>{
      let w=null;
      if(rnd()<.35&&!near(p,1.1)&&free(p,.5)){const yaw=lying(p);if(yaw!==null)w={p,yaw,kind:'wounded',pose:5+Math.floor(rnd()*5)/10,lost:rnd()<.12?[1,2,4,8][Math.floor(rnd()*4)]:0,soot:.1+.3*rnd()+burnt(p)*.5,rank:o.rank??'sailor',roll:(rnd()-.5)*.3};}
      if(!w){const st=sitting(p);if(!st||near(st.p,.9))return false;
        w={p:st.p,yaw:st.yaw,kind:'wounded',pose:6,lost:rnd()<.12?[1,2,4,8][Math.floor(rnd()*4)]:0,soot:.1+.3*rnd()+burnt(st.p)*.5,rank:o.rank??'sailor',roll:0};}
      men.push(w);
      if(rnd()<(spec.helpers??0)){
        // beside him: at his chest if he lies (the figure lies along its yaw from the feet), in front if he sits
        const lies=w.pose<5.95,d=new THREE.Vector3(Math.sin(w.yaw),0,Math.cos(w.yaw)),side=new THREE.Vector3(d.z,0,-d.x).multiplyScalar(rnd()<.5?1:-1);
        const at=lies?w.p.clone().addScaledVector(d,1.1).addScaledVector(side,.55):w.p.clone().addScaledVector(d,.8);
        const q=floorAt(at.x,at.z,w.p.y+.4,w.p.y-.4);
        if(q&&Math.abs(q.y-w.p.y)<.2&&free(q,1.3)&&!near(q,.5)){const to=w.p.clone().addScaledVector(d,lies?1.1:.3).sub(q);men.push({p:q,yaw:Math.atan2(to.x,to.z),kind:'living',pose:4.3,lost:0,soot:.1+.3*rnd()+burnt(q)*.4,rank:'sailor',roll:0});}
      }
      return true;};
    const alive=(p,o)=>{if(!free(p,1.8)||!clearAround(p,1.0,.22))return false;
      men.push({p,yaw:o.yaw,kind:'living',pose:o.pose??[0,.1,.2,.3,.5][Math.floor(rnd()*5)],sit:o.sit??0,lost:0,soot:o.soot??.15*rnd(),rank:o.rank??'sailor',roll:0});return true;};
    // What the living are doing after the order to abandon ship (crew-rig.js lastPose): hanging on to a rail or
    // a fitting against the slope, scrambling up the canted deck, waving and calling, or standing. acts: weights.
    const act=(p,acts,yaw,rank)=>{
      const w={cling:0,climb:0,wave:0,stand:1,...acts};let r=rnd()*(w.cling+w.climb+w.wave+w.stand),kind='stand';
      for(const k of ['cling','climb','wave','stand']){if(r<w[k]){kind=k;break;}r-=w[k];}
      // two hours of fighting fires and AA fire, smoke and fuel oil: nobody's clothes are clean any more
      const soot=.3+.35*rnd()+burnt(p)*.4;
      if(kind==='cling'){
        // something to hold on to within reach, roughly the way he is heading, at waist to chest height (a rail,
        // a ready-use locker, a mount's shield): he stands ~0.42 m from it, facing it
        let best=null;
        for(const turn of [0,.35,-.35,.7,-.7])for(const y of [.8,.95,1.1]){
          const d=new THREE.Vector3(Math.sin(yaw+turn),0,Math.cos(yaw+turn));ray.set(p.clone().add(new THREE.Vector3(0,y,0)),d);ray.far=1.4;
          const h=cast()[0];if(h&&h.distance>.3&&(!best||h.distance<best.h.distance))best={h,d,yaw:yaw+turn};
        }
        if(best){const q=floorAt(p.x+best.d.x*(best.h.distance-.42),p.z+best.d.z*(best.h.distance-.42),p.y+.3,p.y-.3);
          if(q&&Math.abs(q.y-p.y)<.15&&!near(q,.7))return alive(q,{yaw:best.yaw,pose:4,rank,soot});}
        kind='climb';
      }
      if(kind==='climb')return alive(p,{yaw,pose:4.1,rank,soot});
      if(kind==='wave')return alive(p,{yaw:yaw+(rnd()-.5)*1.4,pose:4.2,rank,soot});
      return alive(p,{yaw,rank,soot});
    };
    // The men at action stations, where the crew of the other scenes stands (crew-<ship>.json): the gun crews
    // at their mounts, the lookouts at their posts, the officers on the bridges. Each one's fate follows the
    // losses at his kind of post (battle-damage-data.js) and the hits, holes and fires around him.
    const posts=await this.restore()?this.stations:[];this.stations=[];this.routes=[];
    const hits=s.battleHits??[],danger=p=>{let d=0;for(const c of hits){const r=c.centre.distanceTo(p);d=Math.max(d,Math.exp(-Math.max(0,r-c.R)/3.5));}return Math.min(1,d*.6+burnt(p)*.5);};
    for(const a of posts){
      const fate=spec.posts?.[a.duty];if(!fate)continue;
      let x=a.x,z=a.z,yaw=a.yaw;
      if(a.carrier){const c=a.carrier,f=-c.m.rel*Math.PI/180,cs=Math.cos(f),sn=Math.sin(f);x=c.m.pivot.x+cs*c.dx+sn*c.dz;z=c.m.pivot.z-sn*c.dx+cs*c.dz;yaw=c.yaw+f;}
      // the deck he stood on is gone (a hole, a mount blown away): no one is drawn there
      const p=floorAt(x,z,a.y+.45,a.y-.45);if(!p||Math.abs(p.y-a.y)>.2)continue;
      const d=danger(p),r=rnd(),dead=Math.min(.97,fate[0]+(1-fate[0])*d*.8),hurtP=fate[1],stay=fate[2];
      // the seats of the light AA mounts turned with their mounts (battle-arms.js): nobody is left sitting there
      const rank=a.rank,seat=a.sit&&a.carrier?a.sit:0;
      if(r<dead){
        // a gunner killed on his seat stays on it, slumped over his handwheels
        if(seat&&rnd()<.6){men.push({p,yaw,kind:'dead',pose:6.1,drop:seat,lost:lostLimbs(),soot:.12+.25*rnd()+burnt(p)*.8,rank,roll:0});continue;}
        fallen(p,{rank});
      }else if(r<dead+hurtP)hurt(p,{rank});
      else if(r<dead+hurtP+stay){
        // still at his post: a gun number at his mount, a lookout with his glasses, an officer on the bridge
        // (a gun number still at his mount fights on; on the bridges and at the lookout posts nobody stands at ease
        // on a deck heeled 20°: he holds on, calls out, or stands braced where he is)
        const pose=a.duty==='gun'?(seat?1:1.1):a.duty==='lookout'?2:rank==='officer'?[.1,.3,.5][Math.floor(rnd()*3)]:0;
        if(seat)men.push({p,yaw,kind:'living',pose,sit:seat,lost:0,soot:.2*rnd(),rank,roll:0});
        else if(a.duty!=='gun'&&spec.stayActs)act(p,spec.stayActs,yaw,rank);
        else alive(p,{yaw,pose,rank});
      }
      // the rest have left their posts: below, or gone to the side to leave the ship; some are still on their
      // way across the canted deck near the post (spec.leaving: the share; heading for spec.toward, a yaw)
      else if(rnd()<(spec.leaving??0)){
        const a2=rnd()*Math.PI*2,q=floorAt(p.x+Math.cos(a2)*1.5,p.z+Math.sin(a2)*1.5,p.y+.5,p.y-.6);
        if(q&&!near(q,.75)&&!onMount(q))act(q,spec.leavingActs,(spec.toward??-Math.PI/2)+(rnd()-.5)*1.3,rank);
      }
    }
    // men caught in the open between stations (ammunition parties, damage control, those going to the side)
    for(const z of spec.dead??[])place(z,'dead');
    // men killed by the bursts themselves lie round the hits on the open decks
    for(const c of hits)if(c.top&&rnd()<(spec.nearHits??.3))place({c:[c.centre.x,c.centre.y+1,c.centre.z],r:[c.R*2+1,1.5,c.R*2+1],n:1},'dead');
    for(const z of spec.wounded??[])place(z,'wounded');
    for(const z of spec.living??[])place(z,'living');
    this.casualties=men;
    // the hull's section along her length, for the men leaving her as she goes over (crew-sinking.js): every 3 m
    // the half-breadth at the waterline, the deck edge's height, the keel, and the high (starboard) side's girth
    // itself - from the deck edge down the side, round the bilge and along the bottom to the keel - as cast
    // against the model, so that a man on the plating stands on the plating. For a ship listing to starboard
    // the port side is cast (w = -1; Shinano's starboard side carries the island's sponson), the points kept
    // with x as if on the starboard side: crew-sinking.js mirrors them back
    {
      const M=24,sec={z0:s.zMin+3,dz:3,M,B:[],T:[],K:[],G:[],S:[]},inward=new THREE.Vector3(),from=new THREE.Vector3();
      const w=(s.battlePose?.listDegrees??0)<0?-1:1;
      for(let z=sec.z0;z<s.zMax-2;z+=3){
        ray.set(new THREE.Vector3(-45*w,1.5,z),new THREE.Vector3(w,0,0));ray.far=45;const h=cast()[0];
        const B=h?Math.max(1,-w*h.point.x):s.halfBeam;
        ray.set(new THREE.Vector3(-(B-.5)*w,30,z),down);ray.far=36;const top=cast().find(horizontal);
        ray.set(new THREE.Vector3(0,-40,z),up);ray.far=50;const keel=cast()[0];
        sec.B.push(B);sec.T.push(top?Math.min(top.point.y,13):8);sec.K.push(keel?Math.min(keel.point.y,0):-(s.definition.draft??9.5));
      }
      // (a gun mount or a deckhouse at the edge is not the deck: the edge runs smoothly along her)
      for(let i=1;i<sec.T.length-1;i++)if(sec.T[i]>Math.max(sec.T[i-1],sec.T[i+1])+1.5)sec.T[i]=(sec.T[i-1]+sec.T[i+1])/2;
      for(let i=0;i<sec.T.length;i++){
        const z=sec.z0+i*sec.dz,T=sec.T[i],K=sec.K[i],yc=(T+K)/2;
        ray.set(new THREE.Vector3(-45*w,T-.35,z),new THREE.Vector3(w,0,0));ray.far=45;const e=cast()[0];
        const Be=e?Math.max(.5,-w*e.point.x):sec.B[i],aEdge=Math.atan2(Be,-(T-.35-yc));
        // rays in towards the section's middle from all round the high side, from just under the deck edge to
        // straight below: the outermost plating each meets
        // (each ray is cast 0.6 m fore and aft of the section as well, and the innermost of the three kept: a knee
        // under a sponson or a gallery, a boom, a stanchion is met by one of them only, and a man half a metre
        // from it stood in the air - Shinano's sides; the plating and the sponsons themselves are met by all three)
        const raw=[[-Be,T]];
        for(let k=1;k<=40;k++){
          const a=aEdge*(1-k/40);inward.set(w*Math.sin(a),Math.cos(a),0);let best=null;
          for(const dz of [0,-.6,.6]){
            from.set(-w*Math.sin(a)*50,yc-Math.cos(a)*50,z+dz);ray.set(from,inward);ray.far=50;const hit=cast()[0];
            if(!hit){if(!dz)break;continue;}
            if(!best||hit.distance>best.distance)best=hit;
          }
          if(best)raw.push([Math.min(0,w*best.point.x),best.point.y]);
        }
        raw.push([0,K]);
        // (a bilge keel or a fitting met edge-on stands out of the plating's run: not part of the girth)
        const rad=k=>Math.hypot(raw[k][0],raw[k][1]-yc);
        for(let k=raw.length-2;k>0;k--)if(rad(k)>Math.max(rad(k-1),rad(k+1))+.25)raw.splice(k,1);
        // the same number of points along each, evenly spaced along the plating
        const len=[0];for(let k=1;k<raw.length;k++)len.push(len[k-1]+Math.hypot(raw[k][0]-raw[k-1][0],raw[k][1]-raw[k-1][1]));
        const S=len[len.length-1],G=new Float32Array(M*2);
        for(let j=0,k=0;j<M;j++){
          const at=S*j/(M-1);while(k<raw.length-2&&len[k+1]<at)k++;
          const f=len[k+1]>len[k]?Math.min(1,(at-len[k])/(len[k+1]-len[k])):0;
          G[j*2]=raw[k][0]+(raw[k+1][0]-raw[k][0])*f;G[j*2+1]=raw[k][1]+(raw[k+1][1]-raw[k][1])*f;
        }
        sec.G.push(G);sec.S.push(S);
      }
      this.section=sec;
    }
    // each man's way across the deck as she heels further (crew-sinking.js): the living up to the high side (starboard,
    // or port for a ship listing to starboard),
    // the dead and wounded down to the low; over the deck's own surface, up to the first thing in the way - a
    // bulkhead, a barbette, a mount, the rail - where the living hold on and the dead come to rest
    for(const m of men){
      const hs=(s.battlePose?.listDegrees??0)<0?1:-1,sx=m.kind==='living'?hs:-hs,B=s.halfBeam+2,box=new THREE.Box3(new THREE.Vector3(-B,m.p.y-3,m.p.z-1),new THREE.Vector3(B,m.p.y+3,m.p.z+1));
      const local=cells.filter(c=>c.b.intersectsBox(box)).map(c=>c.o),hitIn=()=>ray.intersectObjects(local,false);
      const pts=[m.p.x,m.p.y];let x=m.p.x,y=m.p.y,end='edge';
      for(let k=0;k<70;k++){
        let blocked=false;
        for(const hy of [.35,.95]){ray.set(new THREE.Vector3(x,y+hy,m.p.z),new THREE.Vector3(sx,0,0));ray.far=.55;if(hitIn().length){blocked=true;break;}}
        if(blocked){end='block';break;}
        ray.set(new THREE.Vector3(x+sx*.5,y+.9,m.p.z),down);ray.far=1.8;const f=hitIn().find(horizontal);
        if(!f){end='edge';break;}
        x+=sx*.5;y=f.point.y;pts.push(x,y);
      }
      // (stopped at the rail or the bulwark, he is at the deck's edge all the same)
      const sec=this.section,ei=Math.max(0,Math.min(sec.G.length-1,Math.round((m.p.z-sec.z0)/sec.dz)));
      if(end==='block'&&Math.abs(x)>-sec.G[ei][0]-1.3)end='rail';
      m.lane={pts:new Float32Array(pts),end};
    }
    // torn-off limbs: about half of those a man lost lie on the deck within a couple of metres of him
    this.limbs=[];
    for(const m of men){
      const lost=Math.floor(m.lost??0);if(!lost||m.kind==='living')continue;
      for(const bit of [1,2,4,8]){
        if(!(lost&bit)||rnd()<.5)continue;
        for(let t=0;t<6;t++){
          const a=rnd()*Math.PI*2,d=.6+rnd()*2.2,q=floorAt(m.p.x+Math.cos(a)*d,m.p.z+Math.sin(a)*d,m.p.y+.4,m.p.y-.5);
          if(!q||Math.abs(q.y-m.p.y)>.3||!free(q,.3)||near(q,.35))continue;
          this.limbs.push({p:q,bit,yaw:rnd()*Math.PI*2,roll:(rnd()-.5)*.8,rank:m.rank,soot:m.soot});break;
        }
      }
    }
    // those already in the water round the ship (survivors.js)
    // (with a pool kept back for the men who go into the water from the ship as she goes over)
    if(spec.swimmers)this.swimmers=new Swimmers(s,{...spec.swimmers,pool:men.length},rnd,await template(s.definition.crew,'sailor',this.shared,this.patch));
    await this.makeCasualties(men);
  }
  // The limbs themselves: the triangles of one arm or leg of the figure (crew-rig.js marks each vertex with
  // its limb), laid along the deck, the torn end raw and the cloth soaked dark with blood towards it.
  async makeLimbs(limbs){
    if(!limbs.length)return;
    const s=this.ship,object=new THREE.Object3D();
    for(const rank of ['sailor','officer']){
      const list=limbs.filter(l=>l.rank===rank);if(!list.length)continue;
      const rig=await template(s.definition.crew,rank,this.shared,this.patch),J=rig.joints;
      for(const [bit,part,root] of [[1,1,J[0]],[2,2,J[3]],[4,4,J[6]],[8,3,J[9]]]){
        const mine=list.filter(l=>l.bit===bit);if(!mine.length)continue;
        for(const piece of rig.parts){
          const g=piece.geometry,rigA=g.attributes.aRig,ix=g.index,pos=g.attributes.position,n=ix?ix.count:pos.count,keep=[];
          for(let t=0;t<n;t+=3){let all=true;for(let k=0;k<3;k++){const v=ix?ix.getX(t+k):t+k;if(Math.abs(rigA.getX(v)-part)>.1||rigA.getZ(v)<.5){all=false;break;}}if(all)for(let k=0;k<3;k++)keep.push(ix?ix.getX(t+k):t+k);}
          if(keep.length<30)continue;
          const geo=new THREE.BufferGeometry();
          for(const name of ['position','normal','uv']){const a=g.attributes[name];if(!a)continue;const arr=new Float32Array(keep.length*a.itemSize);keep.forEach((v,i)=>{for(let c=0;c<a.itemSize;c++)arr[i*a.itemSize+c]=a.array[v*a.itemSize+c];});geo.setAttribute(name,new THREE.BufferAttribute(arr,a.itemSize));}
          // blood: dark red at the torn end (the shoulder or the hip), fading along the limb
          const col=new Float32Array(keep.length*3),pp=new THREE.Vector3();
          for(let i=0;i<keep.length;i++){pp.fromBufferAttribute(geo.attributes.position,i);const k=THREE.MathUtils.smoothstep(pp.distanceTo(root),.06,.3);col.set([.3+.7*k,.03+.97*k,.02+.98*k],i*3);}
          geo.setAttribute('color',new THREE.BufferAttribute(col,3));
          // laid down: the limb's length along the deck (+z), the torn end at the origin, resting on its lowest point
          geo.translate(-root.x,-root.y,-root.z);geo.rotateX(Math.PI/2);geo.computeBoundingBox();geo.translate(0,-geo.boundingBox.min.y,0);
          const mat=new THREE.MeshStandardMaterial({map:piece.material.map,color:0x8a8580,roughness:.9,metalness:0,vertexColors:true});
          this.patch(mat,this.shared);
          const mesh=new THREE.InstancedMesh(geo,mat,mine.length);mesh.name='torn_limb';mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.layers.enable(1);
          mine.forEach((l,i)=>{object.position.copy(l.p);object.quaternion.setFromEuler(new THREE.Euler(0,l.yaw,l.roll,'YXZ'));object.updateMatrix();mesh.setMatrixAt(i,object.matrix);});
          this.group.add(mesh);
        }
      }
    }
  }
  async makeCasualties(men){
    const s=this.ship,object=new THREE.Object3D(),q=new THREE.Quaternion(),qLay=new THREE.Quaternion(),qRoll=new THREE.Quaternion();
    // the ship lies at R = Rx(trim) Rz(list) in her heading frame; its inverse stands a man upright
    const pose=s.battlePose,upright=pose?new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan((pose.trimMetres??0)/s.length),0,0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),THREE.MathUtils.degToRad(pose.listDegrees??0))):null;
    for(const rank of ['sailor','officer']){
      const list=men.filter(m=>m.rank===rank);if(!list.length)continue;
      const rig=await template(s.definition.crew,rank,this.shared,this.patch);
      for(const part of rig.parts){
        const geometry=part.geometry.clone(),motion=new THREE.InstancedBufferAttribute(new Float32Array(list.length*4),4);geometry.setAttribute('iCrew',motion);
        const mesh=new THREE.InstancedMesh(geometry,part.material,list.length);mesh.name='fallen_'+rank;mesh.customDepthMaterial=rig.depth;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.layers.enable(1);
        list.forEach((m,i)=>{
          const lie=m.kind!=='living'&&m.pose<5.95,back=lie&&m.pose<5.45;
          // laid down: the figure's up axis along the deck, its front up (on his back) or down (on his face)
          qLay.setFromAxisAngle(new THREE.Vector3(1,0,0),lie?(back?-Math.PI/2:Math.PI/2):0);
          qRoll.setFromAxisAngle(new THREE.Vector3(0,1,0),m.roll);
          // (laid on his back the head would point back along the yaw: turned round, it lies along it either way)
          q.setFromAxisAngle(new THREE.Vector3(0,1,0),m.yaw+(back?Math.PI:0)).multiply(qLay).multiply(qRoll);
          // A man standing on a deck with a lasting list keeps his body upright, leaning into the slope: nobody
          // stands square to a 20° deck. Turned about his feet against the ship's steady list and trim.
          if(m.kind==='living'&&!m.sit&&upright)q.premultiply(upright);
          object.quaternion.copy(q);object.position.copy(m.p).add(new THREE.Vector3(0,lie?.11:0,0));object.scale.setScalar(1);object.updateMatrix();
          // the fallen: x phase, y soot, z pose, w lost limbs + a seat's drop; the living: the working crew's rig
          mesh.setMatrixAt(i,object.matrix);
          if(m.kind==='living')motion.setXYZW(i,i*2.399+.37,0,m.pose,m.sit??0);else motion.setXYZW(i,i*2.399+.37,m.soot,m.pose,m.lost+(m.drop??0));
        });
        this.group.add(mesh);
      }
    }
    await this.makeLimbs(this.limbs??[]);
    // blood on the deck under the dead and the wounded, run towards the low (port) side by the list
    const fallen=men.filter(m=>m.kind!=='living');
    if(fallen.length){
      const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
      const mat=new THREE.MeshStandardMaterial({color:0x3a0503,roughness:.25,metalness:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
      this.patch(mat,this.shared);const base=mat.onBeforeCompile;
      mat.onBeforeCompile=sh=>{base(sh);
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vPool;').replace('#include <uv_vertex>','#include <uv_vertex>\nvPool=position.xz;');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vPool;\nfloat pH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat pN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(pH(i),pH(i+vec2(1,0)),f.x),mix(pH(i+vec2(0,1)),pH(i+vec2(1,1)),f.x),f.y);}')
          .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\nfloat pr=length(vPool*2.0)+.45*(pN(vPool*5.0+vec2(vPool.y*3.0))-.5)+.25*(pN(vPool*13.0)-.5);diffuseColor.a*=1.0-smoothstep(.6,.95,pr);if(diffuseColor.a<.02)discard;');
      };
      mat.customProgramCacheKey=()=> 'naval-blood-pool-v1';
      const mesh=new THREE.InstancedMesh(g,mat,fallen.length);mesh.name='blood';mesh.receiveShadow=true;mesh.frustumCulled=false;
      fallen.forEach((m,i)=>{
        const lie=m.kind!=='living'&&m.pose<5.95,dir=new THREE.Vector3(Math.sin(m.yaw),0,Math.cos(m.yaw)),at=m.p.clone().addScaledVector(dir,lie?.9:.15);
        const size=(lie?.7:.5)+(m.lost?.6:0)+.4*((i*.618)%1);
        object.position.set(at.x+size*.15,at.y+.012,at.z);object.quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),(i*1.7)%6.28);object.scale.set(size*1.3,1,size);object.updateMatrix();mesh.setMatrixAt(i,object.matrix);
      });
      this.group.add(mesh);
    }
  }
  // the placement as data: positions, duties, the mounts that carry men round, the messengers' routes
  exportCache(){
    const mounts=this.ship.turrets?.mounts??[];
    const r3=(v)=>+v.toFixed(4);
    return {version:CREW_VERSION,ship:this.ship.id,
      routes:this.routes.map(r=>({a:r.a.toArray().map(r3),b:r.b.toArray().map(r3),length:r3(r.length),phase:r.phase,speed:r.speed,pause:r.pause})),
      stations:this.stations.map(a=>({x:r3(a.x),y:r3(a.y),z:r3(a.z),rank:a.rank,role:a.role,yaw:r3(a.baseYaw),duty:a.duty,phase:r3(a.phase),sit:r3(a.sit??0),
        postId:a.postId,assignment:a.assignment,complement:a.complement,
        route:a.route?this.routes.indexOf(a.route):-1,carrier:a.carrier?{m:mounts.indexOf(a.carrier.m),dx:r3(a.carrier.dx),dz:r3(a.carrier.dz),yaw:r3(a.carrier.yaw)}:null}))};
  }
  async restore(){
    if(new URLSearchParams(location.search).get('crewcache')==='0')return false;
    // (a ship with no working crew placed for her - Shinano: no file to ask for)
    if(this.ship.definition.crewStations===false)return false;
    let c=null;
    try{const r=await fetch(this.ship.definition.base+'crew-'+this.ship.id+'.json');if(r.ok)c=await r.json();}catch{/* not built */}
    if(!c||c.version!==CREW_VERSION||c.ship!==this.ship.id)return false;
    const mounts=this.ship.turrets?.mounts??[];
    this.routes=c.routes.map(r=>({a:new THREE.Vector3(...r.a),b:new THREE.Vector3(...r.b),length:r.length,phase:r.phase,speed:r.speed,pause:r.pause}));
    this.stations=c.stations.map(q=>{
      const a={x:q.x,y:q.y,z:q.z,rank:q.rank,role:q.role,yaw:q.yaw,baseYaw:q.yaw,duty:q.duty,phase:q.phase,postId:q.postId,assignment:q.assignment,complement:q.complement,position:new THREE.Vector3(q.x,q.y,q.z),walk:0,distance:0,sit:q.sit};
      if(q.route>=0)a.route=this.routes[q.route];
      if(q.carrier&&mounts[q.carrier.m])a.carrier={m:mounts[q.carrier.m],dx:q.carrier.dx,dz:q.carrier.dz,yaw:q.carrier.yaw};
      return a;
    });
    this.audit={cached:this.stations.length};
    return true;
  }
  async makeInstances(){
    const s=this.ship;
    // How each man stands or works (crew-rig.js): the integer part is what he does (0 standing, 1 at a gun,
    // 2 binoculars, 3 at work), the tenths the variant, chosen per man so that no two neighbours are alike
    const poseOf=(a,i)=>{
      const r=Math.abs(Math.sin(i*12.9898+a.x*78.233+a.z*37.719)*43758.5453)%1;
      if(a.assignment==='ammunition')return 3.3;
      if(a.duty==='walk')return r<.3?3.3:0;                        // some carry a box, a bag or a coil
      if(a.duty==='aircraft')return r<.5?3.1:3;                    // lines and the trolley of the floatplane
      if(a.duty==='maintenance')return a.assignment==='scrubbing'?3.2:a.assignment==='deck fitting'?3:r<.55?3.2:3.1;
      if(a.role===1)return a.sit||a.assignment==='operator'?1:r<.5?1.1:1.2;
      if(a.role===2||a.role===3)return a.role;
      if(a.rank==='officer')return r<.6?.1:r<.8?.3:.5;             // hands behind the back, arms folded, clasped
      return [0,.1,.2,.3,.4,.5][Math.floor(r*6)];
    };
    this.stations.forEach((a,i)=>{a.pose=poseOf(a,i);});
    // Each rank is instanced; the recovered joint envelope and gait are evaluated
    // per instance on the GPU, including its shadow silhouette.
    for(const rank of ['sailor','officer']){
      const actors=this.stations.filter(p=>p.rank===rank);if(!actors.length)continue;
      const rig=await template(s.definition.crew,rank,this.shared,this.patch);
      for(const part of rig.parts){
        const geometry=part.geometry.clone(),motion=new THREE.InstancedBufferAttribute(new Float32Array(actors.length*4),4);motion.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('iCrew',motion);
        const mesh=new THREE.InstancedMesh(geometry,part.material,actors.length);mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.name=s.definition.crew+'_'+rank;mesh.customDepthMaterial=rig.depth;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.layers.enable(1);this.group.add(mesh);this.instances.push({mesh,spots:actors,motion});
      }
    }this.update(0,{wind:8});
  }
  // The ship going over (sinking.js, list in degrees; null puts everyone back): the living let go and jump or
  // slide into the sea as the deck tilts (most before she is on her beam ends), the dead and what lies about roll
  // off a little later; anything the sea has reached is gone. The men then appear among the swimmers (survivors.js).
  sinkUpdate(list,dt=1/30){
    // (the men at their stations are drawn afresh every frame: they go as a whole, before she is on her beam ends)
    const working=new Set(this.instances.map(x=>x.mesh));for(const m of working)m.visible=list===null||list<45;
    // the last minutes' men: each one's own way off her (crew-sinking.js)
    if(this.casualties){
      this.leaving??=new CrewSinking(this);
      if(list===null)this.leaving.reset();else this.leaving.update(list,dt);
      return;
    }
    const meshes=[];this.group.traverse(o=>{if(o.isInstancedMesh&&!working.has(o))meshes.push(o);});
    if(!this.sinkState){
      this.sinkState=new Map();
      for(const mesh of meshes){
        const rank=/^fallen_(\w+)/.exec(mesh.name)?.[1],men=rank?(this.casualties??[]).filter(m=>m.rank===rank):null,n=mesh.count,m4=new THREE.Matrix4();
        const at=[],leave=new Float32Array(n);
        for(let i=0;i<n;i++){
          mesh.getMatrixAt(i,m4);at.push(new THREE.Vector3().setFromMatrixPosition(m4));
          const r=((i*0.6180339887+mesh.id*.137)%1),kind=men?.[i]?.kind;
          leave[i]=kind==='living'?24+46*r**1.3:/blood/.test(mesh.name)?140:40+60*r;
        }
        this.sinkState.set(mesh,{saved:mesh.instanceMatrix.array.slice(),at,leave,last:-1});
      }
    }
    const zero=new THREE.Matrix4().makeScale(0,0,0),w=new THREE.Vector3();
    for(const mesh of meshes){
      const st=this.sinkState.get(mesh);if(!st)continue;
      if(list===null){mesh.instanceMatrix.array.set(st.saved);mesh.instanceMatrix.needsUpdate=true;st.last=-1;continue;}
      if(Math.abs(list-st.last)<.5&&list<150)continue;st.last=list;
      mesh.updateMatrixWorld(true);
      mesh.instanceMatrix.array.set(st.saved);
      for(let i=0;i<st.at.length;i++){
        w.copy(st.at[i]).applyMatrix4(mesh.matrixWorld);
        if(list>=st.leave[i]||w.y<-.6)mesh.setMatrixAt(i,zero);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  update(dt,env){
    this.time+=dt;this.group.visible=this.enabled&&!this.ship.fixedPose;if(!this.group.visible)return;
    for(const a of this.stations){
      a.walk=0;a.position.set(a.x,a.y,a.z);
      if(a.carrier){const c=a.carrier,f=-c.m.rel*Math.PI/180,cs=Math.cos(f),sn=Math.sin(f);a.position.set(c.m.pivot.x+cs*c.dx+sn*c.dz,a.y,c.m.pivot.z-sn*c.dx+cs*c.dz);a.yaw=c.yaw+f;}
      // lookouts sweep their sector with the binoculars, a few degrees a second
      else if(a.role===2&&!a.route)a.yaw=a.baseYaw+.45*Math.sin(this.time*.06+a.phase);
      if(a.route){
        const r=a.route,speed=r.speed*(env.wind>13?.7:1),travel=r.length/speed,cycle=2*(travel+r.pause),time=(this.time+r.phase)%cycle;
        let f,direction=1;
        if(time<travel){f=time/travel;a.walk=Math.min(1,time*2,(travel-time)*2);}
        else if(time<travel+r.pause)f=1;
        else if(time<2*travel+r.pause){f=1-(time-travel-r.pause)/travel;direction=-1;a.walk=Math.min(1,(time-travel-r.pause)*2,(2*travel+r.pause-time)*2);}
        else{f=0;direction=-1;}
        a.position.lerpVectors(r.a,r.b,f);const delta=r.b.clone().sub(r.a).multiplyScalar(direction);const target=Math.atan2(delta.x,delta.z);
        a.yaw+=Math.atan2(Math.sin(target-a.yaw),Math.cos(target-a.yaw))*(1-Math.exp(-dt*4));a.distance+=speed*Math.max(0,a.walk)*dt;
      }
    }
    const object=new THREE.Object3D();
    for(const {mesh,spots,motion} of this.instances){let n=0;
      for(let i=0;i<spots.length;i++){
        const a=spots[i];
        // historical scenes are at action stations: gun crews, lookouts, bridges and two messengers on their
        // rounds; the deck watch at the rails (density slider) only in the free mode
        const battle=!!env.activeScenario;
        if(a.duty==='walk'&&battle&&this.routes.indexOf(a.route)>4)continue;
        if(a.duty==='maintenance'&&battle)continue;
        if(a.duty==='rail'&&(battle||(i*37%101)/101>this.density))continue;
        object.position.copy(a.position);object.rotation.set(0,a.yaw,.004*Math.sin(this.time*.5+a.phase));object.updateMatrix();mesh.setMatrixAt(n,object.matrix);
        // a stride (two steps) of 0.73 m: the foot on the deck moves back under the body exactly as fast as the
        // body goes forward, so the soles don't slide; at action stations the men on the move carry ammunition
        motion.setXYZW(n,a.phase+a.distance*2*Math.PI/.73,Math.max(0,a.walk),battle&&a.duty==='walk'?3.3:a.pose??a.role,a.sit);n++;
      }mesh.count=n;mesh.instanceMatrix.needsUpdate=true;motion.needsUpdate=true;
    }
  }
}
