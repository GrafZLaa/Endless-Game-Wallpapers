// Deliberately nonhistorical modelling light. The ephemeris, weather, clock and surface stay untouched.
// Pre-exposure is shared with the physical lights; switching never clips a polar-night HDR buffer.
import * as T from 'three';

export class InspectionLight {
  constructor(app) {
    this.app=app;
    this.fill=new T.HemisphereLight(0xffffff,0x8e8982,0);
    this.key=new T.DirectionalLight(0xffffff,0);
    this.rim=new T.DirectionalLight(0xdce5ee,0);
    app.scene.add(this.fill,this.key,this.key.target,this.rim,this.rim.target);
  }
  update() {
    const app=this.app,on=!!app.inspectionLight&&!app.deep,K=app.preExposure??1;
    // (off: the hemisphere carries the star shell's light thrown back by the smoke and the sea, starshell.js)
    const flare=!on&&!app.deep?app.starshell?.fill:null;
    if(flare){this.fill.color.copy(flare.sky);this.fill.groundColor.copy(flare.ground);}
    else{this.fill.color.set(0xffffff);this.fill.groundColor.set(0x8e8982);}
    this.fill.intensity=on ? .25*K : flare?.intensity??0;
    this.key.intensity=on ? .8*K : 0;
    this.rim.intensity=on ? .15*K : 0;
    if(!on)return;
    const p=app.ship.root.position;
    const view=app.camera.position.clone().sub(p).normalize(),right=new T.Vector3().crossVectors(view,new T.Vector3(0,1,0)).normalize();
    const key=view.clone().addScaledVector(right,-.55).add(new T.Vector3(0,.8,0)).normalize();
    this.key.position.copy(p).addScaledVector(key,250);
    this.key.target.position.copy(p);this.key.target.updateMatrixWorld();
    this.rim.position.copy(p).addScaledVector(view,-200).add(new T.Vector3(0,120,0));
    this.rim.target.position.copy(p);this.rim.target.updateMatrixWorld();
    // The ocean uses its own shader: illuminate it too, otherwise the readable ship floats in a black void.
    app.oceanU.uAmbient.value.set(.045,.055,.065).multiplyScalar(K);
    app.oceanU.uKeyColor.value.setScalar(.065*K);app.oceanU.uKeyDir.value.copy(key);app.oceanU.uShadowOn.value=0;
    const au=app.post.adaptPass.uniforms;
    au.uMinExp.value=au.uMaxExp.value=6/K;
    app.post.finalPass.uniforms.uTint.value.set(1,1,1);
  }
}
