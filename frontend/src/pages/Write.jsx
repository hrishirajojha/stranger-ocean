import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Lock } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { useStore } from "@/lib/store";

const CATS = ["Love", "Heartbreak", "Family", "Friendship", "Life", "Dreams", "Hope", "Regrets", "Unspoken Words", "Random Thoughts"];
const DRAFT = "lts_draft";
const MAX = 3000, MIN = 20;

const loadDraft = () => { try { return { title: "", content: "", category: null, ...JSON.parse(localStorage.getItem(DRAFT) || "{}") }; } catch { return { title: "", content: "", category: null }; } };

export default function Write() {
  const navigate = useNavigate();
  const [d, setD] = useState(loadDraft);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(null);
  const reduced = useStore((s) => s.prefs.reducedMotion);

  useEffect(() => { localStorage.setItem(DRAFT, JSON.stringify(d)); }, [d]);
  const len = d.content.trim().length;
  const valid = len >= MIN && len <= MAX;

  const release = async () => {
    if (!valid) { toast.error(`Your letter needs at least ${MIN} characters.`); return; }
    setBusy(true);
    try {
      await http.post("/letters", { title: d.title, content: d.content, category: d.category || null });
      localStorage.removeItem(DRAFT);
      setStage("roll"); sound.play("paper");
      setTimeout(() => setStage("bottle"), reduced ? 50 : 900);
      setTimeout(() => { setStage("cork"); sound.play("cork"); }, reduced ? 100 : 1900);
      setTimeout(() => { setStage("launch"); sound.play("send"); }, reduced ? 150 : 2500);
      setTimeout(() => navigate("/ocean", { state: { released: true } }), reduced ? 300 : 3400);
    } catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };

  return (
    <main data-testid="write-page" className="px-4 sm:px-8 pt-20 md:pt-28 pb-32 md:pb-16 max-w-3xl mx-auto">
      <header className="mb-6 md:mb-8 fade-up">
        <button data-testid="write-back-button" onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-[#F8F5EF]/80 hover:text-white mb-5 transition-colors"><ArrowLeft className="w-4 h-4" /> Back</button>
        <h1 className="font-head text-4xl sm:text-5xl lg:text-6xl leading-[1.05]">Write a Letter</h1>
        <p className="text-sm md:text-lg text-[#F8F5EF]/80 mt-3 max-w-2xl leading-relaxed">Share what's on your mind. It can be a memory, a feeling, a question, or something you've never said out loud.</p>
      </header>

      <div className="glass rounded-3xl p-5 sm:p-8 fade-up space-y-5" style={{ animationDelay: "0.15s" }} data-testid="write-form">
        <label className="block">
          <span className="text-xs text-[#F8F5EF]/80 mb-2 block">Title (optional)</span>
          <input data-testid="write-title-input" value={d.title} maxLength={120} onChange={(e) => setD({ ...d, title: e.target.value })}
            placeholder="A small thought…" className="w-full rounded-xl bg-white/[0.06] border border-white/15 px-4 py-3 font-head text-xl text-[#F8F5EF] outline-none placeholder:text-[#F8F5EF]/40 focus:border-[#F2E5D7]/60 transition-colors" />
        </label>
        <label className="block">
          <span className="text-xs text-[#F8F5EF]/80 mb-2 block">Your letter</span>
          <div className="parchment px-5 py-4 sm:px-8 sm:py-6">
            <textarea data-testid="write-content-input" value={d.content} maxLength={MAX} onChange={(e) => setD({ ...d, content: e.target.value })}
              placeholder="Write your letter here…" rows={10}
              className="parchment-lines w-full bg-transparent font-letter text-[17px] sm:text-lg text-[#2C221E] outline-none resize-none placeholder:text-[#2C221E]/40 min-h-[34dvh]" />
            <div className="flex items-center justify-between text-xs mt-1">
              <span className="text-[#2C221E]/55">{len < MIN ? `${MIN - len} more characters to release` : "Draft saved on this device"}</span>
              <span data-testid="write-char-count" className={len > MAX - 100 ? "text-[#8B261D]" : "text-[#2C221E]/55"}>{d.content.length}/{MAX}</span>
            </div>
          </div>
        </label>
        <div>
          <span className="text-xs text-[#F8F5EF]/80 mb-2 block">Category (optional)</span>
          <Select value={d.category || "none"} onValueChange={(v) => setD({ ...d, category: v === "none" ? null : v })}>
            <SelectTrigger data-testid="write-category-select" className="rounded-xl bg-white/[0.06] border-white/15 h-12 text-[#F8F5EF]">
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>
            <SelectContent className="glass-strong border-white/10 text-[#F8F5EF]">
              <SelectItem value="none" data-testid="write-category-none">No category</SelectItem>
              {CATS.map((c) => <SelectItem key={c} value={c} data-testid={`write-category-${c.toLowerCase().replace(/\s+/g, "-")}`}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-3 items-start text-xs sm:text-sm text-[#F8F5EF]/75" data-testid="write-privacy-reminder">
          <Lock className="w-4 h-4 text-[#F2E5D7] shrink-0 mt-0.5" strokeWidth={1.5} />
          <p>Your letter will be shared anonymously. Never include personal information you don't want strangers to see.</p>
        </div>
        <div className="sticky bottom-3 md:static flex justify-end z-10">
          <button data-testid="write-letter-submit-button" onClick={release} disabled={busy || !valid}
            className="btn-peach w-full md:w-auto px-8 py-4 text-sm flex items-center justify-center gap-2 disabled:opacity-50">
            {busy ? "Sealing the bottle…" : "Release Into the Ocean"} <ArrowRight className="arrow w-4 h-4" />
          </button>
        </div>
      </div>

      <ReleaseOverlay stage={stage} />
    </main>
  );
}

function ReleaseOverlay({ stage }) {
  const inBottle = stage === "bottle" || stage === "cork" || stage === "launch";
  return (
    <AnimatePresence>
      {stage && (
        <motion.div data-testid="release-animation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[55] bg-[#071C31]/55 backdrop-blur-[3px] flex items-center justify-center overflow-hidden">
          <motion.div className="relative w-[220px] h-[360px]"
            animate={stage === "launch" ? { y: 420, rotate: 70, scale: 0.4, opacity: 0 } : { y: 0, rotate: 0, scale: 1, opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.55, 0, 0.75, 0.2] }}>
            <motion.div className="parchment absolute left-1/2 -translate-x-1/2"
              initial={{ width: 200, height: 260, top: -40, borderRadius: 6 }}
              animate={inBottle ? { width: 34, height: 120, top: 190, borderRadius: 14 } : { width: 46, height: 200, top: -20, borderRadius: 18 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
            <motion.svg viewBox="0 0 120 300" className="absolute inset-x-0 bottom-0 mx-auto w-[140px]" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.8 }}>
              <defs>
                <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stopColor="#cfe6ea" stopOpacity="0.35" /><stop offset="0.5" stopColor="#ffffff" stopOpacity="0.08" /><stop offset="1" stopColor="#9fc4cf" stopOpacity="0.4" /></linearGradient>
              </defs>
              <path d="M48 20h24v40l4 14c22 10 34 28 34 52v150a14 14 0 0 1-14 14H24a14 14 0 0 1-14-14V126c0-24 12-42 34-52l4-14z" fill="url(#glass)" stroke="#F8F5EF" strokeOpacity="0.55" strokeWidth="1.5" />
              <path d="M22 130c0-14 6-26 18-34" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" fill="none" />
            </motion.svg>
            <motion.div className="absolute left-1/2 -translate-x-1/2 w-[22px] h-[30px] rounded-[4px] bg-[#8b6340]"
              initial={{ top: -160, opacity: 0 }} animate={stage === "cork" || stage === "launch" ? { top: 56, opacity: 1 } : { top: -160, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }} />
          </motion.div>
          <motion.p className="absolute bottom-[16%] inset-x-0 text-center font-head italic text-2xl text-[#F2E5D7]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
            {stage === "roll" ? "Rolling your letter…" : stage === "bottle" ? "Placing it in a bottle…" : stage === "cork" ? "Sealing it with a cork…" : "Letting it go…"}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
