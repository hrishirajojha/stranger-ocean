import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Stamp } from "@/components/Stamp";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStamps, stampTotals, collectedIndex } from "@/lib/stampBook";
import { useStore } from "@/lib/store";
import { TitlePair } from "@/components/Title";
import { Download, Globe, Minus, Plus, Share2 } from "lucide-react";
import { toast } from "sonner";
import { makeStampCard, shareStampCard } from "@/lib/stampCard";
import { alpha2FromNumeric, countryName, stampFor, stampTilt } from "@/lib/stamps";

const W = 960, H = 500;
let atlasP = null;
const loadAtlas = () => (atlasP ||= Promise.all([import("world-atlas/countries-50m.json"), import("topojson-client"), import("d3-geo")]).then(([w, topo, geo]) => {
  const t = w.default || w;
  const fc = topo.feature(t, t.objects.countries);
  const proj = geo.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: "Sphere" });
  const path = geo.geoPath(proj);
  const iso = (f) => (f.id ? alpha2FromNumeric(String(f.id).padStart(3, "0")) : { Kosovo: "XK" }[f.properties.name]);
  return { features: fc.features.map((f, i) => ({ key: `${f.id || "x"}-${i}`, iso: iso(f), name: f.properties.name, d: path(f), c: path.centroid(f), small: path.area(f) < 40 })), sphere: path({ type: "Sphere" }), border: path(topo.mesh(t, t.objects.countries, (a, b) => a !== b)), proj };
}));
const fmtDate = (s) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

const clampV = (n) => { const k = Math.min(8, Math.max(1, n.k)); return { k, x: Math.min(0, Math.max(W - W * k, n.x)), y: Math.min(0, Math.max(H - H * k, n.y)) }; };
const ease = (u) => 1 - Math.pow(1 - u, 3);

