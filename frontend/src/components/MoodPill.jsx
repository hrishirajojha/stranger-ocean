import { useEffect, useRef, useState } from "react";
import { ArrowRight, Dices, X } from "lucide-react";
import { http, errMsg } from "@/lib/api";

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
      const { letter, match = true } = await req();
      if (!letter) { setState("nomatch"); return; }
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

  const line = "glass rounded-full px-5 py-2.5 text-sm text-[#F8F5EF]/90";
  return (
    <div data-testid="mood-pill" className={`reading-fade fixed z-40 left-1/2 ${className} w-[min(26rem,calc(100vw-2rem))] flex justify-center pointer-events-none transition-transform duration-300`}
      style={{ transform: `translate(-50%, ${-kb}px)` }}>
      <div className="pointer-events-auto max-w-full">
        {state === "idle" && (
          <button type="button" onClick={() => setState("open")} data-testid="mood-pill-button"
            className="glass rounded-full px-6 py-2.5 text-sm text-[#F8F5EF]/90 hover:text-white hover:bg-[rgba(7,28,49,0.75)] transition-colors fade-up">
            How are you feeling?
          </button>
        )}
        {state === "open" && (
          <form onSubmit={submit} className="glass rounded-full flex items-center pl-5 pr-1.5 py-1.5 w-[min(26rem,calc(100vw-2rem))] fade-up" data-testid="mood-form">
            <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} enterKeyHint="search"
              onBlur={() => { if (!text.trim()) setState("idle"); }} onKeyDown={(e) => { if (e.key === "Escape") setState("idle"); }}
              placeholder="I feel…" aria-label="How are you feeling?" data-testid="mood-input"
              className="flex-1 min-w-0 bg-transparent text-sm text-[#F8F5EF] placeholder:text-[#F8F5EF]/50 outline-none" />
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={random} data-testid="mood-surprise-button"
              className="shrink-0 flex items-center gap-1.5 px-3 min-h-[32px] rounded-full text-xs text-[#F8F5EF]/80 hover:text-white hover:bg-white/10 transition-colors mr-1">
              <Dices className="w-3.5 h-3.5" /> Surprise me
            </button>
            <button type="submit" disabled={text.trim().length < 2} aria-label="Find a letter" data-testid="mood-submit-button"
              className="w-8 h-8 rounded-full bg-[#F8F5EF] text-[#071C31] flex items-center justify-center disabled:opacity-40 transition-opacity">
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
        {state === "tide" && <p className={`${line} font-head italic text-base fade-up`} data-testid="mood-tide">Here's one the tide brought instead.</p>}
        {state === "searching" && <p className={`${line} italic font-head text-base animate-pulse`} data-testid="mood-searching">Searching the ocean…</p>}
        {(state === "nomatch" || state === "error") && (
          <div className="glass rounded-2xl px-5 py-3 text-sm text-[#F8F5EF]/90 flex items-center gap-3 fade-up" data-testid="mood-nomatch">
            <span className="flex-1" data-testid="mood-message">{state === "nomatch" ? "Nothing out there quite matches that feeling yet." : msg}</span>
            <button type="button" onClick={random} data-testid="mood-random-button" className="underline underline-offset-2 whitespace-nowrap hover:text-white">Open a random letter</button>
            <button type="button" onClick={() => setState("idle")} aria-label="Dismiss" data-testid="mood-dismiss-button" className="p-1 opacity-70 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
