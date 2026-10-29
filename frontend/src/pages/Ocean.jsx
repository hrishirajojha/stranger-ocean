import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { http, errMsg } from "@/lib/api";
import { runtime, useStore } from "@/lib/store";
import { sound } from "@/lib/sound";
import { LetterReader } from "@/components/LetterReader";

const CATS = ["Love", "Heartbreak", "Family", "Friendship", "Life", "Dreams", "Hope", "Regrets", "Unspoken Words", "Random Thoughts"];

function pickCenterBottle() {
  const cam = { x: 0, z: 10 };
  let best = -1, score = Infinity;
  runtime.positions.forEach((p, i) => {
    const dz = cam.z - p.z;
    if (dz < 9 || dz > 32) return;
    const s = Math.abs(p.x) * 1.5 + Math.abs(dz - 16) + Math.random() * 6;
    if (s < score) { score = s; best = i; }
  });
  return best;
}

export default function Ocean() {
  const [params, setParams] = useSearchParams();
  const loc = useLocation();
  const navigate = useNavigate();
  const { selection, phase, webgl, setOceanLetters, clearSelection, selectBottle, triggerSweep, triggerRelease } = useStore();
  const reduced = useStore((s) => s.prefs.reducedMotion);
  const [category, setCategory] = useState(null);
  const [letter, setLetter] = useState(null);
  const [released, setReleased] = useState(false);
  const [searching, setSearching] = useState(false);
  const seen = useRef([]);

  useEffect(() => {
    http.get("/letters/ocean", { params: { category: category || undefined } }).then(({ data }) => setOceanLetters(data)).catch(() => {});
  }, [category, setOceanLetters]);

  useEffect(() => () => clearSelection(), [clearSelection]);

  useEffect(() => {
    if (!selection?.letterId) { setLetter(null); return; }
    let live = true;
    http.get(`/letters/${selection.letterId}`).then(({ data }) => { if (live) { setLetter(data); seen.current.push(data.id); } })
      .catch((e) => { toast.error(errMsg(e)); clearSelection(); });
    return () => { live = false; };
  }, [selection, clearSelection]);

  const findLetter = useCallback(async () => {
    if (searching) return;
    clearSelection(); setSearching(true);
    sound.play("move");
    if (webgl && !reduced) triggerSweep();
    try {
      const [{ data }] = await Promise.all([
        http.get("/letters/random", { params: { category: category || undefined, exclude: seen.current.slice(-60).join(",") || undefined } }),
        new Promise((r) => setTimeout(r, webgl && !reduced ? 1900 : 200)),
      ]);
      const idx = pickCenterBottle();
      sound.play("select");
      selectBottle(Math.max(idx, 0), idx >= 0 && runtime.positions[idx] ? runtime.positions[idx].clone() : null, data.id);
      if (idx < 0) useStore.getState().setPhase("reading");
    } catch (e) { toast.error(errMsg(e)); }
    setSearching(false);
  }, [searching, clearSelection, webgl, reduced, triggerSweep, category, selectBottle]);

  useEffect(() => {
    if (params.get("random")) { setParams({}, { replace: true }); findLetter(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    if (loc.state?.released) {
      navigate("/ocean", { replace: true, state: null });
      if (webgl) triggerRelease();
      const t = setTimeout(() => setReleased(true), webgl ? 2800 : 300);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reading = phase === "reading" && letter;
  const close = () => { sound.play("paper"); clearSelection(); };

  return (
    <main data-testid="ocean-page" className="relative min-h-[100dvh]">
      <AnimatePresence>
        {!selection && !released && (
          <motion.div key="ui" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
            <div className="fixed top-[72px] md:top-24 inset-x-0 px-4 flex flex-col items-center gap-4 pointer-events-none">
              <p className="font-head italic text-lg sm:text-2xl text-center text-[#F8F5EF]/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)] fade-up" data-testid="ocean-message">
                Somewhere in the world, someone has something to say.
              </p>
              <div className="pointer-events-auto w-full max-w-4xl overflow-x-auto no-scrollbar">
                <div className="flex gap-2 w-max md:w-auto md:flex-wrap md:justify-center px-1 pb-1">
                  <button data-testid="category-all" data-active={!category} className="chip" onClick={() => setCategory(null)}>All letters</button>
                  {CATS.map((c) => (
                    <button key={c} data-testid={`category-${c.toLowerCase().replace(/\s+/g, "-")}`} data-active={category === c} className="chip" onClick={() => setCategory(c)}>{c}</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="fixed inset-x-0 bottom-[92px] md:bottom-10 flex flex-col items-center gap-3 px-4 pointer-events-none">
              <button data-testid="find-me-a-letter-button" onClick={findLetter} disabled={searching}
                className="pointer-events-auto btn-peach px-8 py-4 text-sm flex items-center gap-2 disabled:opacity-70">
                <Sparkles className={`w-4 h-4 ${searching ? "animate-spin" : ""}`} /> {searching ? "Searching the waves…" : "Find Me a Letter"}
              </button>
              <p className="text-[11px] text-[#F8F5EF]/70 tracking-wide text-center">
                {webgl ? <><span className="hidden md:inline">Hover a bottle and click to open it · drag to look around</span><span className="md:hidden">Tap a bottle to open it · drag to look around</span></> : "Choose a bottle below to open it"}
              </p>
            </div>
            {!webgl && <FallbackBottles />}
          </motion.div>
        )}
      </AnimatePresence>

      {selection && !reading && (
        <div className="fixed inset-x-0 bottom-[110px] md:bottom-16 text-center pointer-events-none" data-testid="bottle-opening-indicator">
          <p className="font-head italic text-xl text-[#F8F5EF]/90 animate-pulse">The bottle drifts closer…</p>
        </div>
      )}

      <AnimatePresence>
        {reading && (
          <motion.div key={letter.id} data-testid="ocean-reading-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: 30 }}
            className="fixed inset-0 z-30 pointer-events-auto overflow-y-auto px-4 pt-20 md:pt-24 pb-28 md:pb-10 flex items-start md:items-center bg-gradient-to-b from-[#071C31]/30 via-[#071C31]/45 to-[#071C31]/70">
            <div className="w-full md:pr-[18vw] lg:pr-[14vw]">
              <LetterReader letter={letter} onClose={close} onNext={findLetter} onChange={setLetter} onRemoved={() => { clearSelection(); }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {released && (
          <motion.div data-testid="release-success-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 flex items-center justify-center px-6 pointer-events-auto bg-[#071C31]/35">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: 0.2 }} className="text-center max-w-lg">
              <p className="eyebrow text-[#D99A78] mb-5">Released</p>
              <h2 className="font-head text-4xl sm:text-5xl leading-tight">Your words are out there now.</h2>
              <p className="font-head italic text-xl sm:text-2xl text-[#F2E5D7] mt-4">Somewhere, someone might find them.</p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center mt-10">
                <button data-testid="return-to-ocean-button" onClick={() => setReleased(false)} className="btn-peach px-7 py-3.5 text-sm">Return to the Ocean</button>
                <Link to="/bottles?tab=letters" data-testid="release-view-my-letters" className="btn-ghost px-7 py-3.5 text-sm">See my bottles</Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function FallbackBottles() {
  const letters = useStore((s) => s.oceanLetters);
  const selectBottle = useStore((s) => s.selectBottle);
  return (
    <div className="fixed inset-x-0 top-[45%] px-6 pointer-events-auto" data-testid="fallback-bottles">
      <div className="flex flex-wrap justify-center gap-5 max-w-3xl mx-auto">
        {letters.slice(0, 12).map((l, i) => (
          <button key={l.id} data-testid={`fallback-bottle-${i}`} onClick={() => { sound.play("select"); selectBottle(i, null, l.id); }}
            className="bottle-float text-[#F2E5D7] hover:text-[#D99A78] transition-colors" style={{ animationDelay: `${i * 0.3}s` }} aria-label={`Open bottle ${i + 1}`}>
            <svg viewBox="0 0 64 64" className="w-12 h-12" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M26 6h12v6l-1 4v6c6 3 10 8 10 15v19a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V37c0-7 4-12 10-15v-6l-1-4z" /><rect x="25" y="34" width="14" height="14" rx="2" /></svg>
          </button>
        ))}
      </div>
    </div>
  );
}
