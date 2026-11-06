// Orthographic comparison in actual model metres; no independently normalized images.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VESSELS, FOCUS_VESSELS } from './vessels.js';
const COLORS=['#da7944','#397baf','#588b46','#9565ad','#ac8e29','#bd567b'];
const VIEWS={side:'Правый борт',port:'Левый борт',top:'Сверху',front:'С носа',rear:'С кормы'};
function node(tag,parent,text){const e=document.createElement(tag);if(text)e.textContent=text;parent.append(e);return e;}
export class DrawingCompare {
  constructor(root,id,state={}) {
    this.root=root;this.state=state;this.items=[];this.view=state.view??'side';this.scale=2;this.center=new THREE.Vector2();this.guides=[];
    const bar=node('div',root);bar.className='compare-bar';
    this.select=node('select',bar);this.select.setAttribute('aria-label','Корабль для сравнения');
    for(const key of FOCUS_VESSELS){const o=node('option',this.select,VESSELS[key].name);o.value=key;}
    this.select.value=id;
    const button=(label,fn)=>{const b=node('button',bar,label);b.type='button';b.className='p-btn';b.onclick=fn;return b;};
    this.addButton=button('＋ Добавить',()=>this.add(this.select.value));
    this.views=node('select',bar);this.views.setAttribute('aria-label','Проекция');
    for(const [key,label] of Object.entries(VIEWS)){const o=node('option',this.views,label);o.value=key;}this.views.value=this.view;
    this.views.onchange=()=>{this.view=this.views.value;this.state.view=this.view;this.arrange(false);};
    button('Рядом',()=>this.arrange(false));button('Наложить',()=>this.arrange(true));button('Вписать',()=>this.fit());
    this.edge=node('select',bar);this.edge.setAttribute('aria-label','Привязка');
    for(const [v,t] of [['hull','По корпусу'],['all','По габариту модели']]){const o=node('option',this.edge,t);o.value=v;}
    this.edge.onchange=()=>{this.rows();this.draw();};
    const fl=node('label',bar);this.flags=node('input',fl);this.flags.type='checkbox';this.flags.checked=state.flags??false;fl.append(' Флаги');this.flags.onchange=()=>{for(const i of this.items){i.model.traverse(o=>{if(/flag/i.test(o.name))o.visible=this.flags.checked;});i.model.updateMatrixWorld(true);i.all.makeEmpty();i.model.traverse(o=>{if(o.isMesh&&o.visible)i.all.expandByObject(o);});i.all.applyMatrix4(i.holder.matrixWorld.clone().invert());}this.rows();this.save();this.draw();};
    const label=node('label',bar);this.snap=node('input',label);this.snap.type='checkbox';this.snap.checked=true;label.append(' Привязка');
    this.stage=node('div',root);this.stage.className='compare-stage';
    this.canvas=node('canvas',this.stage);this.canvas.setAttribute('aria-label','Сравнение кораблей в метрах');
    this.overlay=node('canvas',this.stage);this.overlay.className='compare-overlay';
    this.list=node('div',root);this.list.className='compare-list';
    this.status=node('p',root,'Загрузка модели…');this.status.className='p-hint';
    node('p',root,'Перетаскивайте корабли. Колесо — масштаб, пустое поле — перемещение листа. Направляющие совмещают края, середины и КВЛ. Размеры измерены по модели; экипаж скрыт, флаги включаются отдельно. «По корпусу» исключает выступающие орудия и надстройки.').className='p-hint';
    this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true});this.renderer.setClearColor(0xf3efe4,1);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.scene=new THREE.Scene();this.scene.add(new THREE.HemisphereLight(0xffffff,0x817868,2));const sun=new THREE.DirectionalLight(0xffffff,1.8);sun.position.set(.3,1,2);this.scene.add(sun);
    this.camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,10000);this.camera.position.z=4000;
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(this.stage);
    this.canvas.addEventListener('wheel',e=>{e.preventDefault();const before=this.point(e);this.scale=Math.max(.35,Math.min(35,this.scale*Math.exp(-e.deltaY*.001)));const after=this.point(e);this.center.add(before.sub(after));this.draw();},{passive:false});
    this.canvas.onpointerdown=e=>{const p=this.point(e);const hit=i=>{const b=this.bounds(i,'all');return p.x>=b.min.x&&p.x<=b.max.x&&p.y>=b.min.y&&p.y<=b.max.y;};this.active=this.selected&&hit(this.selected)?this.selected:[...this.items].reverse().find(hit);if(this.active){this.selected=this.active;this.rows();}this.drag={p,x:this.active?.group.position.x,y:this.active?.group.position.y,c:this.center.clone()};this.canvas.setPointerCapture(e.pointerId);};
    this.canvas.onpointermove=e=>{if(!this.drag)return;const p=this.point(e),d=p.clone().sub(this.drag.p);this.guides=[];
      if(this.active){this.active.group.position.x=this.drag.x+d.x;this.active.group.position.y=this.drag.y+d.y;if(this.snap.checked&&!e.altKey)this.align(this.active);}
      else{this.center.copy(this.drag.c).sub(d);this.drag.p=this.point(e);this.drag.c.copy(this.center);}this.draw();};
    const end=()=>{this.drag=null;this.guides=[];this.save();this.draw();};this.canvas.onpointerup=end;this.canvas.onpointercancel=end;
    this.resize();this.ready=this.restore(id);
  }
  async restore(id){for(const s of this.state.items?.length?this.state.items:[{id}]){const item=await this.add(s.id,false);if(item){if(s.x!==undefined)item.group.position.set(s.x,s.y,0);this.opacity(item,s.opacity??1);}}if(!this.disposed){this.rows();this.fit();}}
  async add(id,layout=true){
    if(this.disposed||this.pending)return;
    if(this.items.length>=6){this.status.textContent='На листе можно сравнивать до шести кораблей. Уберите один, чтобы добавить другой.';return;}this.status.textContent='Загрузка: '+VESSELS[id].name;
    const d=VESSELS[id],base=d.base??'assets/';let model;this.pending=true;this.addButton.disabled=true;
    try{
      const [gltf,mats]=await Promise.all([new GLTFLoader().loadAsync(base+(d.model??'bismarck.glb')),fetch(base+'materials.json').then(r=>{if(!r.ok)throw Error('materials');return r.json();})]);model=gltf.scene;
      const textures=new Map(),made=new Map(),loader=new THREE.TextureLoader();
      const tex=file=>{if(!textures.has(file))textures.set(file,loader.loadAsync(base+'tex/'+file).then(t=>{t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t;}));return textures.get(file);};
      model.traverse(o=>{if(/flag/i.test(o.name))o.visible=this.flags.checked;if(/^crew|fallen/i.test(o.name))o.visible=false;if(!o.isMesh)return;const n=o.material?.name,desc=mats[n]??{};if(!made.has(n)){const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,side:THREE.DoubleSide});made.set(n,m);if(desc.map)tex(desc.map).then(t=>{m.map=t;m.needsUpdate=true;});if(desc.alpha)tex(desc.alpha).then(t=>{t.colorSpace=THREE.NoColorSpace;m.alphaMap=t;m.alphaTest=.5;m.needsUpdate=true;});}o.material=made.get(n);});
      await Promise.all(textures.values());
      if(this.disposed){this.release(model);return;}
      model.scale.multiplyScalar(d.scale??1);model.updateMatrixWorld(true);
      const all=new THREE.Box3(),hull=new THREE.Box3();model.traverse(o=>{if(!o.isMesh||!o.visible)return;all.expandByObject(o);if(/(?:^|[_#])(?:hull|body)(?:[_#]|$)/i.test(o.name)&&!/turret|boat|aircraft/i.test(o.name))hull.expandByObject(o);});
      const hasHull=!hull.isEmpty();if(!hasHull)hull.copy(all);
      const holder=new THREE.Group(),group=new THREE.Group();holder.add(model);group.add(holder);this.scene.add(group);
      const item={id,model,group,holder,all,hull,hasHull,color:COLORS[this.items.length%COLORS.length],opacity:1};this.items.push(item);this.orient(item);this.rows();if(layout)this.arrange(false);this.status.textContent='Масштаб общий для всех кораблей. Alt при перетаскивании — без привязки.';this.save();this.draw();return item;
    }catch(e){if(model)this.release(model);if(!this.disposed)this.status.textContent='Не удалось загрузить '+d.name+': '+e.message;}finally{this.pending=false;this.addButton.disabled=false;}
  }
  orient(i){const m=new THREE.Matrix4();if(this.view==='side')m.set(0,0,1,0,0,1,0,0,-1,0,0,0,0,0,0,1);else if(this.view==='port')m.set(0,0,-1,0,0,1,0,0,1,0,0,0,0,0,0,1);else if(this.view==='top')m.set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1);else if(this.view==='rear')m.makeRotationY(Math.PI);i.holder.matrixAutoUpdate=false;i.holder.matrix.copy(m);}
  bounds(i,kind=this.edge.value){return (kind==='hull'?i.hull:i.all).clone().applyMatrix4(i.holder.matrix).translate(i.group.position);}
  arrange(overlap){this.guides=[];let y=0;for(const i of this.items){this.orient(i);i.group.position.set(0,0,0);const b=this.bounds(i,'all');i.group.position.y=overlap?0:y-b.max.y;y-=b.max.y-b.min.y+18;}this.rows();this.fit();this.save();}
  fit(){const b=new THREE.Box3();for(const i of this.items)b.union(this.bounds(i,'all'));if(b.isEmpty())return;this.center.set((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2);this.scale=Math.max(.35,Math.min((this.w-70)/(b.max.x-b.min.x||1),(this.h-65)/(b.max.y-b.min.y||1)));this.draw();}
  resize(){this.w=Math.max(200,this.stage.clientWidth);this.h=this.stage.clientHeight;this.renderer.setSize(this.w,this.h,false);this.overlay.width=this.w;this.overlay.height=this.h;this.draw();}
  point(e){const b=this.canvas.getBoundingClientRect();return new THREE.Vector2((e.clientX-b.left-this.w/2)/this.scale+this.center.x,-(e.clientY-b.top-this.h/2)/this.scale+this.center.y);}
  align(i){const b=this.bounds(i),others=this.items.filter(j=>j!==i);for(const axis of ['x','y']){const a=[b.min[axis],(b.min[axis]+b.max[axis])/2,b.max[axis]];if(axis==='y'&&this.view!=='top')a.push(i.group.position.y);let best=8/this.scale,delta=0,guide=null;for(const j of others){const c=this.bounds(j),targets=[c.min[axis],(c.min[axis]+c.max[axis])/2,c.max[axis]];if(axis==='y'&&this.view!=='top')targets.push(j.group.position.y);for(const s of a)for(const t of targets)if(Math.abs(t-s)<best){best=Math.abs(t-s);delta=t-s;guide=t;}}i.group.position[axis]+=delta;if(guide!==null)this.guides.push({axis,value:guide});}}
  rows(){this.list.replaceChildren();for(const i of this.items){const row=node('div',this.list);row.style.borderLeft='3px solid '+i.color;row.classList.toggle('selected',i===this.selected);node('span',row,VESSELS[i.id].name);const hull=this.edge.value==='hull'&&i.hasHull,size=(hull?i.hull:i.all).getSize(new THREE.Vector3());node('span',row,`${hull?'Корпус':'Габарит'} ${size.z.toFixed(1)} × ${size.x.toFixed(1)} м · верх над КВЛ ${i.all.max.y.toFixed(1)} м`);const label=node('label',row,'Непрозрачность ');const range=node('input',label);range.type='range';range.min='.15';range.max='1';range.step='.05';range.value=i.opacity;range.setAttribute('aria-label','Непрозрачность '+VESSELS[i.id].name);range.oninput=()=>{this.opacity(i,+range.value);this.save();this.draw();};const select=node('button',row,'Переместить');select.type='button';select.setAttribute('aria-pressed',String(i===this.selected));select.onclick=()=>{this.selected=i;this.rows();this.draw();};const remove=node('button',row,'×');remove.type='button';remove.title='Убрать '+VESSELS[i.id].name;remove.onclick=()=>{this.scene.remove(i.group);this.release(i.group);this.items.splice(this.items.indexOf(i),1);if(this.selected===i)this.selected=null;this.rows();this.save();this.draw();};}}
  opacity(i,value){i.opacity=value;i.holder.traverse(o=>{if(o.isMesh){o.material.transparent=value<1;o.material.opacity=value;o.material.depthWrite=value===1;}});}
  draw(){if(this.disposed||!this.renderer||!this.w)return;const w=this.w/this.scale/2,h=this.h/this.scale/2;Object.assign(this.camera,{left:this.center.x-w,right:this.center.x+w,top:this.center.y+h,bottom:this.center.y-h});this.camera.updateProjectionMatrix();this.renderer.render(this.scene,this.camera);const g=this.overlay.getContext('2d');g.clearRect(0,0,this.w,this.h);const x=v=>(v-this.center.x)*this.scale+this.w/2,y=v=>this.h/2-(v-this.center.y)*this.scale;g.font='12px Segoe UI';for(const i of this.items){const b=this.bounds(i);g.lineWidth=i===this.selected?2:1;g.strokeStyle=i.color;g.fillStyle=i.color;g.setLineDash([4,4]);g.strokeRect(x(b.min.x),y(b.max.y),(b.max.x-b.min.x)*this.scale,(b.max.y-b.min.y)*this.scale);if(this.view!=='top'){g.beginPath();g.moveTo(x(b.min.x),y(i.group.position.y));g.lineTo(x(b.max.x),y(i.group.position.y));g.stroke();}g.setLineDash([]);g.fillText(VESSELS[i.id].name,x(b.min.x)+3,y(b.max.y)-5);}g.strokeStyle='#d13b75';g.lineWidth=1.5;for(const a of this.guides){g.beginPath();if(a.axis==='x'){g.moveTo(x(a.value),0);g.lineTo(x(a.value),this.h);}else{g.moveTo(0,y(a.value));g.lineTo(this.w,y(a.value));}g.stroke();}g.fillStyle='#243b48';g.strokeStyle='#243b48';const length=this.scale>8?10:50;g.setLineDash([]);g.beginPath();g.moveTo(20,this.h-20);g.lineTo(20+length*this.scale,this.h-20);g.stroke();g.fillText(length+' м',20,this.h-27);}
  save(){this.state.items=this.items.map(i=>({id:i.id,x:i.group.position.x,y:i.group.position.y,opacity:i.opacity}));this.state.flags=this.flags.checked;this.state.view=this.view;}
  release(root){const mats=new Set(),tex=new Set();root.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});for(const m of mats){for(const t of Object.values(m))if(t?.isTexture)tex.add(t);m.dispose();}for(const t of tex)t.dispose();}
  dispose(){this.disposed=true;this.ro.disconnect();for(const i of this.items)this.release(i.group);this.renderer.dispose();this.renderer.forceContextLoss();}
}
