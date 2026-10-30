import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Ban, Flag, LogOut, MoreVertical, Send, Check, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { useStore } from "@/lib/store";
import { ReportDialog } from "@/components/Dialogs";
import { Empty } from "@/components/Page";
import { StrangerAvatar } from "@/components/LetterReader";
import { ReplyCare, careCode } from "@/components/SupportPanel";

const time = (iso) => new Date(iso).toLocaleString(undefined, { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });
const STATUS = { pending: "Awaiting reply", active: "Open", declined: "Declined", closed: "Closed" };

async function respond(id, action, onChanged) {
  try {
    await http.post(`/conversations/${id}/${action}`);
    sound.play(action === "accept" ? "open" : "paper");
    toast.success(action === "accept" ? "Conversation opened. Be gentle with each other." : "Request declined quietly.");
    onChanged?.();
  } catch (e) { toast.error(errMsg(e)); }
}

export function ConversationItem({ c, onChanged, active }) {
  const pendingForMe = c.role === "author" && c.status === "pending";
  return (
    <div data-testid={`conversation-item-${c.id}`} className={`surface-light rounded-2xl p-4 transition-shadow ${active ? "ring-2 ring-[#D99A78]/70" : "hover:shadow-xl"}`}>
      <Link to={`/conversations/${c.id}`} data-testid={`conversation-open-${c.id}`} className="block">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-3 min-w-0"><StrangerAvatar name={c.other} light /><span className="font-head text-xl truncate">{c.other}</span></span>
          <span className="flex items-center gap-2">
            {c.unread > 0 && <span data-testid={`conversation-unread-${c.id}`} className="min-w-5 h-5 px-1.5 rounded-full bg-[#D99A78] text-[#071C31] text-[11px] font-semibold flex items-center justify-center">{c.unread}</span>}
            <span className="text-[10px] uppercase tracking-widest text-[#9CB8C5]">{pendingForMe ? "New request" : STATUS[c.status]}</span>
          </span>
        </div>
        <p className="text-xs text-[#9CB8C5]/80 mt-1 truncate">On “{c.letter.title || c.letter.snippet}”</p>
        {c.last_message && <p className="text-sm text-[#F8F5EF]/80 mt-2 line-clamp-2">{c.last_message.mine ? "You: " : ""}{c.last_message.content}</p>}
      </Link>
      {pendingForMe && (
        <div className="flex gap-2 mt-3">
          <button data-testid={`conversation-accept-${c.id}`} onClick={() => respond(c.id, "accept", onChanged)} className="btn-peach px-4 py-2 text-xs flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Accept</button>
          <button data-testid={`conversation-decline-${c.id}`} onClick={() => respond(c.id, "decline", onChanged)} className="btn-ghost px-4 py-2 text-xs flex items-center gap-1"><X className="w-3.5 h-3.5" /> Decline</button>
        </div>
      )}
    </div>
  );
}

