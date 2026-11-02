import countries from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";

countries.registerLocale(en);

// Rich, slightly muted printing inks. frame = solid border, bg = art window, fill = map, ink = line work.
export const PALETTES = [
  { frame: "#b4532a", bg: "#f6e6cf", fill: "#d39b3a", ink: "#4a2410" },
  { frame: "#1f7a4a", bg: "#e7f0dc", fill: "#e2b72c", ink: "#173f28" },
  { frame: "#2f5d8a", bg: "#e3ebf0", fill: "#c9893a", ink: "#16304a" },
  { frame: "#7a2f55", bg: "#f3e2e6", fill: "#d8a25a", ink: "#3d1529" },
  { frame: "#2d6f6c", bg: "#e2efe9", fill: "#e0a96b", ink: "#143836" },
  { frame: "#8a6a1c", bg: "#f5ecd0", fill: "#5f7f4a", ink: "#3f300b" },
  { frame: "#4b3f8a", bg: "#e8e5f2", fill: "#d9a441", ink: "#221b4a" },
  { frame: "#a3342c", bg: "#f6e4dc", fill: "#3d6f8c", ink: "#4a120d" },
];

const MAPS = {
  KE: PALETTES[0],
  BR: PALETTES[1],
  IS: { frame: "#5b93b8", bg: "#e6f0f5", fill: "#4a5a68", ink: "#22313d", highlight: "#ffffff" },
  SG: { frame: "#b3202f", bg: "#f2d9d6", fill: "#ffffff", ink: "#b3202f" },
  TR: { frame: "#a51e22", bg: "#f0d4d0", fill: "#ffffff", ink: "#8a1418" },
};

// Illustrated motifs (extend here; a new entry replaces the map-shape stamp for that country).
export const ILLUSTRATED = {
  IN: { motif: "lotus", frame: "#d9822b", bg: "#fbefd6", ink: "#4a1630", petal: "#c2306e", petal2: "#e57aa8", water: "#1f7a7a" },
  JP: { motif: "fuji", frame: "#c8381f", bg: "#f7ecdb", ink: "#1b2547", mount: "#2b3a6b", sun: "#d23a24", water: "#2b3a6b" },
  IT: { motif: "olive", frame: "#5f6b2a", bg: "#f3ecd3", ink: "#2c3311", leaf: "#4b5a22", olive: "#d0a62a" },
};
const SEA = { motif: "sea", frame: "#1d4f7a", bg: "#dcecef", ink: "#0f2c47", bottle: "#7fbfa4", water: "#2f6f9a", sun: "#f1d27a" };

const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

export const countryName = (code) => (code === "SEA" ? "Somewhere at sea" : countries.getName(code, "en", { select: "alias" }) || countries.getName(code, "en") || code);
export const countryList = () => Object.entries(countries.getNames("en", { select: "official" })).map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));
export const numericId = (code) => countries.alpha2ToNumeric(code);

export function stampFor(code) {
  if (!code || code === "SEA") return { code: "SEA", kind: "sea", ...SEA, name: "At Sea" };
  const ill = ILLUSTRATED[code];
  if (ill) return { code, kind: "illustrated", ...ill, name: countryName(code) };
  return { code, kind: "map", motif: "map", ...(MAPS[code] || PALETTES[hash(code) % PALETTES.length]), name: countryName(code) };
}
