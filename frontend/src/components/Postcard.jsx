import { useEffect, useState } from "react";
import { Stamp, Postmark } from "@/components/Stamp";
import { Keepsake } from "@/home/Ritual";
import { useStore } from "@/lib/store";

const fmtDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");

const splitLines = (text = "") => text.split(/\n+/).map((p) => p.split(/(?<=[.!?])\s+/));
// Stable ±0.5° tilt per line so the hand looks natural but never wobbles between renders.
const tilt = (seed, i) => { let h = (i + 1) * 374761393; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 668265263); return (((h >>> 0) % 1000) / 1000 - 0.5).toFixed(3); };

function PrintToggle() {
  const print = useStore((s) => s.prefs.letterFont === "print");
  const setPrefs = useStore((s) => s.setPrefs);
  return (
    <button type="button" className="pc-aa" onClick={(e) => { e.stopPropagation(); setPrefs({ letterFont: print ? "hand" : "print" }); }}
      aria-pressed={print} title={print ? "Read in handwriting" : "Read in print"} data-testid="letter-font-toggle">
      <b>Aa</b><span>{print ? "Read in handwriting" : "Read in print"}</span>
    </button>
  );
}

export function LetterText({ letter, shown }) {
  const [all, setAll] = useState(false);
  const print = useStore((s) => s.prefs.letterFont === "print");
  useEffect(() => { if (!shown) setAll(false); }, [shown]);
  const paras = splitLines(letter.content), total = paras.reduce((s, p) => s + p.length, 0) + 2;
  const step = Math.min(0.22, 1.5 / total);
  let n = 0;
  const ic = `ink ${shown ? "ink-on" : ""}`, d = () => ({ animationDelay: `${(n++) * step}s` });
  return (
    <div className={all ? "ink-all" : ""} onClick={() => setAll(true)} data-print={print} data-testid="home-letter-ink">
      {letter.title && <h2 className={`pc-title ${ic}`} style={d()} data-testid="home-letter-title">{letter.title}</h2>}
      <div id="hoLetterText" data-testid="home-letter-text" className="ho-text">
        {paras.map((sentences, i) => (
          <p key={i} style={{ "--r": `${tilt(letter.id || letter.content, i)}deg` }}>{sentences.map((s, j) => <span key={j} className={ic} style={d()}>{s}{" "}</span>)}</p>
        ))}
      </div>
      <p className={`ho-from ${ic}`} style={d()} data-testid="home-letter-from">— {letter.author}</p>
      <p className={`pc-meta ${ic}`} style={d()} data-testid="letter-meta">{[cap(letter.category), letter.created_at && fmtDay(letter.created_at)].filter(Boolean).join(" · ")}</p>
    </div>
  );
}
export const inkTime = (letter) => { const t = splitLines(letter?.content).reduce((s, p) => s + p.length, 0) + 2; return Math.min(2, t * Math.min(0.22, 1.5 / t) + 0.45); };


// The one postcard used everywhere a letter is shown: header, letter side, stamp, postmark and address.
export function PostcardBody({ letter, shown = true, keep = null, pressed = true }) {
  return (
    <>
      <PrintToggle />
      <header className="pc-head" data-testid="postcard-header">
        <span>Carte Postale</span>
        <svg viewBox="0 0 160 10" aria-hidden><path d="M6 5 H62 M98 5 H154 M70 5 q5 -5 10 0 q5 5 10 0 M66 5 l2 -2 l2 2 l-2 2 Z M90 5 l2 -2 l2 2 l-2 2 Z" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" /></svg>
      </header>
      <div className="pc-grid">
        <div className="pc-left"><LetterText letter={letter} shown={shown} />{keep && <Keepsake kind={keep} />}</div>
        <div className="pc-right">
          <div className={`pc-stampbox ${pressed ? "pc-press" : "pc-unpressed"}`} style={{ animationDelay: `${inkTime(letter)}s` }}><Stamp code={letter.country} tilt={2.5} /><Postmark date={letter.created_at} className="pc-postmark" /></div>
          <div className="pc-address font-hand" data-testid="postcard-address"><p>To a stranger,</p><p>somewhere at sea,</p><p>wherever this finds you.</p></div>
        </div>
      </div>
    </>
  );
}
