import * as THREE from 'three';

function solve3(a,b){
  const m=a.map((r,i)=>[...r,b[i]]);
  for(let k=0;k<3;k++){
    let p=k;for(let i=k+1;i<3;i++)if(Math.abs(m[i][k])>Math.abs(m[p][k]))p=i;
    [m[k],m[p]]=[m[p],m[k]];if(Math.abs(m[k][k])<1e-9)return null;
    const d=m[k][k];for(let j=k;j<4;j++)m[k][j]/=d;
    for(let i=0;i<3;i++)if(i!==k){const f=m[i][k];for(let j=k;j<4;j++)m[i][j]-=f*m[k][j];}
  }
  return m.map(r=>r[3]);
}

// The bounding box of three blades is NOT the shaft centre. Fit the small circular
// forward hub rim, and its plane, rather than making a screw orbit its blade bounds.
export function shaftFrame(geometry){
  geometry.computeBoundingBox();const box=geometry.boundingBox,c=box.getCenter(new THREE.Vector3()),p=geometry.attributes.position;
  const rim=[],unique=new Set(),depth=box.max.z-box.min.z,normals=geometry.attributes.normal,normalGroups=new Map();
  if(normals)for(let i=0;i<p.count;i++)if(p.getZ(i)>box.max.z-depth*.18&&normals.getZ(i)>.98){
    const n=new THREE.Vector3().fromBufferAttribute(normals,i),key=n.toArray().map(x=>Math.round(x*100)).join(',');
    if(!normalGroups.has(key))normalGroups.set(key,{n,count:0});normalGroups.get(key).count++;
  }
  const dominant=[...normalGroups.values()].sort((a,b)=>b.count-a.count)[0]?.n;
  const cap=[],capUnique=new Set();
  for(let i=0;i<p.count;i++)if(p.getZ(i)>box.max.z-depth*.18){
    const v=new THREE.Vector3().fromBufferAttribute(p,i),key=v.toArray().map(x=>x.toFixed(5)).join(',');
    if(dominant&&new THREE.Vector3().fromBufferAttribute(normals,i).dot(dominant)>.9998&&!capUnique.has(key)){capUnique.add(key);cap.push(v.clone().sub(c));}
    if(!unique.has(key)){unique.add(key);rim.push(v.sub(c));}
  }
  if(rim.length<6)return {centre:c,axis:new THREE.Vector3(0,0,1),fitted:false};
  // The forward cap has axial normals. This excludes blade tips even where they
  // project forward of the rim. Twelve cap vertices form the supplied hub rings.
  if(cap.length>=8){rim.length=0;rim.push(...cap);}
  const matrix=Array.from({length:3},()=>[0,0,0]),circle=[0,0,0],plane=[0,0,0];
  for(const v of rim){const r=[v.x,v.y,1],sq=-(v.x*v.x+v.y*v.y);for(let i=0;i<3;i++){circle[i]+=r[i]*sq;plane[i]+=r[i]*v.z;for(let j=0;j<3;j++)matrix[i][j]+=r[i]*r[j];}}
  const fit=solve3(matrix,circle),flat=solve3(matrix,plane);
  if(!fit||!flat)return {centre:c,axis:new THREE.Vector3(0,0,1),fitted:false};
  const x=-fit[0]/2,y=-fit[1]/2,radius=Math.sqrt(Math.max(0,x*x+y*y-fit[2]));
  // A hub must be smaller than a blade. Reject a cap-less or unrelated mesh.
  if(radius<.1||radius>(box.max.x-box.min.x)*.35)return {centre:c,axis:new THREE.Vector3(0,0,1),fitted:false};
  const axis=new THREE.Vector3(-flat[0],-flat[1],1).normalize();
  if(axis.z<.95)return {centre:c,axis:new THREE.Vector3(0,0,1),fitted:false};
  return {centre:c.clone().add(new THREE.Vector3(x,y,flat[0]*x+flat[1]*y+flat[2])),axis,fitted:true,radius};
}
