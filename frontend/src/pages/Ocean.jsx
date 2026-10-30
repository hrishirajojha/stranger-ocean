import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { Check, ChevronDown } from "lucide-react";
import { http, errMsg } from "@/lib/api";
import { useStore } from "@/lib/store";
import { MoodPill } from "@/components/MoodPill";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const CATS = ["Love", "Heartbreak", "Family", "Friendship", "Life", "Dreams", "Hope", "Regrets", "Unspoken Words", "Random Thoughts"];
const slug = (c) => (c ? c.toLowerCase().replace(/\s+/g, "-") : "all");

function CategoryPill() {
  const category = useStore((s) => s.oceanCategory);
  const setCategory = useStore((s) => s.setOceanCategory);
  return (
    <div className="reading-fade fixed left-4 md:left-8 top-[72px] md:top-[88px] pointer-events-none z-20">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button type="button" data-testid="ocean-category-pill" className="pointer-events-auto nav-frost rounded-full pl-4 pr-3 min-h-[44px] text-[#F8F5EF]/85 hover:text-[#F8F5EF] flex items-baseline gap-1.5 transition-colors">
            <span className="text-xs font-medium">Letters about</span>
            <span className="font-head italic text-lg leading-none" data-testid="ocean-category-label">{category || "anything"}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-70 self-center" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={8} data-testid="ocean-category-menu"
          className="nav-frost w-56 max-h-[min(60vh,26rem)] overflow-y-auto rounded-2xl !border-[rgba(248,245,239,0.22)] !bg-[rgba(10,30,50,0.45)] text-[#F8F5EF] p-1.5">
          {[null, ...CATS].map((c) => (
            <DropdownMenuItem key={slug(c)} onSelect={() => setCategory(c)} data-testid={`ocean-category-${slug(c)}`}
              className="rounded-xl min-h-[40px] px-3 font-head italic text-[17px] flex items-center justify-between focus:bg-white/10 focus:text-white cursor-pointer">
              {c || "anything"} {category === c && <Check className="w-4 h-4" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function Released({ onDone }) {
  return (
    <motion.div data-testid="release-success-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-30 flex items-center justify-center px-6 pointer-events-auto bg-[#071C31]/35">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 1.4, delay: 0.2 }} className="text-center max-w-lg">
        <p className="eyebrow text-[#D99A78] mb-5">Released</p>
        <h2 className="font-head text-4xl sm:text-5xl leading-tight">Your words are out there now.</h2>
        <p className="font-head italic text-xl sm:text-2xl text-[#F2E5D7] mt-4">Somewhere, someone might find them.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-10">
          <button data-testid="return-to-ocean-button" onClick={onDone} className="btn-peach px-7 py-3.5 text-sm">Return to the Ocean</button>
          <Link to="/bottles?tab=letters" data-testid="release-view-my-letters" className="btn-ghost px-7 py-3.5 text-sm">See my bottles</Link>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Ocean() {
  const [params, setParams] = useSearchParams();
  const loc = useLocation();
  const navigate = useNavigate();
  const category = useStore((s) => s.oceanCategory);
  const [released, setReleased] = useState(false);

  useEffect(() => {
    if (!params.get("random")) return;
    setParams({}, { replace: true });
    http.get("/letters/random", { params: { category: category || undefined } })
      .then(({ data }) => window.dispatchEvent(new CustomEvent("lts-mood-letter", { detail: data })))
      .catch((e) => toast.error(errMsg(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  useEffect(() => {
    if (!loc.state?.released) return;
    navigate("/ocean", { replace: true, state: null });
    setReleased(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main data-testid="ocean-page" className="relative min-h-[100dvh] pointer-events-none">
      <h1 className="sr-only">The Ocean</h1>
      <CategoryPill />
      <MoodPill category={category} className="bottom-[calc(140px+env(safe-area-inset-bottom,0px))] md:bottom-24" />
      <AnimatePresence>{released && <Released onDone={() => setReleased(false)} />}</AnimatePresence>
    </main>
  );
}
