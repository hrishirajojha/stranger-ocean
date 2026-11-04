import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { http, errMsg } from "@/lib/api";
import { BottleIcon } from "@/components/Nav";

const useKeyboardOffset = () => {
  const [off, setOff] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const on = () => setOff(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    vv.addEventListener("resize", on); vv.addEventListener("scroll", on);
    return () => { vv.removeEventListener("resize", on); vv.removeEventListener("scroll", on); };
  }, []);
  return off;
};

const surface = (letter) => window.dispatchEvent(new CustomEvent("lts-mood-letter", { detail: letter }));

export function MoodPill({ category, className = "bottom-[calc(1.1rem+env(safe-area-inset-bottom,0px))] md:bottom-24" }) {
  const [state, setState] = useState("idle");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const input = useRef();
  const kb = useKeyboardOffset();

  useEffect(() => { if (state === "open") input.current?.focus(); }, [state]);

  const run = async (req) => {
    setState("searching");
    try {
      let { letter, match = true } = await req();
      if (!letter) {
        letter = (await http.get("/letters/random", { params: { category: category || undefined } })).data;
        match = false;
      }
      surface(letter); setText("");
      if (!match) setState("tide");
      setTimeout(() => setState("idle"), match ? 1400 : 3200);
    } catch (e) { setMsg(errMsg(e)); setState("error"); }
  };
  const submit = (e) => {
    e.preventDefault();
    if (text.trim().length < 2) return;
    input.current?.blur();
    run(async () => (await http.post("/letters/mood", { feeling: text.trim() })).data);
  };
  const random = () => run(async () => ({ letter: (await http.get("/letters/random", { params: { category: category || undefined } })).data }));
  const closeIfEmpty = (e) => { if (!text.trim() && !e.currentTarget.contains(e.relatedTarget)) setState("idle"); };

  const line = "glass rounded-full px-5 py-2.5 text-sm text-[#F8F5EF]/90";
  return (
    <div data-testid="mood-pill" className={`reading-fade fixed z-40 left-1/2 ${className} w-[min(26rem,calc(100vw-2rem))] flex justify-center pointer-events-none transition-transform duration-300`}
      style={{ transform: `translate(-50%, ${-kb}px)` }}>
      <div className="pointer-events-auto max-w-full">
        {state === "idle" && (
          <button type="button" onClick={() => setState("open")} data-testid="mood-pill-button"
            className="glass rounded-full pl-4 pr-6 py-2.5 text-sm text-[#F8F5EF]/90 hover:text-white hover:bg-[rgba(7,28,49,0.75)] transition-colors fade-up flex items-center gap-2">
            <span className="w-[18px] h-[18px] -my-1 opacity-85 [&_svg]:w-full [&_svg]:h-full" aria-hidden><BottleIcon /></span>
            Find a letter for how you feel
          </button>
        )}
        {state === "open" && (
          <form onSubmit={submit} onBlur={closeIfEmpty} className="glass rounded-[22px] px-3 pt-3 pb-2.5 w-[min(26rem,calc(100vw-2rem))] fade-up" data-testid="mood-form">
            <div className="flex items-center gap-2 pl-2">
              <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} enterKeyHint="search"
                onKeyDown={(e) => { if (e.key === "Escape") setState("idle"); }}
                placeholder="e.g. lonely, hopeful, a little lost…" aria-label="How do you feel?" aria-describedby="mood-help" data-testid="mood-input"
                className="flex-1 min-w-0 bg-transparent text-sm text-[#F8F5EF] placeholder:text-[#F8F5EF]/50 outline-none py-1.5" />
              <button type="submit" disabled={text.trim().length < 2} data-testid="mood-submit-button"
                className="shrink-0 rounded-full bg-[#F8F5EF] text-[#071C31] text-xs font-medium px-3.5 h-8 disabled:opacity-40 transition-opacity">
                Find my bottle
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 mt-2 px-2">
              <p id="mood-help" className="text-[11.5px] leading-snug text-[#F8F5EF]/65" data-testid="mood-help">Tell the sea how you feel. It'll send you a letter that fits.</p>
              <button type="button" onClick={random} data-testid="mood-surprise-button"
                className="shrink-0 text-[11.5px] text-[#F8F5EF]/75 underline underline-offset-2 decoration-white/30 hover:text-white transition-colors">
                Surprise me
              </button>
            </div>
          </form>
        )}
        {state === "tide" && <p className={`${line} font-hand note-ink text-[21px] fade-up`} data-testid="mood-tide">The tide brought this one for you.</p>}
        {state === "searching" && <p className={`${line} font-hand note-ink text-[21px] animate-pulse`} data-testid="mood-searching">Searching the ocean for your letter…</p>}
        {state === "error" && (
          <div className="glass rounded-2xl px-5 py-3 text-sm text-[#F8F5EF]/90 flex items-center gap-3 fade-up" data-testid="mood-nomatch">
            <span className="flex-1" data-testid="mood-message">{msg}</span>
            <button type="button" onClick={random} data-testid="mood-random-button" className="underline underline-offset-2 whitespace-nowrap hover:text-white">Open a random letter</button>
            <button type="button" onClick={() => setState("idle")} aria-label="Dismiss" data-testid="mood-dismiss-button" className="p-1 opacity-70 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
