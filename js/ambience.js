// Synthesised marine soundscape: decorrelated noise, spatial wash, machinery and delayed thunder; and the events of
// the final scenes (event(): blasts, torpedo hits, the hull going over; planes(): aircraft overhead).
import * as THREE from 'three';

// Recordings used in place of (or under) the synthesis. file: in the project; rate: playback rate; gain. Each
// entry's source and licence are in assets/audio/SOURCES.md.
const SAMPLES = {
  // a real detonation: the National Park Service's recording of explosive ordnance destroyed on the beach at Cape
  // Hatteras (public domain). A small charge close by: played at less than half speed, its crack and the echo
  // off the ground become the deeper, longer report of a far larger blast, under the synthesised rolling.
  blast: { file: 'assets/audio/blast-nps-cape-hatteras-2020.mp3', rate: .45, gain: 1.5 },
};

export class AudioEngine {
  constructor(context = null) {
    this.ctx = context; this.enabled = false; this.volume = 0.6; this.paused = false;
    this.mix = { sea: 1, wind: 0.8, engine: 0.55 };
    this.lastThunder = -1; this.nextWash = 0; this.seed = 72941;
  }
  random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  setEnabled(on, volume) {
    this.enabled = !!on; this.volume = Math.max(0, Math.min(1, Number(volume) || 0));
    if (this.enabled) this.unlock(); this.updateMaster();
  }
  setPaused(paused) { if (this.paused !== paused) { this.paused = paused; this.updateMaster(); } }
  updateMaster() {
    if (this.master) this.master.gain.setTargetAtTime(this.enabled && !this.paused ? this.volume * 0.75 : 0, this.ctx.currentTime, 0.18);
  }
  unlock() {
    if (!this.enabled) return;
    if (!this.master) this.build();
    if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume().catch(() => {});
  }
  noiseBuffer(seconds, colour = 'pink', channels = 2) {
    const rate = 24000, n = Math.round(seconds * rate), b = this.ctx.createBuffer(channels, n, rate);
    for (let c = 0; c < channels; c++) {
      const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, brown = 0;
      for (let i = 0; i < n; i++) {
        const w = this.random() * 2 - 1;
        b0 = 0.99765 * b0 + 0.099046 * w; b1 = 0.963 * b1 + 0.2965164 * w; b2 = 0.57 * b2 + 1.0526913 * w;
        brown = (brown + w * 0.023) / 1.023;
        d[i] = colour === 'white' ? w * 0.38 : colour === 'brown' ? brown * 1.8 : (b0 + b1 + b2 + w * 0.1848) * 0.075;
      }
      // Crossfade into a lead-in which loopStart skips, avoiding a click at the join.
      const seam = 2400;
      for (let i = 0; i < seam; i++) {
        const t = i / (seam - 1);
        d[n - seam + i] = d[n - seam + i] * Math.cos(t * Math.PI / 2) + d[i] * Math.sin(t * Math.PI / 2);
      }
    }
    return b;
  }
  panner(refDistance) {
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = refDistance; p.maxDistance = 6000; p.rolloffFactor = 1; return p;
  }
  layer(buffer, type, frequency, q = 0.7, destination = this.bus) {
    const c = this.ctx, source = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    source.buffer = buffer; source.loop = true; source.loopStart = 0.1;
    filter.type = type; filter.frequency.value = frequency; filter.Q.value = q; gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(destination);
    source.start(0, 0.1 + this.random() * (buffer.duration - 0.3)); return { source, filter, gain };
  }
  build() {
    const c = this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    this.bus = c.createGain(); this.master = c.createGain(); this.master.gain.value = 0;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -8; this.limiter.knee.value = 6; this.limiter.ratio.value = 12;
    this.limiter.attack.value = 0.003; this.limiter.release.value = 0.24;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 24;
    this.medium=c.createBiquadFilter();this.medium.type='lowpass';this.medium.frequency.value=18000;
    this.bus.connect(hp).connect(this.medium).connect(this.limiter).connect(this.master).connect(c.destination);
    this.enginePosition = this.panner(85); this.enginePosition.connect(this.bus);
    this.bowPosition = this.panner(55); this.bowPosition.connect(this.bus);
    this.sea = this.layer(this.noiseBuffer(29, 'brown'), 'lowpass', 460);
    this.surf = this.layer(this.noiseBuffer(23), 'bandpass', 1100, 0.45);
    this.wind = this.layer(this.noiseBuffer(31), 'bandpass', 500, 0.5);
    this.rain = this.layer(this.noiseBuffer(19, 'white'), 'highpass', 2700);
    this.deckRain=this.layer(this.noiseBuffer(21,'pink'),'bandpass',1800,.7);
    this.rigging = this.layer(this.noiseBuffer(17), 'bandpass', 1050, 3.5);
    this.engine = this.layer(this.noiseBuffer(27, 'brown', 1), 'lowpass', 130, 0.6, this.enginePosition);
    this.washBuffer = this.noiseBuffer(8, 'pink', 1); this.thunderBuffer = this.noiseBuffer(12, 'brown', 1);
    this.whiteBuffer = this.noiseBuffer(6, 'white', 1); this.pinkBuffer = this.noiseBuffer(9, 'pink', 1); this.brownBuffer = this.noiseBuffer(30, 'brown', 1);
    this.crackleBuffer = this.crackles(7);
    this.loadSamples();
    this.tones = [1, 2, 3, 5].map((harmonic, i) => {
      const oscillator = c.createOscillator(), gain = c.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = 28 * harmonic; gain.gain.value = 0;
      oscillator.connect(gain).connect(this.enginePosition); oscillator.start();
      return { oscillator, gain, harmonic, level: [0.032, 0.013, 0.006, 0.002][i] };
    });
  }
  position(panner, p, t) {
    for (const [axis, value] of [['X', p.x], ['Y', p.y], ['Z', p.z]]) panner['position' + axis].setTargetAtTime(value, t, 0.06);
  }
  burst(buffer, destination, amplitude, frequency, start, duration, attack = 0.2) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buffer; f.type = 'lowpass'; f.frequency.value = frequency;
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(amplitude, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(f).connect(g).connect(destination);
    src.start(start, this.random() * Math.max(0, buffer.duration - duration - 0.1)); src.stop(start + duration + 0.05);
    src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
  }
  // the crackle of burning paint, cork, wood and cordite: sparse sharp ticks, each dying in a few milliseconds
  crackles(seconds) {
    const rate = 24000, n = Math.round(seconds * rate), b = this.ctx.createBuffer(1, n, rate), d = b.getChannelData(0);
    for (let i = 0; i < n;) {
      i += Math.floor(rate * (.003 + .05 * this.random() ** 2));
      const a = (.25 + .75 * this.random()) * (this.random() < .5 ? -1 : 1), len = Math.floor(rate * (.0015 + .009 * this.random()));
      for (let k = 0; k < len && i + k < n; k++) d[i + k] += a * Math.exp(-k / (len * .22)) * (this.random() * 2 - 1);
    }
    return b;
  }
  // The fires aboard (battle-damage.js fire sites): the roar of the burning and its crackle, from the nearest fire
  // above the water, louder near it (the panner); silent when the fires are hidden, under water or at the bottom.
  fires(app, t) {
    const ship = app.ship, sites = ship.battleFireSites ?? [];
    if (!this.fireVoice) {
      const p = this.panner(22); p.maxDistance = 4000; p.connect(this.bus);
      this.fireVoice = { p, roar: this.layer(this.brownBuffer, 'lowpass', 340, .7, p), crackle: this.layer(this.crackleBuffer, 'bandpass', 2400, .7, p) };
    }
    const v = this.fireVoice, w = new THREE.Vector3();
    let best = null, bd = Infinity, near = 0;
    if (app.settings.battleFire !== false && !app.deep && ship.root.visible) for (const f of sites) {
      w.fromArray(f.position); ship.model.localToWorld(w); if (w.y < .5) continue;
      const d = w.distanceTo(this.ear); if (d < 60) near += f.intensity ?? 1;
      if (d < bd) { bd = d; best = w.clone(); }
    }
    if (best) for (const [axis, value] of [['X', best.x], ['Y', best.y], ['Z', best.z]]) v.p['position' + axis].setTargetAtTime(value, t, .2);
    const k = best ? Math.min(1, .45 + near * .12) : 0;
    v.roar.gain.gain.setTargetAtTime(.55 * k, t, .6); v.crackle.gain.gain.setTargetAtTime(.32 * k, t, .6);
  }

