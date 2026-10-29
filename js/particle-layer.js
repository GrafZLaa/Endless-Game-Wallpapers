// Optically identical smoke simulation, rendered at half resolution. Opaque
// depth is copied separately to avoid sampling a framebuffer attachment while
// compositing into it. Joint depth upsampling keeps smoke behind ship edges.
import * as T from 'three';
import {FSPass,shaderPass,makeRT} from './gpu.js';

const DEPTH=`
uniform sampler2D tDepth;uniform vec2 uNearFar;
in vec2 vUv;out vec4 fragColor;
void main(){float z=texture(tDepth,vUv).r*2.0-1.0;
 float d=2.0*uNearFar.x*uNearFar.y/(uNearFar.y+uNearFar.x-z*(uNearFar.y-uNearFar.x));
 fragColor=vec4(d,0.0,0.0,1.0);}
`;
const COMPOSITE=`
uniform sampler2D tSmoke,tLinearDepth;uniform vec2 uLowSize;
in vec2 vUv;out vec4 fragColor;
void main(){
 // Far ocean samples change by kilometres between adjacent pixels at the
 // horizon. Treat that far field together, otherwise bilateral rejection
 // punches horizontal holes into a nearby plume.
 float centre=min(1500.0,texture(tLinearDepth,vUv).r);
 vec2 p=vUv*uLowSize-.5,base=floor(p),f=fract(p);
 vec4 col=vec4(0.0);float total=0.0;
 for(int y=0;y<2;y++)for(int x=0;x<2;x++){
  vec2 xy=vec2(float(x),float(y));
  ivec2 at=ivec2(clamp(base+xy,vec2(0.0),uLowSize-1.0));
  vec2 uv=(vec2(at)+.5)/uLowSize;
  float d=min(1500.0,texture(tLinearDepth,uv).r);
  float w=(x==0?1.0-f.x:f.x)*(y==0?1.0-f.y:f.y);
  // the small floor keeps plain bilinear when all four are rejected (a crest pixel between troughs at the
  // horizon): without it that pixel gets no smoke at all and the sea shows through in thin bright lines
  w*=exp(-abs(d-centre)/max(.25,centre*.002))+.002;
  col+=texelFetch(tSmoke,at,0)*w;total+=w;
 }
 fragColor=total>.0001?col/total:vec4(0.0);
}
`;

export class ParticleLayer {
  constructor(app,systems){
    this.app=app;this.systems=systems;this.scene=new T.Scene();
    this.proxies=systems.map(s=>{const m=new T.Mesh(s.mesh.geometry,s.mesh.material);m.frustumCulled=false;m.renderOrder=s.mesh.renderOrder;this.scene.add(m);return m});
    this.depthPass=new FSPass(shaderPass(DEPTH,{tDepth:{value:null},uNearFar:{value:new T.Vector2()}}));
    this.composite=new FSPass(shaderPass(COMPOSITE,{tSmoke:{value:null},tLinearDepth:{value:null},uLowSize:{value:new T.Vector2()}},{
      transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquation:T.AddEquation,
    }));
    this.saved=[];
  }
  begin(){
    const fx=this.app.effects,battle=fx.battle;
    this.active=!!battle.enabled&&fx.group.visible&&battle.group.visible&&battle.smokeOn&&battle.smoke.list.length>64;
    if(!this.active)return;
    this.saved=this.systems.map(s=>s.mesh.visible);
    this.systems.forEach(s=>{s.mesh.visible=false});
  }
  restore(){if(this.active)this.systems.forEach((s,i)=>{s.mesh.visible=this.saved[i]})}
  resize(w,h){
    if(this.depth?.width===w&&this.depth.height===h)return;
    this.depth?.dispose();this.smoke?.dispose();
    this.depth=makeRT(w,h,{type:T.FloatType,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    const scale=Math.min(.5,720/h);
    this.smoke=makeRT(Math.ceil(w*scale),Math.ceil(h*scale));
  }
  render(target){
    if(!this.active)return;
    const r=this.app.renderer,cam=this.app.camera;
    this.resize(target.width,target.height);
    const oldClear=r.getClearColor(new T.Color()),oldAlpha=r.getClearAlpha(),auto=r.autoClear;
    const nearFar=new T.Vector2(cam.near,cam.far),materialStates=[];
    try{
      this.depthPass.uniforms.tDepth.value=target.depthTexture;
      this.depthPass.uniforms.uNearFar.value.copy(nearFar);
      this.depthPass.render(r,this.depth);
      this.systems.forEach((s,i)=>{
        const proxy=this.proxies[i],original=s.mesh,m=original.material;
        proxy.geometry=original.geometry;proxy.visible=this.saved[i];
        for(let p=original.parent;p;p=p.parent)if(!p.visible)proxy.visible=false;
        proxy.matrixAutoUpdate=false;proxy.matrix.copy(original.matrixWorld);
        materialStates.push([m,m.depthTest]);m.depthTest=false;
        m.uniforms.uParticleDepthOn.value=1;
        m.uniforms.tParticleDepth.value=this.depth.texture;
        m.uniforms.uParticleSize.value.set(this.smoke.width,this.smoke.height);
        m.uniforms.uParticleNearFar.value.copy(nearFar);
      });
      r.setRenderTarget(this.smoke);r.setClearColor(0x000000,0);r.clear(true,false,false);r.render(this.scene,cam);
      const u=this.composite.uniforms;
      u.tSmoke.value=this.smoke.texture;u.tLinearDepth.value=this.depth.texture;u.uLowSize.value.set(this.smoke.width,this.smoke.height);
      r.autoClear=false;this.composite.render(r,target);
    }finally{
      for(const [m,depthTest] of materialStates){m.depthTest=depthTest;m.uniforms.uParticleDepthOn.value=0}
      r.autoClear=auto;r.setClearColor(oldClear,oldAlpha);
    }
  }
}
