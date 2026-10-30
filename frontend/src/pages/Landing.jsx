import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowDown } from "lucide-react";
import { useStore } from "@/lib/store";
import { PERIOD_LABEL } from "@/lib/environment";
import { MoodPill } from "@/components/MoodPill";

const rise = (d) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 1.3, ease: [0.22, 1, 0.36, 1] } });
const STORY = [
  ["Explore the ocean", "Glass bottles drift everywhere.", 0.14],
  ["Open a bottle", "Read a stranger's letter.", 0.3],
  ["Connect", "If it moves you, send a private reply.", 0.46],
  ["Write a letter", "Put it in a bottle and let it go.", 0.62],
  ["Some feelings are meant to travel.", "", 0.8],
];
const textShadow = "[text-shadow:0_2px_18px_rgba(0,0,0,0.55)]";

function Hero({ period, live }) {
  return (
    <div className={`fixed inset-0 flex flex-col justify-end md:justify-center px-6 sm:px-10 lg:px-24 pb-32 md:pb-40 ${live ? "[&_a]:pointer-events-auto [&_button]:pointer-events-auto" : ""}`}>
      <div className="reading-fade relative max-w-2xl md:mt-20 text-center md:text-left mx-auto md:mx-0">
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
        className="reading-fade absolute bottom-[4.6rem] md:bottom-9 inset-x-0 md:inset-x-auto md:left-24 text-center md:text-left eyebrow text-[10px] sm:text-xs text-[#F8F5EF]/80" data-testid="landing-caption">
        Some feelings are meant to travel.
      </motion.p>
      <button type="button" onClick={() => window.scrollBy({ top: window.innerHeight * 0.9, behavior: "smooth" })} data-testid="landing-scroll-explore"
        className="reading-fade hidden md:flex absolute bottom-8 right-36 flex-col items-center gap-1.5 text-xs text-[#F8F5EF]/75 hover:text-white transition-colors">
        Scroll to explore <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
      </button>
    </div>
  );
}

function Moment({ p, title, body, at, last, i }) {
  const opacity = useTransform(p, last ? [at - 0.06, at - 0.02] : [at - 0.07, at - 0.03, at + 0.03, at + 0.07], last ? [0, 1] : [0, 1, 1, 0]);
  const y = useTransform(p, [at - 0.07, at + 0.07], [18, -18]);
  return (
    <motion.div style={{ opacity, y }} className="fixed inset-x-0 top-[22%] px-6 text-center pointer-events-none" data-testid={`landing-story-${i + 1}`}>
      <div className={`reading-fade max-w-xl mx-auto ${textShadow}`}>
        {!last && <p className="eyebrow text-[10px] sm:text-xs text-[#F2E5D7]/85 mb-3">0{i + 1}</p>}
        <h2 className={`font-head leading-tight ${last ? "italic text-3xl sm:text-5xl" : "text-3xl sm:text-5xl"}`}>{title}</h2>
        {body && <p className="font-head italic text-lg sm:text-2xl text-[#F8F5EF]/90 mt-3">{body}</p>}
      </div>
    </motion.div>
  );
}

function FinalCta({ p, live }) {
  const opacity = useTransform(p, [0.86, 0.93], [0, 1]);
  return (
    <motion.div style={{ opacity }} className="fixed inset-x-0 top-[calc(22%+9.5rem)] sm:top-[calc(22%+11rem)] flex justify-center px-6">
      <div className="reading-fade">
        <Link to="/write" data-testid="landing-final-write-button" tabIndex={live ? 0 : -1} aria-hidden={!live}
          className={`btn-peach px-9 py-4 text-sm flex items-center gap-2 ${live ? "pointer-events-auto" : "pointer-events-none"}`}>
          Write a Letter <ArrowRight className="arrow w-4 h-4" />
        </Link>
      </div>
    </motion.div>
  );
}

function Progress({ p }) {
  return (
    <div className="reading-fade fixed right-2 sm:right-4 top-1/2 -translate-y-1/2 h-32 w-[2px] rounded-full bg-white/20 overflow-hidden pointer-events-none" data-testid="landing-progress" aria-hidden>
      <motion.div style={{ scaleY: p }} className="w-full h-full bg-[#F8F5EF]/85 origin-top" />
    </div>
  );
}

export default function Landing() {
  const period = useStore((s) => s.homeScene || s.period);
  const { scrollYProgress } = useScroll();
  const [stage, setStage] = useState({ start: true, end: false });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const next = { start: v < 0.01, end: v > 0.88 };
    setStage((s) => (s.start === next.start && s.end === next.end ? s : next));
  });
  const heroOpacity = useTransform(scrollYProgress, [0, 0.012], [1, 0]);
  return (
    <main data-testid="landing-page" className="relative h-[800vh] pointer-events-none">
      <motion.div style={{ opacity: heroOpacity }} data-testid="landing-hero"><Hero period={period} live={stage.start} /></motion.div>
      {STORY.map(([title, body, at], i) => <Moment key={i} i={i} p={scrollYProgress} title={title} body={body} at={at} last={i === STORY.length - 1} />)}
      <FinalCta p={scrollYProgress} live={stage.end} />
      <Progress p={scrollYProgress} />
      <div className="pointer-events-auto"><MoodPill /></div>
    </main>
  );
}
