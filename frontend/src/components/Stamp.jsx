import { useEffect, useId, useState } from "react";
import { STAMP_PAPER as P, stampFor, numericId, stampTilt } from "@/lib/stamps";

const load = (file) => Promise.all([file, import("topojson-client"), import("d3-geo")])
  .then(([w, topo, geo]) => ({ fc: topo.feature(w.default || w, (w.default || w).objects.countries), geo }));
let atlas50 = null, atlas10 = null;
const at50 = () => (atlas50 ||= load(import("world-atlas/countries-50m.json")));
const at10 = () => (atlas10 ||= load(import("world-atlas/countries-10m.json")));
const findIn = (fc, code) => fc.features.find((x) => String(x.id).padStart(3, "0") === String(numericId(code)));

// Real outline, scaled to fill the frame; tiny countries use the 1:10m atlas so they keep their true shape.
function useShape(code, on) {
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    at50().then(async ({ fc, geo }) => {
      let f = findIn(fc, code);
      if (!f || geo.geoArea(f) < 2e-4) f = findIn((await at10()).fc, code) || f;
      if (!f || !live) return;
      const [lon] = geo.geoCentroid(f);
      const proj = geo.geoMercator().rotate([-lon, 0]).fitExtent([[22, 27], [78, 82]], f);
      setD(geo.geoPath(proj)(f));
    });
    return () => { live = false; };
  }, [code, on]);
  return d;
}

const wave = (x, y, n, a = 2) => `M${x} ${y} q3 -${a} 6 0` + " t6 0".repeat(n);
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };
const rays = (cx, cy, r0, r1, from, to, step) => {
  let d = "";
  for (let a = from; a <= to; a += step) { const s = Math.sin((a * Math.PI) / 180), c = Math.cos((a * Math.PI) / 180); d += `M${(cx + r0 * s).toFixed(2)} ${(cy - r0 * c).toFixed(2)} L${(cx + r1 * s).toFixed(2)} ${(cy - r1 * c).toFixed(2)} `; }
  return d;
};

