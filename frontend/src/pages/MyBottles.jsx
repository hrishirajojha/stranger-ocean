import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Trash2, MessageCircle, Heart, BookmarkMinus } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { http, errMsg } from "@/lib/api";
import { Page, Empty } from "@/components/Page";
import { LetterCard } from "./Discover";
import { ConversationItem } from "./Conversations";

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
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
              {(mine || []).map((l) => (
                <LetterCard key={l.id} l={l} testid={`my-letter-${l.id}`}>
                  <div className="flex items-center gap-3 text-xs text-[#2C221E]/60">
                    {l.status === "pending_review" && <span className="px-2 py-0.5 rounded-full bg-[#8B261D]/10 text-[#8B261D]" data-testid="my-letter-review-badge">Under review</span>}
                    {l.status === "published" && <span className="px-2 py-0.5 rounded-full bg-[#163B53]/10 text-[#163B53]">Floating</span>}
                    <span className="flex items-center gap-1" title="Replies"><MessageCircle className="w-3.5 h-3.5" />{l.reply_count}</span>
                    <span className="flex items-center gap-1" title="Touched (only you see this)"><Heart className="w-3.5 h-3.5" />{l.touched_count}</span>
                    <Link to={`/letter/${l.id}`} data-testid={`my-letter-open-${l.id}`} className="underline underline-offset-2 hover:text-[#2C221E]">Open</Link>
                    <button data-testid={`my-letter-delete-${l.id}`} onClick={() => setToDelete(l)} aria-label="Delete letter" className="p-1 hover:text-[#8B261D]"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </LetterCard>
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
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
              {(saved || []).map((l) => (
                <LetterCard key={l.id} l={l} testid={`saved-letter-${l.id}`}>
                  <div className="flex items-center gap-3 text-xs text-[#2C221E]/60">
                    <Link to={`/letter/${l.id}`} data-testid={`saved-letter-open-${l.id}`} className="underline underline-offset-2 hover:text-[#2C221E]">Open</Link>
                    <button data-testid={`saved-letter-remove-${l.id}`} onClick={() => unsave(l.id)} aria-label="Remove from saved" className="p-1 hover:text-[#8B261D]"><BookmarkMinus className="w-4 h-4" /></button>
                  </div>
                </LetterCard>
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
