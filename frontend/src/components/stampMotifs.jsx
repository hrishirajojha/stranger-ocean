import { STAMP_PAPER as P } from "@/lib/stamps";

export const wave = (x, y, n, a = 2) => `M${x} ${y} q3 -${a} 6 0` + " t6 0".repeat(n);
export const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };
export const rays = (cx, cy, r0, r1, from, to, step) => {
  let d = "";
  for (let a = from; a <= to; a += step) { const s = Math.sin((a * Math.PI) / 180), c = Math.cos((a * Math.PI) / 180); d += `M${(cx + r0 * s).toFixed(2)} ${(cy - r0 * c).toFixed(2)} L${(cx + r1 * s).toFixed(2)} ${(cy - r1 * c).toFixed(2)} `; }
  return d;
};
const T = 0.38;
const Sky = ({ f, h = 52, o = 0.6 }) => <rect x="0" y="18" width="100" height={h} fill={f.sh} stroke="none" opacity={o} />;
const Sea = ({ f, y = 76 }) => (<><rect x="0" y={y} width="100" height={98 - y} fill={f.sh} stroke="none" /><path d={`${wave(6, y + 3, 15, 1.8)} ${wave(10, y + 9, 14, 1.4)}`} strokeWidth={T} {...line} /></>);
const BALLOON = "M50 22 C64 22 70 34 66 46 C63 54 56 58 54 62 H46 C44 58 37 54 34 46 C30 34 36 22 50 22 Z";
const at = (x, y, k) => `translate(${x - 50 * k} ${y - 40 * k}) scale(${k})`;
const Chedi = ({ f }) => (
  <g>
    <rect x="28" y="80" width="44" height="6" fill={f.h} /><rect x="34" y="74" width="32" height="6" fill={f.d} />
    <path d="M36 74 Q36 56 50 50 Q64 56 64 74 Z" fill={f.h} /><path d="M46 50 L54 50 L53 44 L47 44 Z" fill={f.d} />
    <path d="M47 44 L50 20 L53 44 Z" fill={f.h} /><path d="M47.5 40 H52.5 M48 36 H52 M48.5 32 H51.5" strokeWidth={T} {...line} />
  </g>
);
const LEAF = "M0 0 C6 -8 18 -8 22 0 C18 6 6 6 0 0 Z";
const HEART = "M0 0 C-4 -6 -14 -8 -14 -16 C-14 -22 -6 -24 0 -18 C6 -24 14 -22 14 -16 C14 -8 4 -6 0 0 Z";
const q = (t, a, b, c) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c;

