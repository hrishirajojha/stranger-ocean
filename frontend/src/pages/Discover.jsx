import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { http } from "@/lib/api";
import { Page, Empty } from "@/components/Page";
import { fmtDate } from "@/components/LetterReader";

const CATS = ["Love", "Heartbreak", "Family", "Friendship", "Life", "Dreams", "Hope", "Regrets", "Unspoken Words", "Random Thoughts"];

export const LetterCard = ({ l, testid, children }) => (
  <div data-testid={testid} className="parchment p-5 sm:p-6 flex flex-col gap-3 transition-transform duration-300 hover:-translate-y-1 break-inside-avoid mb-4">
    <div className="flex items-center justify-between gap-2">
      <span className="eyebrow text-[10px] text-[#8B261D]/80">{l.category || "Uncategorised"}</span>
      <span className="text-[11px] text-[#2C221E]/50">{fmtDate(l.created_at)}</span>
    </div>
    {l.title && <h3 className="font-letter text-[24px] leading-tight text-[#2a2622]">{l.title}</h3>}
    <p className="font-letter text-[20px] leading-[1.5] text-[#2a2622]/90 line-clamp-4">{l.content}</p>
    <div className="flex items-center justify-between mt-1 gap-2 flex-wrap">
      <span className="font-letter text-[20px] text-[#2a2622]/80">— {l.author}</span>
      {children}
    </div>
  </div>
);

export default function Discover() {
  const [cat, setCat] = useState(null);
  const [items, setItems] = useState([]);
  const [more, setMore] = useState(true);
  const [loading, setLoading] = useState(true);

  const load = async (reset) => {
    setLoading(true);
    const skip = reset ? 0 : items.length;
    const { data } = await http.get("/letters", { params: { category: cat || undefined, skip, limit: 18 } });
    setItems(reset ? data : [...items, ...data]);
    setMore(data.length === 18);
    setLoading(false);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(true); }, [cat]);

  return (
    <Page wide testid="discover-page" eyebrow="Explore letters" title="Stories adrift" subtitle="Browse the letters strangers have released. Choose a feeling, or wander without one.">
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-8 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
        <button data-testid="discover-category-all" data-active={!cat} className="chip" onClick={() => setCat(null)}>All</button>
        {CATS.map((c) => <button key={c} data-testid={`discover-category-${c.toLowerCase().replace(/\s+/g, "-")}`} data-active={cat === c} className="chip" onClick={() => setCat(c)}>{c}</button>)}
      </div>
      {!loading && items.length === 0 ? (
        <Empty testid="discover-empty" title="No bottles here yet" body="Be the first to write about this feeling.">
          <Link to="/write" className="btn-peach px-6 py-3 text-sm inline-block">Write a Letter</Link>
        </Empty>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
          {items.map((l) => (
            <Link key={l.id} to={`/letter/${l.id}`} data-testid={`discover-letter-${l.id}`} className="block"><LetterCard l={l} /></Link>
          ))}
        </div>
      )}
      {more && items.length > 0 && (
        <div className="text-center mt-6">
          <button data-testid="discover-load-more" onClick={() => load(false)} disabled={loading} className="btn-ghost px-6 py-3 text-sm">{loading ? "Gathering…" : "Gather more bottles"}</button>
        </div>
      )}
    </Page>
  );
}
