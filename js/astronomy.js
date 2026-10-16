import * as THREE from 'three';
const R=Math.PI/180,wrap=a=>((a%360)+360)%360;
// Low precision lunar orbital elements (Schlyter). Adequate for sky lighting;
// not an ephemeris for navigation. Includes the principal longitude perturbations.
export function moonAt(year,day,hours,timezone,lat,lon){
  const jd=Date.UTC(year,0,day)/86400000+2440587.5+(hours-timezone)/24,d=jd-2451543.5;
  const N=wrap(125.1228-.0529538083*d)*R,i=5.1454*R,w=wrap(318.0634+.1643573223*d)*R,e=.0549,M=wrap(115.3654+13.0649929509*d)*R;
  let E=M+e*Math.sin(M)*(1+e*Math.cos(M));for(let j=0;j<5;j++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const xv=Math.cos(E)-e,yv=Math.sqrt(1-e*e)*Math.sin(E),v=Math.atan2(yv,xv),r=Math.hypot(xv,yv),u=v+w;
  const x=r*(Math.cos(N)*Math.cos(u)-Math.sin(N)*Math.sin(u)*Math.cos(i)),y=r*(Math.sin(N)*Math.cos(u)+Math.cos(N)*Math.sin(u)*Math.cos(i)),z=r*Math.sin(u)*Math.sin(i);
  let longitude=Math.atan2(y,x),latitude=Math.atan2(z,Math.hypot(x,y));
  const Ms=wrap(356.047+.9856002585*d)*R,ws=wrap(282.9404+.0000470935*d)*R,Ls=Ms+ws,Lm=M+w+N,D=Lm-Ls,F=Lm-N;
  longitude+=R*(-1.274*Math.sin(M-2*D)+.658*Math.sin(2*D)-.186*Math.sin(Ms)-.059*Math.sin(2*M-2*D)-.057*Math.sin(M-2*D+Ms)+.053*Math.sin(M+2*D));
  latitude+=R*(-.173*Math.sin(F-2*D)-.055*Math.sin(M-F-2*D)-.046*Math.sin(M+F-2*D)+.033*Math.sin(F+2*D));
  const ob=(23.4393-.0000003563*d)*R,xe=Math.cos(longitude)*Math.cos(latitude),ye=Math.sin(longitude)*Math.cos(latitude)*Math.cos(ob)-Math.sin(latitude)*Math.sin(ob),ze=Math.sin(longitude)*Math.cos(latitude)*Math.sin(ob)+Math.sin(latitude)*Math.cos(ob);
  const ra=Math.atan2(ye,xe),dec=Math.asin(ze),H=wrap(280.46061837+360.98564736629*(jd-2451545)+lon)*R-ra,phi=lat*R;
  const east=-Math.cos(dec)*Math.sin(H),north=Math.cos(phi)*Math.sin(dec)-Math.sin(phi)*Math.cos(dec)*Math.cos(H),up=Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H);
  const elongation=wrap((longitude-Ls)/R)/360;
  return {direction:new THREE.Vector3(east,up,-north).normalize(),phase:elongation,illumination:(1-Math.cos(elongation*2*Math.PI))/2};
}
