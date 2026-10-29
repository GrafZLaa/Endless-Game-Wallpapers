// Split triangles at an actual fracture plane; centroid-only removal leaves metre-long spikes.
import * as T from 'three';
import { compactIndexed } from './geometry-compact.js';

// (removePositive: which side of the plane is taken out: above for y cuts, aft of it for z cuts unless told)
export function splitWreckPlane(ship, axis, level, region, skip, keep, removePositive = axis === 'y') {
  const model=ship.model;model.updateMatrixWorld(true);
  const inv=model.matrixWorld.clone().invert(), meshes=[], parts=[];
  model.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||skip(o))return;for(let a=o;a;a=a.parent)if(!a.visible)return;meshes.push(o);});
  for(const mesh of meshes){
    const g=mesh.geometry,p=g.attributes.position,W=inv.clone().multiply(mesh.matrixWorld);
    // (a mesh wholly on the side that stays is left as it is)
    const bb=(g.boundingBox??(g.computeBoundingBox(),g.boundingBox)).clone().applyMatrix4(W);
    if(removePositive?bb.max[axis]<=level:bb.min[axis]>=level)continue;
    const inside=[],outside=[],extra=[],dist=new Float64Array(p.count).fill(NaN),v=new T.Vector3(),c=new T.Vector3(),e=W.elements;
    const row=axis==='x'?0:axis==='y'?1:2;
    const distance=i=>{let d=dist[i];if(d!==d){d=dist[i]=e[row]*p.getX(i)+e[row+4]*p.getY(i)+e[row+8]*p.getZ(i)+e[row+12]-level;}return d;};
    const cross=(a,b,da,db)=>{const index=p.count+extra.length;extra.push([a,b,da/(da-db)]);return index;};
    const clip=(ids,positive)=>{
      const polygon=[];
      for(let k=0;k<3;k++){
        const a=ids[k],b=ids[(k+1)%3],da=distance(a),db=distance(b),aIn=positive?da>=0:da<=0,bIn=positive?db>=0:db<=0;
        if(aIn)polygon.push(a);if(aIn!==bIn)polygon.push(cross(a,b,da,db));
      }
      return polygon;
    };
    const emit=(dst,poly)=>{for(let j=1;j<poly.length-1;j++)dst.push(poly[0],poly[j],poly[j+1]);};
    const count=g.index?.count??p.count;
    for(let i=0;i<count;i+=3){
      const i0=g.index?g.index.getX(i):i,i1=g.index?g.index.getX(i+1):i+1,i2=g.index?g.index.getX(i+2):i+2;
      // Positive half is removed for y cuts (upper structures), negative half for the stern.
      const d0=distance(i0),d1=distance(i1),d2=distance(i2);
      if(removePositive?d0<=0&&d1<=0&&d2<=0:d0>=0&&d1>=0&&d2>=0){inside.push(i0,i1,i2);continue;}
      const ids=[i0,i1,i2];
      c.set(0,0,0);for(const id of ids)c.add(v.fromBufferAttribute(p,id).applyMatrix4(W));c.multiplyScalar(1/3);
      if(!region(c)){inside.push(i0,i1,i2);continue;}
      const ds=[d0,d1,d2];
      if(ds.every(d=>removePositive?d>=0:d<=0)){outside.push(...ids);continue;}
      if(axis==='z'&&keep.fractureEdges!==false){
        const edge=[];
        for(let j=0;j<3;j++)if(ds[j]*ds[(j+1)%3]<0){
          const a=new T.Vector3().fromBufferAttribute(p,ids[j]).applyMatrix4(W),b=new T.Vector3().fromBufferAttribute(p,ids[(j+1)%3]).applyMatrix4(W);
          edge.push(a.lerp(b,ds[j]/(ds[j]-ds[(j+1)%3])).toArray());
        }
        if(edge.length===2)(keep.fractureEdges??=[]).push(edge);
      }
      emit(inside,clip(ids,!removePositive));emit(outside,clip(ids,removePositive));
    }
    if(!outside.length)continue;
    const expanded=new T.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes)){
      const n=a.itemSize,values=new Float32Array((p.count+extra.length)*n);
      if(!a.isInterleavedBufferAttribute&&a.array instanceof Float32Array)values.set(a.array.subarray(0,p.count*n));
      else for(let i=0;i<p.count;i++)for(let k=0;k<n;k++)values[i*n+k]=a.getComponent(i,k);
      extra.forEach(([i,j,t],v)=>{for(let k=0;k<n;k++)values[(p.count+v)*n+k]=T.MathUtils.lerp(a.getComponent(i,k),a.getComponent(j,k),t);});
      expanded.setAttribute(name,new T.BufferAttribute(values,n));
    }
    mesh.geometry=compactIndexed(expanded,inside);
    const part=new T.Mesh(compactIndexed(expanded,outside),mesh.material);
    part.name='wreck-piece:'+mesh.name;part.matrixAutoUpdate=false;part.matrix.copy(W);part.castShadow=part.receiveShadow=true;parts.push(part);
    expanded.dispose();if(keep.geometry.get(mesh)!==g)g.dispose();
  }
  return parts;
}

