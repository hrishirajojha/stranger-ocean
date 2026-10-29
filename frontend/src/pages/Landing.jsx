import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Feather, Waves } from "lucide-react";
import { useStore } from "@/lib/store";
import { PERIOD_LABEL } from "@/lib/environment";

const rise = (d) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 1.3, ease: [0.22, 1, 0.36, 1] } });

export default function Landing() {
  const period = useStore((s) => s.period);
  return (
    <main data-testid="landing-page" className="relative min-h-[100dvh] flex flex-col justify-end md:justify-center px-6 sm:px-10 lg:px-20 pb-28 md:pb-0">
      <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(90deg, rgba(7,28,49,0.55) 0%, rgba(7,28,49,0.15) 45%, transparent 70%), linear-gradient(0deg, rgba(7,28,49,0.7) 0%, transparent 40%)" }} />
      <div className="relative max-w-xl md:mt-10">
        <motion.p {...rise(0.4)} className="eyebrow text-[#D99A78] mb-5" data-testid="landing-period">{PERIOD_LABEL[period]} on the open sea</motion.p>
        <motion.h1 {...rise(0.6)} className="font-head text-5xl sm:text-6xl lg:text-7xl leading-[0.98] tracking-tight" data-testid="landing-title">
          Letters to a<br /><span className="italic text-[#F2E5D7]">Stranger</span>
        </motion.h1>
        <motion.p {...rise(0.9)} className="font-head text-xl sm:text-2xl text-[#F2E5D7] mt-6">A safe space to share what's in your heart.</motion.p>
        <motion.p {...rise(1.05)} className="text-sm sm:text-base text-[#9CB8C5] mt-3 max-w-md leading-relaxed">
          Write a letter, let it drift, and discover stories from strangers around the world.
        </motion.p>
        <motion.div {...rise(1.25)} className="flex flex-col sm:flex-row gap-3 mt-9">
          <Link to="/write" data-testid="hero-write-letter-button" className="btn-peach px-7 py-3.5 text-sm flex items-center justify-center gap-2">
            <Feather className="w-4 h-4" strokeWidth={1.8} /> Write a Letter
          </Link>
          <Link to="/ocean" data-testid="hero-explore-ocean-button" className="btn-ghost px-7 py-3.5 text-sm flex items-center justify-center gap-2">
            <Waves className="w-4 h-4" strokeWidth={1.6} /> Explore the Ocean
          </Link>
        </motion.div>
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2, duration: 2 }}
        className="absolute bottom-6 md:bottom-8 inset-x-0 text-center eyebrow text-[10px] sm:text-xs text-[#F8F5EF]/70" data-testid="landing-caption">
        Some feelings are meant to travel.
      </motion.p>
    </main>
  );
}
