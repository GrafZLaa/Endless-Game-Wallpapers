// Geometric damage, in ship coordinates. Boundaries are clipped into the actual
// plate triangles, then given thickness and recessed structure. No surface discs.
import * as T from 'three';

const clamp=T.MathUtils.clamp;
const hash=x=>{const a=Math.sin(x*127.1+311.7)*43758.5453;return a-Math.floor(a);};
export function prepareCut(h,index){
  h.seed=index*23.17+4.1;
  h.tangent=new T.Vector3(0,0,1);
  if(Math.abs(h.normal.dot(h.tangent))>.92)h.tangent.set(0,1,0);
  h.across=new T.Vector3().crossVectors(h.normal,h.tangent).normalize();
  h.tangent.crossVectors(h.across,h.normal).normalize();
  h.depth=h.site.depth??(h.site.top?1.5:1.8);
  h.edges=[];h.edgeKeys=new Set();h.rimTriangles=0;h.interiorTriangles=0;
  h.thickness=h.site.thickness??(h.site.kind==='torpedo'?.022:h.site.kind==='armor'?.145:.028);
  h.petals=h.site.kind==='armor'?.06:h.site.kind==='torpedo'?.48:h.site.kind==='structure'?.5:.24;
  // torn plating: a jagged outline (28 lobes) with a few deep tears, never a clean geometric opening
  h.outline=Array.from({length:28},(_,i)=>{const v=.6+.5*hash(h.seed+i*2.9);return hash(h.seed+i*7.7)>.86?v*.6:v;});
}
function coordinates(p,h){const q=p.clone().sub(h.centre);return[q.dot(h.across)/h.site.r[0],q.dot(h.tangent)/h.site.r[1],q.dot(h.normal)/h.depth];}
function radius(a,h){const t=((a/(2*Math.PI)+1)%1)*h.outline.length,i=Math.floor(t),u=t-i;const r=h.outline[i]*(1-u)+h.outline[(i+1)%h.outline.length]*u;return h.site.kind==='structure'?r/Math.pow(Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))),.35):r;}
function field(p,h){const [u,v,n]=coordinates(p,h),r=radius(Math.atan2(v,u),h);return Math.hypot(Math.hypot(u,v)/r,n)-1;}
function curled(p,h){
  const [u,v,n]=coordinates(p,h),a=Math.atan2(v,u),d=field(p,h);
  const w=Math.max(0,1-Math.abs(d)/.34)*Math.max(0,1-Math.abs(n)*2);
  // Warped tabs remain connected to the surviving shell; thick armour barely bends.
  return p.clone().addScaledVector(h.normal,w*h.petals*(.35+.65*Math.sin(a*7+h.seed)));
}
// Weapons keep their vertices and topology; soot comes from the battle-surface field. The neutral vertex
// colour only lets them share the cut plating's (vertex-coloured) material.
export function neutralColours(mesh){
  const g=mesh.geometry.clone();g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));mesh.geometry=g;
}

