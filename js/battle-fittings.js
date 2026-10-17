import * as T from 'three';

// Rupture is a connected, hollow steel tube with irregular longitudinal splits.
// The location/extent of the peel is an interpretation of a documented burst,
// not a recovered measurement of Dora's gun.
function burstGeometry(length){
  const positions=[],uv=[];
  const tri=(a,b,c)=>{for(const p of [a,b,c]){positions.push(...p);uv.push(0,0);}};
  const n=16,steps=30;
  const vertex=(sector,side,j,inner)=>{
    const t=j/steps,tear=T.MathUtils.smoothstep(t,.7,1),angle=(sector+(side?1:0))*Math.PI*2/n;
    const narrowed=angle+(side?-1:1)*tear*.065;
    const flare=tear*tear*(.65+.4*Math.sin(sector*2.7)**2);
    const radius=(inner?.19:T.MathUtils.lerp(.48,.29,t))+flare;
    const tip=tear*(.35*Math.sin(sector*4.3)+.18*Math.cos(sector*2.1));
    return[Math.cos(narrowed)*radius,Math.sin(narrowed)*radius,-length*t+tip];
  };
  for(let i=0;i<n;i++)for(let j=0;j<steps;j++){
    for(const inner of [false,true]){const a=vertex(i,0,j,inner),b=vertex(i,1,j,inner),c=vertex(i,1,j+1,inner),d=vertex(i,0,j+1,inner);tri(a,b,c);tri(a,c,d);}
    if(j>steps*.7)for(const side of [0,1]){const a=vertex(i,side,j,false),b=vertex(i,side,j,true),c=vertex(i,side,j+1,true),d=vertex(i,side,j+1,false);tri(a,b,c);tri(a,c,d);}
    if(j===steps-1){const a=vertex(i,0,steps,false),b=vertex(i,1,steps,false),c=vertex(i,1,steps,true),d=vertex(i,0,steps,true);tri(a,b,c);tri(a,c,d);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}

export function damageFittings(ship){
  const report={burstBarrel:null,directors:[],removedAircraft:0};
  ship.model.traverse(o=>{if(/aircraft_/i.test(o.name)){o.visible=false;report.removedAircraft++;}});
  if(ship.id==='bismarck'){
    const dora=ship.turrets.mounts.find(m=>m.id==='MT4');
    // At its aft-facing rest bearing, the right gun is on +X (ship's port).
    const gun=dora.guns.reduce((a,b)=>a.node.position.x>b.node.position.x?a:b);
    let barrel=null;gun.node.traverse(o=>{if(o.isMesh&&/gun_barrel/.test(o.name)){o.geometry.computeBoundingBox();if(!barrel||o.geometry.boundingBox.max.x-o.geometry.boundingBox.min.x>barrel.geometry.boundingBox.max.x-barrel.geometry.boundingBox.min.x)barrel=o;}});
    if(barrel){const length=barrel.geometry.boundingBox.max.z-barrel.geometry.boundingBox.min.z;
      gun.node.traverse(o=>{if(o!==barrel&&o.isMesh&&/gun_barrel/.test(o.name))o.visible=false;});
      barrel.geometry=burstGeometry(length*.96);const oldMaterial=barrel.material;barrel.material=oldMaterial.clone();barrel.material.userData={...oldMaterial.userData};barrel.material.side=T.DoubleSide;
      barrel.userData.burstBarrel=true;report.burstBarrel={turret:'MT4',gun:gun.node.name,length:length*.96};
    }
  }
  // Every director and rangefinder stands where it was last trained (on a target, or left when its crew was
  // killed): main-battery directors over the bow quarters, AA directors anywhere. Bearings are illustrative.
  const turn=new T.Quaternion(),up=new T.Vector3(0,1,0);
  ship.turrets.directors.forEach((d,i)=>{
    const r=Math.abs(Math.sin(i*91.7+d.pivot.z*3.1)*43758.5453)%1,r2=Math.abs(Math.sin(i*17.3+d.pivot.x*7.7)*12543.21)%1;
    d.rel=d.group==='main'?(r<.5?-1:1)*(25+r2*110):(r-.5)*340;
    d.node.quaternion.copy(d.base).multiply(turn.setFromAxisAngle(up,-d.rel*Math.PI/180));
  });
  for(const d of ship.turrets.directors){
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