// The same split for loose parts (meshes whose matrix is in the model's coordinates): [below, above] the plane.
// A part wholly on one side goes there as it is; one across the plane is cut in two, its own geometry disposed.
export function splitParts(parts, axis, level) {
  const below = [], above = [], row = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  for (const part of parts) {
    const g = part.geometry, p = g.attributes.position, W = part.matrix, e = W.elements;
    const bb = (g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox)).clone().applyMatrix4(W);
    if (bb.max[axis] <= level) { below.push(part); continue; }
    if (bb.min[axis] >= level) { above.push(part); continue; }
    const dist = new Float64Array(p.count).fill(NaN), extra = [], lo = [], hi = [];
    const distance = (i) => { let d = dist[i]; if (d !== d) d = dist[i] = e[row] * p.getX(i) + e[row + 4] * p.getY(i) + e[row + 8] * p.getZ(i) + e[row + 12] - level; return d; };
    const cross = (a, b, da, db) => { const index = p.count + extra.length; extra.push([a, b, da / (da - db)]); return index; };
    const clip = (ids, positive) => {
      const polygon = [];
      for (let k = 0; k < 3; k++) {
        const a = ids[k], b = ids[(k + 1) % 3], da = distance(a), db = distance(b), aIn = positive ? da >= 0 : da <= 0, bIn = positive ? db >= 0 : db <= 0;
        if (aIn) polygon.push(a); if (aIn !== bIn) polygon.push(cross(a, b, da, db));
      }
      return polygon;
    };
    const emit = (dst, poly) => { for (let j = 1; j < poly.length - 1; j++) dst.push(poly[0], poly[j], poly[j + 1]); };
    const count = g.index?.count ?? p.count;
    for (let i = 0; i < count; i += 3) {
      const ids = [0, 1, 2].map((j) => g.index ? g.index.getX(i + j) : i + j), ds = ids.map(distance);
      if (ds.every((d) => d <= 0)) { lo.push(...ids); continue; }
      if (ds.every((d) => d >= 0)) { hi.push(...ids); continue; }
      emit(lo, clip(ids, false)); emit(hi, clip(ids, true));
    }
    const expanded = new T.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const n = a.itemSize, values = new Float32Array((p.count + extra.length) * n);
      for (let i = 0; i < p.count; i++) for (let k = 0; k < n; k++) values[i * n + k] = a.getComponent(i, k);
      extra.forEach(([i, j, t], v) => { for (let k = 0; k < n; k++) values[(p.count + v) * n + k] = T.MathUtils.lerp(a.getComponent(i, k), a.getComponent(j, k), t); });
      expanded.setAttribute(name, new T.BufferAttribute(values, n));
    }
    for (const [list, dst] of [[lo, below], [hi, above]]) {
      if (!list.length) continue;
      const m = new T.Mesh(compactIndexed(expanded, list), part.material);
      m.name = part.name; m.matrixAutoUpdate = false; m.matrix.copy(W); m.castShadow = m.receiveShadow = true; dst.push(m);
    }
    expanded.dispose(); g.dispose();
  }
  return [below, above];
}

// A rectangle cut out of a deck by four planes (a lift's platform: in the game models its plate is one mesh with
// the deck round it, no part of its own). Only triangles about the deck's height (box.min.y..box.max.y, by their
// middles) are cut. The pieces inside the box are returned loose, in the model's coordinates; what the cuts took
// off round them is put back on the model as it was.
export function cutOut(ship, box, skip, keep) {
  const deck = (c) => c.y > box.min.y && c.y < box.max.y;
  const taken = splitWreckPlane(ship, 'z', box.max.z, deck, skip, keep, false);
  const [aft, along] = splitParts(taken, 'z', box.min.z);
  const [starboard, rest] = splitParts(along, 'x', box.min.x);
  const [inside, port] = splitParts(rest, 'x', box.max.x);
  for (const m of [...aft, ...starboard, ...port]) { m.name = m.name.replace(/^wreck-piece:/, 'cut-rest:'); ship.model.add(m); }
  return inside;
}