  // a filtered noise burst of a given kind (lowpass, bandpass, highpass)
  shaped(buffer, destination, type, frequency, q, amplitude, start, duration, attack = .02) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buffer; f.type = type; f.frequency.value = frequency; f.Q.value = q;
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(amplitude, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    src.connect(f).connect(g).connect(destination);
    src.start(start, this.random() * Math.max(0, buffer.duration - duration - 0.1)); src.stop(start + duration + 0.05);
    src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
  }
  // a soft saturation (tanh): the harmonics of a low boom, which small speakers can play
  saturator(drive = 2.6) {
    if (!this.satCurve) {
      const n = 2048, curve = new Float32Array(n), norm = Math.tanh(drive);
      for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.tanh(drive * x) / norm; }
      this.satCurve = curve;
    }
    const w = this.ctx.createWaveShaper(); w.curve = this.satCurve; w.oversample = '2x'; return w;
  }
  // a recording played once, at a rate (below 1: lower and longer, as a larger blast is)
  sample(buffer, destination, rate, amplitude, start) {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
    src.buffer = buffer; src.playbackRate.value = rate; g.gain.value = amplitude;
    src.connect(g).connect(destination); src.start(start);
    src.onended = () => { src.disconnect(); g.disconnect(); };
  }
  // recordings listed in SAMPLES, decoded once the sound is first switched on (none listed: synthesis alone)
  loadSamples() {
    this.samples = {};
    for (const [name, spec] of Object.entries(SAMPLES))
      fetch(spec.file).then((r) => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then((b) => this.ctx.decodeAudioData(b)).then((buffer) => { this.samples[name] = { ...spec, buffer }; })
        .catch(() => {});
  }
  // a gliding tone: the deep thump of an underwater blast, the groan of a straining hull
  glide(type, f0, f1, destination, amplitude, start, duration, attack = .01, band = null) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, start); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), start + duration);
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(amplitude, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    o.connect(g);
    let f = null;
    if (band) { f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = band[0]; f.Q.value = band[1]; g.connect(f).connect(destination); }
    else g.connect(destination);
    o.start(start); o.stop(start + duration + .05);
    o.onended = () => { o.disconnect(); g.disconnect(); f?.disconnect(); };
  }

  // The events of the final scenes (sinking.js): each from its own place in the world, heard after the time the
  // sound takes to come - 343 m/s through the air; with the camera under the water 1,480 m/s through it, a blast
  // or a torpedo then far louder and the rest muffled. The air takes the high notes off over distance.
  // kinds: explosion (magazines), torpedo (a hit), crash (a gunhouse tearing out, gear breaking loose inside),
  // splash (something heavy into the sea), groan (the hull straining as she rolls), boil (her air escaping as she
  // goes under). Synthesised; the character of each is a reconstruction, not a recording.
  event(kind, at, scale = 1) {
    if (!this.master || !this.enabled || this.paused || !this.ear) return;
    const c = this.ctx, r = this.ear.distanceTo(at), under = this.underwater;
    // (a magazine explosion's shock runs faster than sound for its first few hundred metres: heard when its front,
    // drawn on the sea, reaches the camera - effects.js shockRadius)
    let delay = r / (under ? 1480 : 343);
    if (kind === 'explosion' && !under) { const R0 = 120 * Math.cbrt(scale); for (let i = 0; i < 6; i++) delay = Math.max(0, (r - R0 * (1 - Math.exp(-delay / .25))) / 343); }
    const t = c.currentTime + delay + .02, k = scale * (under && (kind === 'explosion' || kind === 'torpedo') ? 2.4 : 1);
    const ref = { explosion: 450, torpedo: 160, crash: 80, splash: 70, groan: 90, boil: 90 }[kind] ?? 80;
    const p = this.panner(ref); p.maxDistance = 30000;
    for (const [axis, v] of [['X', at.x], ['Y', at.y], ['Z', at.z]]) p['position' + axis].value = v;
    const air = c.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = under ? 1100 : Math.max(450, 18000 / (1 + r / 260));
    air.connect(p).connect(this.bus);
    const R = () => this.random(), W = this.whiteBuffer, P = this.pinkBuffer, B = this.brownBuffer;
    let length = 6;
    if (kind === 'explosion') {
      // A battleship's magazines: hundreds of tonnes of propellant and shells going up within a second or two.
      // Heard from a few hundred metres to a few kilometres: the shock arrives as one enormous crack and boom,
      // then the roar of the fireball, then half a minute of rolling thunder - the blast coming back off the sea,
      // the cloud base and the column of smoke - with shells and cordite cooking off in it. The energy of a blast
      // this size lies low, tens of hertz; a laptop's speakers give next to nothing below ~150 Hz, so the low
      // part also goes through a soft saturation: its harmonics carry the weight of the boom on small speakers
      // as they do in a recording of a real one played back on them.
      const sat = this.saturator(); sat.connect(air);
      // a recorded blast (assets/audio, SAMPLES below), pitched down towards the size of the magazines
      const rec = this.samples?.blast;
      if (rec) this.sample(rec.buffer, air, rec.rate, rec.gain * k, t);
      this.shaped(W, air, 'highpass', 1500, .7, (rec ? .4 : .9) * k, t, .35, .001);
      this.glide('sine', 72, 22, sat, 1.5 * k, t, 2.4, .004);
      this.shaped(B, sat, 'lowpass', 240, .7, 1.9 * k, t + .01, 6.5, .02);
      // the roar of the fireball, where small speakers and the ear are sensitive
      this.shaped(P, air, 'bandpass', 360, .6, 1.2 * k, t + .05, 7, .08);
      this.shaped(P, air, 'lowpass', 1300, .7, .65 * k, t + .04, 3.5, .03);
      // the rolling: echoes off the sea, the cloud base and the column, each a little later, longer and weaker
      for (let i = 0; i < 11; i++) {
        const d = .9 + i * (1.1 + 1.3 * R()) + .6 * R(), a = Math.max(.2, 1 - .075 * i) * (.6 + .5 * R()) * k;
        this.shaped(B, sat, 'bandpass', 60 + 120 * R(), .9, a, t + d, 3.5 + 3 * R(), .35 + .6 * R());
        this.shaped(P, air, 'bandpass', 150 + 220 * R(), .8, .42 * a, t + d + .1, 3 + 2 * R(), .3 + .5 * R());
      }
      this.shaped(B, sat, 'lowpass', 150, .7, .9 * k, t + .8, 28, 2.5);
      // shells and charges cooking off in the fire for a while after
      for (let i = 0; i < 10; i++) {
        const d = 2 + R() * 24;
        this.shaped(B, sat, 'lowpass', 300 + 450 * R(), .7, (.3 + .5 * R()) * k, t + d, 2.4, .004);
        this.shaped(W, air, 'highpass', 1100 + 1600 * R(), .7, (.1 + .22 * R()) * k, t + d, .28, .001);
      }
      setTimeout(() => sat.disconnect(), (t - c.currentTime + 40) * 1000);
      length = 36;
    } else if (kind === 'torpedo') {
      // a deep, muffled thud through the hull and the sea; the column of water rising and falling back
      this.glide('sine', 75, 26, air, 1.1 * k, t, .9, .004);
      this.shaped(B, air, 'lowpass', 240, .7, 1.1 * k, t, 2.8, .01);
      this.shaped(P, air, 'bandpass', 1400, .6, .45 * k, t + .3, 2.6, .35);
      this.shaped(W, air, 'bandpass', 2200, .5, .32 * k, t + 2.3, 4.5, .5);
      length = 8;
    } else if (kind === 'crash') {
      this.shaped(B, air, 'lowpass', 420, .7, .75 * k, t, 1.6, .004);
      this.shaped(W, air, 'bandpass', 2600, 1.2, .28 * k, t, .5, .002);
      this.glide('sawtooth', 120 + 60 * R(), 60, air, .12 * k, t, .9, .005, [380, 4]);
      length = 3;
    } else if (kind === 'splash') {
      this.glide('sine', 60, 32, air, .7 * k, t, .6, .004);
      this.shaped(P, air, 'bandpass', 900, .5, .8 * k, t, 2.4, .02);
      this.shaped(W, air, 'bandpass', 2400, .5, .3 * k, t + .9, 3.2, .5);
      length = 5;
    } else if (kind === 'groan') {
      // steel under load: a low, gliding, resonant moan, now and then a sharp creak
      const f = 32 + 40 * R(), d = 1.8 + 2.4 * R();
      this.glide('sawtooth', f, f * (.7 + .6 * R()), air, .35 * k, t, d, .5, [140 + 180 * R(), 7]);
      this.glide('sawtooth', f * 1.51, f * 1.2, air, .12 * k, t + .2, d * .8, .4, [420 + 300 * R(), 9]);
      if (R() < .5) this.shaped(P, air, 'bandpass', 700 + 900 * R(), 8, .2 * k, t + R() * d, .35, .01);
      length = d + 1;
    } else if (kind === 'boil') {
      // the air of the hull coming up: a low roar under the surface, and bubbles bursting for a long time
      this.shaped(B, air, 'lowpass', 260, .7, .8 * k, t, 26, 3);
      for (let i = 0; i < 70; i++) this.shaped(P, air, 'bandpass', 250 + 700 * R(), 4, (.08 + .14 * R()) * k, t + R() * 24, .12 + .3 * R(), .01);
      length = 28;
    }
    setTimeout(() => { air.disconnect(); p.disconnect(); }, (t - c.currentTime + length + 1) * 1000);
  }

  // The aircraft over Yamato (aircraft.js), each from where it is: the drone of the radial engine and the beat of
  // its propeller, pitched up as it comes and down as it goes (Doppler), louder near. Only while they fly.
  planes(app, t) {
    const air = app.aircraft, list = air?.planes ?? [], flying = !!air?.group.visible && !(app.layout === 'final' && !app.scenario?.coast);
    this.planeVoices ??= [];
    while (this.planeVoices.length < list.length) {
      const c = this.ctx, p = this.panner(140), g = c.createGain(), lp = c.createBiquadFilter(); p.maxDistance = 20000;
      lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = 0; g.connect(lp).connect(p).connect(this.bus);
      const engine = c.createOscillator(), prop = c.createOscillator(), eg = c.createGain(), pg = c.createGain();
      engine.type = 'sawtooth'; prop.type = 'triangle'; eg.gain.value = .5; pg.gain.value = .9;
      engine.connect(eg).connect(g); prop.connect(pg).connect(g); engine.start(); prop.start();
      this.planeVoices.push({ p, g, lp, engine, prop, last: null });
    }
    this.planeVoices.forEach((v, i) => {
      const a = list[i], pos = a?.node?.getWorldPosition(new THREE.Vector3());
      if (!pos || !flying) { v.g.gain.setTargetAtTime(0, t, .3); v.last = null; return; }
      for (const [axis, value] of [['X', pos.x], ['Y', pos.y], ['Z', pos.z]]) v.p['position' + axis].setTargetAtTime(value, t, .05);
      const r = this.ear.distanceTo(pos), rate = v.last === null ? 0 : (r - v.last.r) / Math.max(1e-3, t - v.last.t); v.last = { r, t };
      const doppler = 343 / (343 + THREE.MathUtils.clamp(rate, -150, 150));
      // a Wright R-2600 / P&W R-2800 at cruising power (~2,100 rpm): a radial's firing note; a three-bladed
      // propeller geared down about 0.5: blade passing ~55 Hz (illustrative)
      v.engine.frequency.setTargetAtTime(122 * doppler, t, .1); v.prop.frequency.setTargetAtTime(55 * doppler, t, .1);
      v.lp.frequency.setTargetAtTime(Math.max(300, 9000 / (1 + r / 300)), t, .2);
      v.g.gain.setTargetAtTime(.22, t, .3);
    });
  }

  thunder(distance) {
    if (!this.master || !this.enabled) return;
    const t = this.ctx.currentTime + distance / 343;
    this.burst(this.thunderBuffer, this.bus, 1.2 / (1 + distance / 2500), 180 + 1400 / (1 + distance / 800), t, 9, 0.14 + distance / 16000);
  }
  update(dt, app) {
    if (!this.master || !this.enabled || this.paused) return;
    const t = this.ctx.currentTime, env = app.env, ship = app.ship, camera = app.camera;
    const aim = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    camera.getWorldDirection(aim); const listener = this.ctx.listener;
    for (const axis of ['x', 'y', 'z']) {
      const suffix = axis.toUpperCase();
      listener['position' + suffix].setValueAtTime(camera.position[axis], t);
      listener['forward' + suffix].setValueAtTime(aim[axis], t);
      listener['up' + suffix].setValueAtTime(up[axis], t);
    }
    this.position(this.enginePosition, ship.root.position, t);
    this.position(this.bowPosition, new THREE.Vector3(0, 2, ship.zMax - 12).applyMatrix4(ship.root.matrixWorld), t);
    const near = Math.exp(-Math.max(camera.position.y - 2, 0) / 45), wind = env.wind, rain = env.rain ?? env.cur.rain;
    const relativeWind = Math.hypot(Math.cos(env.windDir) * wind - ship.velocity.x, Math.sin(env.windDir) * wind - ship.velocity.z);
    const onboard = app.rig.mode === 'director' && app.rig.shot?.onboard;
    // These bridge stations are open galleries. Shielding depends on whether the
    // observer is on the leeward side of the superstructure, not an indoor preset.
    const local=ship.root.worldToLocal(camera.position.clone());
    const relative=new THREE.Vector3(Math.cos(env.windDir)*wind-ship.velocity.x,0,Math.sin(env.windDir)*wind-ship.velocity.z).applyAxisAngle(new THREE.Vector3(0,1,0),-ship.heading);
    const lee=onboard&&local.x*relative.x>0;
    const shelter=lee?.48:onboard?.86:1;
    const underwater=camera.position.y<(app.rig.waterHeight??0)-.1;
    // (where the events are heard from: event(), planes())
    this.ear = camera.position.clone(); this.underwater = underwater;
    this.planes(app, t); this.fires(app, t);
    this.medium.frequency.setTargetAtTime(underwater?650:18000,t,.2);
    const air=underwater?.025:1;
    const swell = 0.72 + 0.18 * Math.sin(t * 0.39 + Math.sin(t * 0.071)) + 0.1 * Math.sin(t * 0.23 + 1.2);
    const g = (layer, value, seconds = 0.5) => layer.gain.gain.setTargetAtTime(Math.max(0, value), t, seconds);
    g(this.sea, (0.42 + env.waveWind * 0.029) * (0.5 + 0.5 * near) * swell * this.mix.sea);
    g(this.surf, (0.05 + env.waveWind * 0.008) * near * swell * this.mix.sea);
    g(this.wind, Math.min(0.9, relativeWind ** 1.6 * 0.0038) * shelter * this.mix.wind*air);
    this.wind.filter.frequency.setTargetAtTime(290 + relativeWind * 20 + 80 * Math.sin(t * 0.13), t, 1.4);
    g(this.rigging, (onboard ? 0.012 : 0.001) * Math.max(0, relativeWind - 9) * this.mix.wind*air);
    g(this.rain, rain * 0.30 * shelter * this.mix.sea*air);
    g(this.deckRain,rain*(onboard?.22:.03)*shelter*this.mix.sea*air);
    const load = ship.engineLoad??.2;
    const rpm = Math.min(1,Math.abs(ship.speed)/(ship.definition.maxSpeed*.514444));
    const machinery=ship.battleDamage?0:1;
    g(this.engine, (0.08 + load * 0.48) * this.mix.engine*machinery);
    for (const tone of this.tones) {
      // Three-bladed screws: blade passing frequency follows shaft rpm, rather
      // than an arbitrary car-like engine pitch. Turbine noise is the broad layer.
      const bladeHz=Math.max(.4,(ship.definition.propRpm??250)/60*rpm*3);
      tone.oscillator.frequency.setTargetAtTime(bladeHz*tone.harmonic, t, 2);
      tone.gain.gain.setTargetAtTime(tone.level * load * this.mix.engine*(underwater?1.4:.65)*machinery, t, 1);
    }
    const impact = ship.bowImpact || 0;
    if (t > this.nextWash && (impact > 0.35 || ship.speed > 1)) {
      this.nextWash = t + 2.8 + this.random() * 5;
      this.burst(this.washBuffer, this.bowPosition, (0.2 + Math.min(impact, 2) * 0.3 + load * 0.15) * this.mix.sea, 700 + impact * 450, t + 0.01, 3.8, 0.17 + this.random() * 0.2);
    }
    const L = env.lightning;
    if (L.t >= 0 && this.lastThunder !== L.seed) { this.lastThunder = L.seed; this.thunder(Math.hypot(L.pos.x, L.pos.z)); }
  }
}
