import countries from "i18n-iso-countries";
import en from "i18n-iso-countries/langs/en.json";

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
};
const SEA = { motif: "sea", frame: I.dustyBlue, ink: I.slateTeal };

const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

export const countryName = (code) => (code === "SEA" ? "Somewhere at sea" : countries.getName(code, "en", { select: "alias" }) || countries.getName(code, "en") || code);
export const countryList = () => Object.entries(countries.getNames("en", { select: "official" })).map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name));
export const numericId = (code) => countries.alpha2ToNumeric(code);
export const alpha2FromNumeric = (n) => countries.numericToAlpha2(n);
export const stampTilt = (code) => ((hash(code || "SEA") % 9) - 4) * 2.2;

export function stampFor(code) {
  if (!code || code === "SEA") return { code: "SEA", kind: "sea", ...SEA, name: "At Sea" };
  const ill = ILLUSTRATED[code];
  if (ill) return { code, kind: "illustrated", ...ill, name: countryName(code) };
  const [frame, ink] = MAPS[code] || PAIRS[hash(code) % PAIRS.length];
  return { code, kind: "map", motif: "map", frame, ink, name: countryName(code) };
}
