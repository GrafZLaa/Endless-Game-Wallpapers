// Even frame pacing and dynamic resolution (main.js loop).
//
// The display's refresh interval is read from the browser's own animation ticks. A frame cap is turned into a
// whole number of refreshes per frame, the one nearest the chosen rate: on a 144 Hz laptop panel "60" becomes
// every 2nd refresh, 72 frames a second. A cap that does not divide the refresh rate (the old 60 on 144 Hz)
// shows frames for 2 and then 3 refreshes in turn - 14 and 21 ms - and the sea and a turning camera judder
// although every frame is done in time.
//
// Where a frame does not fit its interval (smoke filling the view, a weak or a power-saving GPU) the picture is
// drawn at a lower resolution, down to 60 % of the chosen one, and brought back up when there is room again.
// The GPU time of each frame is measured with EXT_disjoint_timer_query_webgl2 where the browser has it; elsewhere
// frames that come a refresh late are counted instead. Only if the CPU itself cannot keep the pace is a frame
// given one refresh more.
export class Pacing {
  constructor(renderer) {
    this.vsync = 1000 / 60; this.ticks = []; this.prevTick = 0; this.count = 0;
    this.lastDrawn = -1e9; this.every = 1; this.extra = 0;
    this.scale = 1; this.min = .6;
    this.gpu = null; this.cpu = null; this.late = 0; this.frames = 0; this.window = 0;
    this.calm = 0; this.lastChange = 0; this.ceiling = 1; this.ceilingUntil = 0;
    const gl = renderer.getContext();
    this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.queries = []; this.query = null;
  }

  // every animation tick (drawn or not): the display's refresh interval, the lower quartile of the last 120
  // ticks (a tick that comes late after a long frame is not the display)
  tick(now) {
    const d = now - this.prevTick; this.prevTick = now;
    if (d > 3 && d < 60) {
      this.ticks.push(d); if (this.ticks.length > 120) this.ticks.shift();
      if (++this.count % 30 === 0) { const s = [...this.ticks].sort((a, b) => a - b); this.vsync = s[Math.floor(s.length * .25)]; }
    }
  }
  get hz() { return 1000 / this.vsync; }

  // is a frame due? cap: frames a second wanted (0: every refresh)
  due(now, cap) {
    this.every = (cap > 0 ? Math.max(1, Math.round(1000 / cap / this.vsync)) : 1) + this.extra;
    if (now - this.lastDrawn < (this.every - .5) * this.vsync) return false;
    // a frame a refresh or more late: the work did not fit (counted for the fallback without a GPU timer)
    if (now - this.lastDrawn > (this.every + .6) * this.vsync && now - this.lastDrawn < 250) this.late++;
    // back from a hidden window or a long stall: the next seconds say nothing about the scene's cost
    if (now - this.lastDrawn > 250) this.quiet(now, 3000);
    this.lastDrawn = now;
    return true;
  }
  get fps() { return 1000 / (this.every * this.vsync); }
  // no decisions until then: the first seconds after loading (shaders compiled, textures uploaded, caches filled)
  // and those after a cut or a stall are full of late frames that have nothing to do with what the scene costs
  quiet(now, ms) { this.quietUntil = Math.max(this.quietUntil ?? 0, now + ms); }

