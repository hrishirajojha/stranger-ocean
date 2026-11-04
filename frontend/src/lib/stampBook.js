import { create } from "zustand";
import { http } from "@/lib/api";
import { useStore } from "@/lib/store";
import { countryKey } from "@/lib/stamps";

// The visitor's stamp collection: server is the source of truth (linked to the Stranger identity),
// cached locally so the album opens instantly, with an offline queue so no stamp is ever lost.
const key = (sid) => `lts_stamps_${sid || "anon"}`;
const qkey = (sid) => `lts_stamp_queue_${sid || "anon"}`;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const sid = () => useStore.getState().me?.stranger_id;

// Merges entries that share a country key so the map, album, counts and badge all read one shape.
export const normalizeBook = (book) => {
  const by = new Map();
  for (const b of book || []) {
    const c = countryKey(b.country), cur = by.get(c);
    if (!cur) { by.set(c, { ...b, country: c, letter_ids: [...b.letter_ids], letters: [...b.letters] }); continue; }
    const ids = new Set(cur.letter_ids);
    const extra = b.letters.filter((l) => !ids.has(l.id));
    by.set(c, { ...cur, count: cur.letter_ids.length + extra.length, letter_ids: [...cur.letter_ids, ...extra.map((l) => l.id)], letters: [...cur.letters, ...extra],
      first_collected: cur.first_collected < b.first_collected ? cur.first_collected : b.first_collected, last_collected: cur.last_collected > b.last_collected ? cur.last_collected : b.last_collected });
  }
  return [...by.values()].sort((a, b) => (b.last_collected > a.last_collected ? 1 : -1));
};

const addLocal = (book, letter, at) => {
  const c = countryKey(letter.country);
  const b = book.find((x) => x.country === c);
  if (b?.letter_ids.includes(letter.id)) return book;
  const entry = { id: letter.id, title: letter.title || "", first_line: (letter.content || "").split("\n")[0].slice(0, 90), collected_at: at };
  const nb = b ? { ...b, count: b.count + 1, last_collected: at, letter_ids: [...b.letter_ids, letter.id], letters: [...b.letters, entry] }
    : { country: c, count: 1, first_collected: at, last_collected: at, letter_ids: [letter.id], letters: [entry] };
  return [nb, ...book.filter((x) => x.country !== c)];
};

export const useStamps = create((set, get) => ({
  book: [],
  seenAt: null,
  loaded: false,
  owner: null,
  hydrate() {
    const s = sid();
    if (get().owner === s && get().loaded) return;
    set({ book: normalizeBook(read(key(s), [])), seenAt: read(`${key(s)}_seen`, null), owner: s, loaded: true });
  },
  setSeen(at) {
    const cur = get().seenAt;
    if (cur && at && new Date(cur) >= new Date(at)) return;
    if (!at && cur) return;
    set({ seenAt: at }); localStorage.setItem(`${key(get().owner)}_seen`, JSON.stringify(at));
  },
  async markSeen() {
    get().hydrate();
    get().setSeen(new Date().toISOString());
    try { const { data } = await http.post("/stamps/seen"); get().setSeen(data.seen_at); } catch { /* retried on next visit */ }
  },
  save(book) { const nb = normalizeBook(book); set({ book: nb }); localStorage.setItem(key(get().owner), JSON.stringify(nb)); },
  async sync() {
    get().hydrate();
    await get().flush();
    try {
      const [{ data }, seen] = await Promise.all([http.get("/stamps"), http.get("/stamps/seen")]);
      get().setSeen(seen.data.seen_at);
      const pending = read(qkey(get().owner), []);
      get().save(pending.reduce((b, p) => addLocal(b, p.letter, p.at), data));
    } catch { /* offline: keep the cache */ }
  },
  async flush() {
    const s = get().owner, q = read(qkey(s), []);
    if (!q.length) return;
    const left = [];
    for (const p of q) {
      try { await http.post("/stamps/collect", { letter_id: p.letter.id }); } catch (e) { if (!e.response) left.push(p); }
    }
    localStorage.setItem(qkey(s), JSON.stringify(left));
  },
  // Returns true when a new stamp was added.
  async collect(letter) {
    get().hydrate();
    if (!letter?.id || letter.is_mine) return false;
    const before = get().book;
    if (before.some((b) => b.letter_ids.includes(letter.id))) return false;
    const at = new Date().toISOString();
    try {
      const { data } = await http.post("/stamps/collect", { letter_id: letter.id });
      if (!data.collected) return false;
    } catch (e) {
      if (e.response) return false;
      const s = get().owner;
      localStorage.setItem(qkey(s), JSON.stringify([...read(qkey(s), []), { letter: { id: letter.id, country: letter.country, title: letter.title, content: letter.content }, at }]));
    }
    get().save(addLocal(get().book, letter, at));
    return true;
  },
}));

export const newStampCount = (book, seenAt) => {
  const t = seenAt ? new Date(seenAt).getTime() : -Infinity;
  return book.reduce((n, b) => n + b.letters.filter((l) => new Date(l.collected_at).getTime() > t).length, 0);
};
export const stampTotals = (book) => ({ stamps: book.reduce((s, b) => s + b.count, 0), countries: book.filter((b) => b.country !== "SEA").length });
// Country key → album entry; the single lookup the map fill, pins, hover label and header use.
export const collectedIndex = (book) => Object.fromEntries(book.filter((b) => b.country !== "SEA").map((b) => [b.country, b]));

if (typeof window !== "undefined") window.addEventListener("online", () => useStamps.getState().sync());

// Collects the stamp for a letter that has been read, with a small note; after the 3rd stamp, a one-time reminder about the restore key.
export async function collectStamp(letter) {
  const added = await useStamps.getState().collect(letter);
  if (!added) return;
  const { toast } = await import("sonner");
  const { countryName } = await import("@/lib/stamps");
  const { getToken } = await import("@/lib/api");
  const name = !letter.country || letter.country === "SEA" ? "At Sea" : countryName(letter.country);
  const { createElement: h } = await import("react");
  const title = h("span", { "data-testid": "stamp-toast-title" }, h("span", { className: "note-label" }, "Stamp collected"), name);
  toast(title, { description: "It's in your album on the Map.", id: "stamp-collected", className: "toast-note" });
  const total = stampTotals(useStamps.getState().book).stamps, me = useStore.getState().me;
  if (total >= 3 && !localStorage.getItem("lts_stamp_key_note")) {
    localStorage.setItem("lts_stamp_key_note", "1");
    setTimeout(() => toast(`Your stamps are saved to ${me?.stranger_id || "your Stranger identity"}.`, {
      description: "Keep your restore key from Settings to take them to another device.", duration: 12000,
      action: { label: "Copy key", onClick: () => navigator.clipboard?.writeText(getToken() || "").then(() => toast.success("Restore key copied")) },
    }), 1800);
  }
}
