import * as THREE from 'three';
import { FSPass,shaderPass,makeRT,GLSL_COMMON } from './gpu.js';
const FRAG=/*glsl*/`
${GLSL_COMMON}
uniform sampler2D tScene,tDepth;
uniform mat4 uInvProjection,uCameraWorld;
uniform vec3 uEye,uAttenuation,uDiffuse,uInscatter;
uniform float uSurface,uVisibility,uSiteOn;
uniform vec3 uSiteMin,uSiteMax;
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
  // (the sea over a wreck site is the whole sea, not a tank: no clipping to the surveyed square)
  vec3 extinction=uAttenuation*(22.0/uVisibility);
  vec3 trans=exp(-extinction*path);
  // downwelling light reaching the object at its own depth; light from above the surface (sky through Snell's
  // window, the ship above the waterline) is attenuated along the water path only, not again for the eye's depth
  float objectDepth=max(0.0,uSurface-endY);
  vec3 down=exp(-uDiffuse*objectDepth);
  if(uSiteOn>0.5)down=vec3(1.0); // site lighting already accounts for depth
  vec3 scene=texture(tScene,vUv).rgb;
  // The water's own light, scattered toward the eye all along the path. The daylight that does it dies away
  // with depth as exp(-Kd depth): along a ray climbing at dirY the depth falls as s dirY, so the integral of
  // exp(-(c - Kd dirY) s) gives the radiance: looking up, toward the light, the water is brighter and bluer;
  // looking down it darkens to black; at every depth the whole of it dimmer and bluer than above (red goes
  // first). For a level ray it is the old (1 - trans) blend.
  vec3 water=uInscatter*exp(-uDiffuse*max(0.0,uSurface-uEye.y));
  float dirY=delta.y/max(length(delta),1e-4);
  // Clear inspection water has zero extinction. Keep the analytic integral finite (0/0 made the whole
  // underwater image black/NaN when the water was switched on with inspection light enabled).
  vec3 k=max(max(extinction-uDiffuse*dirY,extinction*.05),vec3(1e-7));
  vec3 glow=water*(extinction/k)*(1.0-exp(-k*path));
  fragColor=vec4(scene*down*trans+glow,1.0);
}`;
export class Underwater{
  constructor(renderer){this.renderer=renderer;this.pass=new FSPass(shaderPass(FRAG,{
    uSiteOn:{value:0},uSiteMin:{value:new THREE.Vector3()},uSiteMax:{value:new THREE.Vector3()},
    tScene:{value:null},tDepth:{value:null},uInvProjection:{value:new THREE.Matrix4()},uCameraWorld:{value:new THREE.Matrix4()},
    uEye:{value:new THREE.Vector3()},uSurface:{value:0},uVisibility:{value:22},uAttenuation:{value:new THREE.Vector3()},uDiffuse:{value:new THREE.Vector3()},uInscatter:{value:new THREE.Vector3()},
  }));}
  resize(w,h){this.target?.dispose();this.target=makeRT(w,h);}
  render(app){
    const u=this.pass.uniforms,c=app.camera,region=app.env.region;
    if(app.waterOff)return app.hdr.texture;
    // above the surface the water is the sea surface's own business (ocean shader), over a wreck site as well
    if(c.position.y>app.rig.waterHeight+.25)return app.hdr.texture;
    u.tScene.value=app.hdr.texture;u.tDepth.value=app.hdr.depthTexture;
    u.uInvProjection.value.copy(c.projectionMatrixInverse);u.uCameraWorld.value.copy(c.matrixWorld);u.uEye.value.copy(c.position);
    u.uSurface.value=app.rig.waterHeight;u.uVisibility.value=app.settings.waterVisibility>0?app.settings.waterVisibility:region.visibility;
    u.uAttenuation.value.fromArray(region.attenuation);u.uDiffuse.value.fromArray(region.diffuse);
    u.uInscatter.value.copy(app.oceanU.uAmbient.value).multiply(new THREE.Vector3(...region.color)).multiplyScalar(.75);
    // (the depths: wreck.js sets the water of the bottom)
    u.uSiteOn.value=app.deep?1:0;
    app.deep?.water(u);
    this.pass.render(this.renderer,this.target);return this.target.texture;
  }
}
