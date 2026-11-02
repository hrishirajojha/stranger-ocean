// Drifts the sea between moods (peaceful ↔ calm ↔ rough ↔ stormy) and tells listeners (sound, scene) to follow.
export const MOODS = ["peaceful", "calm", "rough", "stormy"];
const NEXT = { peaceful: [["calm", 1]], calm: [["peaceful", 0.6], ["rough", 0.4]], rough: [["calm", 0.5], ["stormy", 0.5]], stormy: [["rough", 1]] };
const dbg = typeof window !== "undefined" && /[?&]debug=1/.test(window.location.search);
const fast = dbg ? Number(new URLSearchParams(window.location.search).get("moodsec")) || 0 : 0;
const FADE = fast ? Math.min(20, fast / 3) : 20;
const READ_FADE = 12, PREFETCH = 30;

const roll = (opts) => { let r = Math.random(); for (const [m, p] of opts) { if ((r -= p) <= 0) return m; } return opts[0][0]; };
const lasts = (m) => 1000 * (fast || (m === "stormy" ? 60 + Math.random() * 60 : 180 + Math.random() * 180));

class SeaMood {
  mood = Math.random() < 0.5 ? "peaceful" : "calm";
  pref = "changing";
  reading = false;
  next = null;
  timers = [];
  subs = new Set();

  effective() {
    if (this.pref !== "changing") return this.pref;
    return this.reading && (this.mood === "rough" || this.mood === "stormy") ? "calm" : this.mood;
  }

  subscribe(fn) { this.subs.add(fn); fn(this.effective(), 0, null); return () => this.subs.delete(fn); }
  emit(secs) { const m = this.effective(); if (m === this.shown && secs) return; this.shown = m; this.subs.forEach((fn) => fn(m, secs, this.next)); }

  start() { if (this.started) return; this.started = true; this.emit(0); this.schedule(); }

  schedule() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.pref !== "changing") return;
    const ms = lasts(this.mood);
    this.next = roll(NEXT[this.mood]);
    this.timers.push(setTimeout(() => this.subs.forEach((fn) => fn(null, 0, this.next)), Math.max(0, ms - PREFETCH * 1000)));
    this.timers.push(setTimeout(() => { this.mood = this.next; this.emit(FADE); this.schedule(); }, ms));
  }

  setPref(p) {
    if (p === this.pref) return;
    this.pref = p;
    if (p === "changing") this.mood = Math.random() < 0.5 ? "peaceful" : "calm";
    if (this.started) { this.emit(FADE); this.schedule(); }
  }

  setReading(on) { if (on === this.reading) return; this.reading = on; if (this.started) this.emit(READ_FADE); }

  // Debug: jump straight to a mood.
  force(m) { this.mood = m; this.emit(FADE); this.schedule(); }
}

export const seaMood = new SeaMood();
export const MOOD_FADE = FADE;
if (dbg) window.__seaMood = seaMood;
