// Settings: quality presets, Wallpaper Engine user properties, browser control panel.
import { WEATHER, WEATHER_ORDER, SCENARIOS, sunDirection } from './env.js';
import { moonAt } from './astronomy.js';
import { SHOTS, ZOOM_MIN, ZOOM_MAX } from './camera.js';
import { WRECKS as WRECK_PLANS } from './wreck.js';
import { STEPS as YAMATO_STEPS } from './wreck-yamato.js';
import { Aircraft } from './aircraft.js';
import { VESSELS, FOCUS_VESSELS, VESSEL_SCENARIOS, sceneVessel, sceneLoadKey, comparisonOrder, comparisonGap } from './vessels.js';
import { PHOTO_VIEWS, photoViewsFor } from './photoviews.js';
import { REGIONS, regionFor } from './regions.js';
import { climateRegion } from './climate.js';

const THREE_DEG = (r) => r * 180 / Math.PI;

function gridAlpha(M, s0 = 0.35, extent = 45000) {
  let lo = 0.001, hi = 0.2;
  for (let i = 0; i < 60; i++) {
    const a = (lo + hi) / 2;
    const r = s0 * (Math.exp(a * M) - 1) / a;
    if (r > extent) hi = a; else lo = a;
  }
  return (lo + hi) / 2;
}

export const QUALITY = {
  low:    { level: 1, fft: 128, grid: 160, cloudScale: 0.33, cloudSteps: 44, panoW: 256, shadow: 1024, msaa: 0, reflection: false },
  medium: { level: 1, fft: 256, grid: 220, cloudScale: 0.4,  cloudSteps: 56, panoW: 320, shadow: 2048, msaa: 2, reflection: true },
  high:   { level: 2, fft: 256, grid: 288, cloudScale: 0.5,  cloudSteps: 72, panoW: 384, shadow: 2048, msaa: 4, reflection: true },
  // Ultra (20.10.2026): a 512 wave field resolves ripples down to ~6 cm in the finest cascade (31 m / 512) and
  // ~2 m swell detail in the largest; denser sea grid, clouds marched at 0.8 resolution in 128 steps. ~3.6 ms a
  // 1080p frame before on an RTX 5070 Ti laptop: room within the 60 fps cap.
  ultra:  { level: 2, fft: 512, grid: 512, cloudScale: 0.8, cloudSteps: 128, panoW: 768, shadow: 4096, msaa: 4, reflection: true },
};
for (const q of Object.values(QUALITY)) q.gridAlpha = gridAlpha(q.grid);
const QUALITY_LABELS = { low: 'Низкое', medium: 'Среднее', high: 'Высокое', ultra: 'Ультра' };

export const TIME_LABELS = {
  dawn: 'Рассвет', morning: 'Утро', noon: 'Полдень', afternoon: 'День', golden: 'Золотой час', sunset: 'Закат', dusk: 'Сумерки', night: 'Ночь',
  realtime: 'Как на часах', cycle: 'Цикл суток', flow: 'Время идёт', custom: 'Вручную',
};

// Wallpaper Engine sends user properties right after the page loads, possibly before the scene is ready:
// register the listener immediately and buffer everything until Settings.attach().
const pendingWE = { props: {}, general: {}, paused: false };
let liveSettings = null;
window.wallpaperPropertyListener = {
  applyUserProperties: (p) => { Object.assign(pendingWE.props, p); liveSettings?.applyWE(p); },
  applyGeneralProperties: (p) => { Object.assign(pendingWE.general, p); liveSettings?.applyWEGeneral(p); },
  setPaused: (paused) => { pendingWE.paused = paused; if (liveSettings?.app) liveSettings.app.paused = paused; },
};
const WE_MAP = {
  region:['region'],weathertransition:['weatherTransition'],rainamount:['rainAmount'],cloudcover:['cloudCover'],cloudbase:['cloudBase'],visibilitykm:['visibilityKm'],seawind:['seaWind'],swell:['swell'],windbearing:['windBearing'],watervisibility:['waterVisibility'],watertemperature:['waterTemperature'],crew:['crew'],crewdensity:['crewDensity',.01],nightlights:['nightLights'],
  quality: ['quality'], renderscale: ['renderScale', 0.01], timeofday: ['time'], hours: ['hours'], cycleminutes: ['cycleMinutes'],
  weather: ['weather'], wind: ['wind'], shipspeed: ['shipSpeed'], shotduration: ['shotDuration'], camera: ['camera'],
  sunlighting: ['sunLighting'], parallax: ['parallax'], letterbox: ['letterbox'], battlefire: ['battleFire'], battlesmoke: ['battleSmoke'], casualties: ['casualties'], finalfleet: ['finalFleet'], plane: ['plane'], planeturn: ['planeTurn'], planecourse: ['planeCourse'], planealtitude: ['planeAltitude'], planespeed: ['planeSpeed'], planeradius: ['planeRadius'], smoke: ['smoke', 0.01], audio: ['audio'],
  volume: ['volume', 0.01], exposure: ['exposure'], grain: ['grain', 0.01], vignette: ['vignette', 0.01],
  scenario: ['scenario'], caption: ['caption'], zoom: ['zoom', 0.01], cameramotion: ['cameraMotion', 0.01],
  timerate: ['timeRate'], seavolume: ['seaVolume', 0.01], windvolume: ['windVolume', 0.01], enginevolume: ['engineVolume', 0.01],
  bridgefov: ['bridgeFov'], viewfov: ['viewFov'], clearzoom: ['clearZoom'], movement: ['movement'], camerafollow: ['cameraFollow'],
  vessel:['vessel'],atlanticevidence:['atlanticEvidence'],bismarckskin:['skin'],savedview:['savedView'],photoview:['photoView'],
  freeformation:['freeFormation'],
};

// The field of view that shows things at their true size: the angle the screen itself fills seen from where one
// sits (then the picture overlays the scene as through a window). A 15-16" laptop (~34.5 cm wide) seen from
// ~55 cm: 35 deg across; a 24-27" monitor (53-60 cm) from 65-70 cm: ~45 deg. Wider angles show more but shrink
// and distance everything (a 40 m flight deck looks narrow at 78 deg).
export const VIEW_FOV = { eye16: 35, eye24: 45, view53: 53, wide: 70 };
const VIEW_FOV_LABELS = [['eye16', 'Как глазом · ноутбук 15–16″ (35°)'], ['eye24', 'Как глазом · монитор 24–27″ (45°)'], ['view53', 'Обзорное (53°)'], ['wide', 'Широкое (70°)'], ['custom', 'Своё (ползунки)']];
const verticalFov = (h, aspect = 16 / 9) => 2 * Math.atan(Math.tan(h * Math.PI / 360) / aspect) * 180 / Math.PI;

const DEFAULTS = {
  quality: 'high', renderScale: 1, frameCap: 60, dynamicResolution: true,
  time: 'realtime', hours: 15.5, cycleMinutes: 1440,
  weather: 'fair', wind: 0, shipSpeed: 20, shotDuration: 40, camera: 'director', sunLighting: false,
  parallax: true, letterbox: false, smoke: 1, battleFire:true, battleSmoke:true, casualties:true, finalFleet:true, plane:false, planeTurn:'straight', planeCourse:0, planeAltitude:600, planeSpeed:450, planeRadius:3, audio: false, volume: 0.6,
  exposure: 0, grain: 0.02, vignette: 0.3, bloom: 0.05,
  scenario: 'free', caption: true,
  zoom: 1, cameraMotion: 0.7, timeRate: 1, seaVolume: 1, windVolume: 0.8, engineVolume: 0.55,
  bridgeFov: 35, viewFov: 'eye16', clearZoom: false, fovVersion: 0, movement: 'historical', flySpeed: 1,
  vessel:'bismarck',atlanticEvidence:'tovey',skin:'auto',skinByVessel:{},savedView:'',freeView:null,freeViews:{},photoView:'',
  region:'auto',latitude:0,longitude:0,customPosition:false,dayOfYear:Math.floor((Date.UTC(new Date().getFullYear(),new Date().getMonth(),new Date().getDate())-Date.UTC(new Date().getFullYear(),0,0))/86400000),
  weatherTransition:0,rainAmount:-1,cloudCover:-1,cloudBase:0,visibilityKm:0,seaWind:-1,swell:-1,windBearing:0,
  waterVisibility:0,waterTemperature:-3,crew:true,crewDensity:1,nightLights:'auto',
  freeFormation:'solo',compareVessels:[],comparisonGaps:{},comparisonSelectionVersion:2,cameraFollow:'course',
};

const ORBIT_HINT = 'Свободная камера: ЛКМ — вращать вокруг точки · ПКМ — повернуть взгляд, камера на месте · колесо — ближе/дальше · средняя кнопка или Shift+ЛКМ — сдвиг · двойной клик по кораблю или морю — новая точка · X — свободный полёт.';
const FLY_HINT = 'Свободный полёт: камера не привязана к кораблю, стоит в море, корабль идёт дальше. Мышь — повернуть взгляд · W/S — лететь вперёд/назад туда, куда смотрите (вниз — значит вниз) · A/D — вбок · Q/E — поворот · Shift — быстрее · колесо — поле зрения (FOV) · F — вернуться к кораблю · X — обратно к камере вокруг корабля. Корабль в свободном режиме — стрелками.';

