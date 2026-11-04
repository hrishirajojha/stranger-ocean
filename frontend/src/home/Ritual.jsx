import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

const HINTS = { arrive: "Twist the cork", cork: "Twist the cork", tip: "Tip the bottle", twine: "Pull the string", unroll: "Unroll" };
const LIVE = ["arrive", "cork", "tip", "float", "twine", "unroll"];

function Bow({ state, onPull, getPoint }) {
  const ref = useRef();
  useEffect(() => {
    let raf = 0;
    const tick = () => { const p = getPoint?.(); if (p && ref.current) { ref.current.style.left = `${p.x}px`; ref.current.style.top = `${p.y}px`; } if (state === "tied") raf = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [state, getPoint]);
  return (
    <motion.button ref={ref} type="button" className="rt-bow" data-no-ritual onClick={onPull} aria-label="Pull the string" data-testid="ritual-twine"
      initial={{ opacity: 0, scale: 0.8 }}
      animate={state === "tied" ? { opacity: 1, scale: 1, y: 0, rotate: 0 } : { opacity: 0, y: 220, rotate: 40, scale: 0.9 }}
      transition={state === "tied" ? { duration: 0.35 } : { duration: 0.8, ease: [0.5, 0, 0.75, 0.4] }}>
      <svg viewBox="0 0 120 70" aria-hidden>
        <g fill="none" stroke="#a88a5c" strokeWidth="3.2" strokeLinecap="round">
          <path d="M60 36 C44 18 22 16 20 30 C18 44 42 44 60 36 Z" />
          <path d="M60 36 C76 18 98 16 100 30 C102 44 78 44 60 36 Z" />
          <path d="M58 38 C50 50 42 58 32 66" /><path d="M62 38 C70 50 80 58 90 66" />
        </g>
        <g fill="none" stroke="#6f5636" strokeWidth="0.9" opacity="0.6" strokeLinecap="round">
          <path d="M26 28 c6 -4 14 -2 22 4 M94 28 c-6 -4 -14 -2 -22 4 M36 58 l4 -5 M84 58 l-4 -5" />
        </g>
        <circle cx="60" cy="36" r="5" fill="#8f7247" />
      </svg>
    </motion.button>
  );
}

// Hints, the twine bow and an always-visible Skip link for the bottle-opening ritual.
export function Ritual({ stage, dir, onSkip, onPull, getPoint }) {
  const [bow, setBow] = useState(null);
  useEffect(() => {
    if (stage === "twine") setBow("tied");
    else if (bow === "tied" && dir > 0) { setBow("falling"); const id = setTimeout(() => setBow(null), 850); return () => clearTimeout(id); }
    else if (dir < 0 && stage !== "twine") setBow(null);
  }, [stage, dir]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = dir > 0 && LIVE.includes(stage);
  const hint = live && HINTS[stage];
  return (
    <div className="rt-layer" data-testid="ritual-layer" data-stage={stage || ""}>
      {bow && <Bow state={bow} onPull={onPull} getPoint={getPoint} />}
      <AnimatePresence>
        {hint && stage !== "open" && (
          <motion.p key={stage} className={`rt-hint rt-hint-${stage} font-hand`} data-testid="ritual-hint"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
            {hint}
          </motion.p>
        )}
      </AnimatePresence>
      {live && <button type="button" className="rt-skip" data-no-ritual onClick={onSkip} data-testid="ritual-skip">Skip</button>}
    </div>
  );
}

const hashId = (s = "") => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
export const keepsakeFor = (id) => {
  const force = /[?&]debug=1/.test(window.location.search) && new URLSearchParams(window.location.search).get("keepsake");
  if (force) return force;
  const h = hashId(id); return h % 15 === 0 ? ["flower", "shell", "ticket"][(h >> 4) % 3] : null;
};

export function Keepsake({ kind }) {
  return (
    <span className={`pc-keepsake pc-keepsake-${kind}`} data-testid={`letter-keepsake-${kind}`} aria-label={`A ${kind === "ticket" ? "ticket stub" : kind === "flower" ? "pressed flower" : "tiny shell"} was tucked inside`}>
      {kind === "flower" && (
        <svg viewBox="0 0 60 70"><g fill="#c9a2a8" stroke="#8a6670" strokeWidth="0.6" opacity="0.85">{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="30" cy="16" rx="7" ry="12" transform={`rotate(${r} 30 28)`} />)}</g><circle cx="30" cy="28" r="4" fill="#c9a24d" /><path d="M30 34 C31 46 28 56 32 68" stroke="#7b7a4e" strokeWidth="1.4" fill="none" /><path d="M31 50 c6 -4 10 -3 12 -1 c-4 3 -8 3 -12 1 Z" fill="#8a9a7b" /></svg>
      )}
      {kind === "shell" && (
        <svg viewBox="0 0 60 56"><path d="M30 52 C10 50 4 30 12 16 C18 6 42 6 48 16 C56 30 50 50 30 52 Z" fill="#ead8c4" stroke="#a88a6c" strokeWidth="0.8" /><g stroke="#b59a7c" strokeWidth="0.7" fill="none">{[-18, -9, 0, 9, 18].map((x) => <path key={x} d={`M30 50 Q${30 + x * 0.8} 30 ${30 + x} 9`} />)}</g><path d="M22 52 h16 v4 h-16 Z" fill="#d9c4ac" stroke="#a88a6c" strokeWidth="0.6" /></svg>
      )}
      {kind === "ticket" && (
        <svg viewBox="0 0 90 44"><path d="M2 2 H88 V16 a6 6 0 0 0 0 12 V42 H2 V28 a6 6 0 0 0 0 -12 Z" fill="#e8d9b5" stroke="#9c8a66" strokeWidth="0.8" /><path d="M64 4 V40" stroke="#9c8a66" strokeDasharray="2 2" strokeWidth="0.7" /><text x="8" y="17" fontFamily="Cormorant SC, Georgia, serif" fontSize="7" fill="#6b5a40">ADMIT ONE</text><text x="8" y="30" fontFamily="Cormorant SC, Georgia, serif" fontSize="5.5" fill="#8a775a">FERRY · DECK 2</text><text x="68" y="26" fontFamily="Cormorant SC, Georgia, serif" fontSize="7" fill="#9c5b52">No 17</text></svg>
      )}
    </span>
  );
}