export function cutPlating(mesh,holes){
  const source=mesh.geometry,attr=source.attributes,index=source.index,matrix=mesh.matrixWorld,inv=matrix.clone().invert();
  const keys=Object.keys(attr).filter(k=>['position','normal','uv','uv1'].includes(k));
  const arrays=Object.fromEntries(keys.map(k=>[k,[]])),colours=[],bounds=new T.Box3().setFromBufferAttribute(attr.position).applyMatrix4(matrix);
  const nearby=holes.filter(h=>bounds.intersectsBox(new T.Box3(h.centre.clone().sub(h.r.clone().multiplyScalar(1.6)),h.centre.clone().add(h.r.clone().multiplyScalar(1.6)))));
  const read=i=>{const data={};for(const k of keys){const a=attr[k];data[k]=Array.from({length:a.itemSize},(_,n)=>a.array[i*a.itemSize+n]);}return{data,p:new T.Vector3(...data.position).applyMatrix4(matrix)};};
  const mix=(a,b,t)=>({p:a.p.clone().lerp(b.p,t),data:Object.fromEntries(keys.map(k=>[k,a.data[k].map((v,i)=>v+(b.data[k][i]-v)*t)]))});
  const write=v=>{
    let p=v.p.clone(),s=1;
    for(const h of nearby){const d=field(p,h);if(Math.abs(d)<.34)p=curled(p,h);s=Math.min(s,1-.76*Math.exp(-Math.max(0,d)*5));}
    const local=p.clone().applyMatrix4(inv);
    for(const k of keys)arrays[k].push(...(k==='position'?local.toArray():v.data[k]));
    colours.push(s,s*.985,s*.96);
  };
  let removed=0,added=0;
  const tri=new T.Triangle(),closest=new T.Vector3(),zero=new T.Vector3();
  const process=(a,b,c,depth)=>{
    let needsSplit=false;
    for(const h of nearby){
      const pa=new T.Vector3(...coordinates(a.p,h)),pb=new T.Vector3(...coordinates(b.p,h)),pc=new T.Vector3(...coordinates(c.p,h));
      tri.set(pa,pb,pc).closestPointToPoint(zero,closest);
      if(closest.length()>1.35)continue;
      if(depth<6&&Math.max(pa.distanceTo(pb),pb.distanceTo(pc),pc.distanceTo(pa))>.3){needsSplit=true;break;}
    }
    if(needsSplit){const ab=mix(a,b,.5),bc=mix(b,c,.5),ca=mix(c,a,.5);process(a,ab,ca,depth+1);process(ab,b,bc,depth+1);process(ca,bc,c,depth+1);process(ab,bc,ca,depth+1);return;}
    let poly=[a,b,c];
    const faceNormal=new T.Vector3().crossVectors(b.p.clone().sub(a.p),c.p.clone().sub(a.p)).normalize();
    for(const h of nearby){
      const next=[],crossings=[];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length],fa=field(a.p,h),fb=field(b.p,h),outsideA=fa>=0,outsideB=fb>=0;
        if(outsideA)next.push(a);
        if(outsideA!==outsideB){
          let lo=0,hi=1;for(let j=0;j<10;j++){const t=(lo+hi)/2;if((field(a.p.clone().lerp(b.p,t),h)>=0)===outsideA)lo=t;else hi=t;}
          const v=mix(a,b,(lo+hi)/2);next.push(v);crossings.push(v.p);
        }
      }
      if(next.length!==poly.length||crossings.length){h.removed++;removed++;}
      if(crossings.length===2&&Math.abs(faceNormal.dot(h.normal))>.25){
        const [u,v]=crossings,front=Math.max(Math.abs(u.clone().sub(h.centre).dot(h.normal)),Math.abs(v.clone().sub(h.centre).dot(h.normal)));
        if(front<h.depth*.65){
          const key=[u,v].map(p=>p.toArray().map(x=>Math.round(x*1000)).join(',')).sort().join('|');
          if(!h.edgeKeys.has(key)){h.edgeKeys.add(key);h.edges.push([curled(u,h),curled(v,h)]);}
        }
      }
      poly=next;if(poly.length<3)break;
    }
    for(let i=1;i<poly.length-1;i++){write(poly[0]);write(poly[i]);write(poly[i+1]);if(depth)added++;}
  };
  const n=index?index.count:attr.position.count;
  for(let i=0;i<n;i+=3)process(read(index?index.getX(i):i),read(index?index.getX(i+1):i+1),read(index?index.getX(i+2):i+2),0);
  if(!arrays.position.length){mesh.visible=false;return{removed,added,triangles:0};}
  const g=new T.BufferGeometry();for(const k of keys)g.setAttribute(k,new T.Float32BufferAttribute(arrays[k],attr[k].itemSize));g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.computeBoundingBox();g.computeBoundingSphere();mesh.geometry=g;return{removed,added,triangles:g.attributes.position.count/3};
}

