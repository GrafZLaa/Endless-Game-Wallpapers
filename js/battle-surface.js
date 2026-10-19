// Surface state of the burning ship, in ship coordinates. Smooth quantities (soot, heat of the fires,
// splinter perforation, heat-browned paint) are baked into a 1.25 m voxel field; every shell or bomb mark
// is a separate entry, found per voxel through a short index list. All patterns are value noise: no periodic
// terms that would repeat as ribs or stripes over large plates.
import * as T from 'three';

const VOXEL=1.25,SLOTS=4;

// Wooden weather deck, seen from above: a 0.25 m map over the deck plan. R planks blown out (bare steel deck),
// G planking charred, B freshly split wood thrown up round hits, A splinter gouges along the strakes.
const DECK_CELL=.25;
function bakeDeck(ship,{wood=0,zones=[],fires=[],craters=[],strafe=[]}){
  const x0=-22,z0=ship.zMin-3,w=Math.ceil(44/DECK_CELL),h=Math.ceil((ship.zMax-ship.zMin+6)/DECK_CELL),D=new Float32Array(w*h*4);
  const splat=(cx,cz,rx,rz,reach,fn)=>{
    const i0=Math.max(0,Math.floor((cx-rx*reach-x0)/DECK_CELL)),i1=Math.min(w-1,Math.floor((cx+rx*reach-x0)/DECK_CELL));
    const k0=Math.max(0,Math.floor((cz-rz*reach-z0)/DECK_CELL)),k1=Math.min(h-1,Math.floor((cz+rz*reach-z0)/DECK_CELL));
    for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){const dx=(x0+(i+.5)*DECK_CELL-cx)/rx,dz=(z0+(k+.5)*DECK_CELL-cz)/rz,q=dx*dx+dz*dz;if(q<=reach*reach)fn((k*w+i)*4,q);}
  };
  const raise=(o,v)=>{if(v>D[o])D[o]=v;};
  for(const z of zones)splat(z.c[0],z.c[1],z.r[0],z.r[1],2,(o,q)=>{const f=Math.exp(-1.6*q);raise(o,z.s*f);raise(o+1,(z.char??z.s)*Math.exp(-1.1*q));raise(o+2,.5*z.s*f);raise(o+3,.6*z.s*Math.exp(-q));});
  for(const c of craters){
    if(!c.top||c.centre[1]>wood+1.2)continue;const R=c.R;
    // planking blown out round the burst, split and thrown wood beyond it, splinter furrows further out
    splat(c.centre[0],c.centre[2],R*1.6,R*2.2,2,(o,q)=>raise(o,.97*Math.exp(-1.2*q)));
    splat(c.centre[0],c.centre[2],R*3,R*3.6,2,(o,q)=>{raise(o+1,(.45+.5*c.burning)*Math.exp(-q));raise(o+2,.9*Math.exp(-2*(Math.sqrt(q)-.55)**2/.1));raise(o+3,.8*Math.exp(-.7*q));});
  }
  for(const f of fires){
    const [x,y,z]=f.position;if(y>wood+1.5)continue;
    splat(x,z,f.width*1.4+1,f.width*1.6+1.2,2,(o,q)=>{raise(o+1,f.intensity*Math.exp(-q));raise(o,.55*f.intensity*Math.exp(-2.2*q));});
  }
  for(const [ax,az,bx,bz] of strafe){
    const L=Math.hypot(bx-ax,bz-az),n=Math.ceil(L/.5);
    for(let i=0;i<=n;i++){const t=i/n;splat(ax+(bx-ax)*t,az+(bz-az)*t,.7,.7,1.5,(o,q)=>raise(o+3,.55*Math.exp(-q)));}
  }
  const bytes=new Uint8Array(D.length);for(let i=0;i<D.length;i++)bytes[i]=Math.round(Math.min(1,D[i])*255);
  const t=new T.DataTexture(bytes,w,h,T.RGBAFormat,T.UnsignedByteType);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return {tBattleDeck:{value:t},uDeckRect:{value:new T.Vector4(x0,z0,w*DECK_CELL,h*DECK_CELL)},uWoodBelow:{value:wood||-99}};
}

