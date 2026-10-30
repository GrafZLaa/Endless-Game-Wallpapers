import * as T from 'three';

// Flames are many short-lived glowing tongues (the smoke atlas tears their edges), drawn in the same sorted
// particle list as the smoke so that smoke in front hides them; each cools from yellow to dull red as it rises.

// Heat release of a site, MW: deck and compartment fires of the order of 1.5 MW per m² of burning area.
const heatMW=s=>1.5*s.width*s.width*s.intensity;
// Light of a fire seen as a luminous disc of the flame's area, R² = A/π with A ≈ 0.6·width·height. A sooty
// oil flame is about 1,500 cd/m² (black body near 1,350 K; 1 scene unit = 31,650 cd/m²): the irradiance it gives,
// π L R²/(d²+R²), is at most π L right against it, comparable to overcast daylight on a wall, and falls off
// within a few flame radii. Divided by the luminance of the light's colour (0.55) so that L is photometric.
const flameR2=s=>.6*s.width*s.height/Math.PI;
const fireLight=s=>Math.PI*(1500/31650)/.55*flameR2(s)*s.intensity;

// Bent-over buoyant plume in a neutral atmosphere (Briggs 1975): rise z = 1.6 F^(1/3) x^(2/3) / u up to the
// final distance x_f = 3.5 x*. In the gale of 27 May the smoke stays low and streams downwind; in the light
// wind of 7 April it climbs much higher before levelling out.
// down: a scene's share of that rise (scenario.smokeRise). A ship lying stopped broadside to a strong wind has
// her hull and superstructure in it: the lee eddy behind them (building downwash) drags a plume of a few ten MW
// down into the wake long before it reaches its buoyant height.
function plume(site,wind,life=50,down=1){
  const F=8.99e-6*heatMW(site)*1e6,u=Math.max(wind,1.5);
  const xf=3.5*(F<55?14*F**.625:34*F**.4),x=Math.min(xf,u*life);
  // rise reached by the end of a puff's life; the plume is about as wide as it has risen
  return {k:down*(2/3)*1.6*Math.cbrt(F)*Math.pow(u,-1/3),tf:xf/u,rise:down*1.6*Math.cbrt(F)*x**(2/3)/u};
}
// Flame tilt in a cross-wind (American Gas Association correlation): cos θ = 1/√u* above u* = 1, with
// u* = u / (g m'' D / ρa)^(1/3) and a burning rate m'' ≈ 0.04 kg/m²s. Capped where the sprite stops reading as flame.
function lean(site,wind){
  const us=wind/Math.cbrt(9.81*.04*site.width/1.2);
  return us<=1?0:Math.tan(Math.min(Math.acos(1/Math.sqrt(us)),68*Math.PI/180));
}

// Soot from fuel oil, paint and stores is brown-black where it leaves the fire (unburnt oil droplets tint it)
// and thins to a warm grey; each puff differs a little in tone.
// white: burning paint, bedding and stores with steam from the hoses and the sea, as the photographs of Yamato on
// 7 April show (NH 62580, NH 62581: whitish-grey smoke over her amidships, not a black plume)
const SMOKE={black:{color:[.03,.025,.02],end:[.12,.103,.088]},grey:{color:[.055,.05,.046],end:[.15,.143,.134]},
  white:{color:[.2,.195,.19],end:[.36,.355,.35]}};

