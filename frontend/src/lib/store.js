import { create } from "zustand";

const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const DEFAULT_PREFS = {
  soundDecided: false, soundEnabled: false, volume: 0.35, ambient: true, effects: true,
  env: "auto", quality: "auto", reducedMotion: !!reduce,
};

const loadPrefs = () => {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem("lts_prefs") || "{}") }; }
  catch { return DEFAULT_PREFS; }
};

const detectWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
};

const detectTier = () => {
  const mobile = window.matchMedia("(max-width: 767px)").matches || /Mobi|Android/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  return mobile || cores <= 4 ? "low" : "high";
};

const forcedHour = (() => {
  const v = new URLSearchParams(window.location.search).get("hour");
  return v !== null && !isNaN(parseFloat(v)) ? parseFloat(v) : null;
})();

export const useStore = create((set, get) => ({
  prefs: loadPrefs(),
  setPrefs: (p) => {
    const prefs = { ...get().prefs, ...p };
    localStorage.setItem("lts_prefs", JSON.stringify(prefs));
    set({ prefs });
  },
  me: null,
  setMe: (me) => set({ me }),
  counts: { unread: 0, pending_requests: 0 },
  setCounts: (counts) => set({ counts }),
  forcedHour,
  hour: 12,
  period: "day",
  setHour: (hour, period) => set({ hour, period }),
  webgl: detectWebGL(),
  autoTier: detectTier(),
  setAutoTier: (autoTier) => set({ autoTier }),
  oceanMode: "hero",
  setOceanMode: (oceanMode) => set({ oceanMode }),
  oceanLetters: [],
  setOceanLetters: (oceanLetters) => set({ oceanLetters }),
  selection: null,
  phase: "idle",
  selectBottle: (index, pos, letterId) => {
    const L = get().oceanLetters;
    const id = letterId || (L.length ? L[index % L.length].id : null);
    set({ selection: { index, pos, letterId: id, key: Date.now() }, phase: get().webgl ? "approach" : "reading" });
  },
  setPhase: (phase) => set({ phase }),
  clearSelection: () => set({ selection: null, phase: "idle" }),
  sweepTick: 0,
  triggerSweep: () => set({ sweepTick: get().sweepTick + 1 }),
  releaseTick: 0,
  triggerRelease: () => set({ releaseTick: get().releaseTick + 1 }),
}));

export const useTier = () => useStore((s) => (s.prefs.quality === "auto" ? s.autoTier : s.prefs.quality));

export const runtime = { positions: [], hover: -1, flash: { idx: -1, t: 0 }, live: null };