export function bakeBattleField(ship,{zones=[],splinters=[],fires=[],craters=[],strafe=[],deck={}}){
  const min=new T.Vector3(-22,-12,ship.zMin-3);
  const n=[Math.ceil(44/VOXEL),Math.ceil(68/VOXEL),Math.ceil((ship.zMax-ship.zMin+6)/VOXEL)];
  const size=new T.Vector3(n[0]*VOXEL,n[1]*VOXEL,n[2]*VOXEL),count=n[0]*n[1]*n[2];
  const F=new Float32Array(count*4),index=new Uint8Array(count*4),dist=new Float32Array(count*SLOTS).fill(Infinity);
  const origin=min.toArray();
  // Visit every voxel within `reach` of an ellipsoid (radii r) around c; q = squared normalised distance.
  const splat=(c,r,reach,fn)=>{
    const lo=[0,1,2].map(a=>Math.max(0,Math.floor((c[a]-r[a]*reach-origin[a])/VOXEL)));
    const hi=[0,1,2].map(a=>Math.min(n[a]-1,Math.floor((c[a]+r[a]*reach-origin[a])/VOXEL)));
    for(let k=lo[2];k<=hi[2];k++)for(let j=lo[1];j<=hi[1];j++)for(let i=lo[0];i<=hi[0];i++){
      const dx=(origin[0]+(i+.5)*VOXEL-c[0])/r[0],dy=(origin[1]+(j+.5)*VOXEL-c[1])/r[1],dz=(origin[2]+(k+.5)*VOXEL-c[2])/r[2],q=dx*dx+dy*dy+dz*dz;
      if(q<=reach*reach)fn((k*n[1]+j)*n[0]+i,q);
    }
  };
  const raise=(o,v)=>{if(v>F[o])F[o]=v;};
  for(const z of zones)splat(z.c,z.r,2.2,(o,q)=>{raise(o*4,z.s*Math.exp(-1.45*q));raise(o*4+3,.55*z.s*Math.exp(-q));});
  for(const z of splinters)splat(z.c,z.r,2.2,(o,q)=>raise(o*4+2,z.s*Math.exp(-1.2*q)));
  for(const f of fires){
    const [x,y,z]=f.position,w=f.width,h=f.height,I=f.intensity;
    // Fire base: blackened all round; smoke deposits run up and aft (relative wind of a ship under way
    // during the battle); heat keeps the deck around it glowing; paint blisters further out.
    splat([x,y,z],[w*1.3+1.5,h*.7+1.2,w*1.3+1.5],2.2,(o,q)=>raise(o*4,Math.min(1,1.1*I)*Math.exp(-1.2*q)));
    splat([x,y+h*.9+1,z-h*.5],[w*.7+.5,h*1.3+2,w*.8+h*.4],2.2,(o,q)=>raise(o*4,.85*I*Math.exp(-1.45*q)));
    splat([x,y,z],[w*.75+.6,h*.45+.6,w*.75+.6],2.5,(o,q)=>{F[o*4+1]=Math.min(1,F[o*4+1]+I*Math.exp(-q));});
    splat([x,y,z],[w*1.6+2.5,h*.9+2,w*1.6+2.5],2.2,(o,q)=>raise(o*4+3,.9*I*Math.exp(-q)));
  }
  craters.forEach((c,id)=>{
    const R=c.R*c.reach+.9;
    splat(c.centre,[R,R,R],1+VOXEL*.87/R,(o,q)=>{
      let d=Math.sqrt(q)*R,s=o*SLOTS;if(d>=dist[s+SLOTS-1])return;
      let k=SLOTS-1;while(k>0&&dist[s+k-1]>d){dist[s+k]=dist[s+k-1];index[o*4+k]=index[o*4+k-1];k--;}
      dist[s+k]=d;index[o*4+k]=id+1;
    });
  });
  const bytes=new Uint8Array(count*4);for(let i=0;i<bytes.length;i++)bytes[i]=Math.round(Math.min(1,F[i])*255);
  const tex=(data,filter)=>{const t=new T.Data3DTexture(data,n[0],n[1],n[2]);t.format=T.RGBAFormat;t.type=T.UnsignedByteType;t.minFilter=t.magFilter=filter;t.wrapS=t.wrapT=t.wrapR=T.ClampToEdgeWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t;};
  const params=new Float32Array(Math.max(1,craters.length)*12);
  craters.forEach((c,i)=>{const N=craters.length;
    params.set([...c.centre,c.R],i*4);params.set([...c.normal,c.seed],(N+i)*4);params.set([c.core,c.burning,c.reach,0],(2*N+i)*4);});
  const craterTex=new T.DataTexture(params,Math.max(1,craters.length),3,T.RGBAFormat,T.FloatType);craterTex.minFilter=craterTex.magFilter=T.NearestFilter;craterTex.needsUpdate=true;
  return {
    tBattleField:{value:tex(bytes,T.LinearFilter)},tBattleIndex:{value:tex(index,T.NearestFilter)},tBattleCraters:{value:craterTex},
    uFieldMin:{value:min},uFieldSize:{value:size},uFireOn:{value:0},
    uFireLights:{value:Array.from({length:8},()=>new T.Vector4())},uFireLightShape:{value:Array.from({length:8},()=>new T.Vector2(1,1))},
    uStrafe:{value:Array.from({length:12},(_,i)=>new T.Vector4(...(strafe[i]??[0,0,0,0])))},uStrafeCount:{value:Math.min(12,strafe.length)},
    ...bakeDeck(ship,{...deck,fires,craters,strafe}),
  };
}