// Engraved country motifs drawn inside the 80×74 stamp window (x 10–90, y 18–92).
export const MOTIFS = {
  torch: ({ f }) => (
    <g strokeWidth="0.7">
      <path d={rays(50, 34, 12, 30, -70, 70, 10)} strokeWidth={T} {...line} />
      <path d="M50 22 C56 30 58 36 53 42 C55 36 51 33 50 30 C49 34 45 37 47 42 C42 36 44 29 50 22 Z" fill={f.d} />
      <path d="M40 44 H60 L57 52 H43 Z" fill={f.h} /><rect x="38" y="42" width="24" height="3" fill={P} />
      <path d="M45 52 L47 80 H53 L55 52 Z" fill={f.h} /><path d="M46 60 H54 M46.5 66 H53.5 M47 72 H53" strokeWidth={T} {...line} />
      <path d="M36 94 C38 85 43 80 47 79 H53 C57 80 62 85 64 94 Z" fill={f.d} /><path d="M44 86 Q50 82 56 86" strokeWidth={T} {...line} />
    </g>),
  clocktower: ({ f }) => (
    <g strokeWidth="0.7">
      <Sky f={f} h={48} />
      <path d="M10 92 V72 H24 V66 H32 V92 Z M90 92 V74 H78 V68 H68 V92 Z" fill={f.sh} />
      <rect x="40" y="36" width="20" height="56" fill={f.h} /><path d="M42 36 L50 20 L58 36 Z" fill={f.d} />
      <circle cx="50" cy="46" r="7" fill={P} /><circle cx="50" cy="46" r="5.4" strokeWidth="0.3" {...line} />
      <path d="M50 46 L50 41.6 M50 46 L53.4 47.6" strokeWidth="0.6" {...line} />
      <rect x="41" y="55" width="18" height="4" fill={f.d} /><path d="M44.5 64 V88 M50 64 V88 M55.5 64 V88" strokeWidth={T} {...line} />
    </g>),
  eiffel: ({ f }) => (
    <g strokeWidth="0.7">
      <Sky f={f} h={40} />
      <path d="M30 92 Q44 70 47 30 L53 30 Q56 70 70 92 L62 92 Q56 82 50 82 Q44 82 38 92 Z" fill={f.h} />
      <path d="M48 30 L50 20 L52 30 Z" fill={f.d} /><rect x="43" y="48" width="14" height="2.4" fill={f.d} /><rect x="36" y="68" width="28" height="3" fill={f.d} />
      <path d="M46.5 53 L53.5 63 M53.5 53 L46.5 63 M45 36 L55 44 M55 36 L45 44" strokeWidth={T} {...line} />
      <path d={`${wave(8, 90, 3, 1.4)} ${wave(72, 90, 3, 1.4)}`} strokeWidth={T} {...line} />
    </g>),
  gate: ({ f }) => (
    <g strokeWidth="0.65">
      <Sky f={f} h={44} />
      <path d="M43 36 h14 l-2 -6 h-3 l-1 -3 h-2 l-1 3 h-3 Z" fill={f.d} />
      <rect x="18" y="36" width="64" height="10" fill={f.h} /><rect x="16" y="46" width="68" height="3" fill={f.d} />
      <rect x="18" y="49" width="64" height="36" fill={f.d} stroke="none" />
      {[20, 31, 42, 53, 64, 75].map((x) => <g key={x}><rect x={x} y="49" width="5" height="36" fill={P} /><path d={`M${x + 1.7} 51 V83 M${x + 3.3} 51 V83`} strokeWidth="0.3" {...line} /></g>)}
      <rect x="14" y="85" width="72" height="4" fill={f.h} />
    </g>),
  fan: ({ f }) => (
    <g strokeWidth="0.7">
      <path d="M50 80 L8.6 72.7 A42 42 0 0 1 91.4 72.7 Z" fill={f.h} />
      <path d={rays(50, 80, 14, 42, -80, 80, 10)} strokeWidth="0.42" {...line} />
      <path d="M50 80 L22.4 75.1 A28 28 0 0 1 77.6 75.1" strokeWidth={T} {...line} />
      <path d="M50 80 L36.2 77.6 A14 14 0 0 1 63.8 77.6 Z" fill={f.d} />
      <circle cx="50" cy="52" r="5" fill={P} />{[[42, 56], [58, 56], [50, 45]].map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="3" fill={f.d} />)}
      <rect x="47" y="80" width="6" height="13" rx="1" fill={f.d} />
    </g>),
  caravel: ({ f }) => (
    <g strokeWidth="0.7">
      <Sea f={f} y={74} />
      <path d="M40 72 V28 M60 72 V34" {...line} />
      <path d="M28 34 Q40 38 52 34 Q54 48 52 62 Q40 66 28 62 Q30 48 28 34 Z" fill={f.h} />
      <path d="M53 40 Q61 43 71 40 Q73 52 71 64 Q61 66 53 64 Q55 52 53 40 Z" fill={P} />
      <path d="M40 42 V56 M34 49 H46" strokeWidth="1.6" {...line} /><path d="M40 28 L48 30 L40 32 Z" fill={f.d} />
      <path d="M20 70 Q50 80 82 68 L78 76 Q50 86 25 78 Z" fill={f.d} />
    </g>),
  windmill: ({ f }) => (
    <g strokeWidth="0.65">
      <Sky f={f} h={60} o={0.5} />
      <path d="M42 86 L45 46 H55 L58 86 Z" fill={f.h} /><path d="M44 46 Q50 38 56 46 Z" fill={f.d} /><path d="M48 86 V78 Q50 75 52 78 V86 Z" fill={P} />
      {[20, 110, 200, 290].map((r) => <g key={r} transform={`rotate(${r} 50 43)`}><path d="M50 43 V16" {...line} /><rect x="50.6" y="17" width="5.5" height="22" fill={P} /><path d="M50.6 22 h5.5 M50.6 27 h5.5 M50.6 32 h5.5 M53.3 17 v22" strokeWidth="0.3" {...line} /></g>)}
      <circle cx="50" cy="43" r="2" fill={f.d} />
      <rect x="0" y="86" width="100" height="8" fill={f.sh} stroke="none" />
      {[14, 22, 30, 70, 78, 86].map((x) => <circle key={x} cx={x} cy="88.5" r="1.6" fill={f.d} />)}
    </g>),
  dalahorse: ({ f }) => (
    <g strokeWidth="0.7">
      <path d={rays(52, 56, 30, 50, -180, 180, 12)} strokeWidth="0.3" {...line} />
      <path d="M36 82 L36 62 L30 57 C26 55 24 51 26 47 L36 37 L38 31 C40 27 45 27 46 31 L47 43 L68 43 C74 43 78 47 77 53 L75 61 L75 82 L69 82 L69 65 L58 65 L58 82 L52 82 L52 65 L42 65 L42 82 Z" fill={f.d} />
      <path d="M77 49 C82 51 84 58 82 66" strokeWidth="0.9" {...line} />
      <path d="M48 46 Q57 56 66 46 M39 33 q2 3 4 0" stroke={P} strokeWidth="1.2" {...line} />
      <circle cx="57" cy="52" r="2.2" fill={P} stroke="none" /><circle cx="31.5" cy="47" r="0.9" fill={P} stroke="none" />
      <rect x="30" y="82" width="52" height="4" fill={f.h} />
    </g>),
  temple: ({ f }) => (
    <g strokeWidth="0.65">
      <Sky f={f} h={50} />
      <path d="M16 40 L50 24 L84 40 Z" fill={f.h} /><rect x="16" y="40" width="68" height="6" fill={f.d} />
      {[19, 30, 41, 52, 63, 74].map((x) => <g key={x}><rect x={x} y="46" width="7" height="34" fill={P} /><path d={`M${x + 2.3} 48 V78 M${x + 4.7} 48 V78`} strokeWidth="0.3" {...line} /></g>)}
      <rect x="14" y="80" width="72" height="3" fill={f.h} /><rect x="12" y="83" width="76" height="3" fill={f.d} />
      <path d={`${wave(6, 90, 15, 1.4)}`} strokeWidth={T} {...line} />
    </g>),
  balloons: ({ f }) => (
    <g strokeWidth="0.65">
      <Sky f={f} h={60} o={0.5} />
      <path d={BALLOON} transform={at(22, 46, 0.42)} fill={f.d} /><path d={BALLOON} transform={at(78, 60, 0.32)} fill={f.d} />
      <path d={BALLOON} fill={f.h} /><path d="M50 22 V62 M44 23 Q37 40 46 62 M56 23 Q63 40 54 62 M34.5 44 Q50 48 65.5 44" strokeWidth={T} {...line} />
      <path d="M46 62 L47 68 M54 62 L53 68" strokeWidth={T} {...line} /><rect x="46" y="68" width="8" height="5" fill={f.d} />
      <path d="M8 94 L14 78 Q16 73 18 78 L24 94 Z M26 94 L31 72 Q33 67 35 72 L40 94 Z M62 94 L69 76 Q71 71 73 76 L80 94 Z" fill={f.h} />
    </g>),
  pyramids: ({ f }) => (
    <g strokeWidth="0.65">
      <path d={rays(72, 32, 9, 15, 0, 350, 30)} strokeWidth={T} {...line} /><circle cx="72" cy="32" r="6" fill={P} />
      <path d="M14 84 L42 40 L70 84 Z" fill={f.h} /><path d="M42 40 L70 84 L52 84 Z" fill={f.d} />
      <path d="M58 84 L74 58 L90 84 Z" fill={f.h} /><path d="M74 58 L90 84 L80 84 Z" fill={f.d} />
      <path d="M0 84 Q30 79 50 86 T100 84 V98 H0 Z" fill={f.sh} /><path d={wave(10, 91, 12, 1.2)} strokeWidth={T} {...line} />
    </g>),
  lantern: ({ f }) => (
    <g strokeWidth="0.65">
      <path d="M24 94 V44 Q24 26 50 22 Q76 26 76 44 V94 Z" fill={f.sh} /><path d="M30 94 V46 Q30 31 50 28 Q70 31 70 46 V94" strokeWidth={T} {...line} />
      <path d="M50 18 V30" strokeWidth="0.5" {...line} /><path d="M44 34 L50 30 L56 34 Z" fill={f.d} />
      <path d="M42 36 H58 L62 50 L58 64 H42 L38 50 Z" fill={f.h} /><path d="M46 41 L50 38.5 L54 41 V59 H46 Z" fill={P} />
      <path d="M39 50 H61 M48 44 V57 M52 44 V57" strokeWidth={T} {...line} />
      <path d="M44 64 H56 L53 70 H47 Z" fill={f.d} /><circle cx="50" cy="72.5" r="1.4" fill={f.d} />
      <path d="M24 84 H76 M24 89 H76 M32 84 V94 M42 84 V94 M58 84 V94 M68 84 V94" strokeWidth="0.3" {...line} />
    </g>),
  drum: ({ f }) => {
    const cords = [34, 40, 46, 54, 60, 66].map((x) => `M${x} 31 L${50 + (x - 50) * 0.38} 53 L${x} 75`).join(" ");
    return (
      <g strokeWidth="0.65">
        <path d={rays(50, 53, 28, 50, 0, 350, 15)} strokeWidth="0.3" {...line} />
        <path d="M32 30 Q50 34 68 30 Q56 52 68 76 Q50 80 32 76 Q44 52 32 30 Z" fill={f.h} />
        <path d={cords} strokeWidth="0.42" {...line} /><path d="M38.5 53 H61.5" strokeWidth="1.4" {...line} />
        <ellipse cx="50" cy="30" rx="18" ry="3.5" fill={P} /><ellipse cx="50" cy="76" rx="18" ry="3.5" fill={f.d} />
      </g>);
  },
  acacia: ({ f }) => (
    <g strokeWidth="0.65">
      <Sky f={f} h={66} o={0.55} /><circle cx="64" cy="58" r="16" fill={P} />
      <path d="M38 86 C40 74 40 66 36 58 M40 72 C44 66 50 62 56 58" strokeWidth="1.4" {...line} />
      <path d="M14 56 Q20 46 34 48 Q44 42 56 48 Q68 46 72 54 Q64 60 44 59 Q26 61 14 56 Z" fill={f.d} />
      <rect x="0" y="84" width="100" height="14" fill={f.h} stroke="none" /><path d="M0 84 H100 M18 84 l-1 -3 M22 84 l1 -3 M70 84 l-1 -3 M74 84 l1 -3" strokeWidth={T} {...line} />
      <path d="M70 30 q2 -2 4 0 q2 -2 4 0 M80 37 q1.5 -1.5 3 0 q1.5 -1.5 3 0" strokeWidth="0.45" {...line} />
    </g>),
  protea: ({ f }) => (
    <g strokeWidth="0.6">
      <circle cx="50" cy="54" r="32" fill={f.sh} stroke="none" opacity="0.6" />
      <path d="M50 72 V94" strokeWidth="1.2" {...line} />
      <path d="M50 84 C40 82 34 76 32 70 C40 72 46 76 50 84 Z M50 88 C60 86 66 80 68 74 C60 76 54 80 50 88 Z" fill={f.h} />
      {[-60, 60, -40, 40, -20, 20, 0].map((r, i) => <path key={r} transform={`rotate(${r} 50 72)`} d="M50 72 C44 60 44 44 50 34 C56 44 56 60 50 72 Z" fill={i % 2 ? P : f.h} />)}
      <path d="M41 52 Q50 37 59 52 Q50 56 41 52 Z" fill={f.d} />
    </g>),
  burj: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={56} /><circle cx="28" cy="40" r="6" fill={f.h} />
      <path d="M42 84 L44 66 L46 60 L47 50 L49 36 L50 20 L51 36 L53 50 L54 60 L56 66 L58 84 Z" fill={f.h} /><path d="M50 24 V84" strokeWidth={T} {...line} />
      <path d="M20 84 Q22 72 20 62" strokeWidth="1" {...line} /><path d="M20 62 q-8 -2 -12 4 M20 62 q8 -3 12 3 M20 62 q-4 -6 -10 -6 M20 62 q4 -6 10 -5" {...line} />
      <path d="M0 78 Q24 70 44 80 Q64 90 100 76 V98 H0 Z" fill={f.d} /><path d="M0 86 Q30 78 60 88 T100 86 V98 H0 Z" fill={f.h} />
    </g>),
  nouka: ({ f }) => (
    <g strokeWidth="0.65">
      <Sky f={f} h={52} o={0.5} /><circle cx="72" cy="34" r="6" fill={f.h} />
      <Sea f={f} y={70} />
      <path d="M48 70 V26" strokeWidth="0.8" {...line} />
      <path d="M49 28 L70 34 Q74 50 68 64 L49 64 Z" fill={f.h} /><path d="M49 40 L71.5 43 M49 52 L71.6 54" strokeWidth={T} {...line} />
      <path d="M16 66 Q50 80 86 62 Q78 74 50 76 Q28 76 16 66 Z" fill={f.d} /><path d="M24 70 Q32 60 40 71" fill={P} />
    </g>),
  himalaya: ({ f }) => {
    const flags = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92].map((t) => [q(t, 6, 50, 94), q(t, 60, 76, 58)]);
    return (
      <g strokeWidth="0.6">
        <Sky f={f} h={44} />
        <path d="M4 82 L26 46 L36 56 L52 28 L66 50 L74 42 L96 82 Z" fill={f.h} /><path d="M52 28 L66 50 L60 82 H50 L56 46 Z" fill={f.d} />
        <path d="M52 28 L58 38 L54 36 L50 40 L47 36 Z M26 46 L30 52 L27 51 L24 53 Z" fill={P} />
        <path d="M6 60 Q50 76 94 58" strokeWidth="0.4" {...line} />
        {flags.map(([x, y], i) => <rect key={i} x={x - 1.5} y={y} width="3" height="4.2" fill={[P, f.h, f.d][i % 3]} strokeWidth="0.3" />)}
        <path d="M0 94 Q40 80 100 90 V98 H0 Z" fill={f.d} />
      </g>);
  },
  elephant: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={62} o={0.5} /><rect x="0" y="84" width="100" height="14" fill={f.sh} stroke="none" />
      <path d="M22 70 C20 54 30 44 46 44 C56 44 62 46 66 50 C72 44 82 46 84 56 C86 64 82 70 80 76 C79 82 82 86 86 86 C80 88 76 84 76 78 L74 70 L72 86 H66 L64 72 H44 L42 86 H36 L34 72 C28 74 24 74 22 70 Z" fill={f.h} />
      <path d="M38 45 L62 46 L57 62 L42 61 Z" fill={f.d} /><path d="M42 58 H57" stroke={P} strokeWidth="0.9" {...line} />
      <path d="M64 52 C60 54 60 66 66 68 C70 64 70 56 64 52 Z" fill={f.d} /><circle cx="76" cy="56" r="0.9" fill={P} stroke="none" />
      <path d="M78 70 Q82 74 86 72" strokeWidth="1" {...line} /><path d="M22 62 Q18 66 19 72" {...line} />
    </g>),
  chedi: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={64} o={0.55} />
      <g transform="translate(-6 41) scale(0.5)"><Chedi f={f} /></g><g transform="translate(56 41) scale(0.5)"><Chedi f={f} /></g>
      <Chedi f={f} /><rect x="0" y="86" width="100" height="10" fill={f.d} stroke="none" />
    </g>),
  mugunghwa: ({ f }) => (
    <g strokeWidth="0.6">
      <circle cx="50" cy="54" r="34" fill={f.sh} stroke="none" opacity="0.55" />
      <path d="M12 92 C18 78 30 72 40 76 C34 84 24 90 12 92 Z M88 92 C82 80 72 76 64 80 C70 86 78 90 88 92 Z" fill={f.d} />
      {[0, 72, 144, 216, 288].map((r) => <g key={r} transform={`rotate(${r} 50 54)`}><path d="M50 54 C39 46 38 30 50 26 C62 30 61 46 50 54 Z" fill={f.h} /><path d="M50 51 L50 31" strokeWidth="0.3" {...line} /></g>)}
      <circle cx="50" cy="54" r="6" fill={f.d} /><path d="M50 54 L56 40" strokeWidth="0.8" {...line} /><circle cx="56" cy="40" r="1.6" fill={f.d} />
    </g>),
  pagoda: ({ f }) => {
    const tiers = [0, 1, 2, 3].map((i) => ({ w: 40 - 8 * i, y: 74 - 13 * i }));
    return (
      <g strokeWidth="0.6">
        <Sky f={f} h={60} o={0.5} /><circle cx="76" cy="30" r="6" fill={P} />
        <path d="M0 88 Q20 78 34 86 Q60 74 100 86 V98 H0 Z" fill={f.sh} />
        <path d="M50 27 V18" strokeWidth="0.8" {...line} /><circle cx="50" cy="24" r="1.4" fill={f.d} />
        {tiers.map(({ w, y }) => (
          <g key={y}>
            <rect x={50 - w / 2 + 3} y={y} width={w - 6} height="9" fill={f.h} />
            <path d={`M${50 - w / 2 - 6} ${y} Q50 ${y - 7} ${50 + w / 2 + 6} ${y} Q${50 + w / 2} ${y - 2.5} ${50 + w / 2 - 2} ${y - 5} H${50 - w / 2 + 2} Q${50 - w / 2} ${y - 2.5} ${50 - w / 2 - 6} ${y} Z`} fill={f.d} />
          </g>
        ))}
      </g>);
  },
  palm: ({ f }) => (
    <g strokeWidth="0.6">
      <path d={rays(68, 70, 17, 28, -80, 80, 20)} strokeWidth={T} {...line} /><path d="M54 70 A14 14 0 0 1 82 70 Z" fill={f.h} />
      <Sea f={f} y={70} />
      <path d="M8 82 Q30 70 54 82 Z" fill={f.d} />
      <path d="M28 76 Q26 58 35 38 L37 39 Q30 58 32 76 Z" fill={f.d} />
      {["M36 38 C28 30 18 32 13 40 C22 35 30 36 36 38 Z", "M36 38 C32 28 24 24 18 24 C26 28 32 32 36 38 Z", "M36 38 C40 28 48 24 56 26 C48 28 42 32 36 38 Z", "M36 38 C44 32 54 34 60 42 C52 38 44 38 36 38 Z", "M36 38 C40 38 46 44 46 52 C42 46 40 42 36 38 Z"].map((d) => <path key={d} d={d} fill={f.h} />)}
      <circle cx="35" cy="41" r="1.8" fill={f.d} /><circle cx="38" cy="41.5" r="1.6" fill={f.d} />
    </g>),
  sugarloaf: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={64} o={0.5} />
      <path d="M8 82 Q14 52 28 50 Q38 52 42 82 Z" fill={f.h} />
      <path d="M48 82 Q52 36 66 30 Q80 34 86 82 Z" fill={f.h} /><path d="M66 30 Q80 34 86 82 H74 Q76 50 66 30 Z" fill={f.d} />
      <path d="M28 50 L66 31" strokeWidth={T} {...line} /><path d="M46 41 V43" strokeWidth={T} {...line} /><rect x="44" y="43" width="4.5" height="3.2" fill={f.d} />
      <Sea f={f} y={82} />
    </g>),
  sunofmay: ({ f }) => (
    <g strokeWidth="0.6">
      <path d={rays(50, 55, 18, 42, 0, 345, 15)} strokeWidth="0.45" {...line} />
      <path d={rays(50, 55, 18, 30, 7.5, 360, 15)} strokeWidth="1.1" {...line} />
      <circle cx="50" cy="55" r="16" fill={f.h} /><circle cx="50" cy="55" r="12.5" fill={P} />
      <path d="M43 51 q2 -1.5 4 0 M53 51 q2 -1.5 4 0 M50 52 L48.8 58.5 L51 58.8 M45 62 q5 3 10 0" strokeWidth="0.55" {...line} />
    </g>),
  coffee: ({ f }) => (
    <g strokeWidth="0.6">
      <path d="M0 94 Q20 72 40 84 Q60 66 100 86 V98 H0 Z" fill={f.sh} />
      <path d="M18 88 C34 72 58 54 84 26" strokeWidth="1" {...line} />
      {[[30, 77, -40, 0], [32, 76, 60, 1], [46, 63, -50, 0], [48, 62, 50, 1], [62, 47, -55, 0], [64, 46, 45, 1], [76, 33, -60, 0]].map(([x, y, r, i], k) => (
        <g key={k} transform={`translate(${x} ${y}) rotate(${r})`}><path d={LEAF} fill={i ? f.h : f.d} /><path d="M0 0 H22" strokeWidth="0.3" {...line} /></g>
      ))}
      {[[38, 74], [54, 59], [69, 44]].map(([x, y]) => [[0, 0], [3.8, 2], [0.8, 4.4]].map(([dx, dy]) => (
        <g key={`${x + dx}-${y + dy}`}><circle cx={x + dx} cy={y + dy} r="2.6" fill={f.d} /><circle cx={x + dx - 0.8} cy={y + dy - 0.8} r="0.6" fill={P} stroke="none" /></g>
      )))}
    </g>),
  picchu: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={50} />
      <path d="M10 40 q4 -4 8 0 q4 -3 7 1 Z M68 30 q3 -3 6 0 q3 -2 5 1 Z" fill={P} strokeWidth={T} />
      <path d="M44 80 Q54 30 64 24 Q74 30 86 80 Z" fill={f.h} /><path d="M64 24 Q74 30 86 80 H74 Q72 46 64 24 Z" fill={f.d} />
      <path d="M0 94 L0 70 L24 66 L40 72 L60 76 L100 74 V94 Z" fill={f.h} />
      <path d="M0 76 L24 72 L42 78 L62 82 L100 80 M0 82 L24 78 L44 84 L64 88 L100 86 M0 88 L26 84 L46 90 L100 92" strokeWidth={T} {...line} />
      <path d="M12 68 v-4 h5 v3 h4 v-4 h5 v4" strokeWidth="0.5" {...line} />
    </g>),
  maple: ({ f }) => (
    <g strokeWidth="0.65">
      <path d={rays(50, 54, 30, 52, -180, 180, 15)} strokeWidth="0.3" {...line} />
      <path d="M50 22 L54 32 L60 29 L58 44 L68 36 L70 41 L78 40 L74 50 L78 52 L64 62 L66 68 L52 66 L52 84 L48 84 L48 66 L34 68 L36 62 L22 52 L26 50 L22 40 L30 41 L32 36 L42 44 L40 29 L46 32 Z" fill={f.h} />
      <path d="M50 30 V66 M50 60 L34 50 M50 60 L66 50 M50 50 L42 36 M50 50 L58 36" strokeWidth={T} {...line} />
    </g>),
  cactus: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={62} o={0.5} /><circle cx="26" cy="34" r="7" fill={f.h} />
      <path d="M62 80 L66 70 H86 L90 80 Z" fill={f.sh} />
      <path d="M44 84 V36 Q44 30 50 30 Q56 30 56 36 V84 Z" fill={f.h} />
      <path d="M44 62 H38 Q34 62 34 58 V46 Q34 42 37 42 Q40 42 40 46 V56 H44 Z M56 54 H62 Q66 54 66 50 V40 Q66 36 63 36 Q60 36 60 40 V48 H56 Z" fill={f.h} />
      <path d="M47.5 33 V84 M52.5 33 V84" strokeWidth="0.3" {...line} />
      <path d="M0 84 Q50 78 100 84 V98 H0 Z" fill={f.d} />
    </g>),
  opera: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={56} o={0.5} /><Sea f={f} y={77} />
      <path d="M18 72 Q20 50 36 40 Q34 56 38 72 Z M52 72 Q56 50 72 42 Q70 58 74 72 Z" fill={f.h} />
      <path d="M34 72 Q38 46 54 34 Q52 54 56 72 Z M68 72 Q72 56 84 52 Q82 62 84 72 Z" fill={P} />
      <path d="M26 72 Q28 56 36 41 M44 72 Q46 50 54 35 M62 72 Q64 56 72 43" strokeWidth="0.3" {...line} />
      <rect x="12" y="72" width="76" height="5" fill={f.d} />
    </g>),
  shamrock: ({ f }) => (
    <g strokeWidth="0.6">
      <circle cx="50" cy="54" r="34" strokeWidth={T} strokeDasharray="1.4 1.6" {...line} /><circle cx="50" cy="54" r="30" strokeWidth="0.3" {...line} />
      <path d="M50 52 Q52 72 62 86" strokeWidth="1.3" {...line} />
      {[0, 120, -120].map((r) => <g key={r} transform={`translate(50 52) rotate(${r})`}><path d={HEART} fill={f.h} /><path d="M0 -2 V-17" strokeWidth="0.3" {...line} /></g>)}
    </g>),
  aurora: ({ f }) => (
    <g strokeWidth="0.6">
      <rect x="0" y="18" width="100" height="80" fill={f.sh} stroke="none" opacity="0.7" />
      <path d="M8 44 C24 30 40 50 56 34 C70 22 82 36 94 28 L94 40 C82 48 70 34 56 46 C40 62 24 42 8 56 Z" fill={f.h} />
      {[[18, 28], [40, 26], [74, 52], [86, 20], [30, 62]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="0.7" fill={P} stroke="none" />)}
      <rect x="0" y="76" width="100" height="22" fill={P} stroke="none" /><path d={`${wave(30, 80, 6, 1)} ${wave(34, 85, 5, 1)}`} strokeWidth={T} {...line} />
      <path d="M0 94 L0 66 L16 58 L30 70 L44 56 L56 74 V94 Z M100 94 V62 L86 56 L72 68 L62 76 V94 Z" fill={f.d} />
    </g>),
  mayon: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={60} o={0.5} />
      <path d="M50 34 q-4 -4 0 -8 q6 -2 6 -6 M53 34 q4 -3 8 -2 q4 -4 10 -3" strokeWidth="0.5" {...line} />
      <path d="M10 86 Q38 66 46 36 H54 Q62 66 90 86 Z" fill={f.h} /><path d="M50 36 H54 Q62 66 90 86 H66 Q56 60 50 36 Z" fill={f.d} />
      <path d="M48 40 Q44 64 30 82 M50 40 Q49 64 44 84" strokeWidth={T} {...line} />
      <rect x="0" y="86" width="100" height="10" fill={f.sh} stroke="none" /><path d="M0 89 H100 M0 92.5 H100" strokeWidth="0.3" {...line} />
    </g>),
  borobudur: ({ f }) => (
    <g strokeWidth="0.6">
      <Sky f={f} h={56} />
      <rect x="14" y="78" width="72" height="8" fill={f.h} /><rect x="22" y="70" width="56" height="8" fill={f.d} /><rect x="30" y="62" width="40" height="8" fill={f.h} />
      {[[18, 78], [26, 78], [74, 78], [82, 78], [26, 70], [34, 70], [66, 70], [74, 70], [34, 62], [40, 62], [60, 62], [66, 62]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x - 3} ${y} Q${x - 3} ${y - 5} ${x} ${y - 6} Q${x + 3} ${y - 5} ${x + 3} ${y} Z`} fill={P} strokeWidth="0.45" />)}
      <path d="M40 62 Q40 48 50 44 Q60 48 60 62 Z" fill={P} /><path d="M48 44 L50 32 L52 44 Z" fill={f.d} />
      <rect x="0" y="86" width="100" height="10" fill={f.sh} stroke="none" />
    </g>),
};
