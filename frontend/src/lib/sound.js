import { MOODS, seaMood } from "./seaMood";

const BASE = "/audio/";
const SFX = ["bottle-lift", "cork-pop", "cork-close", "paper-slide", "paper-unroll", "paper-tuck", "glass-tink", "sun-shimmer", "bottle-splash", "letter-release", "chime-soft"];
// Ambience breathes with the swell under the viewer: gain multiplier and lowpass range per scene.
const SCENE = { day: { gain: [0.82, 1.18], lp: [1400, 2200] }, dusk: { gain: [0.745, 1.07], lp: [1200, 1900] } };
const SEA_GAIN = { peaceful: 0.22, calm: 0.22, rough: 0.2, stormy: 0.18 };
const MUSIC_GAIN = 0.14, MUSIC_IN = 3, MUSIC_OUT = 2, MUSIC_OFFSET = 4;
const MAX_FX = 3;
const isMobile = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

// Trims MP3 encoder padding so loops are gapless.
function loopPoints(buf) {
  const d = buf.getChannelData(0), lim = Math.min(d.length >> 2, buf.sampleRate * 0.2), q = 1e-4;
  let a = 0, b = d.length - 1;
  while (a < lim && Math.abs(d[a]) < q) a++;
  while (d.length - 1 - b < lim && Math.abs(d[b]) < q) b--;
  return [a / buf.sampleRate, (b + 1) / buf.sampleRate];
}

function curve(from, to, fadeIn, n = 64) {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * Math.PI / 2;
    c[i] = fadeIn ? from + (to - from) * Math.sin(x) : to + (from - to) * Math.cos(x);
  }
  return c;
}

class SoundEngine {
  prefs = { enabled: true, volume: 1, ambient: true, effects: true, music: true };
  ctx = null;
  buffers = {};
  loading = {};
  playing = new Map();
  dipped = false;
  lastTink = 0;
  scene = SCENE.day;
  swellK = 0.5;
  lastSwell = 0;
  sea = {};
  seaTarget = null;
  music = null;
  musicWant = null;

  start() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain(); this.master.gain.value = 0; this.master.connect(ctx.destination);
    this.lp = ctx.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.Q.value = 0.5; this.lp.frequency.value = 1800; this.lp.connect(this.master);
    this.breath = ctx.createGain(); this.breath.gain.value = 1; this.breath.connect(this.lp);
    this.amb = ctx.createGain(); this.amb.gain.value = 0; this.amb.connect(this.breath);
    this.fx = ctx.createGain(); this.fx.connect(this.master);
    this.mus = ctx.createGain(); this.mus.connect(this.master);
    this.applyMaster(0.05);
    this.applyAmbient(4);
    seaMood.subscribe((m, secs, next) => (m ? this.setSeaMood(m, secs) : this.prefetchSea(next)));
    seaMood.start();
    SFX.forEach((n) => this.load(n, `sfx/${n}.mp3`));
  }

  load(name, file) {
    if (this.buffers[name]) return Promise.resolve(this.buffers[name]);
    return (this.loading[name] ||= fetch(BASE + file).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((res, rej) => this.ctx.decodeAudioData(b, res, rej)))
      .then((buf) => (this.buffers[name] = buf))
      .catch(() => { delete this.loading[name]; return null; }));
  }

  ramp(param, v, secs) {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(v, t + secs);
  }

  // ---------- sea moods ----------
  loadSea(m) { return this.load(`sea-${m}`, `sea/sea-${m}.mp3`); }
  prefetchSea(m) { if (this.ctx && m) this.loadSea(m); }

  seaVoice(m) {
    if (this.sea[m]) return this.sea[m];
    const buf = this.buffers[`sea-${m}`];
    if (!buf) return null;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    const [a, b] = loopPoints(buf);
    s.buffer = buf; s.loop = true; s.loopStart = a; s.loopEnd = b;
    g.gain.value = 0; s.connect(g).connect(this.amb); s.start(0, a);
    return (this.sea[m] = { s, g });
  }

  setSeaMood(m, secs) {
    this.seaTarget = m;
    this.loadSea(m).then((buf) => {
      if (!buf || this.seaTarget !== m) return;
      this.crossfade(m, this.started ? secs : 0);
      this.started = true;
      if (!isMobile()) MOODS.forEach((k) => this.loadSea(k));
    });
  }

  crossfade(m, secs) {
    const t = this.ctx.currentTime;
    this.seaVoice(m);
    for (const [k, v] of Object.entries(this.sea)) {
      const p = v.g.gain, from = p.value, to = k === m ? SEA_GAIN[k] : 0;
      p.cancelScheduledValues(t);
      if (secs <= 0 || Math.abs(from - to) < 1e-4) p.setValueAtTime(to, t);
      else p.setValueCurveAtTime(curve(from, to, k === m), t, secs);
    }
    clearTimeout(this.reap);
    this.reap = setTimeout(() => {
      for (const [k, v] of Object.entries(this.sea)) if (k !== this.seaTarget) { try { v.s.stop(); } catch { /* stopped */ } v.s.disconnect(); delete this.sea[k]; }
    }, (secs + 0.5) * 1000);
  }

  applyAmbient(secs = 1) {
    if (this.ctx) this.ramp(this.amb.gain, this.prefs.ambient ? (this.dipped ? 0.5 : 1) : 0, secs);
  }

  // k: 0 = trough, 1 = crest under the viewer. Smoothed so steps are never heard.
  swell(k) {
    this.swellK = k;
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this.lastSwell < 100) return;
    this.lastSwell = now;
    const t = this.ctx.currentTime, { gain, lp } = this.scene;
    this.breath.gain.setTargetAtTime(gain[0] + (gain[1] - gain[0]) * k, t, 0.4);
    this.lp.frequency.setTargetAtTime(lp[0] + (lp[1] - lp[0]) * k, t, 0.4);
  }

  setScene(name) { this.scene = SCENE[name] || SCENE.day; this.lastSwell = 0; this.swell(this.swellK); }

  // ---------- letter music ----------
  loadMusic(e) { return this.ctx && e ? this.load(`music-${e}`, `music/music-${e}.mp3`) : Promise.resolve(null); }
  preloadMusic(e) { if (this.prefs.music) this.loadMusic(e); }

  playMusic(e) {
    this.musicWant = e;
    if (!this.ctx || !e || !this.prefs.music) return;
    if (this.music?.e === e) return;
    this.stopMusic(true);
    this.loadMusic(e).then((buf) => {
      if (!buf || this.musicWant !== e || this.music) return;
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), t = this.ctx.currentTime;
      s.buffer = buf; s.loop = true;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(MUSIC_GAIN, t + MUSIC_IN);
      s.connect(g).connect(this.mus); s.start(0, Math.min(MUSIC_OFFSET, buf.duration * 0.2));
      this.music = { e, s, g };
    });
  }

  stopMusic(keepWant = false) {
    if (!keepWant) this.musicWant = null;
    const m = this.music; this.music = null;
    if (!m || !this.ctx) return;
    this.ramp(m.g.gain, 0, MUSIC_OUT);
    try { m.s.stop(this.ctx.currentTime + MUSIC_OUT + 0.1); } catch { /* stopped */ }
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
    if (!this.prefs.music && this.music) this.stopMusic(true);
    else if (this.prefs.music && this.musicWant && !this.music) this.playMusic(this.musicWant);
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
if (typeof window !== "undefined") window.__ltsSound = sound;