// Engraved motifs: fine line work in one ink; hatching (h light, d dense, s horizontal) for shade, paper for light.
function Motif({ s, f, shape }) {
  const { h, d, sh } = f;
  switch (s.motif) {
    case "lotus": return (
      <g strokeWidth="0.7">
        <path d={rays(50, 50, 16, 46, -84, 84, 7)} strokeWidth="0.38" {...line} />
        <rect x="0" y="77" width="100" height="20" fill={sh} stroke="none" />
        <path d={`${wave(12, 80, 12)} ${wave(9, 85, 13, 1.6)} ${wave(14, 90, 12, 1.4)}`} strokeWidth="0.4" {...line} />
        <ellipse cx="24" cy="79" rx="10" ry="2.8" fill={d} /><ellipse cx="77" cy="80" rx="9" ry="2.4" fill={d} />
        <path d="M50 75 C36 76 26 68 22 58 C32 58 43 64 50 75 Z M50 75 C64 76 74 68 78 58 C68 58 57 64 50 75 Z" fill={d} />
        <path d="M50 74 C40 70 34 58 36 44 C44 50 49 62 50 74 Z M50 74 C60 70 66 58 64 44 C56 50 51 62 50 74 Z" fill={h} />
        <path d="M50 30 C58 44 58 62 50 74 C42 62 42 44 50 30 Z" fill={P} strokeWidth="0.7" />
        <path d="M50 35 L50 70 M47 43 Q45.5 57 49 70 M53 43 Q54.5 57 51 70 M40 50 Q44 60 49 72 M60 50 Q56 60 51 72" strokeWidth="0.38" {...line} />
      </g>);
    case "fuji": return (
      <g strokeWidth="0.7">
        <rect x="0" y="18" width="100" height="34" fill={sh} stroke="none" opacity="0.7" />
        <circle cx="68" cy="33" r="8" fill={P} stroke={s.frame} strokeWidth="0.7" /><circle cx="68" cy="33" r="5.4" fill={h} stroke="none" />
        <path d="M12 84 L40 48 Q50 40 60 48 L88 84 Z" fill={h} />
        <path d="M12 84 L40 48 Q44 45 48 45 L37 84 Z" fill={d} stroke="none" />
        <path d="M40 48 Q50 40 60 48 L57 53 L53 49.5 L49.5 54 L45.5 50 L42.5 52.5 Z" fill={P} strokeWidth="0.6" />
        <path d="M45 56 L38 69 M50 56 L49 72 M55 56 L62 69" strokeWidth="0.38" {...line} />
        <path d="M4 96 C10 82 24 74 36 79 C30 80 27 84 28 88 C32 83 38 84 39 89 C46 83 58 84 64 90 C72 85 84 86 96 94 L96 96 Z" fill={P} strokeWidth="0.6" />
        <path d="M4 96 C10 86 20 82 28 88 C32 83 38 84 39 89 C46 83 58 84 64 90 C72 85 84 86 96 94 L96 96 Z" fill={h} stroke="none" />
        <path d="M14 90 C18 84 26 80 34 81 M22 94 C28 88 36 87 42 90 M50 94 C56 89 64 90 70 94 M36 79 c1.5 -2.5 4.5 -3 6 -1 M39 89 c1 -2 3.5 -2.2 4.8 -0.6" strokeWidth="0.4" {...line} />
      </g>);
    case "olive": return (
      <g strokeWidth="0.65">
        <circle cx="64" cy="38" r="19" fill={sh} strokeWidth="0.3" opacity="0.8" />
        <path d="M22 90 C34 74 52 52 78 24" strokeWidth="1.1" {...line} /><path d="M23.5 91 C35.5 75 53.5 53 79.5 25" strokeWidth="0.38" {...line} />
        {[[31, 78, -40, -1], [37, 70, 35, 1], [44, 63, -45, -1], [49, 55, 40, 1], [56, 48, -40, -1], [62, 40, 38, 1], [69, 33, -38, -1], [74, 27, 30, 1]].map(([x, y, r, side], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <ellipse cx={side * 6.5} cy="0" rx="8" ry="2.6" fill={i % 2 ? h : P} />
            <path d={`M0 0 L${side * 13} 0`} strokeWidth="0.38" {...line} />
          </g>
        ))}
        {[[41, 75], [54, 60], [65, 48]].map(([x, y], i) => (
          <g key={i}><circle cx={x} cy={y} r="4" fill={d} /><path d={`M${x - 2.4} ${y - 0.8} q1.4 -2 3.4 -1.6 q-2.2 0.4 -3.4 1.6 Z`} fill={P} stroke="none" /></g>
        ))}
      </g>);
    case "sea": return (
      <g strokeWidth="0.7">
        <path d={rays(68, 32, 9, 16, 0, 350, 22.5)} strokeWidth="0.38" {...line} />
        <circle cx="68" cy="32" r="6.5" fill={h} />
        <rect x="0" y="68" width="100" height="30" fill={sh} stroke="none" />
        <g transform="rotate(-18 52 60)">
          <path d="M28 58 Q28 51 35 51 L60 51 Q65 51 67 54 L73 54 L73 61 L67 61 Q65 64 60 64 L35 64 Q28 64 28 58 Z" fill={h} strokeWidth="0.65" />
          <path d="M34 53.4 h25 v3.2 h-25 Z" fill={P} stroke="none" />
          <rect x="36" y="54.6" width="20" height="6.6" rx="1" fill={P} strokeWidth="0.45" />
          <path d="M38 56.6 h16 M38 58.4 h14 M38 60 h10" strokeWidth="0.38" {...line} />
          <rect x="73" y="53.6" width="5" height="7.8" rx="1" fill={d} strokeWidth="0.5" />
        </g>
        <path d={`${wave(6, 70, 15, 2.4)} ${wave(10, 77, 14)} ${wave(4, 84, 15, 1.6)} ${wave(8, 90, 14, 1.4)}`} strokeWidth="0.45" {...line} />
      </g>);
    case "map": return shape ? (
      <g>
        <path d={shape} fill={h} strokeWidth="0.65" strokeLinejoin="round" />
        <path d={`${wave(14, 30, 2)} ${wave(70, 24, 2)} ${wave(12, 86, 3)} ${wave(60, 89, 3)} ${wave(18, 60, 1, 1.4)}`} strokeWidth="0.4" {...line} />
        <g transform="translate(80 80)"><circle r="4.2" {...line} strokeWidth="0.35" /><path d="M0 -6 L1 0 L0 6 L-1 0 Z M-6 0 L0 0.9 L6 0 L0 -0.9 Z" fill={d} strokeWidth="0.3" /></g>
      </g>
    ) : <SunOverSea f={f} />;
    default: return <SunOverSea f={f} />;
  }
}
const SunOverSea = ({ f }) => (
  <g strokeWidth="0.65">
    <path d="M28 70 A22 22 0 0 1 72 70 Z" fill={f.h} />
    <path d={rays(50, 70, 25, 38, -80, 80, 16)} strokeWidth="0.38" {...line} />
    <path d={`M10 70 H90 ${wave(12, 78, 12)} ${wave(10, 84, 13, 1.5)}`} strokeWidth="0.4" {...line} />
  </g>
);