// Gentle, bounded zoom/pan: buttons, Ctrl/⌘+wheel, double-click, mouse drag, two-finger pan + pinch. Plain scroll and one finger scroll the page.
function usePanZoom(svgRef, onHint) {
  const [v, setV] = useState({ k: 1, x: 0, y: 0 });
  const vr = useRef(v), anim = useRef(0), pts = useRef(new Map()), last = useRef(null), moved = useRef(0), lastTap = useRef(0);
  const set = (n) => { vr.current = clampV(n); setV(vr.current); };
  const toSvg = (cx, cy) => { const r = svgRef.current.getBoundingClientRect(); return [((cx - r.left) / r.width) * W, ((cy - r.top) / r.height) * H]; };
  const animateTo = (target, ms = 300) => {
    cancelAnimationFrame(anim.current);
    const from = vr.current, to = clampV(target), t0 = performance.now();
    const step = (now) => { const u = Math.min(1, Math.max(0, (now - t0) / ms)), e = ease(u); set({ k: from.k + (to.k - from.k) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }); if (u < 1) anim.current = requestAnimationFrame(step); };
    anim.current = requestAnimationFrame(step);
  };
  const zoomAround = (p, f, o = vr.current) => { const k = Math.min(8, Math.max(1, o.k * f)), r = k / o.k; return { k, x: p[0] - (p[0] - o.x) * r, y: p[1] - (p[1] - o.y) * r }; };
  const zoomStep = (dir, p = [W / 2, H / 2]) => animateTo(zoomAround(p, dir > 0 ? 1.6 : 1 / 1.6));
  const focus = (c, k) => { const kk = Math.max(vr.current.k, k); animateTo({ k: kk, x: W / 2 - c[0] * kk, y: H / 2 - c[1] * kk }, 450); };
  useEffect(() => {
    const el = svgRef.current; if (!el) return;
    const wheel = (e) => {
      if (!(e.ctrlKey || e.metaKey)) { onHint("wheel"); return; }
      e.preventDefault(); cancelAnimationFrame(anim.current);
      set(zoomAround(toSvg(e.clientX, e.clientY), Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006)));
    };
    const touch = (e) => { if (e.touches.length >= 2) e.preventDefault(); };
    el.addEventListener("wheel", wheel, { passive: false }); el.addEventListener("touchmove", touch, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); el.removeEventListener("touchmove", touch); };
  });
  useEffect(() => () => cancelAnimationFrame(anim.current), []);
  const bind = {
    onPointerDown: (e) => {
      pts.current.set(e.pointerId, { p: toSvg(e.clientX, e.clientY), type: e.pointerType }); last.current = null;
      if (pts.current.size === 1) moved.current = 0;
      if (e.pointerType === "mouse" || pts.current.size >= 2) e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e) => {
      const cur = pts.current.get(e.pointerId); if (!cur) return;
      const p = toSvg(e.clientX, e.clientY), prev = cur.p; cur.p = p; moved.current += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const n = pts.current.size;
      if (n === 1 && cur.type !== "mouse") { if (moved.current > 6) onHint("finger"); return; }
      cancelAnimationFrame(anim.current);
      if (n === 1) set({ ...vr.current, x: vr.current.x + p[0] - prev[0], y: vr.current.y + p[1] - prev[1] });
      else if (n === 2) {
        const [a, b] = [...pts.current.values()].map((q) => q.p), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (last.current) { const z = zoomAround(mid, dist / last.current.dist); set({ ...z, x: z.x + mid[0] - last.current.mid[0], y: z.y + mid[1] - last.current.mid[1] }); }
        last.current = { dist, mid };
      }
    },
    onPointerUp: (e) => { pts.current.delete(e.pointerId); last.current = null; },
    onPointerCancel: (e) => { const c = pts.current.get(e.pointerId); if (c && c.type !== "mouse" && pts.current.size === 1) onHint("finger"); pts.current.delete(e.pointerId); last.current = null; },
    onDoubleClick: (e) => zoomStep(1, toSvg(e.clientX, e.clientY)),
  };
  const isTap = () => moved.current < 6;
  const doubleTap = (e) => { if (e.pointerType !== "touch") return false; const now = performance.now(), dbl = now - lastTap.current < 320; lastTap.current = dbl ? 0 : now; if (dbl) zoomStep(1, toSvg(e.clientX, e.clientY)); return dbl; };
  return { v, bind, zoomStep, focus, reset: () => animateTo({ k: 1, x: 0, y: 0 }, 400), isTap, doubleTap };
}

const WAVES = [[120, 300], [360, 380], [600, 330], [820, 250], [470, 230], [60, 170], [700, 430]];
const Compass = () => (
  <g transform="translate(86 418)" opacity="0.35" stroke="#6f5b44" fill="none" strokeWidth="0.8">
    <circle r="34" /><circle r="27" strokeDasharray="1.5 2.5" />
    <path d="M0 -40 L5 -5 L0 0 L-5 -5 Z M0 40 L5 5 L0 0 L-5 5 Z M-40 0 L-5 5 L0 0 L-5 -5 Z M40 0 L5 5 L0 0 L5 -5 Z" fill="#b9ab92" />
    <text y="-44" textAnchor="middle" fontSize="9" fill="#6f5b44" stroke="none" fontFamily="Cinzel, serif" fontWeight="600">N</text>
  </g>
);

const HINTS = { wheel: `Use ${/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} + scroll or the + − buttons to zoom`, finger: "Use two fingers to move the map" };

