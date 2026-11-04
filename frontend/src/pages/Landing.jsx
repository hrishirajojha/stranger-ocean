import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { MoodPill } from "@/components/MoodPill";

const rise = (d) => ({ initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { delay: d, duration: 1.3, ease: [0.22, 1, 0.36, 1] } });

export default function Landing() {
  return (
    <main data-testid="landing-page" className="relative min-h-[100dvh] flex flex-col justify-end md:justify-center px-6 sm:px-10 lg:px-24 pb-[240px] md:pb-40 pointer-events-none [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
      <div className="reading-fade isolate relative max-w-2xl md:mt-20 text-center md:text-left mx-auto md:mx-0">
          <div aria-hidden className="absolute -inset-x-12 -inset-y-14 -z-10 rounded-[56px] bg-[radial-gradient(ellipse_at_center,rgba(4,14,26,0.42),rgba(4,14,26,0)_70%)]" />
        <motion.h1 {...rise(0.6)} className="hero-title text-[2.7rem] sm:text-6xl lg:text-[5.2rem] leading-[1] drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)]" data-testid="landing-title">
          <span className="tp-caps">Letters to a</span><span className="tp-script">Stranger</span>
        </motion.h1>
        <motion.p {...rise(0.9)} className="font-hand note-ink text-[1.7rem] sm:text-3xl lg:text-[2.3rem] mt-2" data-testid="landing-tagline">A safe space to share what's in your heart.</motion.p>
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
        className="reading-fade absolute bottom-[calc(136px+env(safe-area-inset-bottom,0px))] md:bottom-8 inset-x-0 md:inset-x-auto md:left-24 text-center md:text-left font-hand note-ink text-[22px] sm:text-2xl" data-testid="landing-caption">
        Some feelings are meant to travel.
      </motion.p>
      <MoodPill className="bottom-[calc(178px+env(safe-area-inset-bottom,0px))] md:bottom-24" />
    </main>
  );
}
