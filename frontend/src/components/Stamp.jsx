import { useEffect, useId, useState } from "react";
import { stampFor, numericId } from "@/lib/stamps";

let atlas = null;
const loadAtlas = () => (atlas ||= Promise.all([import("world-atlas/countries-50m.json"), import("topojson-client"), import("d3-geo")])
  .then(([w, topo, geo]) => ({ fc: topo.feature(w.default || w, (w.default || w).objects.countries), geo })));

function useShape(code, on) {
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    loadAtlas().then(({ fc, geo }) => {
      const f = fc.features.find((x) => String(x.id).padStart(3, "0") === String(numericId(code)));
      if (!f || !live) return;
      const [lon] = geo.geoCentroid(f);
      const proj = geo.geoMercator().rotate([-lon, 0]).fitExtent([[20, 25], [80, 86]], f);
      setD(geo.geoPath(proj)(f));
    });
    return () => { live = false; };
  }, [code, on]);
  return d;
}

// A colour fill with engraved hatching laid over it.
const Fill = ({ el: El = "path", c, h, ...p }) => (<><El {...p} fill={c} /><El {...p} fill={`url(#${h})`} stroke="none" /></>);
const wave = (x, y, n, a = 2.2) => `M${x} ${y} q4 -${a} 8 0` + " t8 0".repeat(n);
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };

function Motif({ s, h, shape }) {
  switch (s.motif) {
    case "lotus": return (
      <g strokeWidth="0.7">
        <circle cx="50" cy="44" r="22" fill={s.frame} opacity="0.28" stroke="none" />
        <path d="M50 14 V21 M33 21 L37 26 M67 21 L63 26 M24 34 L30 36 M76 34 L70 36" stroke={s.frame} strokeWidth="1.2" {...line} />
        <Fill el="rect" x="0" y="76" width="100" height="20" c={s.water} h={h} stroke="none" />
        <path d={`${wave(10, 82, 10)} ${wave(14, 88, 9, 1.8)}`} stroke="#fff" strokeWidth="0.8" {...line} />
        <Fill el="ellipse" cx="24" cy="79" rx="10" ry="2.8" c="#145a52" h={h} /><Fill el="ellipse" cx="77" cy="80" rx="9" ry="2.4" c="#145a52" h={h} />
        <Fill d="M50 75 C36 76 26 68 22 58 C32 58 43 64 50 75 Z M50 75 C64 76 74 68 78 58 C68 58 57 64 50 75 Z" c={s.petal2} h={h} />
        <Fill d="M50 74 C40 70 34 58 36 44 C44 50 49 62 50 74 Z M50 74 C60 70 66 58 64 44 C56 50 51 62 50 74 Z" c={s.petal} h={h} />
        <Fill d="M50 30 C58 44 58 62 50 74 C42 62 42 44 50 30 Z" c={s.petal2} h={h} />
        <path d="M50 36 L50 70 M47 44 Q45.5 58 49 70 M53 44 Q54.5 58 51 70" stroke="#fff" strokeWidth="0.45" opacity="0.8" {...line} />
      </g>);
    case "fuji": return (
      <g strokeWidth="0.7">
        <circle cx="68" cy="34" r="9" fill={s.sun} stroke="none" />
        <path d="M14 36 h20 M18 40 h12 M72 50 h14" stroke={s.ink} strokeWidth="0.5" {...line} />
        <Fill d="M12 84 L40 48 Q50 40 60 48 L88 84 Z" c={s.mount} h={h} />
        <path d="M40 48 Q50 40 60 48 L57 53 L53 49.5 L49.5 54 L45.5 50 L42.5 52.5 Z" fill="#fff" />
        <path d="M45 56 L38 69 M50 56 L49 72 M55 56 L62 69" stroke="#fff" strokeWidth="0.5" opacity="0.7" {...line} />
        <Fill d="M4 96 C10 82 24 74 36 79 C30 80 27 84 28 88 C32 83 38 84 39 89 C46 83 58 84 64 90 C72 85 84 86 96 94 L96 96 Z" c={s.water} h={h} />
        <path d="M14 90 C18 84 26 80 34 81 M22 94 C28 88 36 87 42 90 M50 94 C56 89 64 90 70 94" stroke="#fff" strokeWidth="0.8" {...line} />
        <path d="M36 79 c1.5 -2.5 4.5 -3 6 -1 M39 89 c1 -2 3.5 -2.2 4.8 -0.6" stroke="#fff" strokeWidth="0.9" {...line} />
      </g>);
    case "olive": return (
      <g strokeWidth="0.6">
        <circle cx="64" cy="38" r="20" fill={s.olive} opacity="0.22" stroke="none" />
        <path d="M22 90 C34 74 52 52 78 24" stroke={s.leaf} strokeWidth="1.6" {...line} />
        {[[31, 78, -40, -1], [37, 70, 35, 1], [44, 63, -45, -1], [49, 55, 40, 1], [56, 48, -40, -1], [62, 40, 38, 1], [69, 33, -38, -1], [74, 27, 30, 1]].map(([x, y, r, side], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <Fill el="ellipse" cx={side * 6.5} cy="0" rx="8" ry="2.6" c={s.leaf} h={h} />
            <path d={`M0 0 L${side * 13} 0`} stroke="#c9d39a" strokeWidth="0.35" {...line} />
          </g>
        ))}
        {[[41, 75], [54, 60], [65, 48]].map(([x, y], i) => (
          <g key={i}><Fill el="circle" cx={x} cy={y} r="4" c={s.olive} h={h} /><path d={`M${x - 1.8} ${y - 1.4} q1.2 -1.1 2.4 -0.7`} stroke="#fff" strokeWidth="0.8" {...line} /></g>
        ))}
      </g>);
    case "sea": return (
      <g strokeWidth="0.7">
        <circle cx="68" cy="32" r="8" fill={s.sun} stroke="none" />
        <Fill el="rect" x="0" y="68" width="100" height="30" c={s.water} h={h} stroke="none" />
        <g transform="rotate(-18 52 60)">
          <Fill d="M28 58 Q28 51 35 51 L60 51 Q65 51 67 54 L73 54 L73 61 L67 61 Q65 64 60 64 L35 64 Q28 64 28 58 Z" c={s.bottle} h={h} />
          <rect x="73" y="53.6" width="5" height="7.8" rx="1" fill="#c8975a" />
          <path d="M37 55.5 h17 M37 58 h19 M37 60.5 h13" stroke="#f6ecd4" strokeWidth="1" {...line} />
          <path d="M32 54 Q31 57 32.5 60" stroke="#fff" strokeWidth="0.9" {...line} />
        </g>
        <path d={`${wave(6, 70, 11, 2.6)} ${wave(10, 78, 10)} ${wave(4, 86, 11, 1.8)}`} stroke="#fff" strokeWidth="0.9" {...line} />
      </g>);
    case "map": return shape ? (
      <g>
        <Fill d={shape} c={s.fill} h={h} stroke={s.ink} strokeWidth="0.7" />
        {s.highlight && <path d={shape} fill={`url(#${h}w)`} stroke="none" />}
        <g transform="translate(79 83)" stroke={s.ink}><circle r="5" {...line} strokeWidth="0.5" /><path d="M0 -7 L1.3 0 L0 7 L-1.3 0 Z M-7 0 L0 1.2 L7 0 L0 -1.2 Z" fill={s.ink} stroke="none" /></g>
        <path d={wave(14, 88, 3)} stroke={s.ink} strokeWidth="0.6" {...line} />
      </g>
    ) : <SunOverSea s={s} h={h} />;
    default: return <SunOverSea s={s} h={h} />;
  }
}
const SunOverSea = ({ s, h }) => (
  <g strokeWidth="0.7">
    <Fill d="M28 70 A22 22 0 0 1 72 70 Z" c={s.fill || s.frame} h={h} />
    <path d="M50 40 V30 M36 45 L30 37 M64 45 L70 37" stroke={s.ink} {...line} />
    <path d={`M10 70 H90 ${wave(14, 78, 9)}`} stroke={s.ink} {...line} />
  </g>
);

const holes = [...Array(16)].map((_, i) => 3.6 + i * 6.19);
const holesY = [...Array(20)].map((_, i) => 3.4 + i * 6.17);