function WorldMap({ book, onCountry }) {
  const [atlas, setAtlas] = useState(null);
  const [hint, setHint] = useState(null);
  const svgRef = useRef(null), hintT = useRef(0), frameRef = useRef(null), tipRef = useRef(null), tipS = useRef({ key: null, t: 0 });
  const showHint = (kind) => {
    const k = `lts_map_hint_${kind}`; if (localStorage.getItem(k)) return;
    localStorage.setItem(k, "1"); setHint(HINTS[kind]); clearTimeout(hintT.current); hintT.current = setTimeout(() => setHint(null), 3200);
  };
  const { v, bind, zoomStep, focus, reset, isTap, doubleTap } = usePanZoom(svgRef, showHint);
  useEffect(() => { loadAtlas().then(setAtlas); return () => clearTimeout(hintT.current); }, []);
  const got = useMemo(() => collectedIndex(book), [book]);
  const up = (e) => {
    bind.onPointerUp(e);
    if (!isTap() || doubleTap(e)) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-key]");
    const f = el && atlas?.features.find((x) => x.key === el.dataset.key);
    if (f && got[f.iso]) { focus(f.c, 2.6); onCountry(got[f.iso]); }
    else if (f && e.pointerType !== "mouse") { showTip(f, e, true); clearTimeout(tipS.current.t); tipS.current.t = setTimeout(hideTip, 2000); }
  };
  const byKey = useMemo(() => new Map((atlas?.features || []).map((f) => [f.key, f])), [atlas]);
  const placeTip = (e, above) => {
    const el = tipRef.current, fr = frameRef.current?.getBoundingClientRect(); if (!el || !fr) return;
    const w = el.offsetWidth, h = el.offsetHeight;
    let x = e.clientX - fr.left + 14, y = e.clientY - fr.top + 16;
    if (above) { x = e.clientX - fr.left - w / 2; y = e.clientY - fr.top - h - 14; }
    if (x + w > fr.width - 6) x = e.clientX - fr.left - w - 14;
    if (y + h > fr.height - 6) y = e.clientY - fr.top - h - 12;
    el.style.transform = `translate(${Math.max(6, Math.min(fr.width - w - 6, x))}px, ${Math.max(6, Math.min(fr.height - h - 6, y))}px)`;
  };
  const showTip = (f, e, above = false) => {
    const el = tipRef.current; if (!el) return;
    const n = got[f.iso]?.count || 0;
    el.children[0].textContent = f.iso ? countryName(f.iso) : f.name;
    el.children[1].textContent = n ? `${n} ${n === 1 ? "stamp" : "stamps"}` : "Not yet collected";
    placeTip(e, above); el.classList.add("on");
  };
  const hideTip = () => { clearTimeout(tipS.current.t); tipS.current.key = null; tipRef.current?.classList.remove("on"); };
  const hover = (e) => {
    bind.onPointerMove(e);
    if (e.pointerType !== "mouse") return;
    if (e.buttons) { hideTip(); return; }
    const k = e.target.closest?.("[data-key]")?.dataset.key, f = k && byKey.get(k);
    if (!f) { if (tipS.current.key) hideTip(); return; }
    tipS.current.last = { clientX: e.clientX, clientY: e.clientY };
    if (tipS.current.key !== k) {
      hideTip(); tipS.current.key = k;
      tipS.current.t = setTimeout(() => tipS.current.key === k && showTip(f, tipS.current.last), 80);
    } else if (tipRef.current?.classList.contains("on")) placeTip(e);
  };
  const sw = (n) => n / v.k;
  return (
    <div ref={frameRef} className="map-frame relative" data-testid="stamp-map">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="map-svg" {...bind} onPointerMove={hover} onPointerLeave={(e) => e.pointerType === "mouse" && hideTip()} onPointerUp={up} role="img" aria-label="World map of the stamps you've collected">
        <defs>
          <filter id="mapGrain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="5" /><feColorMatrix values="0 0 0 0 0.4 0 0 0 0 0.32 0 0 0 0 0.2 0 0 0 -1.2 0.5" /></filter>
        </defs>
        <rect width={W} height={H} fill="#efe6d2" />
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
          {atlas && <path d={atlas.sphere} fill="#9fbcc4" stroke="#8aa3a9" strokeWidth={sw(0.8)} />}
          <g stroke="#6f8796" strokeWidth={sw(0.7)} fill="none" opacity="0.45" pointerEvents="none">{WAVES.map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y} q6 -4 12 0 t12 0 t12 0 M${x + 8} ${y + 7} q6 -4 12 0 t12 0`} />)}</g>
          {atlas?.features.map((f) => {
            const b = got[f.iso];
            return <path key={f.key} d={f.d} data-key={f.key} fill={b ? stampFor(b.country).frame : "#e9dcbf"} fillOpacity={b ? 0.78 : 1} stroke="#b9ab92" strokeWidth={sw(0.45)}
              data-testid={b ? `map-country-${f.iso}` : undefined} className={b ? "map-land map-got" : "map-land"} />;
          })}
          {atlas && <path d={atlas.border} fill="none" stroke="#b9ab92" strokeWidth={sw(0.5)} pointerEvents="none" />}
          {atlas?.features.filter((f) => got[f.iso] && isFinite(f.c[0])).map((f) => (
            <g key={`pin-${f.key}`} data-key={f.key} transform={`translate(${f.c[0]} ${f.c[1]}) scale(${1 / v.k})`} data-testid={`map-pin-${f.iso}`} className="map-got">
              <rect x="-11" y="-20" width="22" height="26" fill="transparent" />
              <rect x="-5" y="-14" width="10" height="12" fill="#fbf7ee" stroke="#8a7a62" strokeWidth="0.5" strokeDasharray="1 0.6" /><rect x="-3.4" y="-12.4" width="6.8" height="8.8" fill={stampFor(f.iso).frame} />
              <path d="M0 -2 L0 1" stroke="#5a4f45" strokeWidth="0.8" /><circle cy="1.6" r="1.1" fill="#5a4f45" />
            </g>
          ))}
        </g>
        <Compass />
        <rect width={W} height={H} filter="url(#mapGrain)" opacity="0.35" pointerEvents="none" style={{ mixBlendMode: "multiply" }} />
      </svg>
      <div className="map-zoom" data-testid="map-zoom-controls">
        <button type="button" onClick={() => zoomStep(1)} disabled={v.k >= 7.99} aria-label="Zoom in" data-testid="map-zoom-in"><Plus className="w-4 h-4" /></button>
        <button type="button" onClick={() => zoomStep(-1)} disabled={v.k <= 1.01} aria-label="Zoom out" data-testid="map-zoom-out"><Minus className="w-4 h-4" /></button>
        <button type="button" onClick={reset} aria-label="Reset view" title="Reset view" data-testid="map-reset"><Globe className="w-4 h-4" /></button>
      </div>
      {hint && <p className="map-hint" data-testid="map-gesture-hint">{hint}</p>}
      <div ref={tipRef} className="map-label" aria-hidden data-testid="map-hover-label"><b /><span /></div>
    </div>
  );
}

function Album({ book, onOpen, glow }) {
  const [sort, setSort] = useState("recent");
  const list = useMemo(() => [...book].sort(sort === "az" ? (a, b) => countryName(a.country).localeCompare(countryName(b.country)) : (a, b) => (b.last_collected > a.last_collected ? 1 : -1)), [book, sort]);
  return (
    <section className="album-page" data-testid="stamp-album">
      <div className="flex flex-col items-start gap-3 mb-6">
        <h2 className="album-title"><TitlePair text="Stamp Album" /></h2>
        <div className="flex gap-2" data-testid="album-sort">
          <button type="button" className="chip" data-active={sort === "recent"} onClick={() => setSort("recent")} data-testid="album-sort-recent">Most recent</button>
          <button type="button" className="chip" data-active={sort === "az"} onClick={() => setSort("az")} data-testid="album-sort-az">A–Z</button>
        </div>
      </div>
      <div className="album-grid">
        {list.map((b) => (
          <button type="button" key={b.country} className={`album-slot ${glow === b.country ? "album-glow" : ""}`} onClick={() => onOpen(b)} data-testid={`album-stamp-${b.country}`} aria-label={`${countryName(b.country)}, ${plural(b.count, "stamp")}`}>
            <Stamp code={b.country} tilt={stampTilt(b.country) * 0.6} />
            {b.count > 1 && <span className="album-count" data-testid={`album-count-${b.country}`}>×{b.count}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

function StampCard({ b, stampRef }) {
  const [card, setCard] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => card && URL.revokeObjectURL(card.url), [card]);
  const make = async () => {
    setBusy(true);
    try { const blob = await makeStampCard({ svg: stampRef.current.querySelector("svg"), entry: b }); setCard({ blob, url: URL.createObjectURL(blob) }); }
    catch { toast.error("Couldn't make the postcard. Please try again."); }
    setBusy(false);
  };
  const send = async () => { const r = await shareStampCard(card.blob, b); if (r === "downloaded") toast.success("Postcard saved — send it to a friend"); };
  if (!card) return (
    <button type="button" className="ho-btn ho-btn-fill mx-auto" onClick={make} disabled={busy} data-testid="stamp-make-card">
      <Share2 className="w-4 h-4" />{busy ? "Making your postcard…" : "Send as a postcard"}
    </button>
  );
  return (
    <div className="stamp-card" data-testid="stamp-card">
      <img src={card.url} alt={`Postcard with the ${countryName(b.country)} stamp`} data-testid="stamp-card-preview" />
      <div className="flex justify-center gap-2">
        <button type="button" className="ho-btn ho-btn-fill" onClick={send} data-testid="stamp-card-share"><Share2 className="w-4 h-4" />Share</button>
        <a className="ho-btn ho-btn-line" href={card.url} download={`stamp-${b.country.toLowerCase()}.png`} data-testid="stamp-card-download"><Download className="w-4 h-4" />Download</a>
      </div>
    </div>
  );
}

function StampDetail({ b, onClose }) {
  const stampRef = useRef(null);
  return (
    <Dialog open={!!b} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="stamp-detail" data-testid="stamp-detail">
        {b && (
          <>
            <div className="w-40 mx-auto" ref={stampRef}><Stamp code={b.country} tilt={-2} /></div>
            <DialogTitle className="font-head text-2xl text-center text-[#2f2a24]">{b.country === "SEA" ? "At Sea" : countryName(b.country)}</DialogTitle>
            <DialogDescription className="text-center text-[#5a4f45]">First collected {fmtDate(b.first_collected)} · {plural(b.count, "stamp")}</DialogDescription>
            <ul className="stamp-letters" data-testid="stamp-detail-letters">
              {b.letters.map((l) => (
                <li key={l.id}><Link to={`/letter/${l.id}`} onClick={onClose} data-testid={`stamp-letter-${l.id}`}>{l.title ? <b>{l.title} — </b> : null}{l.first_line}</Link></li>
              ))}
            </ul>
            <StampCard key={b.country} b={b} stampRef={stampRef} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function MapPage() {
  const book = useStamps((s) => s.book);
  const [open, setOpen] = useState(null);
  const [glow, setGlow] = useState(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const fromMap = (b) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      document.querySelector(`[data-testid="album-stamp-${b.country}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setGlow(b.country);
      timer.current = setTimeout(() => { setOpen(b); timer.current = setTimeout(() => setGlow(null), 400); }, 1100);
    }, 500);
  };
  const sid = useStore((s) => s.me?.stranger_id);
  useEffect(() => { if (!sid) return; const st = useStamps.getState(); st.markSeen(); st.sync(); }, [sid]);
  const { stamps, countries } = stampTotals(book);
  return (
    <main className="min-h-[100dvh] px-3 page-top pb-44 md:px-10" data-testid="map-page">
      <div className="map-sheet max-w-6xl mx-auto">
        <p className="map-progress font-hand" data-testid="map-progress">{plural(stamps, "stamp")} · {countries} {countries === 1 ? "country" : "countries"} of 195</p>
        <WorldMap book={book} onCountry={fromMap} />
        {book.length ? <Album book={book} onOpen={setOpen} glow={glow} /> : (
          <div className="map-empty" data-testid="map-empty">
            <p className="font-hand">Every letter you read brings a stamp from where it was written. Open a bottle to start your collection.</p>
            <Link to="/ocean" className="ho-btn ho-btn-fill" data-testid="map-go-ocean">Go to the ocean</Link>
          </div>
        )}
      </div>
      <StampDetail b={open} onClose={() => setOpen(null)} />
    </main>
  );
}
