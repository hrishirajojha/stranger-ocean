import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { Page } from "@/components/Page";

const Section = ({ title, children }) => (
  <section className="glass rounded-2xl p-5 sm:p-7 mb-5">
    <h2 className="font-head text-2xl mb-3">{title}</h2>
    <div className="text-sm text-[#F8F5EF]/85 leading-relaxed space-y-3">{children}</div>
  </section>
);

export default function Safety() {
  const [blocks, setBlocks] = useState(null);
  const load = () => http.get("/blocks").then(({ data }) => setBlocks(data));
  useEffect(() => { load(); }, []);
  const unblock = async (n) => { await http.delete(`/blocks/${n}`); toast.success("Unblocked"); load(); };

  return (
    <Page testid="safety-page" eyebrow="Safety & reporting" title="A gentle harbour" subtitle="This ocean is for honesty, not harm. Here's how we keep it that way, and how you stay in control.">
      <Section title="Community guidelines">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Be kind. Every letter was written by a real person who trusted the sea.</li>
          <li>No harassment, threats, hate speech, explicit content, spam or scams.</li>
          <li>Never share or ask for phone numbers, addresses, emails, full names or social handles.</li>
          <li>If someone is in danger, contact local emergency services. This platform is not a crisis service.</li>
        </ul>
      </Section>
      <Section title="How moderation works">
        <p>Every letter and message is checked automatically before it is released. Clearly harmful content is stopped. Borderline letters are held for a human moderator to review before they float.</p>
        <p>Reported letters are hidden from you immediately. Letters reported by several strangers are paused until a moderator reviews them.</p>
      </Section>
      <Section title="Your controls">
        <ul className="list-disc pl-5 space-y-1.5">
          <li><b className="font-medium">Report</b> any letter from its menu, or any conversation from the chat menu.</li>
          <li><b className="font-medium">Block</b> a stranger: you'll never see their letters again and neither of you can message the other.</li>
          <li><b className="font-medium">Accept or decline</b> every reply request. Nothing reaches you without your consent.</li>
          <li><b className="font-medium">Leave</b> a conversation at any time, or <Link to="/settings/privacy" className="underline">turn off replies and messages</Link> entirely.</li>
          <li><b className="font-medium">Delete</b> your letters from My Bottles, or <Link to="/settings/profile" className="underline">delete your account</Link>.</li>
        </ul>
      </Section>
      <Section title="Public anonymity vs. private storage">
        <p>Publicly, you are only ever “Stranger #number”. Nobody can see who you are, which letters you saved, or who you blocked.</p>
        <p>Privately, our system links your letters and messages to your secret key so that only you can manage them, and so we can act on reports.</p>
      </Section>
      <Section title="Blocked strangers">
        {blocks?.length === 0 && <p className="text-[#9CB8C5]" data-testid="blocked-empty">You haven't blocked anyone.</p>}
        {(blocks || []).map((b) => (
          <div key={b.stranger_number} className="flex items-center justify-between py-2 border-b border-white/5" data-testid={`blocked-${b.stranger_number}`}>
            <span className="font-head text-lg">{b.stranger_id}</span>
            <button data-testid={`unblock-${b.stranger_number}`} onClick={() => unblock(b.stranger_number)} className="btn-ghost px-4 py-1.5 text-xs">Unblock</button>
          </div>
        ))}
      </Section>
    </Page>
  );
}
