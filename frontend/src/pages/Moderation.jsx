import { useState } from "react";
import { toast } from "sonner";
import { http, errMsg } from "@/lib/api";
import { Page } from "@/components/Page";

export default function Moderation() {
  const [key, setKey] = useState(sessionStorage.getItem("lts_mod") || "");
  const [q, setQ] = useState(null);
  const h = { headers: { "X-Admin-Key": key } };
  const load = async () => {
    try { const { data } = await http.get("/moderation/queue", h); setQ(data); sessionStorage.setItem("lts_mod", key); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const act = async (url) => { try { await http.post(url, {}, h); load(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <Page wide testid="moderation-page" eyebrow="Moderators only" title="Moderation queue" subtitle="Review letters held by automatic checks, reports from strangers, and flagged messages.">
      <div className="glass rounded-2xl p-4 flex flex-col sm:flex-row gap-2 mb-8">
        <input data-testid="moderation-key-input" type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Moderator key"
          className="flex-1 rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-sm outline-none" />
        <button data-testid="moderation-load-button" onClick={load} className="btn-peach px-6 py-2.5 text-sm">Open queue</button>
      </div>
      {q && (
        <div className="grid lg:grid-cols-3 gap-5">
          <Col title={`Held letters (${q.letters.length})`}>
            {q.letters.map((l) => (
              <Item key={l.id} testid={`mod-letter-${l.id}`} text={l.content} meta={(l.moderation?.labels || []).join(", ") || `${l.report_count} reports`}>
                <button data-testid={`mod-approve-${l.id}`} onClick={() => act(`/moderation/letters/${l.id}/approve`)} className="btn-peach px-3 py-1.5 text-xs">Approve</button>
                <button data-testid={`mod-remove-${l.id}`} onClick={() => act(`/moderation/letters/${l.id}/remove`)} className="btn-ghost px-3 py-1.5 text-xs">Remove</button>
              </Item>
            ))}
          </Col>
          <Col title={`Open reports (${q.reports.length})`}>
            {q.reports.map((r) => (
              <Item key={r.id} testid={`mod-report-${r.id}`} text={r.preview} meta={`${r.target_type} · ${r.reason}${r.details ? ` · ${r.details}` : ""}`}>
                {r.target_type === "letter" && <button onClick={() => act(`/moderation/letters/${r.target_id}/remove`)} className="btn-ghost px-3 py-1.5 text-xs">Remove letter</button>}
                <button data-testid={`mod-resolve-${r.id}`} onClick={() => act(`/moderation/reports/${r.id}/resolve`)} className="btn-peach px-3 py-1.5 text-xs">Resolve</button>
              </Item>
            ))}
          </Col>
          <Col title={`Flagged messages (${q.messages.length})`}>
            {q.messages.map((m) => (
              <Item key={m.id} testid={`mod-message-${m.id}`} text={m.content} meta={(m.moderation?.labels || []).join(", ")}>
                <button onClick={() => act(`/moderation/messages/${m.id}/ok`)} className="btn-peach px-3 py-1.5 text-xs">Keep</button>
                <button onClick={() => act(`/moderation/messages/${m.id}/remove`)} className="btn-ghost px-3 py-1.5 text-xs">Remove</button>
              </Item>
            ))}
          </Col>
        </div>
      )}
    </Page>
  );
}

const Col = ({ title, children }) => (<section><h2 className="font-head text-2xl mb-3">{title}</h2><div className="space-y-3">{children}</div></section>);
const Item = ({ text, meta, children, testid }) => (
  <div data-testid={testid} className="glass rounded-xl p-4">
    <p className="text-sm line-clamp-5">{text}</p>
    <p className="text-[11px] uppercase tracking-wider text-[#D99A78] mt-2">{meta}</p>
    <div className="flex gap-2 mt-3">{children}</div>
  </div>
);
