import { Color, MathUtils, Vector3 } from "three";

const raw = {
  night: { under: "#15506f", underDeep: "#051a30", rays: 0.32, skyTop: "#030a18", skyHorizon: "#16305a", light: "#b8cdf2", fog: "#0c1d36", water: "#021222", cloud: "#22385a",
    lightElev: 9, lightAz: 186, lightIntensity: 0.6, ambient: 0.32, stars: 1, moon: 1, sun: 0, clouds: 0.32, exposure: 0.9, glow: 1, distortion: 2.6 },
  morning: { under: "#3a97ad", underDeep: "#0a3150", rays: 0.75, skyTop: "#6f9fc6", skyHorizon: "#f4c4ab", light: "#ffd2b0", fog: "#e4c0b2", water: "#1b4b68", cloud: "#f8dccf",
    lightElev: 6, lightAz: 158, lightIntensity: 1.5, ambient: 0.6, stars: 0, moon: 0, sun: 1, clouds: 0.5, exposure: 0.95, glow: 0, distortion: 2.2 },
  day: { under: "#1aa3b8", underDeep: "#06345a", rays: 1, skyTop: "#2c6aab", skyHorizon: "#a8cde4", light: "#fff4e4", fog: "#b8d3e3", water: "#0d3d60", cloud: "#ffffff",
    lightElev: 34, lightAz: 168, lightIntensity: 2.3, ambient: 0.85, stars: 0, moon: 0, sun: 1, clouds: 0.55, exposure: 1.0, glow: 0, distortion: 3.4 },
  golden: { under: "#2f8a9a", underDeep: "#0b2c45", rays: 0.8, skyTop: "#34497a", skyHorizon: "#f39f6f", light: "#ffae6a", fog: "#d99a78", water: "#1d3650", cloud: "#f6b088",
    lightElev: 3.5, lightAz: 192, lightIntensity: 1.7, ambient: 0.5, stars: 0, moon: 0, sun: 1, clouds: 0.62, exposure: 0.96, glow: 0, distortion: 3.0 },
  evening: { under: "#1d4f70", underDeep: "#071a32", rays: 0.35, skyTop: "#0d1838", skyHorizon: "#5d4472", light: "#e2a08e", fog: "#2a2948", water: "#0a2038", cloud: "#4a3f64",
    lightElev: 1.5, lightAz: 200, lightIntensity: 0.75, ambient: 0.36, stars: 0.55, moon: 0.35, sun: 0.25, clouds: 0.42, exposure: 0.9, glow: 0.45, distortion: 2.8 },
};

const COLOR_KEYS = ["skyTop", "skyHorizon", "light", "fog", "water", "cloud", "under", "underDeep"];
const PRESETS = Object.fromEntries(Object.entries(raw).map(([k, v]) => {
  const o = { ...v };
  COLOR_KEYS.forEach((c) => (o[c] = new Color(v[c])));
  return [k, o];
}));

const FRAMES = [[0, "night"], [4.4, "night"], [6.3, "morning"], [9, "day"], [15.4, "day"], [17.9, "golden"], [20, "evening"], [21.4, "night"], [24, "night"]];

export const PRESET_HOURS = { morning: 6.6, day: 12, golden: 17.8, evening: 20.2, night: 1.5 };
export const PERIOD_LABEL = { morning: "Morning", day: "Daytime", golden: "Golden Hour", evening: "Evening", night: "Night" };

export const localHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const hourFor = (env, forced) => (env && env !== "auto" ? PRESET_HOURS[env] : forced ?? localHour());

export const periodOf = (h) => {
  if (h >= 5 && h < 8) return "morning";
  if (h >= 8 && h < 16) return "day";
  if (h >= 16 && h < 19) return "golden";
  if (h >= 19 && h < 21) return "evening";
  return "night";
};

const clone = (p) => {
  const o = { ...p };
  COLOR_KEYS.forEach((c) => (o[c] = p[c].clone()));
  return o;
};

export function paramsAt(h) {
  const hh = ((h % 24) + 24) % 24;
  let i = 0;
  while (i < FRAMES.length - 1 && FRAMES[i + 1][0] <= hh) i++;
  const [h0, a] = FRAMES[i];
  const [h1, b] = FRAMES[Math.min(i + 1, FRAMES.length - 1)];
  const t = h1 === h0 ? 0 : MathUtils.smoothstep(hh, h0, h1);
  const out = clone(PRESETS[a]);
  lerpLive(out, PRESETS[b], t);
  return out;
}

export function lerpLive(live, target, k) {
  for (const key of Object.keys(target)) {
    if (COLOR_KEYS.includes(key)) live[key].lerp(target[key], k);
    else if (typeof target[key] === "number") live[key] += (target[key] - live[key]) * k;
  }
  return live;
}

export const dirFrom = (elev, az, out = new Vector3()) =>
  out.setFromSphericalCoords(1, MathUtils.degToRad(90 - elev), MathUtils.degToRad(az));

export const MOON_DIR = dirFrom(9, 186);