const holes = [...Array(16)].map((_, i) => 3.6 + i * 6.19);
const holesY = [...Array(20)].map((_, i) => 3.4 + i * 6.17);

export function Stamp({ code, className = "", tilt = 0 }) {
  const s = stampFor(code);
  const uid = useId().replace(/:/g, "");
  const shape = useShape(s.code, s.kind === "map");
  const name = (s.name.length > 16 ? s.name.slice(0, 15) + "…" : s.name).toUpperCase();
  const f = { h: `url(#h-${uid})`, d: `url(#d-${uid})`, sh: `url(#s-${uid})` };
  return (
    <svg viewBox="0 0 100 124" className={`stamp ${className}`} style={{ "--tilt": `${tilt}deg` }} role="img" aria-label={`${s.name} stamp`} data-testid="letter-stamp" data-country={s.code}>
      <defs>
        <mask id={`p-${uid}`}><rect width="100" height="124" fill="#fff" />{holes.map((x) => <g key={x}><circle cx={x} cy="0" r="2.3" /><circle cx={x} cy="124" r="2.3" /></g>)}{holesY.map((y) => <g key={y}><circle cx="0" cy={y} r="2.3" /><circle cx="100" cy={y} r="2.3" /></g>)}</mask>
        <pattern id={`h-${uid}`} width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.7" height="1.7" fill={P} /><line x1="0" y1="0" x2="0" y2="1.7" stroke={s.ink} strokeWidth="0.42" /></pattern>
        <pattern id={`d-${uid}`} width="1.3" height="1.3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.3" height="1.3" fill={P} /><path d="M0 0 V1.3 M0 0 H1.3" stroke={s.ink} strokeWidth="0.42" /></pattern>
        <pattern id={`s-${uid}`} width="4" height="1.6" patternUnits="userSpaceOnUse"><rect width="4" height="1.6" fill={P} /><line x1="0" y1="0.8" x2="4" y2="0.8" stroke={s.ink} strokeWidth="0.28" /></pattern>
        <filter id={`w-${uid}`}><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="11" /><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.1 1.5" /><feComposite in="SourceGraphic" operator="in" /></filter>
        <filter id={`g-${uid}`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 0.35 0 0 0 0 0.27 0 0 0 0 0.16 0 0 0 -1.4 0.85" /></filter>
        <clipPath id={`o-${uid}`}><rect x="10" y="18" width="80" height="74" /></clipPath>
      </defs>
      <g mask={`url(#p-${uid})`}>
        <rect width="100" height="124" fill={P} />
        <g filter={`url(#w-${uid})`} opacity="0.95">
          <rect x="6" y="6" width="88" height="112" fill={s.frame} />
          <rect x="7.6" y="7.6" width="84.8" height="108.8" fill="none" stroke={P} strokeWidth="0.35" opacity="0.8" />
          <rect x="10" y="18" width="80" height="74" fill={P} stroke={P} strokeWidth="1" />
          <g clipPath={`url(#o-${uid})`} stroke={s.ink}><Motif s={s} f={f} shape={shape} /></g>
          <rect x="11.6" y="19.6" width="76.8" height="70.8" fill="none" stroke={s.ink} strokeWidth="0.35" />
          <text x="11" y="14.6" fontFamily="Newsreader, serif" fontWeight="700" fontSize="5.4" letterSpacing="0.5" fill={P}>1 LETTER</text>
          <path d="M77 12.6 q2 -1.6 4 0 t4 0 t4 0" fill="none" stroke={P} strokeWidth="0.6" strokeLinecap="round" />
          <text x="50" y="105" textAnchor="middle" fontFamily="Newsreader, serif" fontWeight="700" fontSize={name.length > 11 ? 6.2 : 7.8} letterSpacing="0.9" fill={P}>{name}</text>
          <text x="50" y="113.4" textAnchor="middle" fontFamily="Newsreader, serif" fontWeight="600" fontSize="2.7" letterSpacing="0.75" fill={P} opacity="0.85">LETTERS TO A STRANGER</text>
        </g>
        <rect width="100" height="124" fill={P} opacity="0.06" />
        <rect width="100" height="124" filter={`url(#g-${uid})`} opacity="0.3" style={{ mixBlendMode: "multiply" }} />
      </g>
    </svg>
  );
}

// A stamp with its own postmark struck over the lower-left corner.
export function PostmarkedStamp({ code, date, className = "" }) {
  const r = stampTilt(code);
  return (
    <div className={`relative ${className}`} data-testid={`postmarked-stamp-${code || "SEA"}`}>
      <Stamp code={code} tilt={r * 0.5} />
      <Postmark date={date} className="stamp-postmark" style={{ "--pm-rot": `${-8 + r}deg` }} />
    </div>
  );
}

// Airmail stripes, inner double rule and nautical corner flourishes for postcard paper.
export const PcFrame = () => (
  <>
    <span className="pc-airmail" aria-hidden /><span className="pc-rule" aria-hidden />
    {["tl", "tr", "bl", "br"].map((k) => (
      <svg key={k} className={`pc-corner pc-corner-${k}`} viewBox="0 0 28 28" aria-hidden>
        <path d="M2 2 H16 M2 2 V16 M2 2 C8 6 10 10 9 14 C8.4 17 5 17 4.6 14.4 C4.3 12.4 6.6 11.4 7.8 12.6 M2 2 C6 8 10 10 14 9 C17 8.4 17 5 14.4 4.6 C12.4 4.3 11.4 6.6 12.6 7.8 M19 2 h3 M2 19 v3" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="10.5" cy="10.5" r="1.6" fill="currentColor" />
      </svg>
    ))}
  </>
);

export function Postmark({ date, className = "", style }) {
  const uid = useId().replace(/:/g, "");
  const d = new Date(date || Date.now());
  const day = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
  const ink = "#5a4f45";
  return (
    <svg viewBox="0 0 150 76" className={`postmark ${className}`} style={style} aria-hidden data-testid="letter-postmark">
      <defs>
        <path id={`c-${uid}`} d="M112 64 A26 26 0 1 1 112.01 64" />
        <filter id={`pw-${uid}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" /><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.6 1.5" /><feComposite in="SourceGraphic" operator="in" /></filter>
      </defs>
      <g filter={`url(#pw-${uid})`} stroke={ink} fill="none" opacity="0.6">
        <circle cx="112" cy="38" r="30" strokeWidth="1.4" /><circle cx="112" cy="38" r="20" strokeWidth="0.8" />
        <text fontFamily="Newsreader, serif" fontWeight="600" fontSize="7.4" letterSpacing="2.2" fill={ink} stroke="none"><textPath href={`#c-${uid}`}>AT SEA · AT SEA · AT SEA ·</textPath></text>
        <text x="112" y="41" textAnchor="middle" fontFamily="Courier Prime, monospace" fontWeight="700" fontSize="6.6" fill={ink} stroke="none">{day}</text>
        {[24, 32, 40, 48, 56].map((y, i) => <path key={y} d={`M4 ${y} q7 ${i % 2 ? 3 : -3} 14 0 t14 0 t14 0 t14 0 t14 0`} strokeWidth="1.3" />)}
      </g>
    </svg>
  );
}
