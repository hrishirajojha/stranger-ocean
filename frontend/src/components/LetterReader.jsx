import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck, ChevronRight, Flag, Heart, MoreHorizontal, PenLine, X, Ban } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { ReplyDialog, ReportDialog } from "./Dialogs";

export const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

const Seal = () => (
  <svg viewBox="0 0 40 40" className="w-10 h-10" aria-hidden>
    <circle cx="20" cy="20" r="17" fill="#8B261D" />
    <circle cx="20" cy="20" r="12.5" fill="none" stroke="#b5483c" strokeWidth="1" />
    <path d="M12 21c2-2 4-2 6 0s4 2 6 0 3-2 4-1" stroke="#e8b0a0" strokeWidth="1.2" fill="none" strokeLinecap="round" />
  </svg>
);

export function LetterReader({ letter, onClose, onNext, onChange, onRemoved }) {
  const [reply, setReply] = useState(false);
  const [report, setReport] = useState(false);

  const toggle = async (kind) => {
    try {
      if (kind === "save") {
        const { data } = letter.saved ? await http.delete(`/letters/${letter.id}/save`) : await http.post(`/letters/${letter.id}/save`);
        if (data.saved) { sound.play("save"); toast.success("Saved to My Bottles"); }
        onChange?.({ ...letter, saved: data.saved });
      } else {
        const { data } = await http.post(`/letters/${letter.id}/touch`);
        if (data.touched) sound.play("select");
        onChange?.({ ...letter, touched: data.touched });
      }
    } catch (e) { toast.error(errMsg(e)); }
  };

  const block = async () => {
    try {
      await http.post(`/letters/${letter.id}/block-author`);
      toast.success(`${letter.author} is blocked. You won't see their letters again.`);
      onRemoved?.();
    } catch (e) { toast.error(errMsg(e)); }
  };

  const paragraphs = letter.content.split(/\n+/);
  return (
    <motion.div
      data-testid="letter-reader"
      className="relative w-full max-w-2xl mx-auto flex flex-col"
      drag={onNext ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.22} dragSnapToOrigin
      onDragEnd={(_, info) => { if (onNext && Math.abs(info.offset.x) > 110) onNext(); }}
      style={{ touchAction: "pan-y" }}
    >
      <motion.article
        className="parchment px-6 py-8 sm:px-12 sm:py-12"
        initial={{ scaleY: 0.05, opacity: 0, y: 30 }} animate={{ scaleY: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: "top center" }}
      >
        {onClose && (
          <button data-testid="letter-close-button" onClick={onClose} aria-label="Return to the ocean" className="absolute top-3 right-3 p-2 rounded-full text-[#2C221E]/60 hover:text-[#2C221E] hover:bg-black/5 transition-colors z-10">
            <X className="w-5 h-5" />
          </button>
        )}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.8 }}>
          <div className="flex items-center gap-3 mb-6">
            <Seal />
            <div>
              {letter.category && <p data-testid="letter-category" className="eyebrow text-[#8B261D]/80">{letter.category}</p>}
              <p className="text-xs text-[#2C221E]/55 mt-1">{fmtDate(letter.created_at)}</p>
            </div>
            {letter.is_demo && <span className="ml-auto mr-8 text-[10px] uppercase tracking-widest text-[#2C221E]/45 border border-[#2C221E]/20 rounded-full px-2 py-0.5" data-testid="letter-demo-badge">Demo letter</span>}
          </div>
          {letter.title && <h2 data-testid="letter-title" className="font-head text-3xl sm:text-4xl leading-tight mb-5 text-[#2C221E]">{letter.title}</h2>}
          <div data-testid="letter-content" className="font-letter text-[17px] sm:text-lg leading-[1.85] text-[#2C221E] max-h-[46dvh] sm:max-h-[48vh] overflow-y-auto pr-1 space-y-4">
            {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <p data-testid="letter-author" className="font-head italic text-xl text-right mt-6 text-[#2C221E]/80">— {letter.author}</p>
        </motion.div>
      </motion.article>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}
        className="glass rounded-full mt-4 p-1.5 flex items-center justify-between gap-1 self-center max-w-full">
        {letter.is_mine ? (
          <span className="px-4 py-2 text-sm text-[#9CB8C5]" data-testid="letter-is-mine">This is your letter, floating out there.</span>
        ) : (
          <>
            <button data-testid="letter-touched-button" onClick={() => toggle("touch")} aria-pressed={letter.touched}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-full text-sm transition-colors hover:bg-white/10 ${letter.touched ? "text-[#D99A78]" : ""}`}>
              <Heart className="w-4 h-4" fill={letter.touched ? "currentColor" : "none"} strokeWidth={1.6} /><span className="hidden sm:inline">This touched me</span>
            </button>
            <button data-testid="letter-reply-button" onClick={() => setReply(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm bg-[#D99A78] text-[#071C31] font-medium hover:bg-[#e4ab8b] transition-colors">
              <PenLine className="w-4 h-4" strokeWidth={1.8} /> Reply
            </button>
            <button data-testid="letter-save-button" onClick={() => toggle("save")} className="flex items-center gap-2 px-3 sm:px-4 py-2.5 rounded-full text-sm hover:bg-white/10 transition-colors">
              {letter.saved ? <BookmarkCheck className="w-4 h-4 text-[#D99A78]" /> : <Bookmark className="w-4 h-4" strokeWidth={1.6} />}<span className="hidden sm:inline">{letter.saved ? "Saved" : "Save"}</span>
            </button>
          </>
        )}
        {onNext && (
          <button data-testid="letter-next-button" onClick={onNext} className="flex items-center gap-1 px-3 sm:px-4 py-2.5 rounded-full text-sm hover:bg-white/10 transition-colors">
            Next <ChevronRight className="w-4 h-4" />
          </button>
        )}
        {!letter.is_mine && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button data-testid="letter-more-button" aria-label="More actions" className="p-2.5 rounded-full hover:bg-white/10"><MoreHorizontal className="w-4 h-4" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="glass-strong border-white/10 text-[#F8F5EF]">
              <DropdownMenuItem data-testid="letter-report-button" onClick={() => setReport(true)}><Flag className="w-4 h-4 mr-2" /> Report letter</DropdownMenuItem>
              <DropdownMenuItem data-testid="letter-block-author-button" onClick={block}><Ban className="w-4 h-4 mr-2" /> Block this stranger</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </motion.div>
      {onNext && <p className="md:hidden text-center text-[11px] text-[#9CB8C5]/70 mt-2">Swipe the letter to discover another</p>}

      <ReplyDialog open={reply} onOpenChange={setReply} letter={letter} />
      <ReportDialog open={report} onOpenChange={setReport} url={`/letters/${letter.id}/report`} onDone={onRemoved} />
    </motion.div>
  );
}
