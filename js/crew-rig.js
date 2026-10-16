import * as THREE from 'three';

// The supplied GLBs retain joint transforms, but export no skin weights. Recover
// a light two-bone envelope for arms/legs; all motion acts on the original uniforms.
export function rigGeometry(geometry,joints){
  const p=geometry.attributes.position,a=new Float32Array(p.count*4);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),side=x<0?0:1;let part=0,lower=0,blend=1;
    if(y>.88&&y<1.55&&Math.abs(x)>.19){
      part=1+side;const j=side*3,e=joints[j+1],w=joints[j+2],v=new THREE.Vector3(x,y,p.getZ(i)).sub(e),axis=w.clone().sub(e);
      const t=v.dot(axis)/axis.lengthSq();lower=THREE.MathUtils.smoothstep(t,-.25,.25);blend=THREE.MathUtils.smoothstep(Math.abs(x),.19,.29);
    }else if(y<.97){part=3+side;lower=1-THREE.MathUtils.smoothstep(y,.42,.55);blend=1-THREE.MathUtils.smoothstep(y,.85,.97);}
    else if(y>1.51){part=5;blend=THREE.MathUtils.smoothstep(y,1.51,1.59);}
    a.set([part,lower,blend,0],i*4);
  }geometry.setAttribute('aRig',new THREE.BufferAttribute(a,4));
}

