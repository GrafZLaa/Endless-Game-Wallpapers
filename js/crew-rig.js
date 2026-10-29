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
varying float vRigBlood;
varying float vRigSoot;
float rigHash(vec3 q){q=fract(q*.1031);q+=dot(q,q.zyx+31.32);return fract((q.x+q.y)*q.z);}
float rigNoise(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(rigHash(i),rigHash(i+vec3(1,0,0)),f.x),mix(rigHash(i+vec3(0,1,0)),rigHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(rigHash(i+vec3(0,0,1)),rigHash(i+vec3(1,0,1)),f.x),mix(rigHash(i+vec3(0,1,1)),rigHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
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
// The fallen of the final-state scenes. Role 5: a man lying on the deck, laid down by his instance matrix
// (tenths 0-4 on his back, 5-9 on his face); role 6: sitting slumped against a bulkhead or on his seat.
// iCrew.y: soot and burns (0..1); iCrew.w: limbs lost in its integer part (1 the arm at -x, 2 the arm at +x,
// 4 the leg at +x, 8 the leg at -x; the stump left about a hand's length long), a seat's drop in its fraction.
void fallenPose(vec3 p,vec3 normalIn,out vec3 result,out vec3 normalOut){
  float role=floor(iCrew.z+.01),variant=floor(fract(iCrew.z+.01)*10.0+.05),phase=iCrew.x;
  float h1=fract(phase*.618+.13),h2=fract(phase*.414+.71),h3=fract(phase*.271+.37);
  bool sitting=role>5.5;
  float face=variant>4.5?-1.0:1.0,zr=-.09*face;   // the deck plane under a man on his back (+1) or face (-1)
  // sitting on the deck (tenths 0) or slumped on his seat at the gun (tenths 1: the seat's drop in the
  // fraction of iCrew.w)
  vec3 body=sitting?vec3(0.0,-(variant>.5?fract(iCrew.w):.86),0.0):vec3(0.0);
  result=p+body;normalOut=normalIn;vRigSoot=iCrew.y;
  // blood soaked into the clothes, more on the badly hurt
  vRigBlood=smoothstep(.6,.82,rigNoise(p*4.5+phase*7.1))*(.3+.7*step(.5,floor(iCrew.w)))*.85;
  float part=aRig.x;
  if(part>.5&&part<4.5){
    bool leg=part>2.5;float side=mod(part,2.0)<.5?1.0:-1.0;
    int k=leg?(side<0.0?9:6):(side<0.0?0:3);
    vec3 s=uRigJoints[k],e=uRigJoints[k+1],w=uRigJoints[k+2],ns=s+body,ne,nw,target,pole;
    float bit=leg?(side<0.0?8.0:4.0):(side<0.0?1.0:2.0),gone=mod(floor(iCrew.w/bit+.01),2.0);
    if(sitting){
      if(leg){
        bool bent=fract(h1+side*.37)>.6;
        target=bent?vec3(side*.16,.06,.36):vec3(side*(.14+.1*h2),.05,.62+.2*h3);pole=bent?vec3(side*.2,1.0,.3):vec3(side*.2,1.0,.4);
      }else{
        float a=fract(h2+side*.29);
        target=a<.4?vec3(side*.14,.3,.3):a<.75?vec3(side*.33,.08,.06):vec3(-side*.03,.55,.2);pole=vec3(side,-.3,-.4);
      }
    }else if(leg){
      float l=h2;
      target=l<.4?vec3(side*.12,.03,zr):l<.7?vec3(side*(.3+.12*h3),.05,zr):(side>0.0?vec3(.06,.45,zr):vec3(-.13,.03,zr));
      pole=l>=.7&&side>0.0?vec3(1.0,0.0,0.0):vec3(0.0,0.0,face);
    }else{
      float a=h1;
      if(a<.3)target=vec3(side*.3,.8,zr);
      else if(a<.55)target=vec3(side*.78,1.32+.1*h2,zr);
      else if(a<.75)target=vec3(side*.3,2.0,zr);
      else target=side>0.0?vec3(-.05,1.2,.06*face):vec3(-.3,.8,zr);
      pole=vec3(side,0.0,0.0);
    }
    twoBone(s,e,w,ns,target,pole,ne,nw);
    vec3 pu=boneRotate(p-s,e-s,ne-ns)+ns,pl=boneRotate(p-e,w-e,nw-ne)+ne;
    vec3 nu=boneRotate(normalIn,e-s,ne-ns),nl=boneRotate(normalIn,w-e,nw-ne);
    result=mix(p+body,mix(pu,pl,aRig.y),aRig.z);normalOut=normalize(mix(normalIn,mix(nu,nl,aRig.y),aRig.z));
    if(gone>.5){
      // the limb torn off: what was beyond the stump collapses onto it, raw and bloody
      float keep=leg?.2:.14;vec3 d=result-ns;float L=length(d);
      if(L>keep)result=ns+d*(keep/L);
      vRigBlood=max(vRigBlood,smoothstep(keep*.3,keep,L));
    }
  }else if(part>4.5){
    // the head turned aside, or dropped on the chest of a man sitting
    vec3 origin=vec3(0.0,1.53,0.0);
    float turn=sitting?(h2-.5)*.6:(face>0.0?(h2-.5)*1.4:(h3<.5?-.9:.9)),nod=sitting?.55:0.0;
    mat3 ry=mat3(cos(turn),0.0,-sin(turn),0.0,1.0,0.0,sin(turn),0.0,cos(turn));
    mat3 rx=mat3(1.0,0.0,0.0,0.0,cos(nod),sin(nod),0.0,-sin(nod),cos(nod));
    result=mix(p+body,rx*ry*(p-origin)+origin+body,aRig.z);normalOut=normalize(mix(normalIn,rx*ry*normalIn,aRig.z));
  }
}
// The living of the final-state scenes after the order to abandon ship (role 4; iCrew.y: soot and fuel oil).
// Tenths: 0 hanging on to a rail or a fitting, leaning back against the slope; 1 scrambling up the canted deck
// on hands and feet; 2 waving and calling out; 3 on his knees beside a wounded man, hands on him; 4 in the
// water, treading water and sculling with the arms.
void lastPose(vec3 p,vec3 normalIn,out vec3 result,out vec3 normalOut){
  float variant=floor(fract(iCrew.z+.01)*10.0+.05),phase=iCrew.x,t=uCrewTime+phase*3.7;
  float h1=fract(phase*.618+.13),h2=fract(phase*.414+.71);
  vRigSoot=iCrew.y;
  vec3 body=variant<.5?vec3(0.0,-.07,-.09):variant<1.5?vec3(0.0,-.42,.1):variant<2.5?vec3(0.0,0.0,0.0):variant<3.5?vec3(0.0,-.44,0.0):vec3(0.0,0.0,0.0);
  // breathing hard, shaking: a small irregular movement of the whole body
  body+=vec3(.012*sin(t*2.3),.008*sin(t*3.1),.01*sin(t*1.7))*(variant<3.5?1.0:2.0);
  vec3 pd=p+body;result=pd;normalOut=normalIn;float part=aRig.x;
  if(part>.5&&part<4.5){
    bool leg=part>2.5;float side=mod(part,2.0)<.5?1.0:-1.0;
    int k=leg?(side<0.0?9:6):(side<0.0?0:3);
    vec3 s=uRigJoints[k],e=uRigJoints[k+1],w=uRigJoints[k+2],ns=s+body,ne,nw,target,pole;
    if(leg){
      if(variant<.5){target=vec3(side*.2,w.y,-.04+side*.1);pole=vec3(side*.12,0.0,1.0);}                                  // braced
      // scrambling up on all fours: both knees bent under him, the feet pushing behind, one a little ahead of
      // the other as he climbs (a lunge with one foot up the slope read as a man going down on one knee)
      else if(variant<1.5){float step=.08*sin(t*1.3+side*1.6);target=vec3(side*.15,w.y+.05,-.42+step);pole=vec3(side*.15,-.6,1.0);}
      else if(variant<2.5){target=vec3(side*.13,w.y,-.03);pole=vec3(side*.12,0.0,1.0);}
      else if(variant<3.5){target=side>0.0?vec3(.12,w.y,-.36):vec3(-.15,w.y,.32);pole=side>0.0?vec3(0.0,-.3,1.0):vec3(-.1,1.0,1.0);} // a knee on the deck
      else{float kick=sin(t*1.6+side*1.9);target=vec3(side*.16,w.y+.06*kick,.08*kick);pole=vec3(side*.1,0.0,1.0);}            // in the water
    }else{
      if(variant<.5){target=vec3(side*.22,1.03+.012*sin(t*6.0+side),.4);pole=vec3(side,-1.0,-.3);}
      else if(variant<1.5){float reach=.5+.5*sin(t*1.3+side*1.6);target=vec3(side*.24,.5+.12*reach,.62+.12*reach);pole=vec3(side,-.6,-.4);}
      else if(variant<2.5){
        if(side>0.0^^h1<.5){float wave=sin(t*4.2);target=vec3(side*(.3+.12*wave),1.9,.12);pole=vec3(side,.0,-.5);}
        else{target=h2<.5?vec3(side*.16,1.45,.2):vec3(side*.25,.84,-.02);pole=vec3(side,-.3,-.5);}                             // the other hand to the mouth, or down
      }
      else if(variant<3.5){target=vec3(side*.17,.32+.03*sin(t*1.1),.44);pole=vec3(side,-1.0,-.1);}
      else{float scull=sin(t*1.8+side*.8);target=vec3(side*.52,.98+.03*scull,.14+.14*scull);pole=vec3(side,-1.0,0.0);}   // sculling under the surface
      target+=body;
    }
    twoBone(s,e,w,ns,target,pole,ne,nw);
    vec3 pu=boneRotate(p-s,e-s,ne-ns)+ns,pl=boneRotate(p-e,w-e,nw-ne)+ne;
    vec3 nu=boneRotate(normalIn,e-s,ne-ns),nl=boneRotate(normalIn,w-e,nw-ne);
    result=mix(pd,mix(pu,pl,aRig.y),aRig.z);normalOut=normalize(mix(normalIn,mix(nu,nl,aRig.y),aRig.z));
  }else if(part>4.5){
    // the head: looking up the slope or down at the wounded man, thrown back above the water, turning about
    float nod=variant<1.5?-.15:variant<2.5?-.25:variant<3.5?.6:-.35,turn=.35*sin(uCrewTime*.5+phase*5.0);
    vec3 origin=vec3(0.0,1.53,0.0);
    mat3 ry=mat3(cos(turn),0.0,-sin(turn),0.0,1.0,0.0,sin(turn),0.0,cos(turn));
    mat3 rx=mat3(1.0,0.0,0.0,0.0,cos(nod),sin(nod),0.0,-sin(nod),cos(nod));
    result=mix(pd,rx*ry*(p-origin)+origin+body,aRig.z);normalOut=normalize(mix(normalIn,rx*ry*normalIn,aRig.z));
  }
  // the climber leans into the slope from the hips, about 50 deg: his hands come down onto the deck ahead of him
  if(variant>.5&&variant<1.5&&!(part>2.5&&part<4.5)){
    float a=.85,ca=cos(a),sa=sin(a);vec3 pv=vec3(0.0,.95,0.0)+body,q=result-pv;
    result=pv+vec3(q.x,q.y*ca-q.z*sa,q.y*sa+q.z*ca);
    normalOut=normalize(vec3(normalOut.x,normalOut.y*ca-normalOut.z*sa,normalOut.y*sa+normalOut.z*ca));
  }
}
// iCrew: x = phase (+ the distance walked, in stride cycles), y = walking (0..1), z = pose (the integer part:
// 0 standing, 1 at a gun, 2 binoculars, 3 at work, 4 the last minutes; tenths: the variant), w = seated (the pelvis drop, m)
void crewPose(vec3 p,vec3 normalIn,out vec3 result,out vec3 normalOut){
  vRigBlood=0.0;vRigSoot=0.0;
  if(iCrew.z>4.5){fallenPose(p,normalIn,result,normalOut);return;}
  if(iCrew.z>3.95){lastPose(p,normalIn,result,normalOut);return;}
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
    // blood and soot on the fallen (crewPose leaves both at zero for everyone else)
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vRigBlood;\nvarying float vRigSoot;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb*mix(1.0,.13,vRigSoot),vec3(.075,.009,.006),clamp(vRigBlood,0.0,1.0));');
  };
  material.customProgramCacheKey=()=> 'naval-crew-rig-v10'+material.type;
}
