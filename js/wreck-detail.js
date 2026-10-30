// Geometry used only on the seabed. Ring dimensions are measured from bismarck_parts.json.
// Internal fittings, the fracture edge and individual rusticles are interpretive, not a scan.
import * as T from 'three';

// Bruno's rim torn open over a length of its ring above the deck: Magellan's 2024-25 footage ('B' turret, the bow
// section). Where on the ring the gap is, INFERRED (the frames do not show its bearing): forward to port.
// (az: the bearing on the ring in the model's frame, the point (cos az, -sin az) in x (port), z (bow))
export const BRUNO_GAP = { id:'MT2', az:-45, width:38 };
export const BARBETTES = [
  { id:'MT1', x:-.019, z:80.374, r:5.25, y:6.74 },
  { id:'MT2', x:.004, z:62.027, r:5.18, y:10.17 },
  { id:'MT3', x:.001, z:-49.318, r:5.73, y:10.52 },
  { id:'MT4', x:.009, z:-67.7, r:5.24, y:7.53 },
];
const random = n => { const v=Math.sin(n*127.13+71.3)*43758.5453; return v-Math.floor(v); };

export function buildWreckDetail(ship, zCut, fractureEdges=[]) {
  const root=new T.Group(); root.name='wreck-interior';
  const steel=new T.MeshStandardMaterial({color:0x49423a,roughness:.96,metalness:.08,side:T.DoubleSide});
  const dark=new T.MeshStandardMaterial({color:0x292621,roughness:1,metalness:0,side:T.DoubleSide});
  const add=(g,m,p,name)=>{const o=new T.Mesh(g,m);o.position.fromArray(p);o.name=name;o.castShadow=o.receiveShadow=true;root.add(o);return o;};
  for(const b of BARBETTES){
    const r=b.r-.34, depth=6.5;
    // Open well: preserved external armour, exposed inner wall and a recessed machinery floor.
    add(new T.CylinderGeometry(r,r,depth,72,1,true),steel,[b.x,b.y-depth/2-.05,b.z],`barbette-well:${b.id}`);
    const floor=add(new T.CircleGeometry(r,72),dark,[b.x,b.y-depth-.06,b.z],`barbette-floor:${b.id}`);floor.rotation.x=-Math.PI/2;
    // (the lip follows the ring: where Bruno's rim is torn away there is none; RingGeometry turns about +z, the
    // lip is laid flat by -90 deg about x, so its angle a sits at (cos a, -sin a) in x,z)
    const gap=b.id===BRUNO_GAP.id?BRUNO_GAP:null, g0=gap?(gap.az+gap.width/2)*Math.PI/180:0;
    const lip=add(gap?new T.RingGeometry(r,b.r,72,1,g0,2*Math.PI-gap.width*Math.PI/180):new T.RingGeometry(r,b.r,72),steel,[b.x,b.y+.015,b.z],`barbette-lip:${b.id}`);lip.rotation.x=-Math.PI/2;
    // Concentric internal tiers visible in Mearns' Anton photograph; open centres, not solid discs.
    for(const [drop,inner,outer] of [[1.7,r-.28,r],[4.2,r-1.1,r]]){
      const shelf=add(new T.RingGeometry(inner,outer,72),steel,[b.x,b.y-drop,b.z],'well-tier');shelf.rotation.x=-Math.PI/2;
      add(new T.CylinderGeometry(inner,inner,.3,72,1,true),steel,[b.x,b.y-drop-.15,b.z],'well-tier-edge');
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const rib=add(new T.BoxGeometry(.13,depth-.3,.16),steel,[b.x+Math.cos(a)*(r-.1),b.y-depth/2-.1,b.z+Math.sin(a)*(r-.1)],'well-rib');rib.rotation.y=-a;
    }
    for(let i=0;i<5;i++){
      const slab=add(new T.BoxGeometry(.5+random(i+9)*.7,.13,1+random(i+20)),steel,[b.x+(random(i+30)-.5)*5,b.y-depth+.08,b.z+(random(i+60)-.5)*5],'well-debris');slab.rotation.y=random(i+80)*6;
    }
  }
  // Thin lip immediately aft of the surviving steering-gear armoured bulkhead.
  // The bulkhead is already in the source model. The survey places the clean
  // break ~0.2 m behind it; invented decks/frames protruding from it are removed.
  const positions=[];
  for(const [a0,b0] of fractureEdges){
    const inner=p=>[p[0]*.998,-1+(p[1]+1)*.998,p[2]+.04];
    const a1=inner(a0),b1=inner(b0);
    positions.push(...a0,...a1,...b0,...b0,...a1,...b1);
  }
  const edge=new T.BufferGeometry();edge.setAttribute('position',new T.Float32BufferAttribute(positions,3));edge.computeVertexNormals();
  add(edge,steel,[0,0,0],'stern-torn-plating');
  ship.model.add(root);
  return root;
}