export class Settings {
  constructor(isGame) {
    this.isGame = isGame;
    Object.assign(this, DEFAULTS);
    if (isGame) {
      this.camera = 'orbit';
      try {
        const saved=JSON.parse(localStorage.getItem('bismarck-settings')||'{}');Object.assign(this,saved);
        // Older versions automatically checked all companions. Clear that
        // legacy default once; preserve explicit subsets and new selections.
        const companions=FOCUS_VESSELS.filter(id=>id!==(saved.vessel??'bismarck'));
        if(saved.comparisonSelectionVersion!==2&&saved.freeFormation==='compare'&&companions.every(id=>saved.compareVessels?.includes(id)))this.compareVessels=[];
        this.comparisonSelectionVersion=2;
      } catch { /* storage unavailable */ }
    } else {
      // quality must be known before the renderer is built: remember the last one Wallpaper Engine asked for
      try { this.quality = localStorage.getItem('bismarck-we-quality') || this.quality; } catch { /* storage unavailable */ }
      // The host can deliver model selection after assets started loading. Persist the accepted selection
      // before reloading, so the next load starts the correct model instead of entering a reload loop.
      try { Object.assign(this,JSON.parse(localStorage.getItem('naval-we-load-settings')||'{}')); } catch { /* storage unavailable */ }
      this.readWE(pendingWE.props);
    }
    if (!(this.quality in QUALITY)) this.quality = 'high';
    this.skinByVessel={...(this.skinByVessel&&typeof this.skinByVessel==='object'?this.skinByVessel:{})};
    if(!Array.isArray(this.compareVessels))this.compareVessels=[];
    this.comparisonGaps={...(this.comparisonGaps&&typeof this.comparisonGaps==='object'?this.comparisonGaps:{})};
    if (!['orbit', 'fly', 'director', 'saved', 'photo', 'from', ...SHOTS.map(s => s.id)].includes(this.camera)) this.camera = 'director';
    if (!['course', 'world', 'ship'].includes(this.cameraFollow)) this.cameraFollow = 'course';
    if (!FOCUS_VESSELS.includes(this.vessel)) this.vessel = 'bismarck';
    if (isGame) {
      const params = new URLSearchParams(location.search);
      if (params.get('scenario') === 'free' || params.get('scenario') in SCENARIOS) this.scenario = params.get('scenario');
      if (['orbit', 'fly', 'director', 'saved', 'photo'].includes(params.get('camera')) || SHOTS.some(s => s.id === params.get('camera'))) this.camera = params.get('camera');
      if (params.get('vessel') in VESSELS) this.vessel = params.get('vessel');
      const requested=params.get('scenario');
      if(requested&&requested!=='free'&&!(requested in SCENARIOS))this.scenario=requested.startsWith('bismarck')?'bismarckLast':'free';
    }
    if(this.scenario!=='free'&&!(this.scenario in SCENARIOS))this.scenario=String(this.scenario).startsWith('bismarck')?'bismarckLast':'free';
    if(!(this.weather in WEATHER))this.weather='fair';
  }

  skinChoice(vessel) { return this.skinByVessel[vessel] ?? (vessel==='bismarck'?this.skin:'auto'); }

  readWE(p) {
    if(p.freeformation?.value!==undefined)this.formationChosen=true;
    for (const [wk, [key, scale]] of Object.entries(WE_MAP)) {
      const v = p[wk]?.value;
      if (v === undefined) continue;
      this[key] = scale ? v * scale : v;
    }
    for(const [property,vessel] of Object.entries({bismarckskin:'bismarck',yamatoskin:'yamato',scharnhorstskin:'scharnhorst'})){
      if(p[property]?.value!==undefined)this.skinByVessel={...this.skinByVessel,[vessel]:p[property].value};
    }
    for(const [key,id] of Object.entries({comparebismarck:'bismarck',compareyamato:'yamato',compareh44:'hannover',comparea150:'satsuma'})){
      const value=p[key]?.value;if(value===undefined)continue;
      const chosen=new Set(this.compareVessels??[]);if(value)chosen.add(id);else chosen.delete(id);this.compareVessels=[...chosen];
    }
    for(const [key,id] of Object.entries({gapbismarck:'bismarck',gapyamato:'yamato',gaph44:'hannover',gapa150:'satsuma'})){
      const value=Number(p[key]?.value);if(Number.isFinite(value))this.comparisonGaps={...this.comparisonGaps,[id]:Math.max(50,Math.min(10000,value))};
    }
  }

  applyWE(p) {
    const prevQuality = this.quality;
    this.readWE(p);
    try { localStorage.setItem('naval-we-load-settings',JSON.stringify({scenario:this.scenario,vessel:this.vessel,skin:this.skin,skinByVessel:this.skinByVessel,freeFormation:this.freeFormation,compareVessels:this.compareVessels,comparisonGaps:this.comparisonGaps})); } catch { /* storage unavailable */ }
    if (this.quality !== prevQuality) {
      try { localStorage.setItem('bismarck-we-quality', this.quality); } catch { /* storage unavailable */ }
      if (this.app) { location.reload(); return; }
    }
    this.applyAll();
  }

  applyWEGeneral(p) {
    if (p.fps !== undefined) this.frameCap = p.fps;
  }

  save() {
    if (!this.isGame) return;
    const o = {};
    for (const k of Object.keys(DEFAULTS)) o[k] = this[k];
    try { localStorage.setItem('bismarck-settings', JSON.stringify(o)); } catch { /* storage unavailable */ }
  }

  // a newly chosen ship or scene opens on its own view: the last minutes on their overview, the others from the
  // side; the free camera, the view from another ship and the saved views do not carry over to it
  sceneCamera() {
    if (SCENARIOS[this.scenario]?.damage) this.camera = 'finalOverview';
    else if (['orbit', 'fly', 'from', 'photo', 'saved', 'finalOverview'].includes(this.camera)) this.camera = 'side';
    this.followId = null; this.zoom = 1;
  }

  attach(app) {
    this.app = app;
    app.rig.onZoom = (zoom) => { this.zoom = zoom; this.save(); this.refreshPanel?.(); };
    // (once: the field of view moves to the size of the screen as seen by the eye, VIEW_FOV; before it was 53 deg
    // on board and 50 deg vertical, ~78 deg across, for the free camera)
    if (this.fovVersion !== 1) {
      this.fovVersion = 1; this.viewFov = 'eye16'; this.bridgeFov = VIEW_FOV.eye16;
      if (this.freeView) this.freeView.fov = verticalFov(VIEW_FOV.eye16);
    }
    if (VIEW_FOV[this.viewFov]) app.rig.freeFov = verticalFov(VIEW_FOV[this.viewFov]);
    // The free camera survives a reload of the same scene (F5, a change of quality), each scene keeping its own: a
    // view kept from one ship or scene put the camera somewhere meaningless in the next (the old single freeView).
    const viewKey = sceneLoadKey(this) + '|' + this.scenario;
    if (this.freeViews?.[viewKey]) app.rig.applyView(this.freeViews[viewKey], true);
    let freeTimer = 0;
    this.onFreeChange = app.rig.onFreeChange = () => {
      clearTimeout(freeTimer);
      freeTimer = setTimeout(() => {
        const views = { ...(this.freeViews ?? {}) }; delete views[viewKey]; views[viewKey] = app.rig.currentView();
        const keys = Object.keys(views); for (const k of keys.slice(0, Math.max(0, keys.length - 24))) delete views[k];
        this.freeViews = views; this.freeView = null; this.save();
      }, 400);
    };
    if (!this.isGame) {
      liveSettings = this;
      // properties that arrived while loading (including a different quality preset)
      this.applyWE(pendingWE.props);
      this.applyWEGeneral(pendingWE.general);
      app.paused = pendingWE.paused;
    }
    this.applyAll();
    if (this.isGame) this.buildPanel();
  }

