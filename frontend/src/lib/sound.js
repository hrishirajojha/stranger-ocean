const OCEAN_SRC = "/audio/ocean.mp3";
const XFADE = 4;
const FADE_IN = 3;

class SoundEngine {
  ctx = null;
  prefs = { enabled: false, volume: 0.35, ambient: true, effects: true };
  period = "day";
  ocean = null;
  oceanMissing = false;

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
    const unlock = () => { if (this.ctx.state === "suspended") this.ctx.resume(); };
    ["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
    this.ctx.onstatechange = () => { if (this.ctx.state === "running") this.startOcean(); };
    return true;
  }

  build() {
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    this.amb = c.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
    this.fx = c.createGain(); this.fx.connect(this.master);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.white = buf;
    this.loadOcean();
  }

  async loadOcean() {
    try {
      const res = await fetch(OCEAN_SRC);
      if (!res.ok || !(res.headers.get("content-type") || "").includes("audio")) throw new Error("missing");
      this.ocean = await this.ctx.decodeAudioData(await res.arrayBuffer());
      this.startOcean();
    } catch {
      this.oceanMissing = true;
      console.warn(`Ocean ambience not found at ${OCEAN_SRC}. Add the recording to /public/audio/ocean.mp3.`);
    }
  }

  startOcean() {
    if (!this.ocean || this.oceanStarted || this.ctx.state !== "running") return;
    this.oceanStarted = true;
    this.scheduleOcean(this.ctx.currentTime + 0.05, true);
    this.fadeAmbient(FADE_IN);
  }

  scheduleOcean(at, first) {
    const c = this.ctx, buf = this.ocean, dur = buf.duration, x = Math.min(XFADE, dur / 4);
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; src.connect(g).connect(this.amb);
    g.gain.setValueAtTime(first ? 1 : 0, at);
    if (!first) g.gain.linearRampToValueAtTime(1, at + x);
    g.gain.setValueAtTime(1, at + dur - x);
    g.gain.linearRampToValueAtTime(0, at + dur);
    src.start(at); src.stop(at + dur + 0.05);
    const next = at + dur - x;
    clearTimeout(this.oceanTimer);
    this.oceanTimer = setTimeout(() => this.scheduleOcean(next, false), Math.max(0, (next - c.currentTime - 1) * 1000));
  }

  fadeAmbient(sec) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, g = this.amb.gain, target = this.prefs.ambient && !this.ambientBlocked ? 1 : 0;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(target, t + sec);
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
    s.buffer = this.white; s.loop = true; f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, peak, attack, dur); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random()); s.stop(t + dur + attack + 0.05);
  }

  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, p = this.prefs;
    this.master.gain.setTargetAtTime(p.enabled ? p.volume : 0, t, 0.5);
    this.fx.gain.setTargetAtTime(p.effects ? 1 : 0, t, 0.2);
    if (this.oceanStarted) this.fadeAmbient(1.5);
  }

  setPrefs(p) { this.prefs = { ...this.prefs, ...p }; if (p.enabled) this.ensure(); this.apply(); }

  setPeriod(period) { this.period = period; }

  setAmbientBlocked(on) { this.ambientBlocked = on; if (this.oceanStarted) this.fadeAmbient(0.8); }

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
