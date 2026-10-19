// node shots.cjs <scenario> <views.json> <outdir>
// views: [{name, cam} | {name, orbit:[[x,y,z],dist,pitch,yaw]} | {name, from:'ship:1'} | {name, map:true, fit?:true} | {name, eval:'js'}]
const { chromium,python } = require('./browser-runtime.cjs');
const fs = require('node:fs'), path = require('node:path');
const {spawn}=require('node:child_process');
let localServer;
process.on('exit',()=>localServer?.kill());
(async () => {
  const [scenario, viewsFile, outdir] = process.argv.slice(2);
  const views = JSON.parse(fs.readFileSync(viewsFile, 'utf8'));
  fs.mkdirSync(outdir, { recursive: true });
  // Keep the server in this verification process: desktop turn interruptions can
  // stop a detached helper between runs. Reuse an existing server when available.
  const serving=()=>fetch('http://127.0.0.1:8645/').then(r=>r.ok).catch(()=>false);
  if(!await serving()){
    localServer=spawn(python,
      ['-m','http.server','8645','--bind','127.0.0.1'],{cwd:process.cwd(),windowsHide:true,stdio:'ignore'});
    for(let i=0;i<20&&!await serving();i++)await new Promise(r=>setTimeout(r,200));
    if(!await serving())throw Error('Local scene server unavailable');
  }
  const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on('pageerror', (e) => {errors.push(e.message);console.log('pageerror',e.message);}); p.on('console', (m) => { if (m.type() === 'error') {errors.push(m.text());console.log('browsererror',m.text());} });
  const t0 = Date.now();
  const initialCamera=['bismarckLast','yamatoLast','taihoLast'].includes(scenario)?'finalOverview':'side';
  await p.goto(`http://localhost:8645/?mode=game&scenario=${scenario}&camera=${initialCamera}`);
  await p.waitForFunction(() => window.app?.last && window.loadMarks?.some((m) => m[0] === 'ready'), null, { timeout: 240000 });
  const info = await p.evaluate(async () => {
    app.paused = true;
    window._y = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
    window._run = async (n) => { for (let i = 0; i < n; i++) { app.step(1 / 30); await _y(); } };
    const L = document.getElementById('loader'); L.style.display = 'none';
    for (const id of ['panel', 'hud', 'caption']) document.getElementById(id).classList.add('hidden');
    await _run(240);
    const gl = app.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    return { gpu: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', load: (() => { const m = loadMarks, g = (n) => m.find((x) => x[0] === n)?.[1]; return g('ready') - g('init'); })() };
  });
  console.log('loaded', Date.now() - t0, 'ms', JSON.stringify(info));
  const results = [];
  for (const v of views) {
    const res = await p.evaluate(async (v) => {
      const m = app.game.tools.map; if (m.open && !v.map) m.show(false);
      for (const id of ['panel', 'hud', 'caption']) document.getElementById(id).classList.add('hidden');
      if (v.cam) { app.settings.camera = v.cam; app.settings.applyAll(); }
      if (v.from) { app.settings.camera = 'from'; app.settings.fromId = v.from; app.settings.applyAll(); }
      if (v.orbit) { app.settings.camera = 'orbit'; app.settings.applyAll(); const o = app.rig.orbit, [pv, d, pi, ya] = v.orbit; o.tPivot.set(...pv); o.pivot.copy(o.tPivot); o.tDist = o.dist = d; o.tPitch = o.pitch = pi; o.tYaw = o.yaw = ya; }
      if (v.eval) await eval(`(async()=>{${v.eval}})()`);
      await _run(v.frames ?? 70);
      if (v.map) { m.show(true); if (v.fit) m.fitScene(); m.draw(); }
      return { probe:window._probe??null, shot: app.rig.displayShotName ?? app.rig.mode, camera:app.camera.position.toArray(), hull:app.ship.root.position.toArray(), sea:app.oceanMesh.visible, geometries:app.renderer.info.memory.geometries };
    }, v);
    await p.screenshot({ path: path.join(outdir, v.name + '.jpg'), quality: 80, type: 'jpeg' });
    results.push({name:v.name,...res});
    console.log(v.name, JSON.stringify(res));
  }
  console.log('errors', JSON.stringify(errors.slice(0, 10)));
  fs.writeFileSync(path.join(outdir,'report.json'),JSON.stringify({scenario,info,results,errors},null,2));
  await browser.close();
  if(errors.length)process.exitCode=1;
})().catch((e) => { console.error(e); process.exit(1); });