const DECL=`
uniform mat4 uDamageWorldInverse;
uniform sampler3D tBattleField;
uniform sampler3D tBattleIndex;
uniform sampler2D tBattleCraters;
uniform vec3 uFieldMin;
uniform vec3 uFieldSize;
uniform vec4 uFireLights[8];
uniform vec2 uFireLightShape[8];
uniform float uFireOn;
uniform float uBattleTime;
uniform vec4 uStrafe[12];
uniform int uStrafeCount;
uniform sampler2D tBattleDeck;
uniform vec4 uDeckRect;
uniform float uWoodBelow;
float bHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float bNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(bHash(i),bHash(i+vec3(1,0,0)),f.x),mix(bHash(i+vec3(0,1,0)),bHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(bHash(i+vec3(0,0,1)),bHash(i+vec3(1,0,1)),f.x),mix(bHash(i+vec3(0,1,1)),bHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

// kind: plating (full), armour (no perforation or open holes), debris, interior / edge (cavities and torn edges).
function surface(kind){
  const marks=kind==='plating'||kind==='armour',holes=kind==='plating',cavity=kind==='interior'||kind==='edge';
  return `
{
vec3 bp=(uDamageWorldInverse*vec4(vShipWorld,1.0)).xyz;
vec3 bn=normalize(mat3(uDamageWorldInverse)*inverseTransformDirection(normal,viewMatrix));
vec3 buvw=(bp-uFieldMin)/uFieldSize;
vec4 bf=all(greaterThanEqual(buvw,vec3(0.0)))&&all(lessThanEqual(buvw,vec3(1.0)))?texture(tBattleField,buvw):vec4(0.0);
float px=max(length(fwidth(bp)),1e-4);
// irregular deposits and vertical run-off streaks
float nA=.6*bNoise(bp*.45)+.4*bNoise(bp*1.3+3.7);
float streak=bNoise(vec3(bp.x*1.6,bp.y*.18,bp.z*1.6)+7.3);
float soot=clamp(bf.r*(.6+.7*nA)*(.8+.4*streak),0.0,1.0);
float heat=bf.g,blister=clamp(bf.a*(.6+.6*bNoise(bp*.8+1.9)),0.0,1.0);
float core=0.0,rim=0.0,glow=0.0;
${marks?`
ivec3 bsz=textureSize(tBattleIndex,0);
ivec3 bi=clamp(ivec3(buvw*vec3(bsz)),ivec3(0),bsz-1);
vec4 ids=texelFetch(tBattleIndex,bi,0)*255.0;
for(int s=0;s<4;s++){
  int id=int(ids[s]+.5)-1;
  if(id<0)break;
  vec4 c0=texelFetch(tBattleCraters,ivec2(id,0),0),c1=texelFetch(tBattleCraters,ivec2(id,1),0),c2=texelFetch(tBattleCraters,ivec2(id,2),0);
  vec3 d=bp-c0.xyz;float h=dot(d,c1.xyz);vec3 q=d-c1.xyz*h;float r=length(q)/c0.w;
  float depthFade=1.0-smoothstep(c0.w*.35,c0.w*.75+.45,abs(h));
  if(r>c2.z||depthFade<=0.0)continue;
  vec3 ax=normalize(cross(c1.xyz,abs(c1.y)<.9?vec3(0,1,0):vec3(1,0,0))),ay=cross(c1.xyz,ax);
  vec2 dir=vec2(dot(q,ax),dot(q,ay))/max(length(q),1e-4);
  // blast soot thrown out in uneven rays; denser close to the point of burst
  float rays=.65*bNoise(vec3(dir*3.1,c1.w))+.35*bNoise(vec3(dir*7.3,c1.w+5.0));
  float facing=clamp(dot(bn,c1.xyz)*.5+.5,0.0,1.0);
  soot=max(soot,(1.0-smoothstep(.3,1.0,r/(.5+rays)))*mix(.5,.97,facing)*depthFade);
  float cr=c2.x*(.8+.45*bNoise(vec3(dir*4.0,c1.w+9.0))),e=px/c0.w;
  // in a deck the edge of the hole follows the planking (fore-and-aft, ~15 cm wide): each plank is
  // broken off at its own length, giving splintered ends instead of a round punch
  if(c1.y>.8)cr*=.65+.8*bHash(vec3(floor(bp.x*6.5),c1.w,3.0));
  ${holes?`core=max(core,(1.0-smoothstep(cr-e,cr+e,r))*smoothstep(.45,.7,facing)*depthFade*step(.001,c2.x));
  rim=max(rim,smoothstep(cr*.7,cr,r)*(1.0-smoothstep(cr,cr*1.8+.08,r))*depthFade*step(.001,c2.x));`:''}
  float gr=max(cr,.3);
  glow=max(glow,c2.y*(1.0-smoothstep(gr*.4,gr*1.6,r))*depthFade);
}`:''}
${holes?`
// splinter perforation: showers of ragged holes from bursts nearby, 2-8 cm with a few up to 20 cm;
// at most one hole per 0.45 m cell, area-preserving fade below a pixel
if(bf.b>.03){
  vec3 g=bp*2.2,cell=floor(g),f=fract(g)-.5;
  vec3 o=vec3(bHash(cell+3.1),bHash(cell+5.7),bHash(cell+9.3))-.5;
  // each hole anywhere in its cell (a half-cell jitter still showed the lattice)
  vec3 w=f-o*.85;w-=bn*dot(w,bn);
  // Splinters come in sprays from each burst: dense patches with clear plating between them, not an even
  // sprinkling (which on a 0.45 m lattice read as a regular raster of dots). At most ~1 hole in 6 cells.
  float shower=smoothstep(.55,.85,bNoise(bp*.35+11.0))*(.6+.4*bNoise(bp*1.4+23.0));
  float on=step(1.0-bf.b*shower*.16,bHash(cell+17.0));
  float hs=bHash(cell+13.0),rad=(.03+.06*hs*hs+step(.94,bHash(cell+21.0))*(.07+.08*hs))*2.2;
  float l=length(w)*(.75+.5*bNoise(w*18.0+cell)),e=px*2.2;
  float hole=on*(1.0-smoothstep(rad-e,rad+e,l))*min(1.0,rad*rad/(e*e));
  core=max(core,hole);
  soot=max(soot,on*(1.0-smoothstep(rad,rad*2.4+e,l))*.4);
}`:''}
${marks?`
// strafing: a fighter's six 12.7 mm guns leave a band of hits along its run, a metre or so apart; each a small
// dark puncture (or a lead smear on armour) in a ring of paint knocked off down to bare or primed steel
for(int k=0;k<12;k++){
  if(k>=uStrafeCount)break;
  vec4 run=uStrafe[k];vec2 a0=run.xy,ab=run.zw-run.xy,rel=bp.xz-a0;
  float len=length(ab),s=dot(rel,ab)/max(len,1e-3);
  if(s<0.0||s>len)continue;
  vec2 dirr=ab/max(len,1e-3);float lat=dot(rel,vec2(-dirr.y,dirr.x));
  if(abs(lat)>1.8)continue;
  float cell=floor(s/.7),hh=bHash(vec3(cell,float(k),5.0));
  float cs=(cell+.2+.6*hh)*.7,cl=(bHash(vec3(cell,float(k),9.0))-.5)*3.0;
  vec3 d3=vec3(dirr.x*(s-cs)-dirr.y*(lat-cl),0.0,dirr.y*(s-cs)+dirr.x*(lat-cl));
  // on a vertical face the burst is spread up the plating: one possible hit per 0.9 m of height
  float yc=floor(bp.y/.9),hy=bHash(vec3(cell,yc,float(k)+13.0));
  d3.y=bp.y-(yc+.2+.6*hy)*.9;
  float wall=1.0-abs(bn.y);
  d3-=bn*dot(d3,bn);
  float l=length(d3),e2=px*1.5,on=step(.35,hh)*mix(1.0,step(.55,hy),wall);
  float pit=on*(1.0-smoothstep(.012-e2,.02+e2,l))*min(1.0,.0004/(e2*e2+1e-6));
  float chip=on*(1.0-smoothstep(.03,.075+e2,l))*min(1.0,.004/(e2*e2+1e-6));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.31,.29),chip*.8);
  ${holes?'core=max(core,pit);':'soot=max(soot,pit*.9);'}
}`:''}
${cavity?`
// inside a compartment the sky is not seen: no wet sheen, no glossy reflection; a shell burst or a fire
// inside leaves every surface black with soot
roughnessFactor=1.0;
soot=max(soot,.55+.45*max(heat,bf.r));
// fire inside the compartment: mostly a dull red glow off burning stores and paint, hotter tongues moving
float flame=bNoise(bp*1.1+vec3(0.0,uBattleTime*1.3,0.0)),hot=pow(flame,3.0);
vec3 fireHue=mix(vec3(.55,.08,.015),vec3(1.0,.42,.09),hot);
// the walls are black with soot; only scattered hot spots glow, at most about as bright as the flames
// themselves (~1,500 cd/m²), the rest a dull red that daylight drowns
float spot=smoothstep(.55,.85,bNoise(bp*.7+vec3(0.0,uBattleTime*.4,0.0)))*hot;
totalEmissiveRadiance+=fireHue*heat*(.002+.07*spot)*${kind==='edge'?'.35':'1.0'}*uFireOn*uPreExposure;`:`
// burning debris and deck planking: glowing flakes on surfaces facing up, where the fires are
float up=smoothstep(.35,.85,bn.y);
float specks=smoothstep(.55,.72,bNoise(bp*1.9))*smoothstep(.4,.85,bNoise(bp*5.7+vec3(0.0,uBattleTime*.12,0.0)));
specks=mix(specks,.1,clamp(px*5.7-.5,0.0,1.0));
float flick=.7+.3*bNoise(vec3(bp.xz*.35,uBattleTime*1.7));
// glowing char is a black body near 1,000 K: some tens of cd/m², a dull red that daylight almost drowns;
// the burning heart of a hit glows somewhat brighter
float ember=(heat*heat*up*specks*.004+glow*.02*(.55+.45*bNoise(bp*3.0+uBattleTime*.9)))*flick*uFireOn;
totalEmissiveRadiance+=vec3(1.0,.3,.055)*ember*uPreExposure;`}
${holes?`
// The wooden weather deck: strakes ~14 cm wide run fore and aft, butts staggered every ~5 m. Round the hits
// the planking is blown out to the steel deck, charred where it burned, split and thrown up beyond.
// (weathered hinoki is nearly grey: the deck is told by height and by the wreck map, not by colour; gun
// houses have their own material and never come here)
float deckTop=smoothstep(.8,.93,bn.y)*step(bp.y,uWoodBelow);
if(deckTop>.01){
  vec4 dk=texture(tBattleDeck,(bp.xz-uDeckRect.xy)/uDeckRect.zw);
  float sx=bp.x/.14,strake=floor(sx),fx=fract(sx);
  float seg=floor((bp.z+bHash(vec3(strake,7.0,1.0))*5.0)/5.0);
  float h1=bHash(vec3(strake,seg,3.0)),h2=bHash(vec3(strake,seg,5.0)),h3=bHash(vec3(strake,seg,9.0));
  // a plank torn out ends in splinters, not a square cut: its broken end wanders along the strake
  float rag=bNoise(vec3(bp.x*9.0,bp.z*1.7,4.0))-.5,lod=smoothstep(.04,.12,px);
  float gone=deckTop*mix(step(h1+rag*.35,dk.r*1.1-.06),clamp(dk.r*1.1-.06,0.0,1.0),lod);
  float charred=deckTop*mix(smoothstep(h2-.08,h2+.08,dk.g*1.05-.05+rag*.2),clamp(dk.g,0.0,1.0),lod);
  float raw=deckTop*mix(step(bNoise(vec3(bp.x*7.0,bp.z*.9,11.0))+h3*.3,dk.b*1.15),dk.b*.45,lod);
  float gouge=deckTop*dk.a*smoothstep(.62,.8,bNoise(vec3(bp.x*30.0,bp.z*.6,13.0)))*step(.5,h3)*(1.0-lod);
  // freshly split teak or hinoki is pale; deep splinter furrows are dark
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.36,.21)*(.7+.5*h3),raw*.8);
  diffuseColor.rgb*=1.0-gouge*.6;
  // char is black, with grey ash lying in its cracks
  float ash=smoothstep(.55,.75,bNoise(vec3(bp.x*14.0,bp.z*2.5,17.0)));
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.022,.019,.016),vec3(.09,.087,.083),ash*.6),charred);
  // bare deck plate under blown-out planks: bitumen and rust, a line of shadow along the planks still standing
  vec3 steelDeck=mix(vec3(.05,.042,.036),vec3(.09,.05,.03),bNoise(bp*2.3))*(.75+.5*bNoise(bp*7.0));
  diffuseColor.rgb=mix(diffuseColor.rgb,steelDeck*mix(1.0-.55*(1.0-smoothstep(0.0,.12,min(fx,1.0-fx))),1.0,lod),gone);
  roughnessFactor=mix(roughnessFactor,.97,max(charred,gone*.7));
  metalnessFactor=mix(metalnessFactor,.35,gone);
}`:''}
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.5,.36),blister*.85);
float sootMix=smoothstep(.08,.7,soot);
diffuseColor.rgb*=mix(vec3(1.0),vec3(.05,.046,.042),sootMix);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.068,.06),rim*.75);
diffuseColor.rgb*=1.0-core*.97;
roughnessFactor=mix(mix(roughnessFactor,.96,max(sootMix,core)),.55,rim*.6);
metalnessFactor=mix(metalnessFactor*(1.0-sootMix),.55,rim*.5)*(1.0-core);
}`;
}

// Fires light what is around them: eight analytic sources chosen per frame in battle-fire.js. Each is an
// extended source the size of the fire (x: its radius², so a wall next to it is never lit beyond what the
// flame itself could give), with a smooth cut-off at its range (y: range²). No shadows: the wrap is kept small.
const FIRE_LIGHT=`
{
vec3 bnW=inverseTransformDirection(normal,viewMatrix);
for(int i=0;i<8;i++){
  vec4 L=uFireLights[i];if(L.w<=0.0)continue;
  vec3 v=L.xyz-vShipWorld;float d2=dot(v,v);
  float win=max(0.0,1.0-d2/uFireLightShape[i].y);win*=win;
  float ndl=max(dot(bnW,v*inversesqrt(d2+1e-4))*.92+.08,0.0);
  reflectedLight.directDiffuse+=BRDF_Lambert(material.diffuseColor)*vec3(1.0,.47,.17)*L.w*win*ndl/(d2+uFireLightShape[i].x);
}
}`;

export function patchBattleSurface(material,ship,patch,kind='plating'){
  patch(material,ship.shared);
  const base=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material);
  material.onBeforeCompile=sh=>{
    base(sh);Object.assign(sh.uniforms,ship.battleUniforms);sh.uniforms.uBattleTime=ship.shared.uTime;
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+DECL)
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+surface(kind))
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+FIRE_LIGHT);
  };
  // Interiors behind a hole see only part of the sky; how much is in their vertex shade (damage-geometry.js).
  if(kind==='interior'||kind==='edge')material.envMapIntensity=kind==='interior'?.3:.35;
  material.customProgramCacheKey=()=>key()+'|battle-surface-v9-'+kind;material.needsUpdate=true;
}
