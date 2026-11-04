import { create } from "zustand";

const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const DEFAULT_PREFS = {
  env: "auto", quality: "auto", waterSparkle: "subtle", reducedMotion: !!reduce,
  soundOn: !reduce, volume: 1, ambientOn: true, effectsOn: true, musicOn: true, seaMood: "changing", instantOpen: false, moodFollow: true, letterFont: "hand",
};

const loadPrefs = () => {
  try {
    const p = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem("lts_prefs") || "{}") };
    if (p.quality === "low") p.quality = "light";
    return p;
  }
  catch { return DEFAULT_PREFS; }
};

const detectWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch { return false; }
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
  homeScene: null,
  oceanCategory: null,
  setOceanCategory: (oceanCategory) => set({ oceanCategory }),
}));
