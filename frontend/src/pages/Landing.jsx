import { Link, useNavigate } from "react-router-dom";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ArrowDown } from "lucide-react";
import { useStore } from "@/lib/store";
import { http } from "@/lib/api";
import { PERIOD_LABEL } from "@/lib/environment";

const rise = (d) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 1.3, ease: [0.22, 1, 0.36, 1] } });

export default function Landing() {
  const period = useStore((s) => s.period);
  const setPrefs = useStore((s) => s.setPrefs);
  const navigate = useNavigate();
  const letters = useRef([]);
  useEffect(() => {
    http.get("/letters/ocean").then(({ data }) => { letters.current = data; }).catch(() => {});
    const open = (e) => {
      const L = letters.current;
      navigate(L.length ? `/letter/${L[e.detail % L.length].id}` : "/ocean");
    };
    window.addEventListener("lts-open-bottle", open);
    return () => window.removeEventListener("lts-open-bottle", open);
  }, [navigate]);
  return (
    <main data-testid="landing-page" className="relative min-h-[100dvh] flex flex-col justify-end md:justify-center px-6 sm:px-10 lg:px-24 pb-24 md:pb-0 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
      <div className="absolute top-20 right-4 md:top-auto md:right-auto md:bottom-8 md:left-1/2 md:-translate-x-1/2 flex gap-1 p-1 rounded-full glass" data-testid="scene-switcher">
        {Object.entries(PERIOD_LABEL).map(([k, label]) => (
          <button key={k} type="button" data-testid={`scene-switch-${k}`} onClick={() => setPrefs({ env: k })}
            className={`px-3.5 py-1.5 rounded-full text-[11px] tracking-wide transition-colors ${period === k ? "bg-[#F8F5EF] text-[#071C31]" : "text-[#F8F5EF]/80 hover:text-white"}`}>
            {k === "day" ? "Day" : "Dusk"}
          </button>
        ))}
      </div>
      <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(90deg, rgba(7,28,49,0.42) 0%, rgba(7,28,49,0.08) 42%, transparent 62%), linear-gradient(0deg, rgba(4,18,32,0.55) 0%, transparent 35%)" }} />
      <div className="relative max-w-2xl md:mt-36 text-center md:text-left mx-auto md:mx-0">
        <motion.p {...rise(0.4)} className="eyebrow text-[#F2E5D7]/90 mb-4 [text-shadow:0_1px_10px_rgba(0,0,0,0.65)]" data-testid="landing-period">{PERIOD_LABEL[period]} on the open sea</motion.p>
        <motion.h1 {...rise(0.6)} className="font-head text-[2.7rem] sm:text-6xl lg:text-[5.2rem] leading-[1] tracking-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)]" data-testid="landing-title">
          Letters to a Stranger
        </motion.h1>
        <motion.p {...rise(0.9)} className="font-head text-xl sm:text-2xl lg:text-[1.75rem] text-[#F8F5EF] mt-4">A safe space to share what's in your heart.</motion.p>
        <motion.p {...rise(1.05)} className="text-sm sm:text-base text-[#F8F5EF]/85 mt-4 max-w-md leading-relaxed mx-auto md:mx-0">
          Write a letter, let it drift, and discover stories from strangers around the world.
        </motion.p>
        <motion.div {...rise(1.25)} className="flex flex-col sm:flex-row gap-3 mt-9">
          <Link to="/write" data-testid="hero-write-letter-button" className="btn-peach px-8 py-3.5 text-sm flex items-center justify-center gap-2">
            Write a Letter <ArrowRight className="arrow w-4 h-4" />
          </Link>
          <Link to="/ocean" data-testid="hero-explore-ocean-button" className="btn-ghost px-8 py-3.5 text-sm flex items-center justify-center gap-2">
            Explore the Ocean
          </Link>
        </motion.div>
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2, duration: 2 }}
        className="absolute bottom-6 md:bottom-9 inset-x-0 md:inset-x-auto md:left-24 text-center md:text-left eyebrow text-[10px] sm:text-xs text-[#F8F5EF]/80" data-testid="landing-caption">
        Some feelings are meant to travel.
      </motion.p>
      <Link to="/ocean" data-testid="landing-scroll-explore" className="hidden md:flex absolute bottom-8 right-36 flex-col items-center gap-1.5 text-xs text-[#F8F5EF]/75 hover:text-white transition-colors">
        Scroll to explore <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
      </Link>
    </main>
  );
}