const RIG=/*glsl*/`
attribute vec4 aRig;
attribute vec4 iCrew;
uniform vec3 uRigJoints[12];
uniform float uCrewTime;
vec3 boneRotate(vec3 p,vec3 a,vec3 b){
  a=normalize(a);b=normalize(b);vec3 v=cross(a,b);float c=dot(a,b);
  return p+cross(v,p)+cross(v,cross(v,p))/max(.05,1.0+c);
}
// two bones from the joint ns towards the target t; the middle joint bends towards the pole
void twoBone(vec3 s,vec3 e,vec3 w,vec3 ns,vec3 t,vec3 pole,out vec3 ne,out vec3 nw){
  float l1=length(e-s),l2=length(w-e);vec3 delta=t-ns;float d=clamp(length(delta),.05,l1+l2-.002);
  vec3 dir=normalize(delta),perp=normalize(pole-dir*dot(pole,dir)+vec3(0.0,0.0,1e-4));
  float along=(l1*l1-l2*l2+d*d)/(2.0*d),h=sqrt(max(.0,l1*l1-along*along));
  ne=ns+dir*along+perp*h;nw=ns+dir*d;
}
// a walking step: x = the foot's place along the stride (+1 ahead ... -1 behind), y = its lift. The foot rests
// on the deck for 60 % of the cycle and slides back under the body as the body goes forward, then swings
// ahead off the deck.
vec2 gait(float angle){
  float c=fract(angle/6.2831853);
  if(c<.6)return vec2(1.0-2.0*c/.6,0.0);
  float u=(c-.6)/.4;return vec2(-1.0+2.0*smoothstep(0.0,1.0,u),sin(u*3.14159265));
}
// iCrew: x = phase (+ the distance walked, in stride cycles), y = walking (0..1), z = pose (the integer part:
// 0 standing, 1 at a gun, 2 binoculars, 3 at work; tenths: the variant), w = seated (the pelvis drop, m)
void crewPose(vec3 p,vec3 normalIn,out vec3 result,out vec3 normalOut){
  float phase=iCrew.x,walk=iCrew.y,sitDrop=iCrew.w;
  float role=floor(iCrew.z+.01),variant=floor(fract(iCrew.z+.01)*10.0+.05);
  float sit=clamp(sitDrop/.42,0.0,1.4),seated=step(.05,sitDrop),t=uCrewTime+phase*3.7;
  // the pelvis: down onto a seat; lower and bobbing while walking; weight on one leg when standing at ease
  float idle=(1.0-walk)*(1.0-seated)*step(role,.5);
  float pull=.5-.5*cos(t*1.25),stroke=sin(t*1.6);
  // walking, the hips are highest over the foot on the deck and lowest when both feet are down, one ahead and
  // one behind (the model's knee joints sit ahead of the leg line: the leg looks straight at 0.78 m hip-ankle)
  float spread=max(abs(gait(phase).x),abs(gait(phase+3.14159265).x));
  vec3 body=vec3(0.0,-sitDrop-walk*.03*spread,0.0);
  body.x+=idle*((fract(phase*.37)-.5)*.05+.004*sin(uCrewTime*.35+phase));
  if(role>2.5&&variant>.5&&variant<1.5)body.z+=.03-.07*pull;          // hauling on a line: leaning back
  if(role>2.5&&variant>1.5&&variant<2.5)body.z+=.03+.025*stroke;      // a deck brush: leaning into the stroke
  vec3 pd=p+body;
  result=pd;normalOut=normalIn;float part=aRig.x;
  if(part>.5&&part<4.5){
    bool leg=part>2.5;float side=mod(part,2.0)<.5?1.0:-1.0;
    // joints: 0-2 the arm at -x, 3-5 at +x; 6-8 the leg at +x, 9-11 at -x
    int k=leg?(side<0.0?9:6):(side<0.0?0:3);
    vec3 s=uRigJoints[k],e=uRigJoints[k+1],w=uRigJoints[k+2];
    vec3 ns=s+body,ne,nw;
    float angle=phase+(side>0.0?3.14159265:0.0);
    vec2 g=gait(angle);
    if(leg){
      // feet a hand's breadth apart under the hips (the model stands astride, 0.39 m); gun numbers and men at
      // work brace with one foot forward
      float brace=step(.5,role)*step(role,1.5)+step(2.5,role)*step(.5,variant)*step(variant,2.5);
      float width=mix(.11+.02*fract(phase*.53),.17,brace),ahead=(fract(phase*.71)-.5)*.12+brace*.14*side;
      vec3 stand=vec3(side*width,w.y,-.03+ahead*.5);
      vec3 step3=vec3(side*.10,w.y+g.y*.09,-.03+g.x*.22);
      vec3 foot=mix(stand,step3,walk);
      if(seated>.5)foot=w+vec3(side*.04,0.0,.46)*sit;
      twoBone(s,e,w,ns,foot,vec3(side*.12,0.0,1.0),ne,nw);
    }else{
      vec3 target=vec3(side*.25,.84,-.02),pole=vec3(side*.25,0.0,-1.0);
      if(role<.5){
        if(variant<.5){float swing=-g.x*walk;target=vec3(side*.25,.84+abs(swing)*.03,-.02+swing*.13);}   // at ease, or walking
        else if(variant<1.5){target=vec3(side*.045,.99,-.19);pole=vec3(side,-.2,-.6);}                  // hands behind the back
        else if(variant<2.5){target=vec3(side*.19,1.0,-.01);pole=vec3(side,0.0,-.3);}                    // hands on the hips
        else if(variant<3.5){target=vec3(-side*.09,1.14+side*.025,.15);pole=vec3(side*.6,-1.0,.2);}      // arms folded
        else if(variant<4.5){if(side>0.0){target=vec3(.19,1.0,-.01);pole=vec3(1.0,0.0,-.3);}}            // one hand on the hip
        else {target=vec3(side*.03,.93,.15);pole=vec3(side,-.3,-.3);}                                    // hands clasped in front
      }else if(role<1.5){
        if(variant<.5){float c=t*2.4+side;target=vec3(side*.17,1.03,.33)+.045*vec3(0.0,sin(c),cos(c));pole=vec3(side,-1.0,-.2);}  // handwheels
        else{float lift=variant>1.5?smoothstep(.55,.7,fract(t/6.0))*(1.0-smoothstep(.8,.95,fract(t/6.0))):0.0;
          target=vec3(side*.11,1.12+.02*sin(t*.8)+lift*.3,.30+lift*.08);pole=vec3(side*.8,-1.0,0.0);}     // a loader with a clip
      }else if(role<2.5){
        // binoculars at the eyes (~1.62 m, glasses ~0.2 m ahead); now and then lowered to the chest for a rest
        float rest=smoothstep(.86,.9,fract(t/45.0))*(1.0-smoothstep(.96,1.0,fract(t/45.0)));
        target=mix(vec3(side*.085,1.52,.19),vec3(side*.07,1.13,.17),rest);pole=vec3(side*.55,-.8,.25);
      }else{
        if(variant<.5){target=vec3(side*.13,1.0+.04*sin(t*1.1+side*1.7),.34+.05*sin(t*.9+side));pole=vec3(side*.6,-1.0,-.2);}  // at a fitting
        else if(variant<1.5){target=vec3(side*.02,1.14+side*.04,.38+side*.08-.22*pull);pole=vec3(side*.7,-1.0,0.0);}             // hauling
        else if(variant<2.5){target=side>0.0?vec3(.07,1.0,.2+.1*stroke):vec3(-.02,.8,.42+.14*stroke);pole=vec3(side*.7,-1.0,-.2);} // deck brush
        else {target=vec3(side*.17,.98,.26);pole=vec3(side*.7,-1.0,-.3);}                                                     // carrying
      }
      twoBone(s,e,w,ns,target+body,pole,ne,nw);
    }
    vec3 pu=boneRotate(p-s,e-s,ne-ns)+ns,pl=boneRotate(p-e,w-e,nw-ne)+ne;
    vec3 nu=boneRotate(normalIn,e-s,ne-ns),nl=boneRotate(normalIn,w-e,nw-ne);
    result=mix(pd,mix(pu,pl,aRig.y),aRig.z);normalOut=normalize(mix(normalIn,mix(nu,nl,aRig.y),aRig.z));
  }else if(part>4.5){
    // the head looks about (lookouts turn their whole body with the binoculars, crew.js)
    float angle=(role>1.5&&role<2.5?.03:.12)*sin(uCrewTime*.22+phase);vec3 origin=vec3(0.0,1.53,0.0);
    mat3 r=mat3(cos(angle),0.0,-sin(angle),0.0,1.0,0.0,sin(angle),0.0,cos(angle));
    result=mix(pd,r*(p-origin)+origin+body,aRig.z);normalOut=normalize(mix(normalIn,r*normalIn,aRig.z));
  }
}`;

export function animateMaterial(material,joints,timeUniform){
  const before=material.onBeforeCompile;
  material.onBeforeCompile=sh=>{
    before?.(sh);sh.uniforms.uRigJoints={value:joints};sh.uniforms.uCrewTime=timeUniform;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+RIG)
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(normal);vec3 rigDummyNormal;crewPose(position,normal,rigDummyNormal,objectNormal);\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>','vec3 transformed=vec3(position);vec3 rigDummyPosition;crewPose(position,vec3(0,1,0),transformed,rigDummyPosition);');
  };
  material.customProgramCacheKey=()=> 'naval-crew-rig-v7'+material.type;
}
