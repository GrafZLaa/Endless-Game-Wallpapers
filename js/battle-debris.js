// Wreckage lying on the decks: torn and bent plating, buckled stiffeners, pipe runs and splinter scrap.
// Pieces are placed by ray onto real deck surfaces around the hits; one merged mesh, one draw call.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function plate(rng){
  const w=.4+rng()*1.1,l=.3+rng()*.8,g=new T.BoxGeometry(w,.025,l,6,1,6),a=g.attributes.position;
  const bend=(rng()-.5)*1.4,twist=(rng()-.5)*1.1,curl=rng()*.9,seed=rng()*10;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i)/w,z=a.getZ(i)/l;
    // a torn plate: bent across one fold line, twisted, one corner rolled up
    a.setY(i,a.getY(i)+bend*x*x*w+twist*x*z*w+curl*Math.max(0,x+z-.3)**2*w+.04*Math.sin(seed+x*9.1+z*7.3));
  }
  return g;
}
function beam(rng){
  const L=1.2+rng()*3,g=new T.BoxGeometry(.1,.16,L,1,1,8),a=g.attributes.position,bend=(rng()-.5)*.5,kink=(rng()-.5)*.4;
  for(let i=0;i<a.count;i++){const z=a.getZ(i)/L;a.setX(i,a.getX(i)+bend*z*z*L+kink*Math.abs(z)*L*.3);a.setY(i,a.getY(i)+Math.abs(bend)*z*z*L*.4);}
  return g;
}
function pipe(rng){
  const L=.8+rng()*2.4,r=.04+rng()*.06,g=new T.CylinderGeometry(r,r,L,7,6,true);g.rotateX(Math.PI/2);
  const a=g.attributes.position,bend=(rng()-.5)*.7;
  for(let i=0;i<a.count;i++){const z=a.getZ(i)/L;a.setX(i,a.getX(i)+bend*z*z*L);}
  g.translate(0,r,0);return g;
}
function scrap(rng){
  const g=new T.IcosahedronGeometry(.12+rng()*.22,0);g.scale(1+rng(),.35+rng()*.3,1+rng());return g;
}
// a deck plank torn from its bolts: one end still down, the splintered end lifted and split
function plank(rng){
  const L=.8+rng()*2.2,w=.12+rng()*.06,g=new T.BoxGeometry(w,.06,L,1,1,6),a=g.attributes.position,lift=.15+rng()*.6,twist=(rng()-.5)*.5;
  for(let i=0;i<a.count;i++){const z=a.getZ(i)/L+.5;a.setY(i,a.getY(i)+lift*z*z*L*.5);a.setX(i,a.getX(i)*(1+.5*z*z)+twist*z*z*w);}
  return g;
}
const SHAPES=[[plate,.45],[beam,.2],[pipe,.15],[scrap,.2]];

export function scatterDebris(ship,spots,rng,cast,material){
  const parts=[],q=new T.Quaternion(),up=new T.Vector3(0,1,0);
  for(const s of spots){
    const hit=cast(new T.Vector3(s[0],s[2]??60,s[1]),new T.Vector3(0,-1,0),s[3]??90);
    if(!hit||hit.normal.y<.75||hit.point.y<1.5)continue;
    const wood=s[4]==='plank';
    let pick=rng(),make=SHAPES[0][0];for(const [f,w] of SHAPES){if(pick<w){make=f;break;}pick-=w;}
    if(wood)make=plank;
    const made=make(rng),g=made.index?made.toNonIndexed():made;
    g.deleteAttribute('uv');
    // lie along the deck, random heading; rest on the lowest point
    g.computeBoundingBox();g.translate(0,-g.boundingBox.min.y,0);
    // planks keep roughly to the run of the deck (fore and aft); steel scrap lies any way
    g.applyMatrix4(new T.Matrix4().makeRotationY(wood?(rng()-.5)*.8+(rng()<.5?0:Math.PI):rng()*Math.PI*2));
    g.applyQuaternion(q.setFromUnitVectors(up,hit.normal));
    g.translate(hit.point.x,hit.point.y-.01,hit.point.z);
    // vertex colour multiplies the grey scrap material: steel greys, or the light brown of freshly split planking
    const shade=wood?.6+rng()*.4:.22+rng()*.38,tint=wood?[4.2,2.9,1.7]:[1,.97,.93],c=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<c.length;i+=3){c[i]=shade*tint[0];c[i+1]=shade*tint[1];c[i+2]=shade*tint[2];}
    g.setAttribute('color',new T.BufferAttribute(c,3));g.computeVertexNormals();
    parts.push(g);
  }
  if(!parts.length)return null;
  const mesh=new T.Mesh(mergeGeometries(parts,false),material);
  mesh.name='battle-debris';mesh.castShadow=mesh.receiveShadow=true;
  return {mesh,pieces:parts.length};
}
