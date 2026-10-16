// Synthesised marine soundscape: decorrelated noise, spatial wash, machinery and delayed thunder.
import * as THREE from 'three';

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
