// Geometry reconstruction from the 2016 museum survey renders in research/user-refs.
// Large connected structural pieces first; local tears second. Outlines and folds are
// an interpretation of those views, not measured survey coordinates.
import * as T from 'three';
import { refineWhere } from './wreck-tear.js';
import { compactIndexed } from './geometry-compact.js';

const I = new T.Matrix4(), D = Math.PI / 180;
const smooth = T.MathUtils.smoothstep;
const rough = (x,z) => Math.sin(x*.73+z*.47)*.55+Math.sin(x*1.67-z*.83)*.25;
const steel = (color=0x57534d) => new T.MeshStandardMaterial({color,roughness:.94,metalness:.16,side:T.DoubleSide});

// Mesh a thick, irregular sheet, with an independently folded surface. Its edges
// have thickness and catch light; it is not a decal or a transparent torn texture.
function plate(outline, height, material, name, thickness=.09) {
  const shape=outline.map(([x,z])=>new T.Vector2(x,z));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(outline.flatMap(([x,z])=>[x,0,z]),3));
  g.setIndex(T.ShapeUtils.triangulateShape(shape,[]).flat());
  const refined=refineWhere(g,I,2,()=>true);if(refined!==g)g.dispose();
  const p=refined.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));
  refined.computeVertexNormals();refined.computeBoundingSphere();
  const mesh=new T.Mesh(refined,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
  const edge=[];
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5);
    for(let j=0;j<n;j++){
      const x0=T.MathUtils.lerp(a[0],b[0],j/n),z0=T.MathUtils.lerp(a[1],b[1],j/n),y0=height(x0,z0);
      const x1=T.MathUtils.lerp(a[0],b[0],(j+1)/n),z1=T.MathUtils.lerp(a[1],b[1],(j+1)/n),y1=height(x1,z1);
      edge.push(x0,y0,z0,x0,y0+thickness,z0,x1,y1,z1,x1,y1,z1,x0,y0+thickness,z0,x1,y1+thickness,z1);
    }
  }
  const eg=new T.BufferGeometry();eg.setAttribute('position',new T.Float32BufferAttribute(edge,3));eg.computeVertexNormals();
  const rim=new T.Mesh(eg,material);rim.name=name+'-edge';rim.castShadow=rim.receiveShadow=true;mesh.add(rim);
  return mesh;
}