export default function Conversations() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") || "all");
  const [list, setList] = useState(null);
  const load = useCallback(() => http.get("/conversations").then(({ data }) => setList(data)).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, [load]);

  const requests = (list || []).filter((c) => c.role === "author" && c.status === "pending");
  const others = (list || []).filter((c) => !(c.role === "author" && c.status === "pending"));
  const shown = tab === "requests" ? requests : others;

  return (
    <main data-testid="conversations-page" className="px-4 sm:px-8 pt-20 md:pt-28 pb-24 md:pb-10 max-w-6xl mx-auto">
      <div className="grid md:grid-cols-[340px_1fr] gap-5 md:h-[calc(100dvh-150px)]">
        <section className={`${id ? "hidden md:flex" : "flex"} flex-col min-h-0`}>
          <h1 className="font-head text-4xl sm:text-5xl mb-5 fade-up">Conversations</h1>
          <div className="glass rounded-full p-1 flex mb-4 w-max">
            <button data-testid="conversations-tab-all" onClick={() => setTab("all")} className={`px-4 py-2 rounded-full text-[13px] transition-colors ${tab === "all" ? "bg-[#F2E5D7] text-[#071C31]" : ""}`}>Conversations</button>
            <button data-testid="conversations-tab-requests" onClick={() => setTab("requests")} className={`px-4 py-2 rounded-full text-[13px] transition-colors ${tab === "requests" ? "bg-[#F2E5D7] text-[#071C31]" : ""}`}>
              Requests{requests.length > 0 && ` (${requests.length})`}
            </button>
          </div>
          <div className="space-y-3 overflow-y-auto min-h-0 pr-1 no-scrollbar" data-testid="conversation-list">
            {list && shown.length === 0 && (
              <Empty testid="conversations-empty" title={tab === "requests" ? "No requests waiting" : "No conversations yet"}
                body={tab === "requests" ? "When a stranger replies to your letter, you can accept or decline here." : "Reply to a letter that moves you to start one."} />
            )}
            {shown.map((c) => <ConversationItem key={c.id} c={c} onChanged={load} active={c.id === id} />)}
          </div>
        </section>
        <section className={`${id ? "flex" : "hidden md:flex"} min-h-0`}>
          {id ? <ChatView key={id} id={id} onChanged={load} /> : (
            <div className="surface-light rounded-3xl w-full flex items-center justify-center p-10 text-center">
              <p className="font-head italic text-2xl text-[#9CB8C5]">Choose a conversation to read it.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function ChatView({ id, onChanged }) {
  const navigate = useNavigate();
  const [conv, setConv] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);
  const [err, setErr] = useState(null);
  const endRef = useRef(null);
  const lastRef = useRef(null);
  const setCounts = useStore((s) => s.setCounts);

  const refresh = useCallback(async () => {
    try {
      const [{ data: c }, { data: m }] = await Promise.all([
        http.get(`/conversations/${id}`),
        http.get(`/conversations/${id}/messages`, { params: { after: lastRef.current || undefined } }),
      ]);
      setConv(c);
      if (m.length) {
        lastRef.current = m[m.length - 1].created_at;
        setMsgs((prev) => {
          const ids = new Set(prev.map((x) => x.id));
          const fresh = m.filter((x) => !ids.has(x.id));
          if (fresh.some((x) => !x.mine) && prev.length) sound.play("notify");
          return [...prev, ...fresh];
        });
        await http.post(`/conversations/${id}/read`);
        http.get("/notifications/unread-count").then(({ data }) => setCounts(data)).catch(() => {});
      }
    } catch (e) { setErr(errMsg(e)); }
  }, [id, setCounts]);

  useEffect(() => { sound.play("open"); refresh(); const t = setInterval(refresh, 3000); return () => clearInterval(t); }, [refresh]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs.length]);

  const [care, setCare] = useState(null);
  const send = async (e, ack = false) => {
    e?.preventDefault();
    if (!text.trim()) return;
    setBusy(true); setCare(null);
    try {
      const { data } = await http.post(`/conversations/${id}/messages`, { content: text, acknowledge_crisis: ack });
      sound.play("send");
      setText("");
      lastRef.current = data.created_at;
      setMsgs((p) => [...p, data]);
    } catch (e2) { const c = careCode(e2); if (c) setCare(c); else toast.error(errMsg(e2)); }
    setBusy(false);
  };

  const act = async (action, msg) => {
    try { await http.post(`/conversations/${id}/${action}`); toast.success(msg); onChanged(); navigate("/conversations"); }
    catch (e) { toast.error(errMsg(e)); }
  };

  if (err) return <div className="w-full"><Empty testid="chat-error" title="This conversation is out of reach" body={err} /></div>;
  if (!conv) return <div className="glass rounded-3xl w-full p-10 text-center text-[#9CB8C5]">Opening…</div>;
  const pendingForMe = conv.role === "author" && conv.status === "pending";

  return (
    <div data-testid="chat-view" className="surface-light rounded-3xl w-full flex flex-col min-h-[calc(100dvh-170px)] md:min-h-0 overflow-hidden">
      <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-white/10">
        <button data-testid="chat-back-button" onClick={() => navigate("/conversations")} className="md:hidden p-1.5 -ml-1 rounded-full hover:bg-white/10" aria-label="Back"><ArrowLeft className="w-5 h-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="font-head text-2xl leading-none" data-testid="chat-other-name">{conv.other}</p>
          <Link to={`/letter/${conv.letter.id}`} className="text-xs text-[#9CB8C5] hover:text-white truncate block mt-1">On “{conv.letter.title || conv.letter.snippet}”</Link>
        </div>
        <span className="text-[10px] uppercase tracking-widest text-[#9CB8C5]" data-testid="chat-status">{STATUS[conv.status]}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><button data-testid="chat-menu-button" className="p-2 rounded-full hover:bg-white/10" aria-label="Conversation options"><MoreVertical className="w-4 h-4" /></button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="glass-strong border-white/10 text-[#F8F5EF]">
            <DropdownMenuItem data-testid="chat-report-button" onClick={() => setReport(true)}><Flag className="w-4 h-4 mr-2" /> Report conversation</DropdownMenuItem>
            <DropdownMenuItem data-testid="chat-block-button" onClick={() => act("block", `${conv.other} is blocked.`)}><Ban className="w-4 h-4 mr-2" /> Block stranger</DropdownMenuItem>
            <DropdownMenuItem data-testid="chat-leave-button" onClick={() => act("leave", "You left the conversation.")}><LogOut className="w-4 h-4 mr-2" /> Leave conversation</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3 min-h-0" data-testid="chat-messages">
        {msgs.map((m) => m.system ? (
          <p key={m.id} className="text-center text-xs italic text-[#9CB8C5] py-2">{m.content}</p>
        ) : (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <div data-testid="chat-message" className={`max-w-[85%] sm:max-w-[70%] px-4 py-3 rounded-2xl ${m.mine ? "bg-[#163B53] text-[#F8F5EF] rounded-br-md" : "parchment !rounded-2xl rounded-bl-md before:hidden"}`}>
              <p className={`whitespace-pre-wrap text-[15px] leading-relaxed ${m.mine ? "" : "font-letter"}`}>{m.content}</p>
              <p className={`text-[10px] mt-1.5 ${m.mine ? "text-[#F8F5EF]/60" : "text-[#2C221E]/50"}`}>{time(m.created_at)}</p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {pendingForMe ? (
        <div className="p-4 border-t border-white/10 flex flex-col sm:flex-row gap-2 items-center justify-between">
          <p className="text-sm text-[#9CB8C5]">{conv.other} found your bottle and wrote back.</p>
          <div className="flex gap-2">
            <button data-testid="conversation-accept-button" onClick={async () => { await respond(id, "accept", onChanged); refresh(); }} className="btn-peach px-5 py-2.5 text-sm">Accept</button>
            <button data-testid="conversation-decline-button" onClick={async () => { await respond(id, "decline", onChanged); navigate("/conversations"); }} className="btn-ghost px-5 py-2.5 text-sm">Decline</button>
          </div>
        </div>
      ) : conv.status === "active" ? (
        <form onSubmit={send} className="p-3 sm:p-4 border-t border-white/10 flex items-end gap-2 pb-safe">
          <textarea data-testid="chat-message-input" value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Write gently…" className="flex-1 resize-none rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-[15px] outline-none focus:border-[#D99A78]/60 max-h-32" />
          <button data-testid="chat-send-button" type="submit" disabled={busy || !text.trim()} aria-label="Send" className="btn-peach w-12 h-12 flex items-center justify-center shrink-0 disabled:opacity-40"><Send className="w-4 h-4" /></button>
        </form>
      ) : (
        <p data-testid="chat-closed-notice" className="p-4 border-t border-white/10 text-center text-sm text-[#9CB8C5]">
          {conv.status === "pending" ? "Your reply is drifting. You can talk once they accept." : "This conversation has closed."}
        </p>
      )}
      <ReportDialog open={report} onOpenChange={setReport} url={`/conversations/${id}/report`} title="Report this conversation" />
      <ReplyCare code={care} onClose={() => setCare(null)} onSend={() => send(null, true)} />
    </div>
  );
}
