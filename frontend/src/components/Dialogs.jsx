import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { ReplyCare, careCode } from "./SupportPanel";

export const REASONS = ["Harassment", "Threats", "Hate speech", "Spam", "Explicit content", "Scam", "Personal information", "Self-harm concern", "Other"];

export function ReportDialog({ open, onOpenChange, url, title = "Report this letter", onDone }) {
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await http.post(url, { reason, details });
      toast.success("Thank you. Our moderators will take a look.");
      onOpenChange(false); setReason(""); setDetails("");
      onDone?.();
    } catch (e) { toast.error(errMsg(e)); }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="report-dialog" className="glass-strong text-[#F8F5EF] border-white/10 max-w-md">
        <DialogTitle className="font-head text-2xl font-normal">{title}</DialogTitle>
        <DialogDescription className="text-[#9CB8C5] text-sm">Reports are private. The author will never know who reported.</DialogDescription>
        <div className="flex flex-wrap gap-2 mt-2">
          {REASONS.map((r) => (
            <button key={r} data-testid={`report-reason-${r.toLowerCase().replace(/\s+/g, "-")}`} data-active={reason === r} onClick={() => setReason(r)} className="chip">{r}</button>
          ))}
        </div>
        <textarea data-testid="report-details-input" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3}
          placeholder="Anything else we should know? (optional)" className="w-full mt-2 rounded-xl bg-white/5 border border-white/10 p-3 text-sm outline-none focus:border-[#D99A78]/60" />
        <button data-testid="report-submit-button" disabled={!reason || busy} onClick={submit} className="btn-peach py-3 text-sm disabled:opacity-40">
          {busy ? "Sending…" : "Submit report"}
        </button>
      </DialogContent>
    </Dialog>
  );
}

export function ReplyDialog({ open, onOpenChange, letter, onSent }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [care, setCare] = useState(null);
  const send = async (ack = false) => {
    setBusy(true); setCare(null);
    try {
      const { data } = await http.post(`/letters/${letter.id}/reply`, { content: text, acknowledge_crisis: ack });
      sound.play("paper-tuck");
      toast.success("Your reply is drifting toward them.", {
        description: data.demo_author ? "This is a demo letter, its author is a sample account and may never answer." : "If they accept, a private conversation will open.",
      });
      setText(""); onOpenChange(false); onSent?.();
    } catch (e) { const c = careCode(e); if (c) setCare(c); else toast.error(errMsg(e)); }
    setBusy(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="reply-dialog" className="parchment !fixed border-none max-w-lg w-[calc(100vw-2rem)] p-6 sm:p-8 [&>button]:text-[#2C221E]">
        <DialogTitle className="font-head text-3xl font-normal text-[#2C221E]">Write back to {letter?.author}</DialogTitle>
        <DialogDescription className="text-[#2C221E]/70 text-sm">They'll see your reply and decide whether to start a private conversation. You both stay anonymous.</DialogDescription>
        <textarea data-testid="reply-content-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={6} autoFocus
          placeholder="Dear stranger…" className="parchment-lines w-full bg-transparent font-letter text-[17px] text-[#2C221E] outline-none resize-none placeholder:text-[#2C221E]/40" />
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#2C221E]/50" data-testid="reply-char-count">{text.length}/2000</span>
          <button data-testid="reply-send-button" disabled={text.trim().length < 2 || busy} onClick={() => send()} className="btn-ink px-6 py-2.5 text-sm disabled:opacity-40">
            {busy ? "Sending…" : "Send reply"}
          </button>
        </div>
        <ReplyCare code={care} onClose={() => setCare(null)} onSend={() => send(true)} />
      </DialogContent>
    </Dialog>
  );
}