export function rebuildAfterbody(abyss,ship,keep,removed) {
  // The discarded intact forward shell is replaced by broad collapsed layers,
  // with a continuous keel ridge and only a handful of major separations.
  for(const p of removed)p.traverse(o=>o.geometry?.dispose());
  const root=new T.Group();root.name='wreck-after-forward';root.matrixAutoUpdate=false;
  ship.model.updateMatrixWorld(true);root.matrix.copy(ship.model.matrixWorld);
  const W=root.matrix,A=new T.Vector3(),B=new T.Vector3();
  const localFloor=(x,z,h)=>{
    A.set(x,0,z).applyMatrix4(W);B.set(x,1,z).applyMatrix4(W);
    return (abyss.groundBase(A.x,A.z)+h-A.y)/(B.y-A.y);
  };
  const mats=[steel(0x55514b),steel(0x45423e),steel(0x605b53)];
  (keep.ownedMaterials??=[]).push(...mats);
  // Each outline is a distinct large sheet read from the overall museum model:
  // irregular overlaps, an asymmetric central rupture and shorter outer sides.
  const sheets=[
    {p:[[-3,-77],[-14,-70],[-20,-48],[-27,-16],[-34,9],[-24,22],[-17,18],[-19,9],[-10,12],[-7,3],[-3,5],[1,-17]],h:2.1,fold:-.07,k:0},
    {p:[[3,-77],[15,-68],[19,-44],[28,-18],[29,5],[24,13],[17,9],[17,17],[9,21],[8,12],[2,17],[-1,-6]],h:2.8,fold:.055,k:0},
    {p:[[-14,-68],[-22,-58],[-28,-27],[-38,-6],[-40,8],[-33,5],[-30,14],[-22,7],[-21,-17]],h:.7,fold:-.025,k:1},
    {p:[[14,-67],[22,-55],[29,-30],[37,-13],[39,2],[34,6],[29,-3],[24,3],[21,-15]],h:.9,fold:.035,k:1},
    {p:[[-6,-64],[-11,-40],[-17,-4],[-24,25],[-16,24],[-11,17],[-6,23],[-1,16],[2,-9]],h:1.2,fold:.02,k:2},
    {p:[[5,-61],[12,-37],[18,-10],[26,18],[19,22],[15,16],[10,25],[4,19],[0,-10]],h:.5,fold:-.035,k:2},
    {p:[[-21,-43],[-33,-22],[-44,-13],[-46,-1],[-39,1],[-31,-8],[-25,-10]],h:.35,fold:.06,k:1},
    {p:[[21,-43],[30,-32],[41,-16],[43,-6],[35,-7],[28,-19]],h:.4,fold:-.04,k:2},
  ];
  sheets.forEach((s,i)=>{
    const surf=(x,z)=>{
      const hinge=1-smooth(z,-78,-48),ridge=Math.max(0,1-Math.abs(x)/21);
      const lift=s.h+s.fold*x+7*hinge*ridge+.5*Math.sin(z*.12+i)+.16*rough(x,z);
      // A few large folds, not a uniform corrugation across every sheet.
      const buckle=(i<2?4.8:2.8)*Math.exp(-(((z+20+i*3)/14)**2))*Math.max(0,1-Math.abs(x)/40);
      const crease=Math.max(0,1-Math.abs(z+43+.38*x)/7)*(i%2?3.7:2.6);
      const petal=smooth(z,-3,22)*(i===0?5:i===2?8:i===5?4:1.5)*smooth(Math.abs(x),7,24);
      return localFloor(x,z,Math.max(.2,lift+buckle+crease+petal));
    };
    root.add(plate(s.p,surf,mats[s.k],'wreck-aft-plate-'+i,.12));
    // Broken longitudinal stiffeners remain on the underside of selected plates.
    if(i<2)for(const dx of [0,4]){
      const side=i?1:-1,x=side*(8+dx);
      const line=[[x,-60],[x+.32,-60],[x+side*8+.32,8],[x+side*8,8]];
      root.add(plate(line,(xx,z)=>surf(xx,z)-.3,mats[1],'wreck-aft-longitudinal-'+i+'-'+dx,.28));
    }
  });
  // Torn transverse floors at the break: low, staggered and open between webs.
  for(let i=0;i<5;i++){
    const z=-75+i*3.4;
    for(const side of [-1,1]){
      const p=[[side*2,z],[side*17,z+1.1],[side*17,z+1.5],[side*2,z+.4]];
      root.add(plate(p,(x,zz)=>localFloor(x,zz,1.3+2.5*(1-i/6)*(1-Math.abs(x)/22)),mats[1],'wreck-torn-floor',.35));
    }
  }
  abyss.app.scene.add(root);root.updateMatrixWorld(true);keep.added.push(root);
}