export function addInternalStructure(ship,holes,surface){
  const group=new T.Group();group.name='battle-internal-structure';ship.model.add(group);
  const steel=new T.MeshStandardMaterial({color:0x59514a,roughness:.92,metalness:.45,side:T.DoubleSide,vertexColors:true});surface(steel,'edge');
  // sooted steel; the vertex shade below stands for how much daylight reaches each surface through the hole
  const interior=new T.MeshStandardMaterial({color:0x4a4b48,roughness:1,metalness:.15,side:T.DoubleSide,vertexColors:true});surface(interior,'interior');
  const rim=[],inside=[],rimCol=[],insideCol=[];
  const triangle=(array,col,a,b,c,s)=>{for(const p of [a,b,c]){array.push(...p.toArray());col.push(s,s*.97,s*.92);}};
  const shaded=(geometry,s)=>{geometry.setAttribute('color',new T.Float32BufferAttribute(new Array(geometry.attributes.position.count*3).fill(s),3));return geometry;};
  for(const h of holes){
    // Recess side walls and a deeper bulkhead, not a flat cap on the outer skin.
    const inset=h.depth*.9;
    // View factor of the opening seen from the back of the recess, F = r²/(r²+d²): a splinter hole is a dark
    // pit, the back of a torpedo hole several metres across is in plain daylight.
    const re=Math.sqrt(h.site.r[0]*h.site.r[1])*.8,F=re*re/(re*re+inset*inset),back=.08+.5*F,side=.14+.4*F;
    for(const [a,b] of h.edges){
      const ai=a.clone().addScaledVector(h.normal,-h.thickness),bi=b.clone().addScaledVector(h.normal,-h.thickness);
      // Parallel torn walls; do not converge every edge onto a cone centre.
      // A fan back-cap produced the conspicuous saucer-shaped old damage.
      const ap=a.clone().addScaledVector(h.normal,-inset),bp=b.clone().addScaledVector(h.normal,-inset);
      triangle(rim,rimCol,a,b,bi,.82);triangle(rim,rimCol,a,bi,ai,.82);h.rimTriangles+=2;
      triangle(inside,insideCol,ai,bi,bp,side);triangle(inside,insideCol,ai,bp,ap,side);h.interiorTriangles+=2;
    }
    // The inner bulkhead closes the compartment: without it the empty model shows through the hole, sea and all.
    // It is a flat wall at the bottom of the parallel recess, not a cone. It follows the cut's own outline,
    // slightly enlarged, so no gap remains where a grazing cut left no edge segment.
    if(h.edges.length){
      const cc=h.centre.clone().addScaledVector(h.normal,-inset),n=32,ring=[];
      for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,k=radius(a,h)*1.1;ring.push(cc.clone().addScaledVector(h.across,Math.cos(a)*k*h.site.r[0]).addScaledVector(h.tangent,Math.sin(a)*k*h.site.r[1]));}
      for(let i=0;i<n;i++){triangle(inside,insideCol,cc,ring[i],ring[i+1],back);h.interiorTriangles++;}
    }
    if(!h.edges.length||Math.min(...h.site.r)<.7)continue;
    // Broken internal frames are inference, kept behind the cut and clipped to its shape: transverse frames at
    // the real spacing of about 1.2 m, bent and some torn through, set back from the shell.
    const steps=Math.max(1,Math.floor(h.site.r[1]*.8/1.2));
    for(let i=-steps;i<=steps;i++){
      const t=i*1.2/h.site.r[1],k=hash(h.seed+i*3.1);if(Math.abs(t)>.85)continue;
      const p=h.centre.clone().addScaledVector(h.tangent,t*h.site.r[1]).addScaledVector(h.normal,-inset*(.45+.25*k));
      // a frame near the centre of the blast is torn through: only its stub ends remain
      const span=h.site.r[0]*Math.sqrt(1-t*t)*1.32*(Math.abs(t)<.3&&k>.5?.45:1);
      const rib=new T.Mesh(shaded(new T.BoxGeometry(.08,.2,span),side+.15),interior);
      rib.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),h.across);rib.position.copy(p).addScaledVector(h.across,(k-.5)*h.site.r[0]*(1-span/(h.site.r[0]*1.32)));
      rib.rotateY(.25*(k-.5));rib.rotateX(.18*(hash(h.seed+i*5.3)-.5));rib.name='exposed-frame';rib.castShadow=rib.receiveShadow=true;group.add(rib);
    }
    // a torn platform or deck crossing a large side opening, its free edge at the shell sagging into the hole
    if(Math.abs(h.normal.y)<.5&&Math.min(...h.site.r)>1.5){
      const u=-.25+.3*hash(h.seed+9.7),w=h.site.r[1]*1.5*Math.sqrt(1-u*u),flat=shaded(new T.BoxGeometry(.04,inset*.75,w,1,1,6),side+.1),a=flat.attributes.position;
      const down=h.across.y<0?1:-1;// local +x is h.across: its sign towards the sea floor
      for(let i=0;i<a.count;i++){const z=a.getZ(i)/w,y=a.getY(i)/(inset*.75)+.5;a.setX(i,a.getX(i)+down*y*y*(.6+.5*Math.sin(h.seed+z*5))*Math.max(0,1-4*z*z));}
      flat.computeVertexNormals();
      const m=new T.Mesh(flat,interior);m.matrixAutoUpdate=false;
      const c=h.centre.clone().addScaledVector(h.across,u*h.site.r[0]).addScaledVector(h.normal,-inset*.42);
      m.matrix.makeBasis(h.across,h.normal,h.tangent).setPosition(c);m.name='torn-platform';m.castShadow=m.receiveShadow=true;group.add(m);
    }
  }
  for(const [positions,colors,material,name] of [[rim,rimCol,steel,'torn-plate-thickness'],[inside,insideCol,interior,'recessed-compartments']]){
    if(!positions.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const m=new T.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;group.add(m);
  }
  return {edgeSegments:holes.reduce((n,h)=>n+h.edges.length,0),rimTriangles:rim.length/9,interiorTriangles:inside.length/9};
}
