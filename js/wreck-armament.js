import * as T from 'three';
import { splitWreckPlane } from './wreck-cut.js';
import { prepareCut, cutPlating } from './damage-geometry.js';

// Local damage documented by Mearns' 2001 photographs (bismarck4.htm).
// Keep the existing rigs and pivots; restore their poses when leaving the wreck.
export function wreckArmament(ship,keep){
  const mounts=ship.turrets.mounts,inv=ship.model.matrixWorld.clone().invert(),up=new T.Vector3(0,1,0);
  keep.armPoses=[];
  const save=o=>keep.armPoses.push([o,o.quaternion.clone()]);
  const of=(o,parent)=>{for(let a=o;a;a=a.parent)if(a===parent)return true;return false;};
  const shellMeshes=m=>{const out=[];m.node.traverse(o=>{if(o.isMesh&&!m.guns.some(g=>of(o,g.node)))out.push(o);});return out;};
  const port=mounts.filter(m=>m.kind==='AT'&&m.pivot.x>0).sort((a,b)=>b.pivot.z-a.pivot.z);
  const p1=port[0];
  if(p1){
    const shells=new Set(shellMeshes(p1)),bearing=(p1.rest+p1.rel)*Math.PI/180,fwd=new T.Vector3(-Math.sin(bearing),0,Math.cos(bearing));
    for(const part of splitWreckPlane(ship,'y',p1.roof.y+.25,c=>c.clone().sub(p1.pivot).dot(fwd)<.3,o=>!shells.has(o),keep))part.geometry.dispose();
  }
  // P2: a penetration near the middle of the roof. Diameter is estimated from the photo.
  if(port[1]){
    const m=port[1],meshes=shellMeshes(m),q=ship.model.getWorldQuaternion(new T.Quaternion());
    const ray=new T.Raycaster(ship.model.localToWorld(new T.Vector3(m.pivot.x,m.roof.y+5,m.pivot.z)),new T.Vector3(0,-1,0).applyQuaternion(q),0,10);
    const hit=ray.intersectObjects(meshes,false)[0];
    if(hit){
      const hole={centre:hit.point.clone(),normal:up.clone().applyQuaternion(q),r:new T.Vector3(1.5,1.5,1.5),removed:0,site:{r:[.36,.42],depth:.38,thickness:.035,kind:'armor',top:true}};
      prepareCut(hole,17);
      const old=hit.object.geometry;cutPlating(hit.object,[hole]);if(keep.geometry.get(hit.object)!==old)old.dispose();
    }
  }
  const stbd=mounts.filter(m=>m.id.startsWith('HT')&&m.pivot.x<0).sort((a,b)=>b.pivot.z-a.pivot.z);
  const aft=stbd.at(-1);
  if(aft){
    const shells=new Set(shellMeshes(aft));
    for(const part of splitWreckPlane(ship,'y',aft.pivot.y+.65,()=>true,o=>!shells.has(o),keep))part.geometry.dispose();
    for(const g of aft.guns){save(g.node);g.node.quaternion.copy(g.base).multiply(new T.Quaternion().setFromAxisAngle(g.axis,72*Math.PI/180));}
  }
  // S3 barrels point inboard towards the catapult (photograph 22); yaw only, same mechanical axis.
  const s3=stbd[2];
  if(s3){
    save(s3.node);const bearing=Math.atan2(s3.pivot.x,-s3.pivot.z)*180/Math.PI;
    s3.node.quaternion.copy(s3.base).multiply(new T.Quaternion().setFromAxisAngle(up,-(bearing-s3.rest)*Math.PI/180));
  }
  ship.model.updateMatrixWorld(true);
}
