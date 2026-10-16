import * as THREE from 'three';
const VERT=/*glsl*/`
attribute float magnitude;attribute vec3 starColor;
uniform mat3 uEquatorialToWorld;uniform float uPointScale;
varying float vMagnitude;varying vec3 vColor;varying float vAltitude;varying vec3 vDirection;
void main(){
 vec3 direction=uEquatorialToWorld*position;
 vec4 clip=projectionMatrix*viewMatrix*vec4(cameraPosition+direction*100000.0,1.0);
 gl_Position=vec4(clip.xy,clip.w*.999999,clip.w);
 gl_PointSize=clamp(2.8-.19*magnitude,1.45,3.4)*uPointScale;
 vMagnitude=magnitude;vColor=starColor;vAltitude=direction.y;vDirection=direction;
}`;
const FRAG=/*glsl*/`
uniform sampler2D tClouds;uniform vec2 uResolution;uniform float uNight,uTime,uFogDensity,uFogHeight,uPreExposure;
uniform vec3 uMoonDir;
varying float vMagnitude;varying vec3 vColor;varying float vAltitude;varying vec3 vDirection;
void main(){
 if(vAltitude<=0.0||dot(normalize(vDirection),uMoonDir)>cos(.0046))discard;
 float r=length(gl_PointCoord-.5);if(r>.5)discard;
 float psf=exp(-r*r*14.0)*smoothstep(.5,.36,r);
 float clouds=texture2D(tClouds,gl_FragCoord.xy/uResolution).a;
 float extinction=exp(-.16/max(vAltitude,.04))*exp(-uFogDensity*uFogHeight/max(vAltitude,.03));
 float scintillation=.92+.08*sin(uTime*2.7+vMagnitude*8.31);
 vec3 color=vColor*.00012*pow(10.0,-.4*vMagnitude)*psf*clouds*extinction*uNight*scintillation*uPreExposure;
 gl_FragColor=vec4(color,1.0);
}`;
function colour(bv){
 const temp=4600*(1/(.92*bv+1.7)+1/(.92*bv+.62)),t=THREE.MathUtils.clamp(temp,2000,40000)/100;
 const red=t<=66?255:329.698727446*(t-60)**-.1332047592;
 const green=t<=66?99.4708025861*Math.log(t)-161.1195681661:288.1221695283*(t-60)**-.0755148492;
 const blue=t>=66?255:t<=19?0:138.5177312231*Math.log(t-10)-305.0447927307;
 return new THREE.Color().setRGB(THREE.MathUtils.clamp(red/255,0,1),THREE.MathUtils.clamp(green/255,0,1),THREE.MathUtils.clamp(blue/255,0,1),THREE.SRGBColorSpace);
}
export class Stars{
 constructor(app){
  this.app=app;this.u={uEquatorialToWorld:{value:new THREE.Matrix3()},uPointScale:{value:1},tClouds:{value:app.blackTex},uResolution:{value:new THREE.Vector2(1,1)},uNight:{value:0},uTime:app.U.uTime,uMoonDir:app.U.uMoonDir,uPreExposure:app.U.uPreExposure,uFogDensity:{value:0},uFogHeight:{value:600}};
 }
 async load(){
  const catalog=await fetch('assets/stars.json').then(r=>r.json()),p=[],mag=[],colors=[];
  for(const [ra,dec,m,bv] of catalog.stars){const a=ra*Math.PI/180,d=dec*Math.PI/180;p.push(Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d));mag.push(m);const c=colour(bv);colors.push(c.r,c.g,c.b);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('magnitude',new THREE.Float32BufferAttribute(mag,1));geometry.setAttribute('starColor',new THREE.Float32BufferAttribute(colors,3));
  this.mesh=new THREE.Points(geometry,new THREE.ShaderMaterial({vertexShader:VERT,fragmentShader:FRAG,uniforms:this.u,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true}));this.mesh.frustumCulled=false;this.mesh.renderOrder=-999;this.mesh.name='Yale Bright Star Catalog';this.app.scene.add(this.mesh);this.count=catalog.stars.length;
 }
 update(){
  const a=this.app,e=a.env,u=this.u;
  const jd=Date.UTC(e.year,0,e.dayOfYear)/86400000+2440587.5+(e.hours-(e.timezone??0))/24;
  const lst=(280.46061837+360.98564736629*(jd-2451545)+(e.longitude??0))*Math.PI/180,lat=e.latitude*Math.PI/180;
  const c=Math.cos(lst),s=Math.sin(lst),cl=Math.cos(lat),sl=Math.sin(lat);
  const world=new THREE.Matrix3().set(-s,c,0,cl*c,cl*s,sl,sl*c,sl*s,-cl);
  // IAU 1976 precession, J2000 catalogue -> date. Proper motions are negligible
  // for these screen-sized point-spread functions over 1941–2026.
  const t=(e.year-2000+(e.dayOfYear-1)/365.25)/100,r=Math.PI/180/3600;
  const zeta=(2306.2181*t+.30188*t*t+.017998*t*t*t)*r,z=(2306.2181*t+1.09468*t*t+.018203*t*t*t)*r,theta=(2004.3109*t-.42665*t*t-.041833*t*t*t)*r;
  const rz=x=>new THREE.Matrix3().set(Math.cos(x),-Math.sin(x),0,Math.sin(x),Math.cos(x),0,0,0,1);
  const ry=new THREE.Matrix3().set(Math.cos(theta),0,-Math.sin(theta),0,1,0,Math.sin(theta),0,Math.cos(theta));
  world.multiply(rz(z)).multiply(ry).multiply(rz(zeta));u.uEquatorialToWorld.value.copy(world);
  a.skyU.uWorldToEquatorial.value.copy(world).invert();
  // Stars sit at the far plane behind every hull, the sea and the clouds (depth-tested: they are drawn with the
  // transparent pass, after the opaque scene). From under water they are seen only inside Snell's window.
  const underwater=a.camera.position.y<(a.rig?.waterHeight??0);
  u.uNight.value=1-THREE.MathUtils.smoothstep(e.sunDir.y,-.20,-.075);this.mesh.visible=u.uNight.value>.001&&!underwater;
  u.tClouds.value=a.clouds.output;u.uResolution.value.copy(a.skyU.uResolution.value);u.uPointScale.value=Math.max(1,(a.size?.h??900)/900);
  u.uFogDensity.value=a.U.uFogParams.value.x;u.uFogHeight.value=a.U.uFogParams.value.y;
 }
}
