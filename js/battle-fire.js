import * as T from 'three';

// Separate from boiler exhaust. Particles live in world space after emission;
// changing camera or moving the ship never drags an already emitted plume.
export class BattleFire {
  constructor(app,ParticleSystem,particle,smokeMaterial,flameMaterial){
    this.app=app;this.particle=particle;this.group=new T.Group();this.group.name='BattleFire';
    this.smoke=new ParticleSystem(3200,smokeMaterial);this.flame=new ParticleSystem(1100,flameMaterial);
    flameMaterial.fragmentShader=flameMaterial.fragmentShader.replace('float r = length(vUv - 0.5) * 2.0;\n    float glow = exp(-r * r * 3.5) * (0.6 + 0.4 * t.a);\n    fragColor = vec4(vColor * glow * vData.z, 0.0);',`
    float y=vUv.y;
    float bend=.08*sin(y*12.0+vData.y*4.0);
    float width=mix(.38,.025,smoothstep(.05,1.0,y));
    float body=1.0-smoothstep(width*.45,width,abs(vUv.x-.5+bend));
    float breakup=smoothstep(.01,.20,t.a+.1*sin(y*21.0+vData.y*7.0));
    float glow=body*breakup*smoothstep(0.0,.12,y)*(1.0-smoothstep(.55,1.0,y));
    vec3 heat=mix(vec3(1.0,.28,.025),vec3(.65,.045,.002),y);
    // Visibility follows the same atmosphere as the hull; do not add fog colour.
    vec3 emission=vColor*heat*glow*vData.z;
    vec3 attenuated=max(vec3(0.0),aerialPerspective(emission,vWorld,cameraPosition)-aerialPerspective(vec3(0.0),vWorld,cameraPosition));
    fragColor=vec4(attenuated,0.0);`);
    this.smoke.mesh.renderOrder=12;this.flame.mesh.renderOrder=13;
    this.group.add(this.smoke.mesh,this.flame.mesh);
    this.lights=Array.from({length:2},()=>{const l=new T.PointLight(0xff8a35,0,18,2);this.group.add(l);return l;});
    this.enabled=false;this.phase=0;this.acc=new Map();
  }
  setEnabled(value){
    if(value&&!this.enabled)this.warmup=true;
    this.enabled=!!value;this.group.visible=this.enabled;
    if(!this.enabled){this.smoke.list=[];this.flame.list=[];this.smoke.mesh.geometry.instanceCount=0;this.flame.mesh.geometry.instanceCount=0;this.acc.clear();for(const l of this.lights)l.intensity=0;}
  }
  shift(dx,dz){this.smoke.shift(dx,dz);this.flame.shift(dx,dz);for(const l of this.lights){l.position.x-=dx;l.position.z-=dz;}}
  update(dt,wind){
    if(!this.enabled)return;
    if(this.warmup){this.warmup=false;for(let i=0;i<180;i++)this.update(1/6,wind);}
    const app=this.app,ship=app.ship,K=app.preExposure??1;this.phase+=dt;
    for(const l of this.lights)l.intensity=0;
    for(const [i,site] of (ship.battleFireSites??[]).entries()){
      const p=new T.Vector3(...site.position).applyMatrix4(ship.root.matrixWorld);
      // Mean sea plus conservative wave margin: the flooded side cannot burn underwater.
      if(p.y<.7)continue;
      const pulse=.78+.22*Math.sin(this.phase*2.2+i*2)*Math.sin(this.phase*.63+i),strength=site.intensity*pulse;
      const emit=(kind,rate,fn)=>{const key=site.id+kind;let n=(this.acc.get(key)??0)+dt*rate;while(n>=1){n--;fn();}this.acc.set(key,n);};
      emit('smoke',site.smokeRate*strength,()=>{
        const pos=p.clone().add(new T.Vector3((Math.random()-.5)*site.width,.5+site.height*.35,(Math.random()-.5)*site.width));
        this.smoke.add(this.particle({pos,vel:new T.Vector3(wind.x*.12,5+Math.random()*3,wind.z*.12),life:48+Math.random()*15,size0:site.width*1.5,size1:site.width*4+18,
          alpha:9+Math.random()*5,fadeIn:.5,fadePow:3,color:[.022,.024,.025],colorEnd:[.095,.098,.10],drag:5,rise:6.5,riseT:38,turbulence:1.2,spin:.08}));
      });
      emit('flame',16*strength,()=>{
        const pos=p.clone().add(new T.Vector3((Math.random()-.5)*site.width*.8,site.height*.25,(Math.random()-.5)*site.width*.8));
        const f=this.particle({pos,vel:new T.Vector3(wind.x*.04,2+Math.random()*2,wind.z*.04),life:1.5+Math.random(),size0:site.height*.7,size1:site.height*1.15,alpha:.9,fadeIn:.12,fadePow:1.8,color:[1.8*K,1.8*K,1.8*K],drag:5,rise:3,riseT:4,spin:.1});
        f.rot=(Math.random()-.5)*.25;this.flame.add(f);
      });
      if(i<this.lights.length){const l=this.lights[i];l.position.copy(p).y+=1.5;l.intensity=25*K*strength;l.distance=site.width*4;}
    }
    // Cull any flame that has drifted below the water as the hull rolls.
    this.flame.list=this.flame.list.filter(p=>p.pos.y>.15);
    this.smoke.update(dt,wind,app.camera.position,true);
    this.flame.update(dt,wind.clone().multiplyScalar(.22),app.camera.position,false);
  }
}
