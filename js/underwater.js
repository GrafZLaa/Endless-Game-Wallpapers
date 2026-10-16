import * as THREE from 'three';
import { FSPass,shaderPass,makeRT,GLSL_COMMON } from './gpu.js';
const FRAG=/*glsl*/`
${GLSL_COMMON}
uniform sampler2D tScene,tDepth;
uniform mat4 uInvProjection,uCameraWorld;
uniform vec3 uEye,uAttenuation,uDiffuse,uInscatter;
uniform float uSurface,uVisibility;
in vec2 vUv;out vec4 fragColor;
void main(){
  float depth=texture(tDepth,vUv).r;
  vec4 view=uInvProjection*vec4(vUv*2.0-1.0,depth*2.0-1.0,1.0);
  vec3 world=(uCameraWorld*vec4(view.xyz/view.w,1.0)).xyz;
  vec3 delta=world-uEye;float distance=min(length(delta),10000.0),endY=world.y;
  float fraction=1.0;
  if(uEye.y>=uSurface&&endY>=uSurface)fraction=0.0;
  else if(uEye.y<uSurface&&endY>uSurface)fraction=clamp((uSurface-uEye.y)/(endY-uEye.y),0.0,1.0);
  else if(uEye.y>uSurface&&endY<uSurface)fraction=1.0-clamp((uSurface-uEye.y)/(endY-uEye.y),0.0,1.0);
  float path=distance*fraction;
  vec3 extinction=uAttenuation*(22.0/uVisibility);
  vec3 trans=exp(-extinction*path);
  // downwelling light reaching the object at its own depth; light from above the surface (sky through Snell's
  // window, the ship above the waterline) is attenuated along the water path only, not again for the eye's depth
  float objectDepth=max(0.0,uSurface-endY);
  vec3 down=exp(-uDiffuse*objectDepth);
  vec3 scene=texture(tScene,vUv).rgb;
  vec3 water=uInscatter*exp(-uDiffuse*max(0.0,uSurface-uEye.y));
  // Beer-Lambert per colour plus depth-dependent diffuse illumination/backscatter.
  fragColor=vec4(scene*down*trans+water*(1.0-trans),1.0);
}`;
export class Underwater{
  constructor(renderer){this.renderer=renderer;this.pass=new FSPass(shaderPass(FRAG,{
    tScene:{value:null},tDepth:{value:null},uInvProjection:{value:new THREE.Matrix4()},uCameraWorld:{value:new THREE.Matrix4()},
    uEye:{value:new THREE.Vector3()},uSurface:{value:0},uVisibility:{value:22},uAttenuation:{value:new THREE.Vector3()},uDiffuse:{value:new THREE.Vector3()},uInscatter:{value:new THREE.Vector3()},
  }));}
  resize(w,h){this.target?.dispose();this.target=makeRT(w,h);}
  render(app){
    const u=this.pass.uniforms,c=app.camera,region=app.env.region;
    if(c.position.y>app.rig.waterHeight+.25)return app.hdr.texture;
    u.tScene.value=app.hdr.texture;u.tDepth.value=app.hdr.depthTexture;
    u.uInvProjection.value.copy(c.projectionMatrixInverse);u.uCameraWorld.value.copy(c.matrixWorld);u.uEye.value.copy(c.position);
    u.uSurface.value=app.rig.waterHeight;u.uVisibility.value=app.settings.waterVisibility>0?app.settings.waterVisibility:region.visibility;
    u.uAttenuation.value.fromArray(region.attenuation);u.uDiffuse.value.fromArray(region.diffuse);
    u.uInscatter.value.copy(app.oceanU.uAmbient.value).multiply(new THREE.Vector3(...region.color)).multiplyScalar(.75);
    this.pass.render(this.renderer,this.target);return this.target.texture;
  }
}
