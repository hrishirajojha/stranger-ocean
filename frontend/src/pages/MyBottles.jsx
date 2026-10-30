import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Trash2, BookmarkMinus } from "lucide-react";
import { ago } from "@/components/LetterReader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { http, errMsg } from "@/lib/api";
import { Page, Empty } from "@/components/Page";
import { LetterCard } from "./Discover";
import { ConversationItem } from "./Conversations";

const HUES = { Love: 350, Heartbreak: 15, Family: 30, Friendship: 160, Life: 120, Dreams: 260, Hope: 45, Regrets: 210, "Unspoken Words": 290, "Random Thoughts": 190 };
function BottleRow({ l, meta, children, testid }) {
  const h = HUES[l.category] ?? 195;
  return (
    <div data-testid={testid} className="flex items-center gap-4 p-4 hover:bg-[#071C31]/[0.03] transition-colors">
      <div className="w-14 h-14 rounded-xl shrink-0 flex items-center justify-center overflow-hidden"
        style={{ background: `linear-gradient(180deg, hsl(${h} 45% 72%) 0%, hsl(195 60% 42%) 55%, hsl(205 70% 20%) 100%)` }}>
        <svg viewBox="0 0 64 64" className="w-8 h-8 text-white/90 -rotate-[25deg]" fill="none" stroke="currentColor" strokeWidth="2"><path d="M26 6h12v6l-1 4v6c6 3 10 8 10 15v19a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V37c0-7 4-12 10-15v-6l-1-4z" /><rect x="25" y="34" width="14" height="14" rx="2" fill="#F2E5D7" stroke="none" /></svg>
      </div>
      <Link to={`/letter/${l.id}`} className="min-w-0 flex-1">
        <p className="font-medium text-[15px] truncate">{l.title || l.content.slice(0, 60)}</p>
        <p className="text-xs text-[#5a6b77] mt-1 truncate">{meta}</p>
      </Link>
      <div className="flex items-center gap-2 shrink-0">{children}</div>
    </div>
  );
}

export default function MyBottles() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") || "letters";
  const [mine, setMine] = useState(null);
  const [saved, setSaved] = useState(null);
  const [convs, setConvs] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(() => {
    http.get("/me/letters").then(({ data }) => setMine(data));
    http.get("/me/saved").then(({ data }) => setSaved(data));
    http.get("/conversations").then(({ data }) => setConvs(data));
  }, []);
  useEffect(load, [load]);

  const del = async () => {
    try { await http.delete(`/letters/${toDelete.id}`); toast.success("Your letter has been withdrawn from the ocean."); load(); }
    catch (e) { toast.error(errMsg(e)); }
    setToDelete(null);
  };
  const unsave = async (id) => { await http.delete(`/letters/${id}/save`); load(); };

  const replies = (convs || []).filter((c) => c.role === "author");
  const active = (convs || []).filter((c) => c.status === "active");

  return (
    <Page wide testid="my-bottles-page" eyebrow="Your collection" title="My Bottles" subtitle="Everything you've released, found and kept. Only you can see this place.">
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v })}>
        <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 mb-8">
          <TabsList className="glass rounded-full p-1 h-auto w-max">
            {[["letters", "My Letters"], ["replies", "Received Replies"], ["saved", "Saved Letters"], ["conversations", "Conversations"]].map(([v, l]) => (
              <TabsTrigger key={v} value={v} data-testid={`my-bottles-tab-${v}`} className="rounded-full px-4 py-2 text-[13px] data-[state=active]:bg-[#F2E5D7] data-[state=active]:text-[#071C31]">{l}</TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="letters">
          {mine?.length === 0 ? (
            <Empty testid="my-letters-empty" title="No bottles released yet" body="When you write a letter, it will rest here while it drifts.">
              <Link to="/write" className="btn-peach px-6 py-3 text-sm inline-block">Write a Letter</Link>
            </Empty>
          ) : (
            <div className="surface-light rounded-3xl divide-y divide-[#071C31]/10 overflow-hidden">
              {(mine || []).map((l) => (
                <BottleRow key={l.id} l={l} testid={`my-letter-${l.id}`}
                  meta={<>{l.status === "pending_review" ? <span className="text-[#8B261D]" data-testid="my-letter-review-badge">Under review</span> : l.status === "private" ? <span data-testid="my-letter-private-badge">Kept private</span> : "Floating"} · {l.reply_count} {l.reply_count === 1 ? "reply" : "replies"} · {l.touched_count} touched · {ago(l.created_at)}</>}>
                  <Link to={`/letter/${l.id}`} data-testid={`my-letter-open-${l.id}`} className="text-xs underline underline-offset-2">Open</Link>
                  <button data-testid={`my-letter-delete-${l.id}`} onClick={() => setToDelete(l)} aria-label="Delete letter" className="p-1.5 rounded-full hover:bg-[#8B261D]/10 hover:text-[#8B261D]"><Trash2 className="w-4 h-4" /></button>
                </BottleRow>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="replies">
          {replies.length === 0 ? <Empty testid="replies-empty" title="No replies yet" body="When a stranger writes back to one of your letters, it appears here." /> : (
            <div className="space-y-3">{replies.map((c) => <ConversationItem key={c.id} c={c} onChanged={load} />)}</div>
          )}
        </TabsContent>

        <TabsContent value="saved">
          {saved?.length === 0 ? (
            <Empty testid="saved-empty" title="Nothing saved yet" body="Save a letter that stays with you, and it will be kept here.">
              <Link to="/ocean" className="btn-peach px-6 py-3 text-sm inline-block">Explore the Ocean</Link>
            </Empty>
          ) : (
            <div className="surface-light rounded-3xl divide-y divide-[#071C31]/10 overflow-hidden">
              {(saved || []).map((l) => (
                <BottleRow key={l.id} l={l} testid={`saved-letter-${l.id}`} meta={<>{l.author} · {l.category || "Uncategorised"} · saved {ago(l.saved_at)}</>}>
                  <Link to={`/letter/${l.id}`} data-testid={`saved-letter-open-${l.id}`} className="text-xs underline underline-offset-2">Open</Link>
                  <button data-testid={`saved-letter-remove-${l.id}`} onClick={() => unsave(l.id)} aria-label="Remove from saved" className="p-1.5 rounded-full hover:bg-[#8B261D]/10 hover:text-[#8B261D]"><BookmarkMinus className="w-4 h-4" /></button>
                </BottleRow>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="conversations">
          {active.length === 0 ? <Empty testid="my-conversations-empty" title="No conversations yet" body="Reply to a letter that moves you. If its author accepts, you can talk here." /> : (
            <div className="space-y-3">{active.map((c) => <ConversationItem key={c.id} c={c} onChanged={load} />)}</div>
          )}
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="glass-strong border-white/10 text-[#F8F5EF]">
          <AlertDialogTitle className="font-head text-2xl font-normal">Withdraw this letter?</AlertDialogTitle>
          <AlertDialogDescription className="text-[#9CB8C5]">It will be removed from the ocean permanently. Existing conversations remain.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="delete-letter-cancel" className="bg-transparent border-white/20 text-[#F8F5EF] hover:bg-white/10 hover:text-white">Keep it</AlertDialogCancel>
            <AlertDialogAction data-testid="delete-letter-confirm" onClick={del} className="bg-[#8B261D] hover:bg-[#a3332a] text-white">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}
