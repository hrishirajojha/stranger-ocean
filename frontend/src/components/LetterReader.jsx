import { useState } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Flag, Heart, MoreHorizontal, X, Ban } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { http, errMsg } from "@/lib/api";
import { ReplyDialog, ReportDialog } from "./Dialogs";
import { ContentNote, NeedSupportLink } from "./SupportPanel";
import { PcFrame } from "./Stamp";
import { PostcardBody } from "./Postcard";

export const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
export const ago = (iso) => {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 3600) return `${Math.max(1, Math.round(d / 60))} min ago`;
  if (d < 86400) return `${Math.round(d / 3600)} hours ago`;
  if (d < 86400 * 30) return `${Math.round(d / 86400)} days ago`;
  return fmtDate(iso);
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

function Actions({ letter, onReply, onToggle, onReport, onBlock, onNext }) {
  return (
    <div className="flex flex-wrap items-center gap-3" data-testid="letter-actions">
      {letter.is_mine ? <span className="ho-btn ho-btn-text" data-testid="letter-is-mine">This is your letter, floating out there.</span> : (
        <>
          <button type="button" onClick={onReply} disabled={letter.replied} className="ho-btn ho-btn-fill disabled:opacity-60" data-testid="letter-reply-button">{letter.replied ? "Reply sent" : "Reply"}</button>
          <button type="button" onClick={() => onToggle("save")} className="ho-btn ho-btn-line" aria-pressed={!!letter.saved} data-testid="letter-save-button">
            {letter.saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}{letter.saved ? "Saved" : "Save"}
          </button>
          <button type="button" onClick={() => onToggle("touch")} aria-pressed={!!letter.touched} aria-label="This touched me" title="This touched me" className="ho-btn ho-btn-icon" data-testid="letter-touched-button">
            <Heart className="w-4 h-4" fill={letter.touched ? "#e0564b" : "none"} stroke={letter.touched ? "#e0564b" : "currentColor"} strokeWidth={1.6} />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button data-testid="letter-more-button" aria-label="More actions" className="ho-btn ho-btn-icon"><MoreHorizontal className="w-4 h-4" /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="glass-strong border-white/10 text-[#F8F5EF]">
              <DropdownMenuItem data-testid="letter-menu-report" onClick={onReport}><Flag className="w-4 h-4 mr-2" /> Report letter</DropdownMenuItem>
              <DropdownMenuItem data-testid="letter-block-author-button" onClick={onBlock}><Ban className="w-4 h-4 mr-2" /> Block this stranger</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
      {onNext && <button data-testid="letter-next-button" onClick={onNext} className="ho-btn ho-btn-text md:hidden">Next <ChevronRight className="w-4 h-4" /></button>}
    </div>
  );
}

// Shows a letter as the same postcard used in the ocean reader.
export function LetterReader({ letter, onClose, onNext, onPrev, onChange, onRemoved }) {
  const [reply, setReply] = useState(false);
  const [report, setReport] = useState(false);
  const [shownId, setShownId] = useState(null);
  const veiled = letter.heavy && !letter.is_mine && shownId !== letter.id;

  const toggle = async (kind) => {
    try {
      if (kind === "save") {
        const { data } = letter.saved ? await http.delete(`/letters/${letter.id}/save`) : await http.post(`/letters/${letter.id}/save`);
        if (data.saved) toast.success("Saved to My Bottles");
        onChange?.({ ...letter, saved: data.saved });
      } else {
        const { data } = await http.post(`/letters/${letter.id}/touch`);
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

  const Arrow = ({ dir, onClick, testid }) => (
    <button data-testid={testid} onClick={onClick} aria-label={dir === "l" ? "Previous letter" : "Next letter"}
      className="hidden md:flex absolute top-1/2 -translate-y-1/2 w-12 h-12 rounded-full icon-pill !p-0 justify-center z-10"
      style={dir === "l" ? { left: -76 } : { right: -76 }}>
      {dir === "l" ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
    </button>
  );

  return (
    <motion.div data-testid="letter-reader" className="relative w-full max-w-[760px] mx-auto flex flex-col"
      drag={onNext ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.22} dragSnapToOrigin
      onDragEnd={(_, info) => { if (onNext && info.offset.x < -110) onNext(); else if (info.offset.x > 110) (onPrev || onNext)?.(); }}
      style={{ touchAction: "pan-y" }}>
      {onPrev && <Arrow dir="l" onClick={onPrev} testid="letter-prev-button" />}
      {onNext && <Arrow dir="r" onClick={onNext} testid="letter-next-arrow" />}
      <motion.article initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="pc pc-page" data-testid="letter-postcard">
        <div className="pc-paper" data-testid="postcard-paper">
          <PcFrame />
          {onClose && <button data-testid="letter-close-button" onClick={onClose} aria-label="Return to the ocean" className="ho-x"><X className="w-5 h-5" /></button>}
          {veiled ? <div className="pc-note"><ContentNote crisis={letter.crisis} onReveal={() => setShownId(letter.id)} onSkip={onNext || onClose} /></div> : <PostcardBody letter={letter} />}
          <span className="pc-salt" aria-hidden />
        </div>
        <div className="pc-actions space-y-2">
          <Actions letter={letter} onReply={() => setReply(true)} onToggle={toggle} onReport={() => setReport(true)} onBlock={block} onNext={onNext} />
          {letter.heavy && !veiled && <NeedSupportLink className="ho-support" />}
        </div>
      </motion.article>
      {onNext && <p className="md:hidden text-center text-[11px] text-[#F8F5EF]/70 mt-2">Swipe the letter to discover another</p>}
      <ReplyDialog open={reply} onOpenChange={setReply} letter={letter} onSent={() => onChange?.({ ...letter, replied: true })} />
      <ReportDialog open={report} onOpenChange={setReport} url={`/letters/${letter.id}/report`} onDone={onRemoved} />
    </motion.div>
  );
}