  applyAll() {
    const app = this.app;
    if (!app) return;
    this.vessel=sceneVessel(this);
    // Editing weather/time unlocks the snapshot while retaining the ships already
    // loaded. No model reload is needed merely to start rain in the Ten-Go screen.
    if(app.scenario&&!SCENARIOS[this.scenario]&&!this.formationChosen)this.freeFormation=app.layout;
    this.formationChosen=false;
    const ruined=!!SCENARIOS[this.scenario]?.damage;
    // (the view from another ship: in the final scenes, and in the others with ships about, e.g. KGV on 27 May)
    if(!ruined&&(this.camera==='finalOverview'||(this.camera==='from'&&!(SCENARIOS[this.scenario]&&app.fleet.length>1))))this.camera='side';
    if(this.camera==='formation'&&app.fleet.length<2)this.camera='side';
    if(this.isGame){
      const url=new URL(location.href);
      for(const k of ['scenario','camera','vessel'])url.searchParams.set(k,this[k]);
      if(url.href!==location.href)history.replaceState(null,'',url);
    }
    if(app.loadKey && app.loadKey !== sceneLoadKey(this)) {
      this.save();
      location.reload();return;
    }
    if (app.flying && this.camera !== 'orbit') this.camera = 'orbit';
    const env = app.env;
    this.weatherTransition=Number(this.weatherTransition)||0;
    const sc = SCENARIOS[this.scenario] || null;
    // a place picked on the map has its own water (climate.js); otherwise the region's
    env.region=!sc&&this.customPosition?climateRegion(this.latitude,this.longitude,env.dayOfYear):{...REGIONS[sc?(sc.region??{yamato45:'eastChina',may24:'denmark',may24after:'denmark'}[this.scenario]??'atlantic'):regionFor(this)]};
    env.waterTemperature=!sc&&this.waterTemperature>=-2?this.waterTemperature:env.region.temperature;
    // Linear density approximation for salinity near 35 PSU; a small correction
    // to equilibrium draft, not a full thermodynamic ocean model.
    env.region.density=1025-.25*(env.waterTemperature-15);
    env.transition=Math.max(0,Number(this.weatherTransition)||0);
    env.controls={rain:this.rainAmount,coverage:this.cloudCover,cloudBase:this.cloudBase,visibility:this.visibilityKm,seaWind:this.seaWind,swell:this.swell};
    env.cycleMinutes = this.cycleMinutes;
    this.timeRate = Math.max(1, Math.min(600, Number(this.timeRate) || 1));
    env.clockRate = this.timeRate;
    env.weatherRate = Math.min(10, Math.sqrt(this.timeRate));
    if (sc) {
      // historical mode: place, date, sea state and course are fixed
      env.applyScenario(sc);
      const weather=sc===SCENARIOS.may27 && this.atlanticEvidence==='tovey'?'atlanticGale'
        :sc.weather;
      if(env.weatherKey!==weather) env.setWeather(weather,true);
      env.windOverride = null;
    } else {
      env.applyScenario(null);
      const region=env.region;
      env.latitude=this.customPosition?this.latitude:region.latitude;
      env.longitude=this.customPosition?this.longitude:region.longitude;
      env.year=new Date().getFullYear();
      env.timezone=region.timezone;
      // windDir is the xz angle the wind blows towards (x east, z south); a wind FROM bearing b blows to b+180
      env.windDir=(this.windBearing+90)*Math.PI/180;
      // Leaving the device clock preserves its calendar unless the user explicitly edited the date.
      if(this.time!=='realtime' && this.lastTimeSelection?.startsWith('realtime/') && this.lastCalendarSelection===this.dayOfYear)
        this.dayOfYear=env.dayOfYear;
      if(this.time!=='realtime'&&(this.lastCalendarSelection!==this.dayOfYear||this.lastTimeSelection?.startsWith('realtime/')))env.dayOfYear=this.dayOfYear;
      this.lastCalendarSelection=this.dayOfYear;
      const selection = `${this.time}/${this.hours}/${this.dayOfYear}/${env.latitude}/${env.longitude}/${env.timezone}`;
      if (this.lastTimeSelection !== selection || this.lastScenario) {
        if (this.time === 'flow') {env.timeMode = 'flow';env.hours=this.hours;}
        else if (this.time === 'custom') { env.timeMode = 'fixed'; env.hours = this.hours; }
        else env.setTimePreset(this.time);
        app.lightingCut=true;
      }
      this.lastTimeSelection = selection;
      if (this.weather === 'auto') {env.weatherAuto = true;env.manualWeather=false;}
      else { env.weatherAuto = false; if (env.weatherKey !== this.weather||!env.manualWeather) env.setWeather(this.weather, !app.last||this.weatherTransition===0,true); }
      env.windOverride = this.wind > 0 ? this.wind : null;
    }
    // Keep the pre-battle lighting snapshot fixed; accelerating beyond it would no longer be this event.
    if (this.timeRate > 1 && !sc) env.timeMode = 'flow';
    if (sc) { env.timeMode = 'fixed'; env.hours = sc.hours; env.weatherRate = 1; }
    this.lastScenario = sc;
    if (app.scenario !== sc) {app.setScenario(sc);app.lightingCut=true;}
    if(!sc)app.arrangeComparison();
    const cap = document.getElementById('caption');
    if (cap) {
      cap.classList.toggle('hidden', !(sc && this.caption));
      if (sc) cap.innerHTML = `<div class="cap-1">${sc.caption[0]}</div><div class="cap-2">${sc.caption[1]}${!ruined&&['port','starboard'].includes(this.movement) ? ' · моделируемая циркуляция' : ''}</div>`;
    }
    if(app.deep){this.camera='orbit';this.followId=null;}
    const rig = app.rig;
    rig.availableShots=SHOTS.map((s,i)=>({s,i})).filter(x=>(x.s.id!=='formation'||app.fleet.length>1)&&(!x.s.deck||app.ship.definition.deckViews?.[x.s.id])&&(!x.s.finalOnly||ruined)).map(x=>x.i);
    rig.formationSpacing=sc?.formationSpacing??2500;
    rig.formationLayout=app.layout;
    rig.formationShips=app.fleet.slice(1);
    // Re.2005 over the sea: one aircraft on a wide left-hand circle round the ship; the «Орбита» camera follows it
    // no Re.2005 over the ships any more (it is not on the panel): a saved «в небе» from earlier is dropped
    if(!app.flying)this.plane=false;
    if(this.plane&&!app.planeAir&&!app.flying){
      app.planeAir=new Aircraft(app.ship.shared,[{type:'re2005',radius:3000,height:600,speed:125,bearing:0,turn:1,wingmen:0,centre:[0,0]}],{full:true});
      app.planeAir.load().then(()=>app.scene.add(app.planeAir.group));
    }
    if(app.planeAir){const p=app.planeAir.plan[0];p.height=+this.planeAltitude;p.speed=this.planeSpeed/3.6;p.radius=this.planeRadius*1000;p.straight=!!app.flying&&this.planeTurn!=='circle';p.course=(+this.planeCourse||0)*Math.PI/180;app.planeAir.group.visible=!!this.plane||!!app.flying;}
    const followPlane=(!!this.plane||!!app.flying)&&this.camera==='orbit';
    if(followPlane&&!rig.followPlane){rig.orbit.tPivot.set(0,.5,0);rig.orbit.tDist=24;rig.orbit.tPitch=.12;}
    rig.followPlane=followPlane?app.planeAir:null;
    rig.followTarget=this.camera==='orbit'?app.vesselTarget(this.followId):null;
    if(this.camera!=='orbit')this.followId=null;
    if(this.camera!=='from')rig.fromTarget=null;
    if(app.layout==='compare'){
      const members=app.fleet.map(s=>({x:s.comparisonOffset?.x??0,z0:(s.comparisonOffset?.z??0)+s.zMin,z1:(s.comparisonOffset?.z??0)+s.zMax,beam:s.halfBeam}));
      rig.formationBounds={minX:Math.min(...members.map(s=>s.x-s.beam)),maxX:Math.max(...members.map(s=>s.x+s.beam)),minZ:Math.min(...members.map(s=>s.z0)),maxZ:Math.max(...members.map(s=>s.z1))};
    }
    rig.targetZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number(this.zoom) || 1));
    rig.follow = this.cameraFollow;
    rig.motion = Math.max(0, Math.min(1, Number(this.cameraMotion) || 0));
    if (VIEW_FOV[this.viewFov]) this.bridgeFov = VIEW_FOV[this.viewFov];
    rig.bridgeFov = Math.max(20, Math.min(95, Number(this.bridgeFov) || 35));
    rig.shotDuration = this.shotDuration;
    rig.parallaxOn = this.parallax && !this.isGame;
    const photos = photoViewsFor(this.scenario);
    if (this.camera === 'photo' && !photos.length) this.camera = 'side';
    rig.flyMode = this.camera === 'fly';
    if (this.camera === 'photo') {
      // the viewpoint of a surviving photograph of this scene
      rig.mode = 'orbit';
      const pv = photos.find((p) => p.id === this.photoView) ?? photos[0], key = `photo:${pv.id}:${app.ship.id}`;
      if (rig.appliedView !== key) {
        rig.applyView(pv.view(app.ship.id), true); rig.targetZoom = rig.zoom = 1; this.zoom = 1; rig.appliedView = key;
        // a print of a later moment of the sinking: the play is set to it and held, to be compared like for like
        if (pv.at != null && app.sinking) { app.sinking.play(1); app.sinking.rate = 0; app.sinking.t = pv.at; }
      }
    } else if (this.camera === 'saved') {
      // Wallpaper Engine: a view saved in the browser, by name (or the newest one)
      rig.mode = 'orbit';
      const v = app.views.get(this.savedView) ?? app.views.latest();
      if (v && rig.appliedView !== v.name + v.saved) { rig.applyView(v, true); rig.appliedView = v.name + v.saved; }
    } else if (this.camera === 'orbit' || this.camera === 'fly') rig.mode = 'orbit';
    else if (this.camera === 'from') {
      // the focus ship seen from another ship's bridge or from beside an aircraft of the scene
      const t = app.vesselTarget(this.fromId), seen = t && app.seenFrom(t);
      if (seen) {
        if (rig.fromTarget?.id !== t.id) {
          rig.deckLook.targetYaw = rig.deckLook.targetPitch = 0; rig.fade = 1;
          // two kilometres off, the focus ship is small to the eye: the view opens through the bridge's 7x
          // binoculars, as far as she then fills about a quarter of the field (the wheel goes back to the eye)
          const d = t.kind === 'ship' ? t.object.root.position.distanceTo(app.ship.root.position) : 0;
          this.zoom = rig.zoom = rig.targetZoom = Math.round(Math.max(1, Math.min(7, d / 900)) * 10) / 10;
        }
        rig.mode = 'from'; rig.fromTarget = t;
      }
      else { this.camera = app.ship.battleDamage ? 'finalOverview' : 'side'; rig.mode = 'director'; rig.fixedShot = this.camera; rig.nextShot(); }
    }
    else {
      rig.mode = 'director';
      const fixed = this.camera === 'director' ? null : this.camera;
      if (rig.fixedShot !== fixed) { rig.fixedShot = fixed; rig.nextShot(); }
    }
    // Paint can be inspected independently of the historical scene. Other scene
    // parameters (weather, damage, watch and blackout) keep their own settings.
    app.applySkin(this.skinChoice(app.ship.id), this.scenario);
    app.sunLighting = this.sunLighting && !sc;
    app.effects.smokeAmount = ruined?0:sc ? 1 : this.smoke;
    app.effects.battle.setEnabled(ruined&&this.battleFire&&!app.deep);app.effects.battle.setSmoke(this.battleSmoke);
    for(const s of app.fleet){s.crew.enabled=ruined?this.casualties:this.crew;s.crew.density=sc?1:this.crewDensity;s.lightsMode=ruined?'blackout':sc?'auto':this.nightLights;}
    const fu = app.post.finalPass.uniforms;
    fu.uExposureBias.value = this.exposure;
    fu.uGrain.value = this.grain;
    fu.uVignette.value = this.vignette;
    fu.uBloom.value = this.bloom;
    app.audio.mix = { sea: this.seaVolume, wind: this.windVolume, engine: this.engineVolume };
    app.audio.setEnabled(this.audio, this.volume);
    if (app.size && Math.abs(app.size.w - Math.round(window.innerWidth * (window.devicePixelRatio || 1) * this.renderScale * (app.pacing?.scale ?? 1))) > 2) app.resize();
    this.refreshPanel?.();
  }

  // viewpoints of surviving photographs of the historical scenes, with the photograph beside them;
  // only the cards of the selected scene are shown
  buildPhotoViews(sec, refreshers) {
    const p = sec('АРХИВНЫЕ ФОТО · СВЕРКА',()=>!this.app.deep);
    const hint = document.createElement('p'); hint.className = 'p-hint';
    hint.textContent = 'Камера встаёт туда, откуда сделан снимок. Сравните море, облака и свет со снимком: фото чёрно-белые, цвет по ним не восстановить.';
    p.append(hint);
    for (const [scenario, list] of Object.entries(PHOTO_VIEWS)) for (const pv of list) {
      const card = document.createElement('div'); card.className = 'p-photo';
      const b = document.createElement('button'); b.className = 'p-btn'; b.textContent = pv.name;
      b.addEventListener('click', () => { this.camera = 'photo'; this.photoView = pv.id; this.app.rig.appliedView = null; this.applyAll(); this.save(); });
      const a = document.createElement('a'); a.href = pv.photo; a.target = '_blank'; a.rel = 'noopener';
      const img = document.createElement('img'); img.src = pv.photo; img.alt = pv.name; img.loading = 'lazy';
      // (a print published mirrored is shown the right way round, as the view sees it)
      if (pv.mirrored) img.style.transform = 'scaleX(-1)';
      a.append(img);
      const note = document.createElement('p'); note.className = 'p-hint'; note.textContent = pv.note;
      card.append(b, a, note); p.append(card);
      refreshers.push(() => {
        card.style.display = this.scenario === scenario ? '' : 'none';
        const current = photoViewsFor(this.scenario);
        b.classList.toggle('on', this.camera === 'photo' && (this.photoView === pv.id || (!current.some((x) => x.id === this.photoView) && pv === current[0])));
      });
    }
    refreshers.push(() => { p.style.display = !this.app.deep && photoViewsFor(this.scenario).length ? '' : 'none'; });
  }

  // free camera controls and saved views (browser panel)
  buildFreeCamera(c, refreshers, slider) {
    const app = this.app, rig = app.rig;
    const box = document.createElement('div'); box.className = 'p-free';
    const hint = document.createElement('p'); hint.className = 'p-hint';
    hint.textContent = ORBIT_HINT;
    const row = document.createElement('div'); row.className = 'p-grid two';
    const centre = document.createElement('button'); centre.className = 'p-btn'; centre.textContent = 'Вернуться к кораблю';
    centre.addEventListener('click', () => { if (this.camera === 'fly') rig.focusShip(app.ship); else { this.camera = 'orbit'; rig.resetPivot(); } this.applyAll(); this.onFreeChange(); });
    row.append(centre);
    const saveRow = document.createElement('div'); saveRow.className = 'p-save';
    const name = document.createElement('input'); name.type = 'text'; name.placeholder = 'Название вида'; name.maxLength = 80; name.className = 'p-input';
    name.setAttribute('aria-label', 'Название вида');
    const save = document.createElement('button'); save.className = 'p-btn'; save.textContent = 'Сохранить вид';
    const status = document.createElement('p'); status.className = 'p-hint';
    const list = document.createElement('div'); list.className = 'p-views';
    const renderList = () => {
      list.innerHTML = '';
      for (const v of [...app.views.list].reverse()) {
        const item = document.createElement('div'); item.className = 'p-view';
        const go = document.createElement('button'); go.className = 'p-btn'; go.textContent = v.name;
        go.title = `${v.vessel ?? ''} · сохранён ${new Date(v.saved).toLocaleString()}`;
        go.addEventListener('click', () => { this.camera = 'orbit'; rig.applyView(v); if (v.zoom) this.zoom = v.zoom; name.value = v.name; this.applyAll(); this.save(); this.onFreeChange(); });
        const del = document.createElement('button'); del.className = 'p-btn p-del'; del.textContent = '×'; del.title = 'Удалить вид';
        del.addEventListener('click', async () => { await app.views.remove(v.name); renderList(); });
        item.append(go, del); list.append(item);
      }
    };
    save.addEventListener('click', async () => {
      const n = name.value.trim() || `Вид ${app.views.list.length + 1}`;
      const ok = await app.views.save({ name: n, vessel: app.ship.id, scenario: this.scenario, ...rig.currentView() });
      status.textContent = ok ? `«${n}» сохранён — доступен и в Wallpaper Engine (Ракурс → Сохранённый вид)` : `«${n}» сохранён в браузере (сервер недоступен: в Wallpaper Engine не попадёт)`;
      renderList();
    });
    saveRow.append(name, save);
    box.append(hint, row);
    c.append(box);
    slider(box, 'FOV (верт.)', () => rig.freeFov, (x) => { rig.freeFov = x; this.onFreeChange(); }, 2, 90, 0.5, (x) => `${x.toFixed(1)}°`, { defaultValue:50 });
    const flying = () => this.camera === 'fly';
    slider(box, 'Дистанция', () => rig.orbit.tDist, (x) => { rig.orbit.tDist = x; this.onFreeChange(); }, 0.5, 30000, 0.1, (x) => x < 1000 ? `${x.toFixed(x < 10 ? 1 : 0)} м` : `${(x / 1000).toFixed(2)} км`, { defaultValue:520, log: true, when: () => !flying() });
    slider(box, 'Угол над точкой', () => THREE_DEG(rig.orbit.tPitch), (x) => { rig.orbit.tPitch = x * Math.PI / 180; this.onFreeChange(); }, -85, 85, 0.1, (x) => `${x.toFixed(1)}°`, { defaultValue:THREE_DEG(.12), when: () => !flying() });
    slider(box, 'Скорость полёта', () => this.flySpeed, (x) => { this.flySpeed = x; }, 0.1, 5, 0.05, (x) => `×${x.toFixed(2)}`, { key:'flySpeed', log: true, when: flying });
    box.append(saveRow, status, list);
    renderList();
    refreshers.push(() => {
      box.style.display = this.camera === 'orbit' || this.camera === 'fly' || this.camera === 'saved' ? '' : 'none';
      hint.textContent = flying() ? FLY_HINT : ORBIT_HINT;
    });
  }

  // ---------------------------------------------------------------- browser control panel
  // Sections fold (state remembered); rows show only where they apply to the chosen ship and mode; every
  // slider has a value field that accepts a typed number.
  buildPanel() {
    const body = document.getElementById('panel-body');
    body.innerHTML = '';
    const refreshers = [];
    const app = this.app;
    const free = () => !SCENARIOS[this.scenario];
    const FOLD_DEFAULT = ['МОРЕ', 'ИЗОБРАЖЕНИЕ', 'ЗВУК'];
    let folded;
    try { folded = new Set(JSON.parse(localStorage.getItem('naval-panel-folded') ?? 'null') ?? FOLD_DEFAULT); } catch { folded = new Set(FOLD_DEFAULT); }
    const sec = (title, when) => {
      const s = document.createElement('div'); s.className = 'p-sec';
      const t = document.createElement('button'); t.className = 'p-title'; t.type = 'button';
      const b = document.createElement('div'); b.className = 'p-body';
      const draw = () => { const f = folded.has(title); t.textContent = `${f ? '▸' : '▾'} ${title}`; b.hidden = f; t.setAttribute('aria-expanded', String(!f)); };
      t.addEventListener('click', () => {
        if (folded.has(title)) folded.delete(title); else folded.add(title);
        try { localStorage.setItem('naval-panel-folded', JSON.stringify([...folded])); } catch { /* storage unavailable */ }
        draw();
      });
      draw(); s.append(t, b); body.append(s);
      if (when) refreshers.push(() => { s.style.display = when() ? '' : 'none'; });
      return b;
    };
    const showWhen = (el, when) => { if (when) refreshers.push(() => { el.style.display = when() ? '' : 'none'; }); };
    const hint = (parent, text, when, html = false) => {
      const p = document.createElement('p'); p.className = 'p-hint';
      if (html) p.innerHTML = text; else p.textContent = text;
      parent.append(p); showWhen(p, when); return p;
    };
    const buttons = (parent, items, isOn, onClick, cls = '', when) => {
      const g = document.createElement('div'); g.className = 'p-grid ' + cls;
      const btns = items.map(([id, label, show]) => {
        const b = document.createElement('button'); b.className = 'p-btn'; b.textContent = label; b.type = 'button';
        b.addEventListener('click', () => { onClick(id); this.applyAll(); this.save(); });
        g.append(b); return [id, b, show];
      });
      parent.append(g); showWhen(g, when);
      refreshers.push(() => btns.forEach(([id, b, show]) => { b.classList.toggle('on', isOn(id)); b.style.display = !show || show() ? '' : 'none'; }));
      return g;
    };
    // slider with an editable value; opt.log: logarithmic track for ranges over decades; opt.when: shown if true
    const slider = (parent, label, get, set, min, max, step, fmt, opt = {}) => {
      const r = document.createElement('div'); r.className = 'p-row';
      const l = document.createElement('label'); l.textContent = label; l.title=label;
      const log = !!opt.log, toTrack = (x) => log ? Math.log(x) : x, fromTrack = (t) => log ? Math.exp(t) : t;
      const i = document.createElement('input'); i.type = 'range'; i.min = toTrack(min); i.max = toTrack(max); i.step = log ? 'any' : step;
      i.setAttribute('aria-label', label);
      const v = document.createElement('input'); v.type = 'text'; v.className = 'val'; v.inputMode = 'decimal'; v.spellcheck = false;
      v.title = 'Введите число и нажмите Enter'; v.setAttribute('aria-label', `${label}: значение`);
      const snap = (x) => (log || !step ? x : Math.round(x / step) * step);
      const apply = (x) => { set(x); this.applyAll(); this.save(); };
      i.addEventListener('input', () => { const x = snap(fromTrack(parseFloat(i.value))); v.value = fmt(x); apply(x); });
      v.addEventListener('focus', () => { v.value = String(+Number(get()).toFixed(4)); v.select(); });
      const commit = () => {
        const x = parseFloat(v.value.replace(',', '.').replace(/[^0-9.eE+-]/g, ''));
        if (Number.isFinite(x)) apply(Math.min(max, Math.max(min, x)));
        v.blur();
      };
      v.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); else if (e.key === 'Escape') v.blur(); });
      v.addEventListener('change', commit);
      r.append(l, i, v); parent.append(r);
      const initial=opt.defaultValue ?? DEFAULTS[opt.key];
      let reset;
      if(Number.isFinite(initial)){
        reset=document.createElement('button');reset.type='button';reset.className='p-reset';reset.textContent='↺';
        reset.title=`Вернуть исходное: ${fmt(initial)}`;reset.setAttribute('aria-label',`Сбросить: ${label}`);
        reset.addEventListener('click',()=>{apply(initial);this.refreshPanel?.();});r.append(reset);
      }
      refreshers.push(() => {
        const show = opt.when ? opt.when() : true; r.style.display = show ? '' : 'none'; if (!show) return;
        const x = Number(get());
        if (document.activeElement !== i) i.value = toTrack(x);
        if (document.activeElement !== v) v.value = fmt(x);
        if(reset)reset.disabled=Math.abs(x-initial)<1e-6;
      });
      return r;
    };
    const select = (parent, label, options, get, set, when) => {
      const r = document.createElement('div'); r.className = 'p-row';
      const l = document.createElement('label'); l.textContent = label;
      const s = document.createElement('select');
      s.setAttribute('aria-label', label);
      for (const [val, text] of options) { const o = document.createElement('option'); o.value = val; o.textContent = text; s.append(o); }
      s.addEventListener('change', () => { set(s.value); this.applyAll(); this.save(); });
      r.append(l, s); parent.append(r); showWhen(r, when);
      refreshers.push(() => { s.value = String(get()); });
      return r;
    };
    const vesselId = sceneVessel(this);
    const vessel = app.ship.definition;

    // ---- scene: ship, historical moment or free mode
    const md = sec('СЦЕНА',()=>!app.deep);
    // ships only: the Re.2005 study (?vessel=re2005) is not part of the Bismarck and Yamato scenes and stays off the panel
    buttons(md, FOCUS_VESSELS.filter((k) => !VESSELS[k].aircraft || k === vesselId).map((k) => [k, VESSELS[k].name.replace(/ ·.*/, '')]), (id) => sceneVessel(this) === id,
      (id) => { if (id !== sceneVessel(this)) { this.vessel = id; this.scenario = 'free'; this.sceneCamera(); } }, 'two');
    if(vesselId==='hannover')hint(md,'H-44 · 345 × 51,5 м · осадка 12,7 м. Проектные габариты; детали игровой модели условны.');
    if(vesselId==='satsuma')hint(md,'A-150 · вариант 8×510 мм · 287,5 × 39,9 м · осадка 11,2 м. По выбранной таблице проекта; детали модели условны.');
    const scenes = VESSEL_SCENARIOS[vesselId] ?? [];
    buttons(md, [['free', 'Свободный'], ...scenes.map((k) => [k, SCENARIOS[k].name])],
      (id) => this.scenario === id, (id) => { this.scenario = id; this.sceneCamera(); }, scenes.length > 1 ? 'one' : 'two');
    // (what the scene rests on, and the one choice between sources, folded away: the scene itself comes first)
    const about = document.createElement('details'); about.className = 'p-more';
    const aboutSum = document.createElement('summary'); aboutSum.textContent = 'О сцене: источники и допущения'; about.append(aboutSum); md.append(about);
    showWhen(about, () => !free());
    select(about, 'Погода по', [['tovey', 'KGV и Тови · 8 баллов, тяжёлая зыбь'], ['rodney', 'Rodney 08:26 и схема INRO · 6–7 баллов']], () => this.atlanticEvidence, (v) => { this.atlanticEvidence = v; }, () => this.scenario === 'may27');
    hint(about, 'Место, время, погода, ход и курс заданы по источникам; их можно менять в свободном режиме. <a href="HISTORICAL_NOTES.html" target="_blank" rel="noopener">Источники и допущения</a>', () => !free()&&!SCENARIOS[this.scenario]?.damage, true);
    hint(about,'Последние минуты на плаву: пожары, погибшие и уцелевшие на палубе, корабли и самолёты рядом (всё можно скрыть в разделе «Корабль»). Крен и осадка — оценки по свидетельствам и снимкам; расчёта затопления нет. <a href="FINAL_MOMENTS.html" target="_blank" rel="noopener">Источники и допущения</a>',()=>!!SCENARIOS[this.scenario]?.damage,true);
    const formations=[['solo','Один корабль'],...(vesselId==='bismarck'?[['pair','С Prinz Eugen']]:vesselId==='yamato'?[['ring','Экран Ten-Go']]:[]),['compare','Совместный строй · колонна']];
    select(md, 'Эскорт', formations,
      () => app.layout, (v) => { this.freeFormation = v; this.formationChosen = true; this.scenario = 'free'; }, free);
    buttons(md,FOCUS_VESSELS.filter(k=>k!==vesselId).map(k=>[k,VESSELS[k].name]),id=>this.compareVessels.includes(id),id=>{
      this.compareVessels=this.compareVessels.includes(id)?this.compareVessels.filter(k=>k!==id):[...this.compareVessels,id];this.formationChosen=true;
    },'two',()=>free()&&this.freeFormation==='compare');
    hint(md,'Выберите корабли кнопками выше. Порядок: H-44 → A-150 → Yamato → Bismarck; участвуют только выбранные и ваш корабль. Интервалы ниже — чистая вода от кормы переднего до носа следующего.',()=>free()&&this.freeFormation==='compare');
    for(const id of comparisonOrder(this).slice(1)){
      const order=comparisonOrder(this),previous=order[order.indexOf(id)-1];
      slider(md,`${VESSELS[id].name.replace(/ ·.*/,'')} за ${VESSELS[previous].name.replace(/ ·.*/,'')}`,
        ()=>comparisonGap(this,id),x=>{this.comparisonGaps={...this.comparisonGaps,[id]:x};},50,10000,10,
        x=>x<1000?`${Math.round(x)} м`:`${(x/1000).toFixed(2)} км`,{defaultValue:200,log:true,when:()=>free()&&this.freeFormation==='compare'});
    }

    // ---- weather (free mode)
    const w = sec('ПОГОДА', free);
    buttons(w, [...WEATHER_ORDER.map(k => [k, WEATHER[k].name]), ['auto', 'Сама меняется']], (id) => this.weather === id,
      (id) => { this.weather = id; this.rainAmount = -1; this.cloudCover = -1; this.cloudBase = 0; this.visibilityKm = 0; this.seaWind = -1; this.swell = -1; this.wind = 0; });
    slider(w, 'Ветер', () => this.wind, (x) => { this.wind = x; }, 0, 35, 0.5, (x) => x > 0 ? `${x} м/с` : 'авто', { key:'wind' });
    slider(w, 'Ветер от', () => this.windBearing, (x) => { this.windBearing = x; }, 0, 359, 1, (x) => `${Math.round(x)}°`, { key:'windBearing' });
    const more = document.createElement('details'); more.className = 'p-more';
    const sum = document.createElement('summary'); sum.textContent = 'Подробно: осадки, облака, волнение'; more.append(sum); w.append(more);
    select(more, 'Смена погоды', [['0', 'Сразу'], ['5', 'Мягко · 5 с'], ['60', 'Фронт · 1 мин'], ['240', 'Фронт · 4 мин']], () => this.weatherTransition, (v) => { this.weatherTransition = +v; });
    slider(more, 'Дождь', () => this.rainAmount, (x) => { this.rainAmount = x; }, -1, 1, .05, (x) => x < 0 ? 'по погоде' : `${(x * 12).toFixed(1)} мм/ч`, { key:'rainAmount' });
    slider(more, 'Облачность', () => this.cloudCover, (x) => { this.cloudCover = x; }, -1, 1, .05, (x) => x < 0 ? 'по погоде' : `${Math.round(x * 100)}%`, { key:'cloudCover' });
    slider(more, 'Низ облаков', () => this.cloudBase, (x) => { this.cloudBase = x; }, 0, 3000, 50, (x) => x === 0 ? 'по погоде' : `${x} м`, { key:'cloudBase' });
    slider(more, 'Видимость', () => this.visibilityKm, (x) => { this.visibilityKm = x; }, 0, 60, .5, (x) => x === 0 ? 'по погоде' : `${x} км`, { key:'visibilityKm' });
    slider(more, 'Ветровое море', () => this.seaWind, (x) => { this.seaWind = x; }, -1, 30, .5, (x) => x < 0 ? 'с инерцией' : `${x} м/с`, { key:'seaWind' });
    slider(more, 'Интенсивность зыби', () => this.swell, (x) => { this.swell = x; }, -1, 3, .1, (x) => x < 0 ? 'по погоде' : `${x.toFixed(1)}×`, { key:'swell' });
    hint(more, 'При «с инерцией» крупные волны сохраняются после смены ветра, как в море. Дождь, облака и видимость — условия сцены; время суток их не предсказывает.');

    // ---- time (free mode)
    const t = sec('ВРЕМЯ', free);
    const PRESETS = ['dawn', 'morning', 'noon', 'afternoon', 'golden', 'sunset', 'dusk', 'night'];
    slider(t, 'Час', () => app.env.hours, (x) => { this.time = this.time === 'flow' ? 'flow' : 'custom'; this.hours = x; }, 0, 23.95, 0.05,
      (x) => `${String(Math.floor(x)).padStart(2, '0')}:${String(Math.floor((x % 1) * 60)).padStart(2, '0')}`, { key:'hours' });
    slider(t, 'Дата', () => this.dayOfYear, (x) => { this.dayOfYear = x; }, 1, 365, 1, (x) => dayLabel(x), { key:'dayOfYear', when: () => this.time !== 'realtime' });
    select(t, 'Часы', [['realtime', 'Как на устройстве'], ['flow', 'Идут от выбранного часа'], ['custom', 'Остановлены'], ['cycle', 'Сутки по кругу']], () => PRESETS.includes(this.time) ? 'custom' : this.time, (v) => { this.time = v; this.hours = app.env.hours; });
    buttons(t, PRESETS.map(k => [k, TIME_LABELS[k]]), (id) => this.time === id, (id) => { this.time = id; this.timeRate = 1; });
    select(t, 'Ход часов', [['1', '×1'], ['30', '×30'], ['120', '×120'], ['600', '×600']], () => this.timeRate, (v) => { this.hours = app.env.hours; this.timeRate = Number(v); this.time = 'flow'; }, () => this.time === 'flow');
    slider(t, 'Минут на сутки', () => this.cycleMinutes, (x) => { this.cycleMinutes = x; }, 2, 1440, 1, (x) => x === 1440 ? '24 часа' : `${x} мин`, { key:'cycleMinutes', when: () => this.time === 'cycle' });
    hint(t, 'Рассвет, закат и ночь вычисляются для даты и места корабля. Ускорение часов не ускоряет волны и качку.');

    // ---- sea and place (free mode)
    const region = sec('МОРЕ', free);
    select(region, 'Район', [['auto', 'По кораблю'], ...Object.entries(REGIONS).map(([k, r]) => [k, r.name])], () => this.region, (v) => { this.region = v; this.customPosition = false; });
    select(region, 'Место', [['false', 'Центр района'], ['true', 'Координаты / с карты']], () => String(this.customPosition), (v) => { this.customPosition = v === 'true'; });
    slider(region, 'Широта', () => this.latitude, (x) => { this.latitude = x; }, -70, 70, .1, (x) => `${Math.abs(x).toFixed(1)}° ${x >= 0 ? 'с.' : 'ю.'}`, { key:'latitude', when: () => this.customPosition });
    slider(region, 'Долгота', () => this.longitude, (x) => { this.longitude = x; }, -180, 180, .1, (x) => `${Math.abs(x).toFixed(1)}° ${x >= 0 ? 'в.' : 'з.'}`, { key:'longitude', when: () => this.customPosition });
    slider(region, 'Прозрачность', () => this.waterVisibility, (x) => { this.waterVisibility = x; }, 0, 60, 1, (x) => x === 0 ? 'по району' : `${x} м`, { key:'waterVisibility' });
    slider(region, 'Вода', () => this.waterTemperature, (x) => { this.waterTemperature = x; }, -3, 32, .5, (x) => x < -2 ? 'по району' : `${x} °C`, { key:'waterTemperature' });

    // ---- camera
    const c = sec('РАКУРС',()=>!app.deep);
    const shotName = (s) => s.id === 'bridge' ? vessel.bridgeName ?? s.name : s.id === 'captainBridge' ? vessel.captainName ?? s.name : s.id==='forecastle'?vessel.forecastleName??s.name:s.deck ? vessel.deckViews?.[s.id]?.name ?? s.name : vessel.externalViews?.[s.id]?.name??s.name;
    // two groups: the free cameras and the shots round the ship, then the places on board
    const shots = SHOTS.filter((s) => (!s.deck || vessel.deckViews?.[s.id]) && (!s.finalOnly || app.ship.battleDamage));
    // (once she has gone over past 50°, or is gone, there is no deck to stand on: the places on board are not offered)
    const aboard = () => !(app.sinking?.active && (app.ship.sinkingList ?? 0) > 50);
    const shotButton = (s) => [s.id, shotName(s), s.id === 'formation' ? () => app.fleet.length > 1 : s.onboard ? aboard : null];
    buttons(c, [['orbit', 'Свободная'], ['fly', 'Свободный полёт'], ['director', 'Авто-смена'], ...shots.filter((s) => !s.onboard).map(shotButton)], (id) => this.camera === id, (id) => { this.camera = id; }, 'two');
    hint(c, 'На борту · глаза человека, стоящего на палубе:', aboard);
    hint(c, 'Корабль лёг на борт — на палубе больше нельзя стоять: виды с борта недоступны. Остаются общие виды, свободная камера и виды с других кораблей.', () => !aboard());
    buttons(c, shots.filter((s) => s.onboard).map(shotButton), (id) => this.camera === id, (id) => { this.camera = id; }, 'two');
    // the final scenes: the sinking ship from the others there (their bridges) and from beside the aircraft
    const others = [...app.fleet.map((x, i) => 'ship:' + i), ...(app.aircraft?.planes ?? []).map((x, i) => 'air:' + i)].map((id) => app.vesselTarget(id)).filter((t) => t && app.seenFrom(t));
    if (others.length && (app.ship.battleDamage || SCENARIOS[this.scenario])) {
      hint(c, 'Со стороны · с мостиков других кораблей и с самолётов (колесо — бинокль):');
      buttons(c, others.map((t) => [t.id, t.name]), (id) => this.camera === 'from' && this.fromId === id, (id) => { this.camera = 'from'; this.fromId = id; }, 'two');
    }
    select(c, 'Поле зрения', VIEW_FOV_LABELS, () => this.viewFov, (v) => { this.viewFov = v; if (VIEW_FOV[v]) { this.bridgeFov = VIEW_FOV[v]; app.rig.freeFov = verticalFov(VIEW_FOV[v]); this.onFreeChange?.(); } });
    hint(c, 'Чтобы корабль был своего настоящего размера, поле зрения должно быть тем углом, под которым вы видите сам экран: тогда картинка — окно в сцену. Шире — видно больше, но всё мельче и дальше.');
    slider(c, 'Приближение', () => this.zoom, (x) => { this.zoom = x; }, ZOOM_MIN, ZOOM_MAX, 0.01, (x) => `×${x.toFixed(x < 10 ? 2 : 1)}`, { key:'zoom', log: true });
    select(c, 'Дымка при приближении', [['false', 'Настоящая · как в бинокль'], ['true', 'Как подойти ближе']], () => String(!!this.clearZoom), (v) => { this.clearZoom = v === 'true'; });
    hint(c, 'В бинокль воздух между вами и кораблём остаётся: за 10 км при видимости 20 км корабль бледный, как бы сильно ни приблизить. «Как подойти ближе» — дымка считается по расстоянию, делённому на приближение: ×100 с 10 км — как со 100 м.', () => !!this.clearZoom || Number(this.zoom) > 3);
    const onboard = () => this.camera === 'director' || !!SHOTS.find((s) => s.id === this.camera)?.onboard;
    select(c, 'Камера', [['course', 'Рядом, по среднему курсу'], ['world', 'Рядом, сохранять направление'], ['ship', 'Вместе с курсом корабля']], () => this.cameraFollow, (v) => { this.cameraFollow = v; }, () => this.camera !== 'fly' && !SHOTS.find((s) => s.id === this.camera)?.onboard);
    slider(c, 'FOV мостика', () => this.bridgeFov, (x) => { this.bridgeFov = x; this.viewFov = 'custom'; }, 20, 95, 1, (x) => `${x.toFixed(0)}° гор.`, { key:'bridgeFov', when: () => onboard() && this.viewFov === 'custom' });
    slider(c, 'Качка взгляда', () => this.cameraMotion, (x) => { this.cameraMotion = x; }, 0, 1, 0.05, (x) => `${Math.round(x * 100)}%`, { key:'cameraMotion', when: onboard });
    hint(c, 'Приближение сужает поле зрения, как бинокль: ×7 — морской бинокль 7×50.', onboard);
    this.buildFreeCamera(c, refreshers, slider);
    select(c, 'Свет', [['true', 'Солнце на видимый борт'], ['false', 'Курс как есть']], () => String(this.sunLighting), (v) => { this.sunLighting = v === 'true'; }, () => free() && this.camera === 'director');

    this.buildPhotoViews(sec, refreshers);

    // (the Re.2005 controls are kept for ?vessel=re2005 only)
    if (app.flying) {
      const air = sec('САМОЛЁТ');
      select(air, 'Re.2005 в небе', [['false','Нет'],['true','Кружит над морем']], () => String(!!this.plane), v=>{this.plane=v==='true';}, () => !app.flying);
      select(air, 'Полёт', [['straight','Прямо, сквозь облака'],['circle','Вираж']], () => this.planeTurn, v=>{this.planeTurn=v;}, () => !!app.flying);
      slider(air, 'Курс', () => this.planeCourse, (x) => { this.planeCourse = x; }, 0, 359, 1, (x) => `${x}°`, { key:'planeCourse', when: () => !!app.flying && this.planeTurn !== 'circle' });
      slider(air, 'Высота', () => this.planeAltitude, (x) => { this.planeAltitude = x; }, 30, 8000, 10, (x) => `${x} м`, { key:'planeAltitude', when: () => this.plane || !!app.flying });
      slider(air, 'Скорость', () => this.planeSpeed, (x) => { this.planeSpeed = x; }, 250, 630, 5, (x) => `${x} км/ч`, { key:'planeSpeed', when: () => this.plane || !!app.flying });
      slider(air, 'Радиус виража', () => this.planeRadius, (x) => { this.planeRadius = x; }, .8, 10, .1, (x) => `${(+x).toFixed(1)} км`, { key:'planeRadius', when: () => this.plane || (!!app.flying && this.planeTurn === 'circle') });
      hint(air, 'Камера «Орбита» следует за самолётом: мышью вращать, колесом приближать. Re.2005 Sagittario: максимум ~628 км/ч на 6950 м.', () => this.plane || !!app.flying);
    }

    // ---- the final scene played on: the capsize and the plunge (sinking.js)
    // (played from the scene bar at the foot of the screen, game.js: ▶ / ❚❚, ×1 ×4 ×12, ⟲, down to the bottom)
    const sk = sec('ЗАТОПЛЕНИЕ · ХРОНОЛОГИЯ', () => !!app.sinking && !app.deep);
    hint(sk, 'Пуск, пауза, скорость и переход к останкам — кнопки внизу экрана; Пробел — пуск и пауза.');
    // the scene's own account (sinking.js), shown once the sinking for this ship exists
    const skHint = hint(sk, '');
    refreshers.push(() => { skHint.textContent = app.sinking?.plan.hint ?? ''; });

    const bottom=sec('МЕСТО ОСТАНКОВ · 2 × 2 КМ',()=>!!app.deep);
    const isB=()=>app.ship.id==='bismarck',isY=()=>app.ship.id==='yamato';
    // (the state of the wreck - after the sinking, as found, today - the water and the way back: the scene bar)
    hint(bottom,'Год состояния останков, вода и возврат к бою — кнопки внизу экрана.',()=>!!app.deep);
    buttons(bottom,[['overview','Общий вид'],['bow','Нос'],['anton','Барбет «Антон»'],['bruno','Барбет «Бруно»'],['bridge','Надстройка'],['caesar','Барбет «Цезарь»'],['dora','Барбет «Дора»'],['stern','Облом кормы'],['debris','Выпавшая башня']],
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&isB());
    buttons(bottom,[['overview','Общий вид места'],['main','Кормовая часть'],['props','Винты и рули'],['stern','Корма'],['gash','Пробоина 32 м',()=>YAMATO_STEPS.hole],['broken','Излом кормовой части'],['bow','Носовая часть'],['forebreak','Барбет № 1'],['mast','Обломки грот-мачты'],['tower','Верх мостика'],['no1','Башня № 1'],['no2','Башня № 2'],['no3','Башня № 3'],['debris','Поле обломков']],
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&isY());
    // (Taihō and Shinano: hypothetical wrecks, wreck-carriers.js)
    const isC=()=>app.ship.id==='taiho'||app.ship.id==='shinano';
    buttons(bottom,[['overview','Общий вид останков'],['main','Корпус вверх килем'],['bow','Отделённый нос'],['props','Винты и валы'],['stern','Кормовая палуба'],['mast','Мачта'],['bridge','Обломки надстройки']],
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&app.ship.id==='scharnhorst');
    buttons(bottom,[['overview','Общий вид'],['bow','Нос'],['stern','Корма'],['island','Остров'],['deck','Полётная палуба'],['debris',()=>app.ship.id==='shinano'?'Сорванный остров':'Упавшая мачта']].map(([id,n])=>[id,typeof n==='function'?n():n]),
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&isC());
    // (Akagi and Kaga: found in 2019, surveyed in 2023, wreck-midway.js)
    const isM=()=>app.ship.id==='akagi'||app.ship.id==='kaga',isA=()=>app.ship.id==='akagi',isK=()=>app.ship.id==='kaga';
    buttons(bottom,[['overview','Общий вид'],['bow','Нос'],['stern','Корма'],['middle','Смятые ангары в корме',isA],['middle','Открытый корпус',isK],
      ['island','Остров',isA],['exhaust','Борт у дымохода',isA],['fold','Вывернутая палуба',isA],['hole','Пробоина у кормы',isK],['casemates','Казематы',isK],
      ['deck','Сверху'],['debris','Лист палубы у левого борта',isA],['debris','Длинный обломок палубы',isK]],
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&isM());
    // (H-44 and A-150: never built, their wrecks invented, wreck-hypo.js)
    buttons(bottom,[['overview','Общий вид'],['keel','Днище вверх'],['bow','Нос'],['holes','Торпедные пробоины'],['break','Излом корпуса'],['stern','Оторванная корма'],['turret','Выпавшая башня']],
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&app.ship.id==='hannover');
    buttons(bottom,[['overview','Общий вид'],['holes','Пробоины левого борта'],['break','Излом у барбета № 1'],['bow','Оторванный нос'],['barbettes','Пустые барбеты'],['superstructure','Надстройка на грунте'],['tower','Верх башни-надстройки'],['stern','Корма'],['turret','Башня главного калибра']],
      id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep&&app.ship.id==='satsuma');
    buttons(bottom,[['site','Весь участок'],['top','Над местом гибели'],['surface','У поверхности']],id=>app.abyss?.viewId===id,id=>app.abyss?.view(id),'two',()=>!!app.deep);
    slider(bottom,'Дистанция камеры',()=>app.rig.orbit.tDist,x=>{app.rig.orbit.tDist=x;},.5,12000,.1,
      x=>x<1000?`${Math.round(x)} м`:`${(x/1000).toFixed(2)} км`,{log:true,defaultValue:255,when:()=>!!app.deep});
    hint(bottom,'Одна свободная камера над водой и под ней. Колесо — ближе/дальше, ЛКМ — вращение, Shift + ЛКМ — перемещение. Скройте воду, чтобы видеть дно сверху. Глубина и масштаб настоящие; освещение без воды условное.',()=>!!app.deep);
    const bottomHint=hint(bottom,'');
    refreshers.push(()=>{bottomHint.textContent=WRECK_PLANS[app.ship.id]?.hint??'';});

    // ---- ship
    const s = sec('КОРАБЛЬ',()=>!app.deep);
    const shipSkins=(app.skinList??[]).filter(k=>(k.vessel??'bismarck')===app.ship.id);
    if (shipSkins.length) {
      select(s, 'Окраска', [['auto', 'По сцене'], ...shipSkins.map((k) => [k.id, k.name])], () => this.skinChoice(app.ship.id), (v) => { this.skinByVessel[app.ship.id]=v;if(app.ship.id==='bismarck')this.skin=v; });
      const skinHint = hint(s, '');
      refreshers.push(() => { const k = app.skinList?.find((x) => x.id === app.skinId); skinHint.textContent = k ? `${k.note}${k.fictional ? ' · не историческая окраска' : ''}` : ''; });
    }
    hint(s, 'Время, место и погода сцены закреплены. В финальных состояниях повреждения и положения орудий частично реконструированы; огонь можно скрыть для осмотра.', () => !free());
    select(s, 'Пожары и дым', [['true','Показать'],['false','Скрыть для осмотра']], () => String(this.battleFire), v=>{this.battleFire=v==='true';},()=>!!app.ship.battleDamage);
    select(s, 'Дым пожаров', [['true','Показать'],['false','Только пламя']], () => String(this.battleSmoke), v=>{this.battleSmoke=v==='true';},()=>!!app.ship.battleDamage&&this.battleFire);
    select(s, 'Люди на палубе', [['true','Погибшие, раненые, уцелевшие'],['false','Скрыть']], () => String(this.casualties), v=>{this.casualties=v==='true';},()=>!!app.ship.battleDamage);
    select(s, 'Корабли и самолёты рядом', [['true','Реконструкция окружения'],['false','Только гибнущий корабль']], () => String(this.finalFleet!==false), v=>{this.finalFleet=v==='true';},()=>!!app.ship.battleDamage);
    select(s, 'Движение', [['historical', 'Как в сцене'], ['manual', 'Телеграф и руль'], ['straight', 'Прямой курс'], ['port', 'Циркуляция влево'], ['starboard', 'Циркуляция вправо']], () => this.movement, (v) => { this.movement = v; }, free);
    slider(s, 'Ход', () => this.shipSpeed, (x) => { this.shipSpeed = x; }, 0, vessel.maxSpeed, 0.5, (x) => `${x} уз`, { key:'shipSpeed', when: () => free() && this.movement !== 'manual' });
    slider(s, 'Дым', () => this.smoke, (x) => { this.smoke = x; }, 0, 2, 0.05, (x) => `${Math.round(x * 100)}%`, { key:'smoke', when: free });
    select(s, 'Экипаж', [['true', 'На местах'], ['false', 'Скрыть']], () => String(this.crew), (v) => { this.crew = v === 'true'; }, () => !app.ship.battleDamage);
    slider(s, 'Вахта на палубе', () => this.crewDensity, (x) => { this.crewDensity = x; }, 0, 1, .1, (x) => `${Math.round(x * 100)}%`, { key:'crewDensity', when: () => this.crew && free() });
    select(s, 'Ночные огни', [['auto', 'Затемнение (как в войну)'], ['navigation', 'Ходовые огни · не исторично'], ['service', 'Свет в помещениях · не исторично'], ['harbour', 'Мирное освещение · не исторично']], () => this.nightLights === 'blackout' ? 'auto' : this.nightLights, (v) => { this.nightLights = v; }, free);

    const im = sec('ИЗОБРАЖЕНИЕ');
    select(im, 'Качество', Object.keys(QUALITY).map(k => [k, QUALITY_LABELS[k]]), () => this.quality, (v) => { this.quality = v; this.save(); location.reload(); });
    slider(im, 'Масштаб', () => this.renderScale, (x) => { this.renderScale = x; }, 0.5, 1, 0.05, (x) => `${Math.round(x * 100)}%`, { key:'renderScale' });
    // the frame cap: above 60 the sea looks the same, while the laptop draws (and heats) for every frame
    // (kept to a whole number of the display's refreshes, pacing.js: on 144 Hz "60" is every 2nd refresh, 72 a second)
    select(im, 'Частота кадров', [['30', '≈30 к/с · тише и холоднее'], ['60', '≈60 к/с'], ['90', '≈90 к/с'], ['0', 'Каждое обновление экрана']], () => String(this.frameCap), (v) => { this.frameCap = +v; });
    select(im, 'Разрешение', [['true', 'Само снижается, если кадр не успевает'], ['false', 'Всегда полное']], () => String(this.dynamicResolution !== false), (v) => { this.dynamicResolution = v === 'true'; });
    const fpsHint=hint(im,'Измеряю частоту кадров…');
    refreshers.push(()=>{
      const pc=app.pacing,hz=pc?Math.round(pc.hz):0;
      const pace=pc?` · экран ${hz} Гц, кадр каждые ${pc.every} обновл.${pc.scale<.995?` · разрешение ${Math.round(pc.scale*100)}%`:''}${pc.gpu!==null?` · GPU ${pc.gpu.toFixed(1)} мс, CPU ${pc.cpu.toFixed(1)} мс`:''}`:'';
      fpsHint.textContent=app.paused?'На паузе':app.measuredFps?`${app.measuredFps.toFixed(0)} FPS · ${app.measuredFrameMs.toFixed(1)} мс/кадр${pace}`:'Измеряю частоту кадров…';});
    {
      let gpu = '';
      try { const gl = app.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch { /* not exposed */ }
      const name = gpu.match(/^ANGLE \([^,]*, ([^(]*?)\s*(\(0x[0-9a-fA-F]+\))?\s*(Direct3D|OpenGL|Vulkan)/)?.[1] ?? gpu;
      const software = /SwiftShader|llvmpipe|Basic Render|WARP/i.test(gpu);
      if (gpu) hint(im, software ? `Видеокарта не используется (${name}): вся графика считается процессором. Проверьте драйвер видеокарты.` : `Видеокарта: ${name}`);
    }
    slider(im, 'Экспозиция', () => this.exposure, (x) => { this.exposure = x; }, -2, 2, 0.1, (x) => (x > 0 ? '+' : '') + x.toFixed(1), { key:'exposure' });
    slider(im, 'Зерно', () => this.grain, (x) => { this.grain = x; }, 0, 0.08, 0.005, (x) => x.toFixed(3), { key:'grain' });

    const a = sec('ЗВУК');
    select(a, 'Звук', [['true', 'Вкл'], ['false', 'Выкл']], () => String(this.audio), (v) => { this.audio = v === 'true'; app.audio.unlock(); });
    for (const [label, key] of [['Громкость', 'volume'], ['Море и дождь', 'seaVolume'], ['Ветер', 'windVolume'], ['Машины', 'engineVolume']])
      slider(a, label, () => this[key], (x) => { this[key] = x; }, 0, 1, 0.05, (x) => `${Math.round(x * 100)}%`, { key, when: () => this.audio });

    this.refreshPanel = () => refreshers.forEach(f => f());
    this.refreshPanel();
    document.getElementById('panel-close').addEventListener('click', () => app.game?.togglePanel(false));
    setInterval(() => { if (app.game?.panelOpen ?? true) this.refreshPanel(); }, 500);
  }
}

// "5 мая" for a day of the year (a non-leap year)
function dayLabel(d) {
  const date = new Date(Date.UTC(2001, 0, Math.round(d)));
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
