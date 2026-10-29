const MIX = {
  morning: { waves: 0.7, surf: 0.32, wind: 0.25, birds: 0.6, gulls: 0, night: 0, cutoff: 520 },
  day: { waves: 0.85, surf: 0.5, wind: 0.2, birds: 0, gulls: 0.5, night: 0, cutoff: 660 },
  golden: { waves: 0.7, surf: 0.34, wind: 0.42, birds: 0, gulls: 0.12, night: 0, cutoff: 480 },
  evening: { waves: 0.62, surf: 0.24, wind: 0.36, birds: 0, gulls: 0, night: 0.3, cutoff: 420 },
  night: { waves: 0.58, surf: 0.16, wind: 0.26, birds: 0, gulls: 0, night: 0.55, cutoff: 330 },
};

class SoundEngine {
  ctx = null;
  prefs = { enabled: false, volume: 0.7, ambient: true, effects: true };
  period = "day";
  layers = {};

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.build();
    this.apply();
    return true;
  }

  noiseBuffer(type) {
    const c = this.ctx, len = c.sampleRate * 6, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === "brown") { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (type === "pink") { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18; }
      else d[i] = w;
    }
    return buf;
  }

  loop(buf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.start(0, Math.random() * 5);
    return s;
  }

  lfo(freq, depth, param) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.value = freq; g.gain.value = depth;
    o.connect(g).connect(param); o.start();
  }

  layer(name) {
    const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.amb); this.layers[name] = g; return g;
  }

  build() {
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    this.amb = c.createGain(); this.amb.connect(this.master);
    this.fx = c.createGain(); this.fx.connect(this.master);
    this.brown = this.noiseBuffer("brown"); this.pink = this.noiseBuffer("pink"); this.white = this.noiseBuffer("white");

    this.waveFilter = c.createBiquadFilter(); this.waveFilter.type = "lowpass"; this.waveFilter.frequency.value = 520;
    const wg = c.createGain(); wg.gain.value = 0.55;
    this.lfo(0.085, 260, this.waveFilter.frequency); this.lfo(0.061, 0.32, wg.gain); this.lfo(0.13, 0.12, wg.gain);
    this.loop(this.brown).connect(this.waveFilter).connect(wg).connect(this.layer("waves"));

    const sf = c.createBiquadFilter(); sf.type = "bandpass"; sf.frequency.value = 2100; sf.Q.value = 0.5;
    const sg = c.createGain(); sg.gain.value = 0.4; this.lfo(0.085, 0.3, sg.gain);
    this.loop(this.pink).connect(sf).connect(sg).connect(this.layer("surf"));

    const wf = c.createBiquadFilter(); wf.type = "bandpass"; wf.frequency.value = 420; wf.Q.value = 1.3;
    this.lfo(0.04, 160, wf.frequency);
    const windG = c.createGain(); windG.gain.value = 0.5; this.lfo(0.027, 0.35, windG.gain);
    this.loop(this.pink).connect(wf).connect(windG).connect(this.layer("wind"));

    this.critters = c.createGain(); this.critters.gain.value = 1; this.critters.connect(this.amb);
    this.timer = setInterval(() => this.critterTick(), 1000);
  }

  critterTick() {
    if (!this.prefs.enabled || !this.prefs.ambient) return;
    const m = MIX[this.period];
    if (m.birds && Math.random() < 0.09 * m.birds) this.bird();
    if (m.gulls && Math.random() < 0.06 * m.gulls) this.gull();
    if (m.night && Math.random() < 0.35 * m.night) this.cricket(m.night);
  }

  env(g, t0, peak, a, d) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }

  tone(type, f0, f1, dur, peak, dest = this.fx, delay = 0, attack = 0.01) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, peak, attack, dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + attack + 0.05);
  }

  noise(dur, ftype, f0, f1, peak, delay = 0, attack = 0.01, q = 0.8) {
    const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.white; f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, peak, attack, dur); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random() * 4); s.stop(t + dur + attack + 0.05);
  }

  bird() {
    const n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1200;
    for (let i = 0; i < n; i++) this.tone("sine", base, base * 1.3, 0.09, 0.025, this.critters, i * 0.14);
  }

  gull() {
    for (let i = 0; i < 2; i++) this.tone("triangle", 1500, 850, 0.45, 0.018, this.critters, i * 0.55, 0.06);
  }

  cricket(level) {
    for (let i = 0; i < 3; i++) this.tone("sine", 4400, 4300, 0.035, 0.008 * level, this.critters, i * 0.07);
  }

  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, p = this.prefs;
    this.master.gain.setTargetAtTime(p.enabled ? p.volume * 0.9 : 0, t, 0.6);
    this.amb.gain.setTargetAtTime(p.ambient ? 1 : 0, t, 0.6);
    this.fx.gain.setTargetAtTime(p.effects ? 1 : 0, t, 0.2);
    const m = MIX[this.period];
    ["waves", "surf", "wind"].forEach((k) => this.layers[k]?.gain.setTargetAtTime(m[k], t, 2.5));
    this.waveFilter?.frequency.setTargetAtTime(m.cutoff, t, 3);
  }

  setPrefs(p) { this.prefs = { ...this.prefs, ...p }; if (p.enabled) this.ensure(); this.apply(); }

  setPeriod(period) { if (period !== this.period) { this.period = period; this.apply(); } }

  play(name) {
    if (!this.ctx || !this.prefs.enabled || !this.prefs.effects) return;
    if (this.ctx.state === "suspended") this.ctx.resume();
    const S = {
      clink: () => { this.tone("sine", 2350, 2330, 0.7, 0.05); this.tone("sine", 3720, 3700, 0.45, 0.028, this.fx, 0.005); this.tone("sine", 5110, 5100, 0.25, 0.012, this.fx, 0.01); },
      select: () => { this.tone("sine", 660, 660, 1.2, 0.05); this.tone("sine", 990, 990, 0.9, 0.025, this.fx, 0.04); },
      move: () => this.noise(1.1, "bandpass", 300, 900, 0.05, 0, 0.4),
      cork: () => { this.noise(0.05, "highpass", 1800, 2400, 0.25); this.tone("sine", 520, 170, 0.08, 0.2); },
      paper: () => { for (let i = 0; i < 6; i++) this.noise(0.07, "bandpass", 3200, 2600, 0.05 + Math.random() * 0.04, i * 0.07 + Math.random() * 0.03, 0.005, 1.5); },
      save: () => { this.tone("sine", 523, 523, 0.7, 0.045); this.tone("sine", 784, 784, 0.9, 0.04, this.fx, 0.12); },
      send: () => this.noise(1.0, "bandpass", 300, 2200, 0.08, 0, 0.35),
      splash: () => { this.noise(0.9, "lowpass", 1600, 250, 0.3, 0, 0.01); for (let i = 0; i < 5; i++) this.tone("sine", 400 + Math.random() * 500, 900, 0.06, 0.03, this.fx, 0.25 + i * 0.09); },
      notify: () => { this.tone("sine", 880, 880, 1.0, 0.04); this.tone("sine", 1320, 1320, 0.8, 0.025, this.fx, 0.1); },
      open: () => this.tone("sine", 440, 440, 1.0, 0.04, this.fx, 0, 0.05),
    };
    S[name]?.();
  }
}

export const sound = new SoundEngine();
