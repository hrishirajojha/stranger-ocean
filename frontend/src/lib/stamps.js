import countries from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";
import { NUMERIC_TO_ALPHA2 } from "@/lib/isoCodes";

countries.registerLocale(en);

// The only inks allowed: muted, slightly faded, printed on aged stamp paper.
export const INKS = { sage: "#8a9a7b", terracotta: "#b5694a", dustyBlue: "#6f8796", ochre: "#b9924d", plum: "#7d5a6b", slateTeal: "#4e7a78", fadedRed: "#9c5b52", olive: "#7b7a4e" };
export const STAMP_PAPER = "#efe6d2";
const I = INKS;

// [frame ink, engraving ink]
const PAIRS = [[I.terracotta, I.slateTeal], [I.sage, I.plum], [I.dustyBlue, I.olive], [I.ochre, I.plum], [I.plum, I.slateTeal], [I.slateTeal, I.fadedRed], [I.fadedRed, I.dustyBlue], [I.olive, I.terracotta]];
const MAPS = { KE: [I.ochre, I.terracotta], BR: [I.sage, I.slateTeal], IS: [I.dustyBlue, I.slateTeal], SG: [I.fadedRed, I.plum], TR: [I.fadedRed, I.slateTeal] };

// Illustrated motifs (extend here; a new entry replaces the map-shape stamp for that country).
export const ILLUSTRATED = {
  IN: { motif: "lotus", frame: I.terracotta, ink: I.plum },
  JP: { motif: "fuji", frame: I.fadedRed, ink: I.dustyBlue },
  IT: { motif: "olive", frame: I.sage, ink: I.olive },
  US: { motif: "torch", frame: I.dustyBlue, ink: I.fadedRed },
  GB: { motif: "clocktower", frame: I.fadedRed, ink: I.slateTeal },
  FR: { motif: "eiffel", frame: I.dustyBlue, ink: I.plum },
  DE: { motif: "gate", frame: I.olive, ink: I.slateTeal },
  ES: { motif: "fan", frame: I.terracotta, ink: I.fadedRed },
  PT: { motif: "caravel", frame: I.slateTeal, ink: I.dustyBlue },
  NL: { motif: "windmill", frame: I.ochre, ink: I.dustyBlue },
  SE: { motif: "dalahorse", frame: I.dustyBlue, ink: I.fadedRed },
  GR: { motif: "temple", frame: I.dustyBlue, ink: I.slateTeal },
  TR: { motif: "balloons", frame: I.fadedRed, ink: I.slateTeal },
  EG: { motif: "pyramids", frame: I.ochre, ink: I.terracotta },
  MA: { motif: "lantern", frame: I.slateTeal, ink: I.terracotta },
  NG: { motif: "drum", frame: I.sage, ink: I.terracotta },
  KE: { motif: "acacia", frame: I.ochre, ink: I.terracotta },
  ZA: { motif: "protea", frame: I.olive, ink: I.plum },
  AE: { motif: "burj", frame: I.ochre, ink: I.slateTeal },
  BD: { motif: "nouka", frame: I.sage, ink: I.slateTeal },
  NP: { motif: "himalaya", frame: I.fadedRed, ink: I.dustyBlue },
  LK: { motif: "elephant", frame: I.terracotta, ink: I.olive },
  TH: { motif: "chedi", frame: I.plum, ink: I.ochre },
  KR: { motif: "mugunghwa", frame: I.dustyBlue, ink: I.plum },
  CN: { motif: "pagoda", frame: I.fadedRed, ink: I.olive },
  FJ: { motif: "palm", frame: I.slateTeal, ink: I.olive },
  BR: { motif: "sugarloaf", frame: I.sage, ink: I.slateTeal },
  AR: { motif: "sunofmay", frame: I.dustyBlue, ink: I.ochre },
  CO: { motif: "coffee", frame: I.ochre, ink: I.fadedRed },
  PE: { motif: "picchu", frame: I.sage, ink: I.plum },
  CA: { motif: "maple", frame: I.fadedRed, ink: I.fadedRed },
  MX: { motif: "cactus", frame: I.terracotta, ink: I.sage },
  AU: { motif: "opera", frame: I.ochre, ink: I.dustyBlue },
  IE: { motif: "shamrock", frame: I.sage, ink: I.olive },
  NO: { motif: "aurora", frame: I.slateTeal, ink: I.sage },
  PH: { motif: "mayon", frame: I.dustyBlue, ink: I.olive },
  ID: { motif: "borobudur", frame: I.plum, ink: I.olive },
};
const SEA = { motif: "sea", frame: I.dustyBlue, ink: I.slateTeal };

const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

const NAMES = { KR: "South Korea", KP: "North Korea", NL: "Netherlands" };
export const countryName = (code) => (code === "SEA" ? "Somewhere at sea" : NAMES[code] || countries.getName(code, "en", { select: "alias" }) || countries.getName(code, "en") || code);
export const countryList = () => Object.entries(countries.getNames("en", { select: "official" })).map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));
const ALPHA2_TO_NUMERIC = Object.fromEntries(Object.entries(NUMERIC_TO_ALPHA2).map(([n, a]) => [a, n]));
// One country key everywhere: ISO alpha-2, upper-case, variant suffix stripped ("in-lotus" → "IN"); empty → "SEA".
export const countryKey = (c) => { const k = String(c || "").trim().toUpperCase().split(/[-_]/)[0]; return k === "SEA" || /^[A-Z]{2}$/.test(k) ? k : "SEA"; };
export const numericId = (code) => ALPHA2_TO_NUMERIC[countryKey(code)];
export const alpha2FromNumeric = (n) => (n == null || n === "" ? undefined : NUMERIC_TO_ALPHA2[String(n).padStart(3, "0")]);
export const stampTilt = (code) => ((hash(code || "SEA") % 9) - 4) * 2.2;

export function stampFor(code) {
  if (!code || code === "SEA") return { code: "SEA", kind: "sea", ...SEA, name: "At Sea" };
  const ill = ILLUSTRATED[code];
  if (ill) return { code, kind: "illustrated", ...ill, name: countryName(code) };
  const [frame, ink] = MAPS[code] || PAIRS[hash(code) % PAIRS.length];
  return { code, kind: "map", motif: "map", frame, ink, name: countryName(code) };
}