export function rebuildBow(parts,profile,keep) {
  // The forward 90 m still reads as a hull. Keep the round barbette and the
  // bulbous stem, fold the unsupported starboard side, open three deck fractures.
  const protectedRing=(p)=>1-smooth(Math.hypot(p.x,p.z-52.6),8.8,12);
  const deform=p=>{
    const z=p.z,x=p.x,y=p.y,ring=protectedRing(p),mid=smooth(z,43,64)*(1-smooth(z,102,118));
    const width=Math.max(2,profile(y,z)),side=smooth(Math.abs(x),width*.52,width*.94);
    const fold=mid*(1-ring);
    // Side plating folds at broad structural bays, not one dent per vertex.
    const bay=.65+.35*Math.sin((z-48)*.105),crush=(x<0?.38:.16)*fold*side*bay;
    p.x*=1-crush;p.y-=2.3*fold*side;
    const deck=smooth(y,4.5,7),panel=x<-5?-1:x>4?1:0;
    p.y+=deck*fold*(panel*.055*x-1.5+.65*Math.sin(z*.12+panel));
    p.x+=.22*fold*rough(z,y);p.y+=.22*fold*rough(x,z);
    // A buckled forefoot, still adjacent to the forecastle. A narrow transverse
    // crack replaces the old separated nose several metres away from the hull.
    const tip=smooth(z,104,116),dy=Math.max(0,z-109);
    p.y-=tip*(dy*.16+(y<0?1.2:.3));p.x-=tip*dy*.035;
    return p;
  };
  for(const part of parts){
    const M=part.matrix,Mi=M.clone().invert();
    const g=refineWhere(part.geometry,M,1.65,(a,b,c)=>Math.min(a.z,b.z,c.z)<120);
    if(g!==part.geometry)part.geometry.dispose();
    const pos=g.attributes.position,idx=g.index,at=q=>idx?idx.getX(q):q,count=idx?.count??pos.count;
    const ids=[],p=new T.Vector3(),c=new T.Vector3();
    for(let q=0;q<count;q+=3){
      c.set(0,0,0);for(let k=0;k<3;k++)c.add(p.fromBufferAttribute(pos,at(q+k)).applyMatrix4(M));c.multiplyScalar(1/3);
      const ring=protectedRing(c),w=Math.max(2,profile(c.y,c.z));
      const splitX=[-6+.9*Math.sin(c.z*.13),3+.65*Math.sin(c.z*.09),10+.8*Math.sin(c.z*.17)];
      const deckCrack=c.y>6&&c.z>64&&c.z<103&&splitX.some(x=>Math.abs(c.x-x)<.35+.18*Math.sin(c.z*.4));
      const sideGone=c.x<-.74*w&&c.y<4&&c.y>-8&&c.z>47&&c.z<98+2*Math.sin(c.y);
      const bowCrack=Math.abs(c.z-108-.7*Math.sin(c.x*.4))<.55&&c.y<6&&c.y>-7;
      if(ring<.1&&(deckCrack||sideGone||bowCrack))continue;
      ids.push(at(q),at(q+1),at(q+2));
    }
    for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(M);deform(p).applyMatrix4(Mi);pos.setXYZ(i,p.x,p.y,p.z);}
    const out=compactIndexed(g,ids);g.dispose();out.computeVertexNormals();out.computeBoundingBox();out.computeBoundingSphere();part.geometry=out;
  }
  // Exposed deck edges behind the missing side; subdued material and recessed
  // depths prevent the bright solid boxes of the previous interpretation.
  const mat=steel(0x33312d);mat.userData.wreckInterior=true;(keep.ownedMaterials??=[]).push(mat);
  for(const [level,end] of [[-5,97],[-.5,102],[4,97]]){
    const p=[[-12,61],[-10,57],[-3,61],[2,71],[3,end-4],[-5,end],[-9,end-5],[-12,85]];
    const m=plate(p,(x,z)=>level+.5*Math.sin(z*.09)+.15*rough(x,z),mat,'wreck-bow-inner-deck',.1);
    parts.push(m);
  }
  return parts;
}

export function detachedBowSide(keep) {
  const root=new T.Group();root.name='debris:side-plating';
  const mat=steel();(keep.ownedMaterials??=[]).push(mat);
  const outline=[[-2,-38],[2,-35],[3,-17],[4,8],[2.5,23],[1,37],[-1.4,39],[-3,22],[-3.8,-3],[-3,-23]];
  const height=(x,z)=>.5+.12*x*x+.7*Math.sin(z*.06)+.12*rough(x,z);
  root.add(plate(outline,height,mat,'wreck-detached-bow-shell',.16));
  return root;
}
