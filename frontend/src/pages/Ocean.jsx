import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Dices, LayoutGrid, Heart, HeartCrack, Users, Handshake, Leaf, Sparkles, Sun, History, MessageCircleOff, Shuffle, SlidersHorizontal } from "lucide-react";
import { http, errMsg } from "@/lib/api";
import { runtime, useStore } from "@/lib/store";
import { sound } from "@/lib/sound";
import { LetterReader } from "@/components/LetterReader";

const CATS = ["Love", "Heartbreak", "Family", "Friendship", "Life", "Dreams", "Hope", "Regrets", "Unspoken Words", "Random Thoughts"];
const CAT_ICON = { Love: Heart, Heartbreak: HeartCrack, Family: Users, Friendship: Handshake, Life: Leaf, Dreams: Sparkles, Hope: Sun, Regrets: History, "Unspoken Words": MessageCircleOff, "Random Thoughts": Shuffle };

function pickCenterBottle() {
  const cam = runtime.camera;
  let best = -1, score = Infinity;
  runtime.positions.forEach((p, i) => {
    if (!cam) return;
    const dist = cam.position.distanceTo(p);
    if (dist < 2.5 || dist > 22) return;
    const s2 = p.clone().project(cam);
    if (Math.abs(s2.x) > 0.7 || s2.y < -0.9 || s2.y > 0.3 || s2.z > 1) return;
    const sc = Math.abs(s2.x) * 4 + Math.abs(s2.y + 0.4) * 2 + dist * 0.08 + Math.random() * 1.5;
    if (sc < score) { score = sc; best = i; }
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
  const hist = useRef([]);
  const prevLetter = () => {
    if (hist.current.length < 2) return;
    hist.current.pop();
    const id = hist.current[hist.current.length - 1];
    const idx = pickCenterBottle();
    sound.play("select");
    selectBottle(Math.max(idx, 0), idx >= 0 && runtime.positions[idx] ? runtime.positions[idx].clone() : null, id);
    if (idx < 0) useStore.getState().setPhase("reading");
  };

  useEffect(() => {
    http.get("/letters/ocean", { params: { category: category || undefined } }).then(({ data }) => setOceanLetters(data)).catch(() => {});
  }, [category, setOceanLetters]);

  useEffect(() => () => clearSelection(), [clearSelection]);

  useEffect(() => {
    if (!selection?.letterId) { setLetter(null); return; }
    let live = true;
    http.get(`/letters/${selection.letterId}`).then(({ data }) => {
      if (!live) return;
      setLetter(data); seen.current.push(data.id);
      if (hist.current[hist.current.length - 1] !== data.id) hist.current.push(data.id);
    })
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
            <div className="fixed top-[64px] md:top-[84px] inset-x-0 px-4 flex flex-col items-center gap-3 pointer-events-none">
              <p className="font-head italic text-base sm:text-xl text-center text-[#F8F5EF]/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)] fade-up" data-testid="ocean-message">
                Somewhere in the world, someone has something to say.
              </p>
              <div className="lg:hidden pointer-events-auto w-full max-w-4xl overflow-x-auto no-scrollbar">
                <div className="flex gap-2 w-max px-1 pb-1">
                  <button data-testid="category-all-mobile" data-active={!category} className="chip" onClick={() => setCategory(null)}>All</button>
                  {CATS.map((c) => (
                    <button key={c} data-testid={`category-mobile-${c.toLowerCase().replace(/\s+/g, "-")}`} data-active={category === c} className="chip" onClick={() => setCategory(c)}>{c}</button>
                  ))}
                </div>
              </div>
            </div>
            <aside className="hidden lg:block fixed left-8 top-[150px] w-52 glass rounded-2xl p-2 pointer-events-auto fade-up" data-testid="category-sidebar">
              {[[null, "All", LayoutGrid], ...CATS.map((c) => [c, c, CAT_ICON[c]])].map(([v, label, Icon]) => (
                <button key={label} data-testid={v ? `category-${v.toLowerCase().replace(/\s+/g, "-")}` : "category-all"} onClick={() => setCategory(v)}
                  className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-colors ${category === v ? "bg-[#F2E5D7] text-[#071C31]" : "text-[#F8F5EF]/85 hover:bg-white/10"}`}>
                  <Icon className="w-4 h-4" strokeWidth={1.5} /> {label}
                </button>
              ))}
            </aside>
            <div className="fixed left-0 right-0 md:right-auto md:left-8 bottom-[92px] md:bottom-8 flex flex-col items-center md:items-start gap-2 px-4 md:px-0 pointer-events-none">
              <button data-testid="find-me-a-letter-button" onClick={findLetter} disabled={searching}
                className="pointer-events-auto icon-pill !px-6 !py-3.5 !text-sm disabled:opacity-70">
                <Dices className={`w-5 h-5 ${searching ? "animate-spin" : ""}`} strokeWidth={1.5} /> {searching ? "Searching the waves…" : "Find Me a Letter"} <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-[#F8F5EF]/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] tracking-wide text-center md:text-left md:pl-2">
                {webgl ? <><span className="hidden md:inline">Hover a bottle and click to open it · drag to look around</span><span className="md:hidden">Tap a bottle to open it · drag to look around</span></> : "Choose a bottle below to open it"}
              </p>
            </div>
            <Link to="/settings/environment" data-testid="ocean-environment-settings" aria-label="Environment settings"
              className="hidden md:flex fixed bottom-6 right-6 w-11 h-11 rounded-full glass items-center justify-center hover:bg-white/10 transition-colors pointer-events-auto">
              <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.5} />
            </Link>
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
            className="fixed inset-0 z-30 pointer-events-auto overflow-y-auto px-4 pt-20 md:pt-24 pb-28 md:pb-10 flex flex-col items-stretch md:justify-center bg-gradient-to-b from-[#071C31]/20 via-[#071C31]/35 to-[#071C31]/60">
            <button data-testid="back-to-ocean-button" onClick={close} className="self-start md:fixed md:top-24 md:left-8 mb-4 flex items-center gap-2 text-sm text-[#F8F5EF]/85 hover:text-white transition-colors">
              <ArrowLeft className="w-4 h-4" /> Back to Ocean
            </button>
            <div className="w-full md:px-24">
              <LetterReader letter={letter} onClose={close} onNext={findLetter} onPrev={hist.current.length > 1 ? prevLetter : undefined} onChange={setLetter} onRemoved={() => { clearSelection(); }} />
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
