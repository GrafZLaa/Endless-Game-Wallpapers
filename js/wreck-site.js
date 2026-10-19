import * as T from 'three';

// A cropped survey site, in metres. Never scale historical distances to fit it.
export const SITE_HALF = 1000;

export function buildSiteEdge(abyss, group) {
  const o = abyss.origin, r = SITE_HALF, rim = [], sides = [], lines = [];
  for (let side = 0; side < 4; side++) for (let i = 0; i < 160; i++) {
    const t = -r + i * 2 * r / 160;
    const [x,z] = side === 0 ? [t,-r] : side === 1 ? [r,t] : side === 2 ? [-t,r] : [-r,-t];
    rim.push(new T.Vector3(o.x+x,abyss.height(o.x+x,o.z+z),o.z+z));
  }
  const bottom = Math.min(...rim.map(p=>p.y)) - 30;
  for (let i=0;i<rim.length;i++) {
    const a=rim[i], b=rim[(i+1)%rim.length], c=new T.Vector3(b.x,bottom,b.z), d=new T.Vector3(a.x,bottom,a.z);
    sides.push(...a.toArray(),...b.toArray(),...d.toArray(),...b.toArray(),...c.toArray(),...d.toArray());
    lines.push(...a.toArray(),...b.toArray());
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(sides,3));geo.computeVertexNormals();
  const wall=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x48423a,roughness:1,side:T.DoubleSide}));
  wall.name='site-sediment-section';group.add(wall);
  const base=new T.Mesh(new T.PlaneGeometry(2*r,2*r),new T.MeshStandardMaterial({color:0x38332e,roughness:1,side:T.DoubleSide}));
  base.rotation.x=-Math.PI/2;base.position.set(o.x,bottom,o.z);group.add(base);
  // Fine survey boundary, not an opaque glass tank: it never covers the wreck.
  const corners=[[-r,-r],[r,-r],[r,r],[-r,r]];
  for(let i=0;i<4;i++){
    const [x,z]=corners[i],[nx,nz]=corners[(i+1)%4];
    lines.push(o.x+x,0,o.z+z,o.x+nx,0,o.z+nz);
    lines.push(o.x+x,0,o.z+z,o.x+x,abyss.height(o.x+x,o.z+z),o.z+z);
  }
  const frame=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x708d99,transparent:true,opacity:.3,depthWrite:false}));
  frame.geometry.setAttribute('position',new T.Float32BufferAttribute(lines,3));frame.name='site-boundary';group.add(frame);
  abyss.siteBottom=bottom;
}
