// Broad transverse structural break, constrained by Mearns' 2001 stern photograph
// (bismarck5.htm, crearswas.jpg). This is a restrained interpretation of the edge,
// not photogrammetry. Do not use the magazine-explosion tear used on Yamato here.
import * as T from 'three';
import { refineWhere } from './wreck-tear.js';

export function sternBreakStation(ship, frame=10.5) {
  // Frame zero is the after end of the design waterline, not the extremity
  // of the overhanging stern. The imported profile is sampled every ~2 m:
  // this registers the frame convention to that resolution, not centimetres.
  const {y,halfBeam}=ship.meta.waterline;
  let i=halfBeam.length-1;while(i>0&&halfBeam[i]===0)i--;
  const coarse=-y[Math.min(i+1,y.length-1)]+frame;
  // Forensic survey: break ~200 mm aft of the steering compartment's aft
  // armoured bulkhead. Register to that surviving transverse plate in the asset
  // rather than retaining a two-metre error from the coarse waterline samples.
  ship.model.updateMatrixWorld(true);
  const inverse=ship.model.matrixWorld.clone().invert(),meshes=[];
  ship.model.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.material?.transparent)return;for(let a=o;a;a=a.parent)if(!a.visible)return;meshes.push(o);});
  const ray=new T.Raycaster(ship.model.localToWorld(new T.Vector3(0,1,coarse-1)),
    new T.Vector3(0,0,1).transformDirection(ship.model.matrixWorld),0,5);
  for(const hit of ray.intersectObjects(meshes,false)){
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld).transformDirection(inverse);
    const p=hit.point.clone().applyMatrix4(inverse);
    if(Math.abs(normal.z)<.95 || p.z<coarse || p.z>coarse+3)continue;
    ship.wreckSternRegistration={coarse,bulkhead:p.z,cut:p.z-.2,source:'forensic survey: 0.2 m aft of bulkhead'};
    return p.z-.2;
  }
  ship.wreckSternRegistration={coarse,bulkhead:null,cut:coarse,source:'coarse waterline profile'};
  return coarse;
}

export function sternLip(p, cut) {
  const d = p.z - cut;
  if (d < -.02 || d > .18) return p;
  const w = (1 - T.MathUtils.smoothstep(d, 0, .18)) ** 2;
  // A nearly transverse deck lip with broad, shallow steps at plate boundaries.
  // Preserve the afterbody's breadth: no radial flaring or metre-long spikes.
  const step = .02 + .025 * T.MathUtils.smoothstep(p.x, -5, -1)
    + .025 * (1 - T.MathUtils.smoothstep(p.x, 2, 5));
  const lower = .02 * (1 - T.MathUtils.smoothstep(p.y, -4, 3));
  p.z += w * (step + lower);
  return p;
}

export function shapeSternBreak(geometry, toModel, cut) {
  const bb = (geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox)).clone().applyMatrix4(toModel);
  if (bb.min.z > cut + .18 || bb.max.z < cut - .02) return null;
  const refined = refineWhere(geometry, toModel, .3, (a,b,c) =>
    Math.min(a.z,b.z,c.z) < cut + .18 && Math.max(a.z,b.z,c.z) >= cut - .02);
  const g = refined === geometry ? geometry.clone() : refined;
  const a = g.attributes.position, p = new T.Vector3(), inverse = toModel.clone().invert();
  for (let i=0;i<a.count;i++) {
    p.fromBufferAttribute(a,i).applyMatrix4(toModel);
    sternLip(p,cut).applyMatrix4(inverse);a.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}
