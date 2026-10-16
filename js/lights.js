import * as THREE from 'three';

// Every added fixture must have a metal mounting point on the original mesh.
// No unverified fallback coordinate may create a floating object.
export class ShipLights{
  constructor(ship){
    this.ship=ship;this.group=new THREE.Group();this.group.name='Ночные огни';ship.root.add(this.group);this.lamps=[];
    ship.root.updateMatrixWorld(true);const ray=new THREE.Raycaster();
    const directions=[new THREE.Vector3(1,0,0),new THREE.Vector3(-1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,-1,0),new THREE.Vector3(0,0,1),new THREE.Vector3(0,0,-1)];
    const solid=h=>!h.object.material.transparent&&h.face;
    // rays against the crew placement's ray cells (ship.rayCells, world space at load) when they exist: the
    // whole model has no acceleration structure and costs about a second per ship
    const cells=ship.rayCells,box=new THREE.Box3(),end=new THREE.Vector3();
    const cast=()=>{if(!cells)return ray.intersectObject(ship.model,true);ray.ray.at(ray.far,end);box.makeEmpty().expandByPoint(ray.ray.origin).expandByPoint(end);return ray.intersectObjects(cells.filter(c=>c.b.intersectsBox(box)).map(c=>c.o),false);};
    const mount=(guess,maxDistance=5)=>{
      const hits=[];for(const direction of directions){ray.set(guess,direction);ray.far=maxDistance;hits.push(...cast().filter(solid));}
      const hit=hits.sort((a,b)=>a.distance-b.distance)[0];if(!hit)return null;
      const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      // A short visible bracket joins the source surface to the lamp housing.
      return {point:hit.point.clone(),normal,position:hit.point.clone().addScaledVector(normal,.08)};
    };
    const add=(guess,color,kind,sector)=>{
      const anchor=mount(guess);if(!anchor)return;
      const housing=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.17,8),new THREE.MeshStandardMaterial({color:0x252a2c,roughness:.8}));housing.position.copy(anchor.position);housing.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),anchor.normal);this.group.add(housing);
      const bracket=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.10,6),housing.material);bracket.position.copy(anchor.point).addScaledVector(anchor.normal,.035);bracket.quaternion.copy(housing.quaternion);this.group.add(bracket);
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshBasicMaterial({color}));bulb.position.copy(anchor.position).addScaledVector(anchor.normal,.065);bulb.layers.enable(1);this.group.add(bulb);
      let light=null;if(kind==='service'&&!ship.definition.escort){light=new THREE.PointLight(color,0,4,2);light.position.copy(bulb.position);ship.root.add(light);}
      this.lamps.push({housing,bracket,bulb,light,kind,sector,position:bulb.position,anchor:anchor.point,color:new THREE.Color(color)});
    };
    const bridge=ship.definition.captainBridge??[0,10,20],scale=ship.length/253;
    for(const side of [-1,1]){
      const origin=new THREE.Vector3(side*(ship.halfBeam+1),bridge[1]-.6,bridge[2]);ray.set(origin,new THREE.Vector3(-side,0,0));ray.far=ship.halfBeam+1;
      const hit=cast().find(solid);if(hit)add(hit.point.clone().add(new THREE.Vector3(side*.15,0,0)),side>0?0xff2814:0x12cf64,'navigation',side>0?'port':'starboard');
    }
    add(new THREE.Vector3(0,bridge[1]+4,bridge[2]+1),0xffecd0,'navigation','masthead');
    add(new THREE.Vector3(0,bridge[1]+8,-ship.length*.23),0xffecd0,'navigation','masthead');
    add(new THREE.Vector3(0,5.5*scale,ship.zMin+2.5),0xffecd0,'navigation','stern');
    for(const z of [-44,-18,12,36])for(const side of [-1,1]){
      ray.set(new THREE.Vector3(side*(ship.halfBeam+1),8.4*scale,z*scale),new THREE.Vector3(-side,0,0));ray.far=ship.halfBeam+1;
      const hit=cast().find(solid);if(hit)add(hit.point.clone().add(new THREE.Vector3(side*.12,0,0)),0xffc184,'service');
    }
  }
  update(env,camera,scenario,K=1){
    const mode=this.ship.lightsMode??'auto',night=1-THREE.MathUtils.smoothstep(env.sunDir.y,-.06,.025);
    // Bismarck, Prinz Eugen and Yamato only ever sailed in wartime: at sea they were darkened. 'auto' is
    // therefore always blackout; lit modes are an explicit, non-historical choice.
    const blackout=mode==='blackout'||mode==='auto',service=['service','harbour'].includes(mode);
    const local=this.ship.root.worldToLocal(camera.position.clone());
    this.ship.cabinLevel.value=!blackout&&service?night*.0005*K:0;this.ship.cabinAll.value=mode==='harbour'?1:0;
    for(const l of this.lamps){
      const d=local.clone().sub(l.position),bearing=Math.atan2(d.x,d.z),a=Math.abs(bearing);
      const sector=l.sector==='port'?bearing>=0&&bearing<=Math.PI*.625:l.sector==='starboard'?bearing<=0&&bearing>=-Math.PI*.625:l.sector==='stern'?a>=Math.PI*.625:l.sector==='masthead'?a<=Math.PI*.625:true;
      const active=!blackout&&night>.01&&(l.kind==='navigation'||service);
      l.bulb.visible=active&&sector;l.bulb.material.color.copy(l.color).multiplyScalar(night*(l.kind==='service'?.002:.004)*K);
      if(l.light)l.light.intensity=active?night*.0002*K:0;
    }
  }
}
