import { useState } from "react";
import { HeartHandshake, Phone, Globe } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const inIndia = () => {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  return /Kolkata|Calcutta/.test(tz) || /-IN$/i.test(navigator.language || "");
};

export const supportResources = () => {
  const global = { name: "Find a helpline in your country", detail: "findahelpline.com", url: "https://findahelpline.com", icon: Globe };
  const india = { name: "India: Tele-MANAS", detail: "Call 14416", url: "tel:14416", icon: Phone };
  const local = { name: "If you are in immediate danger", detail: "Call your local emergency number", icon: Phone };
  return inIndia() ? [india, global, local] : [global, india, local];
};

export const careCode = (e) => (e?.response?.status === 409 ? e.response.data?.detail?.code : null);

export function SupportPanel({ open, onOpenChange, note, actions = [] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="support-panel" className="glass-strong text-[#F8F5EF] border-white/10 max-w-md w-[calc(100vw-2rem)] p-6 sm:p-8">
        <HeartHandshake className="w-7 h-7 text-[#F2E5D7]" strokeWidth={1.4} aria-hidden />
        <DialogTitle className="font-head text-2xl sm:text-[1.7rem] font-normal leading-snug" data-testid="support-panel-title">
          It sounds like you're carrying a lot right now.
        </DialogTitle>
        <DialogDescription className="text-[#F8F5EF]/85 text-sm leading-relaxed">
          You don't have to carry it alone. If you'd like to talk to someone, these can help you find a person to reach out to.
        </DialogDescription>
        <ul className="space-y-2" data-testid="support-resources">
          {supportResources().map(({ name, detail, url, icon: Icon }) => (
            <li key={name}>
              {url ? (
                <a href={url} target={url.startsWith("http") ? "_blank" : undefined} rel="noreferrer" data-testid={`support-resource-${name.split(":")[0].toLowerCase().replace(/\W+/g, "-")}`}
                  className="flex items-center gap-3 rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3 hover:bg-white/[0.1] transition-colors">
                  <Icon className="w-4 h-4 text-[#F2E5D7] shrink-0" strokeWidth={1.6} />
                  <span className="text-sm">{name}<span className="block text-xs text-[#9CB8C5]">{detail}</span></span>
                </a>
              ) : (
                <div className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm text-[#F8F5EF]/80">
                  <Icon className="w-4 h-4 text-[#F2E5D7] shrink-0" strokeWidth={1.6} />
                  <span>{name}<span className="block text-xs text-[#9CB8C5]">{detail}</span></span>
                </div>
              )}
            </li>
          ))}
        </ul>
        {note && <p className="text-sm text-[#F2E5D7] leading-relaxed" data-testid="support-panel-note">{note}</p>}
        <div className="flex flex-col gap-2 mt-1">
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={a.onClick} data-testid={a.testid}
              className={`${a.primary ? "btn-peach" : "btn-ghost"} py-3 text-sm`}>{a.label}</button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function NeedSupportLink({ className = "" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} data-testid="need-support-link" className={`text-xs underline underline-offset-2 min-h-[44px] inline-flex items-center ${className}`}>Need support?</button>
      <SupportPanel open={open} onOpenChange={setOpen} actions={[{ label: "Close", onClick: () => setOpen(false), testid: "support-panel-close" }]} />
    </>
  );
}

export function ContentNote({ crisis, onReveal, onSkip }) {
  return (
    <div data-testid="content-note" className="text-center py-6 px-2 text-[#2C221E]">
      <p className="eyebrow text-[10px] tracking-[0.25em] opacity-60 mb-3">Content note</p>
      <p className="font-letter text-lg leading-relaxed" data-testid="content-note-text">
        {crisis ? "This letter talks about wanting to not be alive." : "This letter talks about deep pain."} Read when you're ready.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
        <button type="button" onClick={onReveal} data-testid="content-note-reveal" className="ho-btn ho-btn-fill">Read letter</button>
        {onSkip && <button type="button" onClick={onSkip} data-testid="content-note-skip" className="ho-btn ho-btn-line">Skip</button>}
      </div>
      <NeedSupportLink className="ho-support mt-3" />
    </div>
  );
}

const REPLY_CARE = {
  crisis: { note: "Your words are still yours to send.", send: true },
  danger: { note: "This message can't be sent, so everyone here stays safe. You can edit it, or reach out to one of the lines above." },
};

export function ReplyCare({ code, onClose, onSend }) {
  const c = REPLY_CARE[code];
  const actions = [{ label: "Edit my message", onClick: onClose, primary: !c?.send, testid: "support-edit-button" }];
  if (c?.send) actions.unshift({ label: "Send it anyway", onClick: onSend, primary: true, testid: "support-send-anyway-button" });
  return <SupportPanel open={!!c} onOpenChange={(o) => !o && onClose()} note={c?.note} actions={actions} />;
}
