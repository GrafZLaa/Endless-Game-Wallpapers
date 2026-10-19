// Local GPU/CPU comparison at a fixed view; no diagnostic mutations are saved.
const {chromium,python}=require('./browser-runtime.cjs');
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const out=process.argv[2]??'validation/taiho-profile';fs.mkdirSync(out,{recursive:true});
let server;process.on('exit',()=>server?.kill());
(async()=>{
 if(!await fetch('http://127.0.0.1:8645/').then(r=>r.ok).catch(()=>false)){
  server=spawn(python,['-m','http.server','8645','--bind','127.0.0.1'],{cwd:process.cwd(),stdio:'ignore',windowsHide:true});
  for(let i=0;i<30;i++){if(await fetch('http://127.0.0.1:8645/').then(r=>r.ok).catch(()=>false))break;await new Promise(r=>setTimeout(r,100));}
 }
 const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist']});
 const width=+(process.argv[3]??1280);
 const p=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto('http://127.0.0.1:8645/?mode=game&scenario=taihoLast&camera=finalOverview');
 await p.waitForFunction(()=>window.app?.last&&window.loadMarks?.some(m=>m[0]==='ready'),null,{timeout:240000});
 const info=await p.evaluate(async()=>{
  app.paused=true;app.settings.cameraMotion=0;app.settings.parallax=false;app.settings.camera='finalOverview';app.settings.applyAll();
  document.querySelector('#loader').style.display='none';for(const id of ['panel','hud','caption'])document.getElementById(id)?.classList.add('hidden');
  window.run=async n=>{for(let i=0;i<n;i++){await new Promise(requestAnimationFrame);app.step(1/60)}};await run(90);
  const gl=app.renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');window._timer=ext;window._gl=gl;
  const e=gl.getExtension('WEBGL_debug_renderer_info');
  window.measure=async label=>{
   await run(20);const cpu=[],wall=[],gpu=[],pending=[];let last;
   for(let i=0;i<100;i++){
    await new Promise(requestAnimationFrame);const now=performance.now();if(last)wall.push(now-last);last=now;
    for(let j=pending.length-1;j>=0;j--){const q=pending[j];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){if(!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);pending.splice(j,1)}}
    const q=ext&&pending.length<8?gl.createQuery():null;if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
    const start=performance.now();app.step(1/60);cpu.push(performance.now()-start);if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}
   }
   pending.forEach(q=>gl.deleteQuery(q));
   const stats=a=>{if(!a.length)return null;const s=[...a].sort((a,b)=>a-b);return {median:s[Math.floor(s.length*.5)],p95:s[Math.floor(s.length*.95)],mean:a.reduce((a,b)=>a+b,0)/a.length}};
   return {label,cpuMs:stats(cpu),frameMs:stats(wall),gpuMs:stats(gpu),particles:app.effects.battle.smoke.list.length,ships:app.fleet.length,geometry:app.renderer.info.memory.geometries};
  };
  return {gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null,timers:!!ext,quality:app.settings.quality,size:app.size,fireSites:app.ship.battleFireSites.length};
 });
 const runs=[];
 for(const [label,code] of [['all',''],['original-view-optimized','window._external=app.ship.definition.externalViews;app.ship.definition.externalViews=null'],['battle-hidden','app.effects.battle.group.visible=false'],['all-effects-hidden','app.effects.group.visible=false']]){
  if(code)await p.evaluate(code);const r=await p.evaluate(label=>measure(label),label);runs.push(r);console.log(JSON.stringify(r));await p.screenshot({path:path.join(out,label+'.jpg'),quality:85});
 }
 await p.evaluate(()=>{app.effects.group.visible=true;app.effects.battle.group.visible=true;app.ship.definition.externalViews=window._external});
 const views=[];
 for(const camera of ['bridge','captainBridge','forecastle']){
  const r=await p.evaluate(async camera=>{
   app.settings.camera=camera;const t=performance.now();app.settings.applyAll();await run(25);
   const T=await import('three'),s=app.ship,eye=app.camera.position.clone(),local=s.model.worldToLocal(eye.clone()),meshes=[];
   s.model.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&o.visible)meshes.push(o)});
   const ray=new T.Raycaster(eye,new T.Vector3(0,-1,0).transformDirection(s.root.matrixWorld),0,20),hits=ray.intersectObjects(meshes,false);
   const floor=hits.find(h=>h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(new T.Vector3(0,1,0).transformDirection(s.root.matrixWorld))>.8);
   return {camera,settleMs:performance.now()-t,eye:local.toArray(),floorDistance:floor?.distance??null,settled:[...(s.settledViews??new Map())]};
  },camera);views.push(r);console.log(JSON.stringify(r));await p.screenshot({path:path.join(out,camera+'.jpg'),quality:85});
  await p.evaluate(async()=>{app.rig.deckLook.targetYaw=Math.PI;await run(30)});await p.screenshot({path:path.join(out,camera+'-back.jpg'),quality:85});
 }
 const liveFps=await p.evaluate(async()=>{app.settings.camera='finalOverview';app.settings.applyAll();app.paused=false;await new Promise(r=>setTimeout(r,2200));app.paused=true;return {fps:app.measuredFps,frameMs:app.measuredFrameMs}});
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({info,runs,views,liveFps,errors},null,2));console.log('liveFps',JSON.stringify(liveFps));console.log('errors',JSON.stringify(errors));await browser.close();if(errors.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
