import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Flag, Heart, MoreHorizontal, MessageSquare, X, Ban } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { ReplyDialog, ReportDialog } from "./Dialogs";
import { ContentNote, NeedSupportLink } from "./SupportPanel";

export const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
export const ago = (iso) => {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 3600) return `${Math.max(1, Math.round(d / 60))} min ago`;
  if (d < 86400) return `${Math.round(d / 3600)} hours ago`;
  if (d < 86400 * 30) return `${Math.round(d / 86400)} days ago`;
  return fmtDate(iso);
};

const torn = () => {
  const pts = [], j = (a) => (Math.random() * a).toFixed(2);
  for (let i = 0; i <= 24; i++) pts.push(`${(i / 24) * 100}% ${j(1.6)}%`);
  for (let i = 1; i <= 24; i++) pts.push(`${100 - +j(1.8)}% ${(i / 24) * 100}%`);
  for (let i = 23; i >= 0; i--) pts.push(`${(i / 24) * 100}% ${100 - +j(1.6)}%`);
  for (let i = 23; i >= 1; i--) pts.push(`${j(1.8)}% ${(i / 24) * 100}%`);
  return `polygon(${pts.join(",")})`;
};

export const StrangerAvatar = ({ name = "", light }) => {
  const n = parseInt(name.replace(/\D/g, "") || "0", 10);
  const hue = (n * 47) % 360;
  return (
    <span className={`inline-flex w-9 h-9 rounded-full items-center justify-center shrink-0 text-[11px] font-medium ${light ? "text-[#071C31]" : "text-[#2C221E]"}`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 30% 78%), hsl(${(hue + 40) % 360} 25% 62%))` }} aria-hidden>
      {String(n).slice(-2)}
    </span>
  );
};

export function TornParchment({ children, className = "", testid }) {
  const clip = useMemo(torn, []);
  return (
    <div className="torn-wrap">
      <div data-testid={testid} className={`parchment torn ${className}`} style={{ clipPath: clip }}>{children}</div>
    </div>
  );
}

export function LetterReader({ letter, onClose, onNext, onPrev, onChange, onRemoved }) {
  const [reply, setReply] = useState(false);
  const [report, setReport] = useState(false);
  const [shownId, setShownId] = useState(null);
  const veiled = letter.heavy && !letter.is_mine && shownId !== letter.id;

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
  const Arrow = ({ dir, onClick, testid }) => (
    <button data-testid={testid} onClick={onClick} aria-label={dir === "l" ? "Previous letter" : "Next letter"}
      className="hidden md:flex absolute top-1/2 -translate-y-1/2 w-12 h-12 rounded-full icon-pill !p-0 justify-center z-10"
      style={dir === "l" ? { left: -76 } : { right: -76 }}>
      {dir === "l" ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
    </button>
  );

  return (
    <motion.div
      data-testid="letter-reader"
      className="relative w-full max-w-2xl mx-auto flex flex-col"
      drag={onNext ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.22} dragSnapToOrigin
      onDragEnd={(_, info) => { if (onNext && info.offset.x < -110) onNext(); else if (info.offset.x > 110) (onPrev || onNext)?.(); }}
      style={{ touchAction: "pan-y" }}
    >
      {onPrev && <Arrow dir="l" onClick={onPrev} testid="letter-prev-button" />}
      {onNext && <Arrow dir="r" onClick={onNext} testid="letter-next-arrow" />}
      <motion.div initial={{ scaleY: 0.05, opacity: 0, y: 30 }} animate={{ scaleY: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }} style={{ transformOrigin: "top center" }}>
        <TornParchment className="px-7 py-9 sm:px-14 sm:py-14">
          {onClose && (
            <button data-testid="letter-close-button" onClick={onClose} aria-label="Return to the ocean" className="absolute top-5 right-5 p-2 rounded-full text-[#2C221E]/60 hover:text-[#2C221E] hover:bg-black/5 transition-colors z-10">
              <X className="w-5 h-5" />
            </button>
          )}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.8 }}>
            <div className="flex items-center justify-center gap-3 mb-7">
              <StrangerAvatar name={letter.author} />
              <div className="text-left">
                <p data-testid="letter-author" className="text-sm font-medium text-[#2C221E]">{letter.author}</p>
                <p className="text-[11px] text-[#2C221E]/55">{ago(letter.created_at)}{letter.category && <> · <span data-testid="letter-category">{letter.category}</span></>}</p>
              </div>
              {letter.is_demo && <span className="text-[9px] uppercase tracking-widest text-[#2C221E]/45 border border-[#2C221E]/20 rounded-full px-2 py-0.5 ml-1" data-testid="letter-demo-badge">Demo</span>}
            </div>
            {letter.title && <h2 data-testid="letter-title" className="font-head text-3xl sm:text-4xl leading-tight mb-5 text-[#2C221E] text-center">{letter.title}</h2>}
            {veiled ? <ContentNote crisis={letter.crisis} onReveal={() => setShownId(letter.id)} onSkip={onNext || onClose} /> : (
              <div data-testid="letter-content" className="font-letter text-[18px] sm:text-[21px] leading-[1.75] text-[#2C221E] max-h-[44dvh] sm:max-h-[46vh] overflow-y-auto pr-1 space-y-5">
                {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
              </div>
            )}
            <div className="flex items-center justify-between mt-6">
              {letter.heavy && !veiled ? <NeedSupportLink className="text-[#2C221E]/60 hover:text-[#2C221E]" /> : <span />}
              <p className="text-[11px] text-[#2C221E]/45">{fmtDate(letter.created_at)}</p>
            </div>
          </motion.div>
        </TornParchment>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }} className="mt-5 flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
        {letter.is_mine ? (
          <span className="icon-pill" data-testid="letter-is-mine">This is your letter, floating out there.</span>
        ) : (
          <>
            <button data-testid="letter-touched-button" onClick={() => toggle("touch")} aria-pressed={letter.touched} className="icon-pill max-sm:flex-col max-sm:!px-3 max-sm:!py-2 max-sm:text-[10px]">
              <Heart className={`w-4 h-4 ${letter.touched ? "text-[#e0564b]" : ""}`} fill={letter.touched ? "#e0564b" : "none"} strokeWidth={1.6} />This touched me
            </button>
            <button data-testid="letter-reply-button" onClick={() => setReply(true)} className="icon-pill max-sm:flex-col max-sm:!px-3 max-sm:!py-2 max-sm:text-[10px]">
              <MessageSquare className="w-4 h-4" strokeWidth={1.6} />Send a Reply
            </button>
            <button data-testid="letter-save-button" onClick={() => toggle("save")} className="icon-pill max-sm:flex-col max-sm:!px-3 max-sm:!py-2 max-sm:text-[10px]">
              {letter.saved ? <BookmarkCheck className="w-4 h-4 text-[#D99A78]" /> : <Bookmark className="w-4 h-4" strokeWidth={1.6} />}{letter.saved ? "Saved" : "Save"}
            </button>
            <button data-testid="letter-report-button" onClick={() => setReport(true)} className="icon-pill max-sm:hidden">
              <Flag className="w-4 h-4" strokeWidth={1.6} />Report
            </button>
          </>
        )}
        {onNext && (
          <button data-testid="letter-next-button" onClick={onNext} className="icon-pill md:hidden max-sm:flex-col max-sm:!px-3 max-sm:!py-2 max-sm:text-[10px]">
            <ChevronRight className="w-4 h-4" />Next
          </button>
        )}
        {!letter.is_mine && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button data-testid="letter-more-button" aria-label="More actions" className="icon-pill !px-3"><MoreHorizontal className="w-4 h-4" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="glass-strong border-white/10 text-[#F8F5EF]">
              <DropdownMenuItem data-testid="letter-menu-report" onClick={() => setReport(true)}><Flag className="w-4 h-4 mr-2" /> Report letter</DropdownMenuItem>
              <DropdownMenuItem data-testid="letter-block-author-button" onClick={block}><Ban className="w-4 h-4 mr-2" /> Block this stranger</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </motion.div>
      {onNext && <p className="md:hidden text-center text-[11px] text-[#F8F5EF]/70 mt-2">Swipe the letter to discover another</p>}

      <ReplyDialog open={reply} onOpenChange={setReply} letter={letter} />
      <ReportDialog open={report} onOpenChange={setReport} url={`/letters/${letter.id}/report`} onDone={onRemoved} />
    </motion.div>
  );
}