export function buildRusticles(ship) {
  // Tapered irregular mineral/bacterial corrosion deposits, not photosynthetic algae.
  // Gravity is world vertical, even though the wreck sits on an incline.
  const points=[];
  for(const b of BARBETTES)for(let i=0;i<100;i++){
    const a=i*2*Math.PI/100, outer=i%4!==0, r=b.r+(outer?.045:-.39);
    points.push([b.x+Math.cos(a)*r,b.y-.05-random(i+b.z)*.7,b.z+Math.sin(a)*r,random(i+b.z+8)]);
  }
  // Sample the actual upper hull plating: no floating growth in empty space.
  ship.model.updateMatrixWorld(true);
  const meshes=[];ship.model.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.visible&&o.name.startsWith('HULL'))meshes.push(o);});
  const ray=new T.Raycaster(), q=ship.model.getWorldQuaternion(new T.Quaternion()), inv=ship.model.matrixWorld.clone().invert();
  for(let i=0;i<160;i++){
    const side=i%2?1:-1,z=-95+random(i+400)*190,y=1.4+random(i+650)*3;
    ray.set(new T.Vector3(side*24,y,z).applyMatrix4(ship.model.matrixWorld),new T.Vector3(-side,0,0).applyQuaternion(q));ray.far=17;
    const hit=ray.intersectObjects(meshes,false)[0];if(!hit)continue;
    const p=hit.point.clone().applyMatrix4(inv);points.push([p.x+side*.025,p.y,p.z,random(i+900)]);
  }
  // Magellan's 2024-25 footage of the superstructure: curtains of rusticles under every overhang - platform edges,
  // galleries, the bridge wings, gun shields - heaviest where shells struck. Sampled by area on the downward faces of
  // what stands above the upper deck; in patches (where exactly, ILLUSTRATIVE).
  {
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),wa=new T.Vector3(),wb=new T.Vector3(),wc=new T.Vector3();
    const cand=[];let sum=0;
    ship.model.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||!o.visible||/^wreck-|^HULL/.test(o.name))return;
      for(let p=o;p;p=p.parent)if(!p.visible)return;
      const pos=o.geometry.attributes.position,idx=o.geometry.index,tris=(idx?idx.count:pos.count)/3,at=i=>idx?idx.getX(i):i;
      const M=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
      for(let t=0;t<tris;t++){a.fromBufferAttribute(pos,at(3*t)).applyMatrix4(M);b.fromBufferAttribute(pos,at(3*t+1)).applyMatrix4(M);c.fromBufferAttribute(pos,at(3*t+2)).applyMatrix4(M);
        if((a.y+b.y+c.y)/3<9||Math.abs((a.z+b.z+c.z)/3)>75)continue;
        n.copy(wb.copy(b).sub(a)).cross(wc.copy(c).sub(a));const ar=n.length()/2;if(ar<.02)continue;n.normalize();
        if(n.y>-.75)continue;sum+=ar;cand.push([sum,a.clone(),b.clone(),c.clone()]);}
    });
    // (only where open water hangs below the face: an overhang seen from outside, not a deckhead inside)
    const solids=[];ship.model.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.visible&&!/^wreck-/.test(o.name))solids.push(o);});
    const probe=new T.Raycaster(),dn=new T.Vector3(0,-1,0).applyQuaternion(q),eps=new T.Vector3();
    for(let i=0;i<9000&&cand.length;i++){
      const r=random(i+1200)*sum;let lo=0,hi=cand.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cand[m][0]<r)lo=m+1;else hi=m;}
      const [,A,B,C]=cand[lo];let u=random(i+1300),v=random(i+1400);if(u+v>1){u=1-u;v=1-v;}
      wa.copy(A).addScaledVector(wb.copy(B).sub(A),u).addScaledVector(wc.copy(C).sub(A),v);
      if(Math.sin(wa.x*.9+wa.z*.23)*Math.sin(wa.z*.41-wa.y*.7)<-.15)continue;
      eps.copy(wa).applyMatrix4(ship.model.matrixWorld).addScaledVector(dn,.05);probe.set(eps,dn);probe.far=1.6;
      if(probe.intersectObjects(solids,false).length)continue;
      // (a curtain: several side by side along the edge, not a single spike)
      for(let k=0,n=2+Math.floor(random(i+1600)*4);k<n;k++)points.push([wa.x+(random(i*7+k)-.5)*.9,wa.y-.02,wa.z+(random(i*11+k)-.5)*.9,.35+.65*random(i*13+k+1500),true]);
    }
  }
  const geometry=new T.ConeGeometry(1,1,7,3);
  const attr=geometry.attributes.position;
  for(let i=0;i<attr.count;i++){const y=attr.getY(i),j=1+.15*Math.sin(i*7.9);attr.setXYZ(i,attr.getX(i)*j,y,attr.getZ(i)*j);}geometry.computeVertexNormals();
  const mat=new T.MeshStandardMaterial({color:0x6d4930,roughness:1,metalness:0});
  const mesh=new T.InstancedMesh(geometry,mat,points.length);mesh.name='wreck-rusticles';
  const down=new T.Vector3(0,-1,0).applyQuaternion(q.clone().invert());
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),down), matrix=new T.Matrix4(),color=new T.Color();
  for(let i=0;i<points.length;i++){
    const [x,y,z,r,curtain]=points[i],len=.12+r*r*(curtain?1.4:1.15),width=(curtain?.045:.018)+random(i+901)*(curtain?.08:.055);
    const p=new T.Vector3(x,y,z).addScaledVector(down,len/2-.025);
    matrix.compose(p,rotation,new T.Vector3(width,len,width*.8));mesh.setMatrixAt(i,matrix);
    if(random(i+11)<.3)color.setRGB(.62+random(i+1)*.25,.5+random(i+3)*.2,.18+random(i+7)*.12);   // ochre, as filmed
    else color.setRGB(.5+random(i+1)*.45,.42+random(i+3)*.28,.3+random(i+7)*.25);mesh.setColorAt(i,color);
  }
  mesh.castShadow=mesh.receiveShadow=true;ship.model.add(mesh);return mesh;
}

