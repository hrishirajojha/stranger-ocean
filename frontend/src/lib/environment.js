import { Color, MathUtils, Vector3 } from "three";

const raw = {
  night: { skyTop: "#030a18", skyHorizon: "#16305a", light: "#c4d4f0", fog: "#0b1a2e", water: "#00111d",
    lightElev: 11, lightAz: 186, sunElev: -5, turbidity: 1.2, rayleigh: 0.35, mie: 0.004, night: 1,
    lightIntensity: 0.55, ambient: 0.3, stars: 1, moon: 1, sun: 0, exposure: 0.62, distortion: 2.2 },
  morning: { skyTop: "#6f9fc6", skyHorizon: "#f4c4ab", light: "#ffd9bb", fog: "#8f8f9c", water: "#03223a",
    lightElev: 5, lightAz: 158, sunElev: 5, turbidity: 4, rayleigh: 2.2, mie: 0.006, night: 0,
    lightIntensity: 1.4, ambient: 0.55, stars: 0, moon: 0, sun: 1, exposure: 0.5, distortion: 2.2 },
  day: { skyTop: "#2c6aab", skyHorizon: "#a8cde4", light: "#fff6ea", fog: "#8eaec6", water: "#002238",
    lightElev: 32, lightAz: 168, sunElev: 16, turbidity: 0.6, rayleigh: 4, mie: 0.0015, night: 0,
    lightIntensity: 2.1, ambient: 0.8, stars: 0, moon: 0, sun: 1, exposure: 0.26, distortion: 2.8 },
  golden: { skyTop: "#34497a", skyHorizon: "#f39f6f", light: "#ffb37a", fog: "#6e5a5e", water: "#03182a",
    lightElev: 2.6, lightAz: 192, sunElev: 2.6, turbidity: 8, rayleigh: 2.8, mie: 0.006, night: 0,
    lightIntensity: 1.6, ambient: 0.45, stars: 0, moon: 0, sun: 1, exposure: 0.5, distortion: 2.5 },
  evening: { skyTop: "#0d1838", skyHorizon: "#5d4472", light: "#d9a596", fog: "#1e2238", water: "#011726",
    lightElev: 6, lightAz: 186, sunElev: -1.2, turbidity: 4, rayleigh: 2.2, mie: 0.006, night: 0.55,
    lightIntensity: 0.65, ambient: 0.34, stars: 0.55, moon: 0.5, sun: 0.2, exposure: 0.55, distortion: 2.3 },
};

const COLOR_KEYS = ["skyTop", "skyHorizon", "light", "fog", "water"];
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
