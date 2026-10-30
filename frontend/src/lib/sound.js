const BASE = "/audio/";
const SFX = ["bottle-lift", "cork-pop", "cork-close", "paper-slide", "paper-unroll", "paper-tuck", "glass-tink", "sun-shimmer", "bottle-splash", "letter-release", "chime-soft"];
const AMBIENT = 0.25;
const MAX_FX = 3;
const isMobile = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

class SoundEngine {
  prefs = { enabled: true, volume: 1, ambient: true, effects: true };
  ctx = null;
  buffers = {};
  playing = new Map();
  dipped = false;
  lastTink = 0;
  ambSrc = null;

  start() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
    this.amb = ctx.createGain(); this.amb.gain.value = 0; this.amb.connect(this.master);
    this.fx = ctx.createGain(); this.fx.connect(this.master);
    this.applyMaster(0.05);
    this.load("ocean", "ocean.mp3").then(() => this.startAmbient());
    SFX.forEach((n) => this.load(n, `sfx/${n}.mp3`));
  }

  load(name, file) {
    return fetch(BASE + file).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((res, rej) => this.ctx.decodeAudioData(b, res, rej)))
      .then((buf) => { this.buffers[name] = buf; })
      .catch(() => {});
  }

  ramp(param, v, secs) {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(v, t + secs);
  }

  startAmbient() {
    const buf = this.buffers.ocean;
    if (!buf || this.ambSrc) return;
    const s = this.ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.connect(this.amb); s.start();
    this.ambSrc = s;
    this.applyAmbient(4);
  }

  applyAmbient(secs = 1) {
    if (this.ctx) this.ramp(this.amb.gain, this.prefs.ambient ? AMBIENT * (this.dipped ? 0.5 : 1) : 0, secs);
  }

  applyMaster(secs) {
    if (this.ctx) this.ramp(this.master.gain, this.prefs.enabled ? this.prefs.volume : 0, secs);
  }

  setPrefs(p) {
    const was = this.prefs.enabled;
    Object.assign(this.prefs, p);
    if (!this.ctx) return;
    this.applyMaster(this.prefs.enabled && !was ? 2 : 1);
    this.applyAmbient(1);
  }

  dip(on) { this.dipped = on; this.applyAmbient(1.2); }

  play(name, gain = 0.5) {
    if (!this.ctx || !this.prefs.enabled || !this.prefs.effects) return;
    const buf = this.buffers[name];
    if (!buf || this.playing.has(name) || this.playing.size >= MAX_FX) return;
    if (name === "glass-tink") {
      const now = performance.now();
      if (isMobile() || now - this.lastTink < 400) return;
      this.lastTink = now;
    }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    g.gain.value = gain; s.buffer = buf;
    s.connect(g).connect(this.fx);
    this.playing.set(name, s);
    s.onended = () => { if (this.playing.get(name) === s) this.playing.delete(name); };
    s.start();
  }
}

export const sound = new SoundEngine();
