import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useStore } from "@/lib/store";

const KEY = "lts_sun_hint", TAPPED = "lts_sun_tapped", VISITS = "lts_visits";
const visitNo = () => {
  if (!sessionStorage.getItem(VISITS)) { const n = Number(localStorage.getItem(VISITS) || 0) + 1; localStorage.setItem(VISITS, String(n)); sessionStorage.setItem(VISITS, String(n)); }
  return Number(sessionStorage.getItem(VISITS));
};
const WORD = { day: "Day", dusk: "Dusk", night: "Night" };

// Teaches the sun tap once, then names the new time of day after each change.
export function SunHint({ oceanRef, active }) {
  const scene = useStore((s) => s.homeScene);
  const [hint, setHint] = useState(false);
  const [word, setWord] = useState(null);
  const [pulse, setPulse] = useState(false);
  const box = useRef(), prev = useRef(scene);

  useEffect(() => {
    if (!active || localStorage.getItem(KEY)) return;
    const show = setTimeout(() => setHint(true), 4000);
    return () => clearTimeout(show);
  }, [active]);
  useEffect(() => {
    const n = visitNo();
    if (!active || !localStorage.getItem(KEY) || localStorage.getItem(TAPPED) || n < 2 || n > 3 || sessionStorage.getItem("lts_sun_pulsed")) return;
    const t = setTimeout(() => { sessionStorage.setItem("lts_sun_pulsed", "1"); setPulse(true); }, 30000);
    return () => clearTimeout(t);
  }, [active]);
  useEffect(() => { if (!pulse) return; const t = setTimeout(() => setPulse(false), 3200); return () => clearTimeout(t); }, [pulse]);
  useEffect(() => {
    if (!hint) return;
    localStorage.setItem(KEY, "1");
    const hide = setTimeout(() => setHint(false), 10000);
    return () => clearTimeout(hide);
  }, [hint]);
  useEffect(() => {
    if (prev.current && scene && scene !== prev.current) {
      setHint(false); setPulse(false); setWord(WORD[scene] || scene); localStorage.setItem(TAPPED, "1");
      const t = setTimeout(() => setWord(null), 2000);
      prev.current = scene;
      return () => clearTimeout(t);
    }
    prev.current = scene;
  }, [scene]);
  useEffect(() => {
    if (!hint && !word && !pulse) return;
    let raf = 0;
    const tick = () => {
      const p = oceanRef.current?.sunScreen?.();
      if (p && box.current) {
        box.current.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        box.current.style.visibility = p.vis ? "visible" : "hidden";
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [hint, word, pulse, oceanRef]);

  if (!hint && !word && !pulse) return null;
  return createPortal(
    <div ref={box} className="sun-hint" data-testid="sun-hint" aria-live="polite">
      {hint && (
        <>
          <span className="sun-hint-halo" data-testid="sun-hint-halo" />
          <div className="sun-hint-note" data-testid="sun-hint-note">
            <svg viewBox="0 0 70 40" className="sun-hint-arrow" aria-hidden>
              <path d="M66 34 C 48 36, 26 30, 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M10 22 L 11 10 L 22 13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Tap the sun to change the time of day</span>
          </div>
        </>
      )}
      {pulse && <span className="sun-hint-halo sun-hint-pulse" data-testid="sun-reminder-pulse" />}
      {word && <span key={word} className="sun-hint-word" data-testid="sun-hint-word">{word}</span>}
    </div>,
    document.body,
  );
}