export function Stamp({ code, className = "", tilt = 0 }) {
  const s = stampFor(code);
  const uid = useId().replace(/:/g, "");
  const shape = useShape(s.code, s.kind === "map");
  const name = (s.name.length > 16 ? s.name.slice(0, 15) + "…" : s.name).toUpperCase();
  const h = `h-${uid}`;
  return (
    <svg viewBox="0 0 100 124" className={`stamp ${className}`} style={{ "--tilt": `${tilt}deg` }} role="img" aria-label={`${s.name} stamp`} data-testid="letter-stamp" data-country={s.code}>
      <defs>
        <mask id={`p-${uid}`}><rect width="100" height="124" fill="#fff" />{holes.map((x) => <g key={x}><circle cx={x} cy="0" r="2.3" /><circle cx={x} cy="124" r="2.3" /></g>)}{holesY.map((y) => <g key={y}><circle cx="0" cy={y} r="2.3" /><circle cx="100" cy={y} r="2.3" /></g>)}</mask>
        <pattern id={h} width="1.9" height="1.9" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="1.9" stroke={s.ink} strokeWidth="0.45" opacity={s.fill === "#ffffff" ? 0.18 : 0.38} /></pattern>
        <pattern id={`${h}w`} width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><line x1="0" y1="0" x2="0" y2="2.4" stroke="#fff" strokeWidth="0.5" opacity="0.6" /></pattern>
        <filter id={`g-${uid}`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 0.25 0 0 0 0 0.18 0 0 0 0 0.1 0 0 0 -1.5 0.95" /></filter>
        <clipPath id={`o-${uid}`}><rect x="10" y="18" width="80" height="74" /></clipPath>
      </defs>
      <g mask={`url(#p-${uid})`}>
        <rect width="100" height="124" fill="#fbf8f0" />
        <rect x="6" y="6" width="88" height="112" fill={s.frame} />
        <g clipPath={`url(#o-${uid})`} stroke={s.ink}><rect x="0" y="0" width="100" height="124" fill={s.bg} stroke="none" /><Motif s={s} h={h} shape={shape} /></g>
        <rect x="10.5" y="18.5" width="80" height="74" fill="none" stroke={s.ink} strokeWidth="0.5" opacity="0.4" />
        <rect x="10" y="18" width="80" height="74" fill="none" stroke="#fff" strokeWidth="0.8" />
        <rect x="7.6" y="7.6" width="84.8" height="108.8" fill="none" stroke="#fff" strokeWidth="0.35" opacity="0.7" />
        <text x="11" y="14.6" fontFamily="Newsreader, serif" fontWeight="700" fontSize="5.6" letterSpacing="0.5" fill="#fff">1 LETTER</text>
        <path d="M76 12.6 q2 -1.6 4 0 t4 0 t4 0" fill="none" stroke="#fff" strokeWidth="0.7" strokeLinecap="round" />
        <text x="50" y="105" textAnchor="middle" fontFamily="Newsreader, serif" fontWeight="700" fontSize={name.length > 11 ? 6.2 : 8} letterSpacing="0.9" fill="#fff">{name}</text>
        <text x="50" y="113.4" textAnchor="middle" fontFamily="Newsreader, serif" fontWeight="600" fontSize="2.7" letterSpacing="0.75" fill="#fff" opacity="0.85">LETTERS TO A STRANGER</text>
        <rect width="100" height="124" filter={`url(#g-${uid})`} opacity="0.4" style={{ mixBlendMode: "multiply" }} />
      </g>
    </svg>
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

export function Postmark({ date, className = "" }) {
  const uid = useId().replace(/:/g, "");
  const d = new Date(date || Date.now());
  const day = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase();
  const ink = "#1f1a16";
  return (
    <svg viewBox="0 0 150 76" className={`postmark ${className}`} aria-hidden data-testid="letter-postmark">
      <defs>
        <path id={`c-${uid}`} d="M112 64 A26 26 0 1 1 112.01 64" />
        <filter id={`pw-${uid}`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" /><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.1 1.5" /><feComposite in="SourceGraphic" operator="in" /></filter>
      </defs>
      <g filter={`url(#pw-${uid})`} stroke={ink} fill="none" opacity="0.72">
        <circle cx="112" cy="38" r="30" strokeWidth="1.5" /><circle cx="112" cy="38" r="20" strokeWidth="0.8" />
        <text fontFamily="Newsreader, serif" fontWeight="600" fontSize="7.4" letterSpacing="2.2" fill={ink} stroke="none"><textPath href={`#c-${uid}`}>AT SEA · AT SEA · AT SEA ·</textPath></text>
        <text x="112" y="41" textAnchor="middle" fontFamily="Courier Prime, monospace" fontWeight="700" fontSize="6.6" fill={ink} stroke="none">{day}</text>
        {[24, 32, 40, 48, 56].map((y, i) => <path key={y} d={`M4 ${y} q7 ${i % 2 ? 3 : -3} 14 0 t14 0 t14 0 t14 0 t14 0`} strokeWidth="1.3" />)}
      </g>
    </svg>
  );
}