// Separate from boiler exhaust. Particles live in world space after emission;
// changing camera or moving the ship never drags an already emitted plume.
export class BattleFire {
  constructor(app,ParticleSystem,particle,smokeMaterial,sparkMaterial){
    this.app=app;this.particle=particle;this.group=new T.Group();this.group.name='BattleFire';
    this.smoke=new ParticleSystem(12000,smokeMaterial);this.sparks=new ParticleSystem(1400,sparkMaterial);
    // oil-fire plumes are optically thick (soot yield ~10%: optical depth ~2 across a plume 70 m wide)
    smokeMaterial.uniforms.uSelfShadow.value=.85;
    this.smoke.mesh.renderOrder=12;this.sparks.mesh.renderOrder=14;
    this.group.add(this.smoke.mesh,this.sparks.mesh);
    this.enabled=false;this.smokeOn=true;this.phase=0;this.acc=new Map();this.slots=Array.from({length:8},()=>({site:null,w:0}));
  }
  setEnabled(value){
    if(value&&!this.enabled)this.warmup=true;
    this.enabled=!!value;this.group.visible=this.enabled;
    const u=this.app.ship?.battleUniforms;if(u)u.uFireOn.value=this.enabled?1:0;
    if(!this.enabled){
      for(const s of [this.smoke,this.sparks]){s.list=[];s.mesh.geometry.instanceCount=0;}
      this.acc.clear();for(const s of this.slots){s.site=null;s.w=0;}
      if(u)for(const l of u.uFireLights.value)l.w=0;
    }
  }
  // flames without their smoke, for a clear look at the damage
  setSmoke(on){
    this.smokeOn=!!on;
    if(!this.smokeOn){this.smoke.list=this.smoke.list.filter(p=>p.flame);this.acc.forEach((v,k)=>{if(k.endsWith('smoke'))this.acc.set(k,0);});}
  }
  shift(dx,dz){this.smoke.shift(dx,dz);this.sparks.shift(dx,dz);}
  // Eight analytic fire lights (no shadows) follow the fires that matter most for the current view;
  // a slot fades out before it is handed to another fire, so lighting never pops.
  updateLights(dt,sites,K){
    const u=this.app.ship.battleUniforms;if(!u)return;
    const cam=this.app.camera.position,ranked=sites.filter(s=>s.world&&s.intensity>=.3).map(s=>({s,score:s.light/(s.world.distanceToSquared(cam)+400)})).sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.s);
    for(const slot of this.slots){
      const wanted=slot.site&&ranked.includes(slot.site);
      slot.w=T.MathUtils.clamp(slot.w+(wanted?dt*3:-dt*3),0,1);
      if(!slot.site||slot.w===0&&!wanted){slot.site=ranked.find(s=>!this.slots.some(o=>o.site===s))??null;}
    }
    this.slots.forEach((slot,i)=>{
      const l=u.uFireLights.value[i],s=slot.site;
      if(!s){l.w=0;return;}
      const flick=.82+.1*Math.sin(this.phase*11.3+s.seed*7)+.08*Math.sin(this.phase*23.7+s.seed*3);
      l.set(s.world.x,s.world.y+s.height*.4,s.world.z,s.light*K*flick*s.pulse*slot.w);
      const R2=flameR2(s);u.uFireLightShape.value[i].set(R2+.25,Math.min(30,4+5*Math.sqrt(R2))**2);
    });
  }
  update(dt,wind){
    if(!this.enabled)return;
    // (the warm-up runs a minute of fire, or as long as the longest-lived smoke lasts - a far ship's plume)
    if(this.warmup){this.warmup=false;const L=Math.max(1,...(this.app.fleet??[]).flatMap(o=>(o.battleFireSites??[]).map(f=>f.lifeScale??1)));
      const n=240+120*(L-1),step=60*L/n;for(let i=0;i<n;i++)this.update(step,wind);}
    const app=this.app,ship=app.ship,K=app.preExposure??1,sites=ship.battleFireSites??[];this.phase+=dt;
    // the ships about her burn too where their state says so (final-tableau.js: Kasumi on 7 April, Akagi seen from
    // Kaga's waters): their fires smoke and glow, only hers light her
    const burning=[[ship,sites],...(app.fleet??[]).filter(o=>o!==ship&&o.root?.visible&&o.battleFireSites?.length).map(o=>[o,o.battleFireSites])];
    if(ship.battleUniforms)ship.battleUniforms.uFireOn.value=1;
    const ws=wind.length(),wdir=ws>.1?wind.clone().divideScalar(ws):new T.Vector3();
    for(const [owner,list] of burning)for(const [i,site] of list.entries()){
      // (lifeScale: a far ship's smoke, seen tens of kilometres off, lives longer and so rises and spreads as a big
      // fire's does - kilometres - where a near one's puffs are let go after a minute, out of the frame by then)
      const L=site.lifeScale??1;site.plume??=plume(site,ws,50*L,app.scenario?.smokeRise??1);site.lean??=lean(site,ws);site.light??=fireLight(site);site.seed??=i*1.618;
      // a fire that a later explosion starts (site.after: seconds of the sinking): out until then
      if(site.after!==undefined&&!(app.sinking?.started&&app.sinking.t>=site.after)){site.pulse=0;continue;}
      const p=(site.world??=new T.Vector3()).set(...site.position).applyMatrix4(owner.model.matrixWorld);
      // Mean sea plus a conservative wave margin: the flooded side cannot burn underwater. (A far ship is lowered by
      // the Earth's curvature, main.js curveDrop: her sea lies that much lower.)
      const sea=-(owner.curveDrop??0);
      if(p.y<sea+.7){site.pulse=0;continue;}
      const pulse=site.pulse=.78+.22*Math.sin(this.phase*2.2+i*2)*Math.sin(this.phase*.63+i),strength=site.intensity*pulse;
      const axis=new T.Vector3(0,1,0).addScaledVector(wdir,site.lean).normalize();
      const emit=(kind,rate,fn)=>{const key=(owner===ship?'':owner.callsign+':')+site.id+kind;let n=(this.acc.get(key)??0)+dt*rate;while(n>=1){n--;fn(n/rate);}this.acc.set(key,n);};
      // Particles due earlier in a long frame start part-way through their life: no clumped puffs.
      const advance=(q,lag)=>{q.pos.addScaledVector(q.vel,lag);q.age=lag;return q;};
      const small=site.width<2;
      // A plume is continuous: puffs follow each other closer than half their size however hard the wind blows
      // them away (a gale would otherwise string a medium fire's smoke out into separate beads). More puffs
      // in a stronger wind carry the same smoke, each correspondingly thinner.
      // (beyond 2.5x the puffs grow instead, so that a gale does not multiply the particle count without end)
      // (a far ship's plume, L times longer-lived, is made of L times bigger, L times fewer puffs: seen from tens of
      // kilometres the same smoke, for the particles of a near fire)
      const rate=site.smokeRate*strength*(small?3:1.3)/L,base0=(small?Math.max(3,site.width*1.8):site.width*1.25)*L;
      const need=Math.max(1,2*Math.max(ws,1.5)/base0/Math.max(rate,.01)),dense=Math.min(2.5,need),size0=base0*Math.sqrt(need/dense);
      // A small fire gives a thin, continuous wisp: many faint, soft puffs, never single dark blobs. The smoke just over
      // the flames glows dull orange (glow): seen at night it is a red-brown underlit cloud, not a white one.
      if(this.smokeOn)emit('smoke',rate*dense,lag=>{
        const pl=site.plume,tone=SMOKE[site.smoke??'black'],v=.6+.8*Math.random(),warm=1+(Math.random()-.5)*.12;
        const tint=c=>[c[0]*v*warm,c[1]*v,c[2]*v/warm];
        const pos=p.clone().add(new T.Vector3((Math.random()-.5)*site.width,site.height*.45,(Math.random()-.5)*site.width));
        this.smoke.add(advance(this.particle({pos,vel:new T.Vector3(wind.x*.3,(2+Math.random()*2.5)*(app.scenario?.smokeRise??1),wind.z*.3),
          // (a plume also spreads sideways by turbulence as it drifts: about a sixth of the distance it has gone,
          // so that in the gale of 27 May the smoke is a widening smudge, not a narrow ribbon a kilometre long)
          life:((small?6:42)+Math.random()*(small?4:16))*L,size0,size1:small?Math.min(70,site.width*1.5+pl.rise*.6):Math.min(220*Math.sqrt(L),Math.max(site.width*1.5+pl.rise*.9,.16*Math.max(ws,1.5)*50*L)),
          riseK:pl.k*(.8+.4*Math.random()),riseTf:pl.tf,alpha:(small?.22+Math.random()*.28:4.5+Math.random()*4)/need,fadeIn:small?1.2:.4,fadePow:small?1.5:3,color:tint(tone.color),colorEnd:tint(tone.end),
          drag:1.8,turbulence:1.5,spin:.08,glow:.009*K*strength,glowT:.35}),lag));
      });
      emit('flame',(8+7*site.width)*strength/L,lag=>{
        const a=axis.clone().add(new T.Vector3((Math.random()-.5)*.35,0,(Math.random()-.5)*.35)).normalize(),w=site.width;
        const pos=p.clone().add(new T.Vector3((Math.random()-.5)*w*.75,0,(Math.random()-.5)*w*.75)).addScaledVector(a,Math.random()*site.height*.15);
        // hotter in the middle of the bed, cooler at its edges; tongues lengthen as they rise. A tongue's soft
        // body averages ~1,300 cd/m²: two or three overlapping give the ~3,000 cd/m² of a sooty oil flame, as bright as
        // an overcast sky, so daylight fire is a saturated orange, not a white glare.
        const hot=.75+.25*Math.random(),L=.3*K,c=[1.0*hot*L,.5*hot*hot*L,.14*hot*hot*hot*L];
        const f=this.particle({pos,vel:a.clone().multiplyScalar(site.height*(1.2+Math.random()*.9)).addScaledVector(wind,.04),life:.45+Math.random()*.45,
          size0:w*(.38+Math.random()*.2)+.25,size1:w*.16+.12,alpha:.36+Math.random()*.18,fadeIn:.06,fadePow:1.3,
          color:c,colorEnd:[.42*L,.05*L,.006*L],drag:6,rise:0,riseT:1,spin:0,flame:true,axis:a,stretch:1.4+Math.random()*1.6});
        f.floor=sea+.15;this.smoke.add(advance(f,lag));
      });
      // firebrands are centimetres across: in daylight only the nearest few are seen, as fine bright points, each
      // drawn out into a short streak by its motion during an exposure (effects.js: streak)
      if(L===1)emit('spark',(.5+1.1*site.width)*strength,lag=>{
        const pos=p.clone().add(new T.Vector3((Math.random()-.5)*site.width,site.height*.3*Math.random(),(Math.random()-.5)*site.width));
        const c=1.6+Math.random()*1.4;
        this.sparks.add(advance(this.particle({pos,vel:new T.Vector3((Math.random()-.5)*3,4+Math.random()*6,(Math.random()-.5)*3).addScaledVector(wind,.25),
          life:1.2+Math.random()*1.8,size0:.06+Math.random()*.08,size1:.03,alpha:.9,fadeIn:.05,fadePow:1.2,color:[c*K,c*.36*K,c*.07*K],
          drag:1,rise:3,riseT:1.5,gravity:1,turbulence:2.5,spin:0,streak:1/30,floor:sea+.05}),lag));
      });
    }
    // Cull anything that has drifted below the water as the hull rolls.
    this.smoke.list=this.smoke.list.filter(p=>!p.flame||p.pos.y>(p.floor??.15));this.sparks.list=this.sparks.list.filter(p=>p.pos.y>(p.floor??.05));
    this.updateLights(dt,sites,K);
    this.smoke.update(dt,wind,app.camera.position,true);
    this.sparks.update(dt,wind,app.camera.position,false);
  }
}