  // around the frame's work: the GPU time by a timer query, the CPU time by the clock
  begin() {
    this.t0 = performance.now();
    const gl = this.gl, ext = this.ext;
    if (!ext || this.queries.length > 4) return;
    this.query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query);
  }
  end() {
    const cpu = performance.now() - this.t0;
    this.cpu = this.cpu === null ? cpu : this.cpu + (cpu - this.cpu) * .1;
    const gl = this.gl, ext = this.ext;
    if (this.query) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.queries.push(this.query); this.query = null; }
    if (!ext) return;
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.queries.shift(), ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q);
      if (!disjoint && ms > 0 && ms < 500) this.gpu = this.gpu === null ? ms : this.gpu + (ms - this.gpu) * .1;
    }
  }

  // once per drawn frame: the resolution and the pace for what the last second cost. Returns true when the
  // resolution changed (the caller resizes its targets).
  adapt(now, dt, enabled) {
    this.frames++; this.window += dt;
    this.startedAt ??= now; this.quiet(this.startedAt, 12000);
    if (this.window < 1) return false;
    if (now < this.quietUntil) { this.window = 0; this.frames = 0; this.late = 0; this.bad = 0; return false; }
    const budget = this.every * this.vsync, lateShare = this.late / Math.max(1, this.frames);
    // (a GPU timer that reads next to nothing while frames come late measures something else - WebView2 gave
    // 0.4 ms for a frame of several: it is not trusted, and the late frames decide)
    const timer = this.gpu !== null && !(this.gpu < .1 * budget && lateShare > .12);
    const gpuOver = timer && this.gpu > .88 * budget, late = lateShare > .12;
    const gpuRoom = !timer || this.gpu < .6 * budget;
    const cpuOver = this.cpu !== null && this.cpu > .9 * budget;
    this.window = 0; this.frames = 0; this.late = 0;
    // one bad second is a hitch (a burst of smoke, a garbage collection); three in a row are the scene's cost
    this.bad = cpuOver || gpuOver || late ? (this.bad ?? 0) + 1 : 0;
    if (this.bad > 0 && this.bad < 3) return false;
    // ("always full resolution": only the pace gives way)
    if (!enabled && this.scale !== 1) { this.probe = null; this.scale = 1; return true; }
    // The last step down in resolution paid next to nothing: this frame's GPU time is not in its pixels (the
    // shadow map, the reflection, the sea's simulation, a weak GPU's fixed costs). Back to the resolution it was,
    // and the resolution is left alone for a minute; the pace gives way instead.
    if (enabled && this.probe && this.gpu !== null) {
      const p = this.probe; this.probe = null;
      if (this.gpu > .93 * p.gpu) { this.scale = p.scale; this.noScaleUntil = now + 60000; return true; }
    }
    if (enabled && gpuOver && this.scale > this.min + 1e-3 && now > (this.noScaleUntil ?? 0)) {
      // (the scale it could not hold is not tried again for half a minute)
      this.ceiling = this.scale; this.ceilingUntil = now + 30000; this.probe = { gpu: this.gpu, scale: this.scale };
      this.scale = Math.max(this.min, this.scale * Math.max(.75, Math.sqrt(.8 * budget / this.gpu)));
      this.calm = 0; this.bad = 0; return true;
    }
    // late frames, the CPU in time and no GPU timer to be trusted: the resolution gives way before the pace (a
    // picture a little softer is less noticed than 48 frames a second instead of 72)
    if (enabled && late && !timer && !cpuOver && this.scale > this.min + 1e-3 && now > (this.noScaleUntil ?? 0) && (this.blindSteps ?? 0) < 3) {
      this.ceiling = this.scale; this.ceilingUntil = now + 30000; this.blindSteps = (this.blindSteps ?? 0) + 1;
      this.scale = Math.max(this.min, this.scale * .85); this.calm = 0; this.bad = 0; return true;
    }
    // frames that do not fit, by CPU or by GPU, at the smallest resolution worth having: one refresh more each,
    // held for 20 s at least (a pace that changes every few seconds is a judder of its own)
    if ((cpuOver || gpuOver || late) && this.extra < 2) { this.extra++; this.holdUntil = now + 20000; this.calm = 0; this.bad = 0; this.quiet(now, 2000); return false; }
    if (!cpuOver && !gpuOver && !late && gpuRoom) {
      if (++this.calm >= 4) {
        this.calm = 0;
        if (this.extra > 0) { if (now > (this.holdUntil ?? 0)) this.extra--; return false; }
        const top = now < this.ceilingUntil ? Math.min(1, this.ceiling * .98) : 1;
        if (enabled && this.scale < top - 1e-3) { this.scale = Math.min(top, this.scale * 1.08); if (this.scale >= top - 1e-3) this.blindSteps = 0; return true; }
      }
    } else this.calm = 0;
    return false;
  }
}
