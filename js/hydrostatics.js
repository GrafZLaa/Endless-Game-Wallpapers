// Reduced waterplane model. SI units; added masses, GM and radii of gyration are
// documented estimates, not recovered loading conditions for the selected minute.
export const SEA_DENSITY = 1025;
export const GRAVITY = 9.80665;

export function waterplaneProperties(meta, definition) {
  const w=meta.waterline.halfBeam, z=meta.waterline.y, n=w.length;
  const spacing=Math.abs(z[n-1]-z[0])/(n-1);
  let area=0, first=0, transverse=0;
  for(let i=0;i<n;i++){
    const weight=(i===0||i===n-1)?.5:1, strip=2*w[i]*spacing*weight;
    area+=strip;first+=strip*(-z[i]);transverse+=2/3*w[i]**3*spacing*weight;
  }
  const centre=first/area;
  let longitudinal=0;
  for(let i=0;i<n;i++)longitudinal+=2*w[i]*spacing*(i===0||i===n-1?.5:1)*(-z[i]-centre)**2;
  const mass=(definition.displacementTonnes??5000)*1000;
  const length=Math.abs(meta.bounds.max[1]-meta.bounds.min[1]),beam=2*Math.max(...w);
  const gm=definition.gm??1.4, kRoll=(definition.rollRadius??.38)*beam, kPitch=.25*length;
  const heaveAdded=definition.heaveAdded??1.1,pitchAdded=.7,rollAdded=.2;
  const draft=definition.draft??Math.min(12,Math.max(2,mass/(SEA_DENSITY*area*.82)));
  return {mass,area,centre,transverse,longitudinal,gm,draft,length,beam,
    heaveAddedLength:mass*heaveAdded/(SEA_DENSITY*area),
    pitchAddedLength:mass*kPitch*kPitch*pitchAdded/(SEA_DENSITY*longitudinal),
    heavePeriod:2*Math.PI*Math.sqrt(mass*(1+heaveAdded)/(SEA_DENSITY*GRAVITY*area)),
    pitchPeriod:2*Math.PI*Math.sqrt(mass*kPitch*kPitch*(1+pitchAdded)/(SEA_DENSITY*GRAVITY*longitudinal)),
    rollPeriod:2*Math.PI*Math.sqrt(kRoll*kRoll*(1+rollAdded)/(GRAVITY*gm))};
}

// Bounded second-order response, integrated with substeps for frame-rate stability.
export function dampedResponse(x,v,target,period,zeta,dt,quadratic=0){
  const omega=2*Math.PI/period,steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
  const acceleration=(p,u)=>omega*omega*(target-p)-2*zeta*omega*u-quadratic*Math.abs(u)*u;
  // RK4, bounded substeps; quadratic drag always dissipates energy and grows
  // with angular speed instead of imposing an arbitrary roll-angle clamp.
  for(let i=0;i<steps;i++){
    const a=acceleration(x,v),b=acceleration(x+v*h/2,v+a*h/2);
    const c=acceleration(x+(v+a*h/2)*h/2,v+b*h/2),d=acceleration(x+(v+b*h/2)*h,v+c*h);
    x+=h*(v+2*(v+a*h/2)+2*(v+b*h/2)+(v+c*h))/6;
    v+=h*(a+2*b+2*c+d)/6;
  }
  return [x,v];
}

// Trapezoidal strips along the actual waterline, five-point Gauss quadrature
// across each strip. At ~8 m station spacing a short crest cannot masquerade
// as a coherent load on a 250 m hull as it could with the former 9 x 3 grid.
export function waterplaneSamples(meta,rows=33){
  const widths=meta.waterline.halfBeam,zs=meta.waterline.y,n=widths.length;
  const nodes=[-.9061798459,-.5384693101,0,.5384693101,.9061798459];
  const weights=[.2369268851,.4786286705,.5688888889,.4786286705,.2369268851];
  const low=-zs[n-1],high=-zs[0],step=(high-low)/(rows-1),points=[];
  for(let row=0;row<rows;row++){
    const z=low+row*step,t=(rows-1-row)/(rows-1)*(n-1),i=Math.min(n-2,Math.floor(t));
    const beam=widths[i]+(widths[i+1]-widths[i])*(t-i),end=row===0||row===rows-1?.5:1;
    for(let j=0;j<5;j++)points.push({x:nodes[j]*beam,z,weight:beam*weights[j]*step*end});
  }
  return points;
}

export function waveEquilibrium(points,vertical,transverse=vertical,pitchPressure=vertical){
  let area=0,z0=0,mean=0;
  points.forEach((p,i)=>{area+=p.weight;z0+=p.weight*p.z;mean+=p.weight*vertical[i];});
  z0/=area;mean/=area;
  let xh=0,zh=0,xx=0,zz=0;
  points.forEach((p,i)=>{const z=p.z-z0;xh+=p.weight*p.x*transverse[i];xx+=p.weight*p.x*p.x;zh+=p.weight*z*pitchPressure[i];zz+=p.weight*z*z;});
  return{heave:mean,pitch:-Math.atan(zh/zz),roll:Math.atan(xh/xx)};
}