export function buildColonies(ship){
  // Small pale sessile colonies seen on the bow and gun barrels in the expedition photographs.
  // Positions are sampled from real triangles; species and individual colonies are not identified.
  const root=new T.Group();root.name='wreck-colonies';
  const samples=[],inv=ship.model.matrixWorld.clone().invert(),p=new T.Vector3(),normal=new T.Vector3();
  ship.model.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!o.visible||!o.geometry.attributes.normal)return;
    let gun=false;for(let a=o;a&&a!==ship.model;a=a.parent)if(/^mount:HT|^axis:AT/.test(a.name))gun=true;
    if(!gun&&!o.name.startsWith('HULL'))return;
    const W=inv.clone().multiply(o.matrixWorld),N=new T.Matrix3().getNormalMatrix(W),g=o.geometry,pa=g.attributes.position,na=g.attributes.normal;
    const count=gun?65:180;
    for(let i=0;i<count;i++){
      const j=Math.floor(random(i+pa.count)*pa.count);p.fromBufferAttribute(pa,j).applyMatrix4(W);
      if(!gun&&(p.z<92||p.y<0||p.y>7))continue;
      normal.fromBufferAttribute(na,j).applyMatrix3(N).normalize();
      if(normal.y<-.4)continue;samples.push([p.clone().addScaledVector(normal,.025),normal.clone()]);
    }
  });
  const geometry=new T.CylinderGeometry(.7,1,1,6,1,true);
  const material=new T.MeshStandardMaterial({color:0xb4ac8f,roughness:1,metalness:0,side:T.DoubleSide});
  const mesh=new T.InstancedMesh(geometry,material,samples.length*4),matrix=new T.Matrix4(),q=new T.Quaternion(),color=new T.Color();
  samples.forEach(([p,n],i)=>{
    q.setFromUnitVectors(new T.Vector3(0,1,0),n);
    for(let j=0;j<4;j++){
      const radius=.018+random(i*4+j+12)*.025,height=.025+random(i*4+j+2)*.065;
      const at=new T.Vector3((random(i+j+66)-.5)*.09,height/2,(random(i+j+91)-.5)*.09).applyQuaternion(q).add(p);
      matrix.compose(at,q,new T.Vector3(radius,height,radius));mesh.setMatrixAt(i*4+j,matrix);
      color.setScalar(.65+.35*random(i*4+j+54));mesh.setColorAt(i*4+j,color);
    }
  });
  mesh.name='sessile-colonies';mesh.receiveShadow=true;root.add(mesh);ship.model.add(root);return root;
}
