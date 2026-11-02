import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Stamp } from "@/components/Stamp";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStamps, stampTotals } from "@/lib/stampBook";
import { X } from "lucide-react";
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

function usePanZoom() {
  const [v, setV] = useState({ k: 1, x: 0, y: 0 });
  const pts = useRef(new Map()), last = useRef(null), moved = useRef(0);
  const clamp = (n) => { const k = Math.min(8, Math.max(1, n.k)); return { k, x: Math.min(0, Math.max(W - W * k, n.x)), y: Math.min(0, Math.max(H - H * k, n.y)) }; };
  const toSvg = (e, el) => { const r = el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const zoomAt = (p, f) => setV((o) => clamp({ k: o.k * f, x: p[0] - (p[0] - o.x) * f, y: p[1] - (p[1] - o.y) * f }));
  const bind = {
    onWheel: (e) => zoomAt(toSvg(e, e.currentTarget), Math.exp(-e.deltaY * 0.0015)),
    onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); pts.current.set(e.pointerId, toSvg(e, e.currentTarget)); last.current = null; if (pts.current.size === 1) moved.current = 0; },
    onPointerMove: (e) => {
      if (!pts.current.has(e.pointerId)) return;
      const p = toSvg(e, e.currentTarget), prev = pts.current.get(e.pointerId);
      pts.current.set(e.pointerId, p); moved.current += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      if (pts.current.size === 1) setV((o) => clamp({ ...o, x: o.x + p[0] - prev[0], y: o.y + p[1] - prev[1] }));
      else if (pts.current.size === 2) {
        const [a, b] = [...pts.current.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (last.current) zoomAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dist / last.current);
        last.current = dist;
      }
    },
    onPointerUp: (e) => { pts.current.delete(e.pointerId); last.current = null; },
    onPointerCancel: (e) => { pts.current.delete(e.pointerId); last.current = null; },
  };
  return [v, bind, () => setV({ k: 1, x: 0, y: 0 }), moved];
}

const WAVES = [[120, 300], [360, 380], [600, 330], [820, 250], [470, 230], [60, 170], [700, 430]];
const Compass = () => (
  <g transform="translate(86 418)" opacity="0.35" stroke="#6f5b44" fill="none" strokeWidth="0.8">
    <circle r="34" /><circle r="27" strokeDasharray="1.5 2.5" />
    <path d="M0 -40 L5 -5 L0 0 L-5 -5 Z M0 40 L5 5 L0 0 L-5 5 Z M-40 0 L-5 5 L0 0 L-5 -5 Z M40 0 L5 5 L0 0 L5 -5 Z" fill="#b9ab92" />
    <text y="-44" textAnchor="middle" fontSize="9" fill="#6f5b44" stroke="none" fontFamily="Newsreader, serif">N</text>
  </g>
);

const flag = (cc) => (cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((ch) => 127397 + ch.charCodeAt(0))) : "");

function CountryPopup({ sel, v, onClose }) {
  const x = ((sel.c[0] * v.k + v.x) / W) * 100, y = ((sel.c[1] * v.k + v.y) / H) * 100;
  const below = y < 30, shift = x < 18 ? "0%" : x > 82 ? "-100%" : "-50%";
  const arrow = x < 18 ? "14px" : x > 82 ? "calc(100% - 14px)" : "50%";
  return (
    <div className={`map-pop ${below ? "map-pop-below" : ""}`} style={{ left: `${x}%`, top: `${y}%`, "--shift": shift, "--arrow": arrow }} role="dialog" aria-label={sel.label} data-testid="map-country-popup" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" className="map-pop-x" onClick={onClose} aria-label="Close" data-testid="map-popup-close"><X className="w-3.5 h-3.5" /></button>
      <p className="map-pop-name" data-testid="map-popup-name">{flag(sel.iso) && <span className="mr-1.5" aria-hidden>{flag(sel.iso)}</span>}{sel.label}</p>
      {sel.count ? <p className="map-pop-count" data-testid="map-popup-count">{sel.count} {sel.count === 1 ? "stamp" : "stamps"} collected</p>
        : <p className="map-pop-count map-pop-none" data-testid="map-popup-count">No stamps yet</p>}
    </div>
  );
}

function WorldMap({ book }) {
  const [atlas, setAtlas] = useState(null);
  const [sel, setSel] = useState(null);
  const [v, bind, reset, moved] = usePanZoom();
  useEffect(() => { loadAtlas().then(setAtlas); }, []);
  useEffect(() => { const k = (e) => e.key === "Escape" && setSel(null); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const got = useMemo(() => Object.fromEntries(book.filter((b) => b.country !== "SEA").map((b) => [b.country, b])), [book]);
  const pick = (e) => {
    if (moved.current > 6) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-key]");
    const f = el && atlas?.features.find((x) => x.key === el.dataset.key);
    if (!f || (sel && sel.key === f.key)) { setSel(null); return; }
    setSel({ key: f.key, iso: f.iso, c: f.c, label: f.iso ? countryName(f.iso) : f.name, count: got[f.iso]?.count || 0 });
  };
  const sw = (n) => n / v.k;
  return (
    <div className="map-frame relative" data-testid="stamp-map">
      <svg viewBox={`0 0 ${W} ${H}`} className="map-svg" {...bind} onPointerUp={(e) => { bind.onPointerUp(e); pick(e); }} role="img" aria-label="World map of the stamps you've collected">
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
              data-testid={`map-country-${f.iso || f.name.replace(/\W+/g, "")}`} className="map-land" />;
          })}
          {atlas && <path d={atlas.border} fill="none" stroke="#b9ab92" strokeWidth={sw(0.5)} pointerEvents="none" />}
          {atlas?.features.filter((f) => f.small && isFinite(f.c[0])).map((f) => (
            <circle key={`hit-${f.key}`} data-key={f.key} cx={f.c[0]} cy={f.c[1]} r={sw(7)} fill="transparent" className="map-land" data-testid={`map-hit-${f.iso || f.key}`} />
          ))}
          {sel && atlas && <path d={atlas.features.find((f) => f.key === sel.key)?.d} fill="none" stroke="#5a4636" strokeWidth={sw(1.4)} pointerEvents="none" data-testid="map-selected-outline" />}
          {atlas?.features.filter((f) => got[f.iso] && isFinite(f.c[0])).map((f) => (
            <g key={`pin-${f.key}`} data-key={f.key} transform={`translate(${f.c[0]} ${f.c[1]}) scale(${1 / v.k})`} data-testid={`map-pin-${f.iso}`} className="map-land">
              <rect x="-11" y="-20" width="22" height="26" fill="transparent" />
              <rect x="-5" y="-14" width="10" height="12" fill="#fbf7ee" stroke="#8a7a62" strokeWidth="0.5" strokeDasharray="1 0.6" /><rect x="-3.4" y="-12.4" width="6.8" height="8.8" fill={stampFor(f.iso).frame} />
              <path d="M0 -2 L0 1" stroke="#5a4f45" strokeWidth="0.8" /><circle cy="1.6" r="1.1" fill="#5a4f45" />
            </g>
          ))}
        </g>
        <Compass />
        <rect width={W} height={H} filter="url(#mapGrain)" opacity="0.35" pointerEvents="none" style={{ mixBlendMode: "multiply" }} />
      </svg>
      {sel && <CountryPopup key={sel.key} sel={sel} v={v} onClose={() => setSel(null)} />}
      {v.k > 1.01 && <button type="button" className="map-reset" onClick={reset} onPointerDown={(e) => e.stopPropagation()} data-testid="map-reset">Reset view</button>}
    </div>
  );
}

function Album({ book, onOpen }) {
  const [sort, setSort] = useState("recent");
  const list = useMemo(() => [...book].sort(sort === "az" ? (a, b) => countryName(a.country).localeCompare(countryName(b.country)) : (a, b) => (b.last_collected > a.last_collected ? 1 : -1)), [book, sort]);
  return (
    <section className="album-page" data-testid="stamp-album">
      <div className="flex flex-col items-start gap-3 mb-6">
        <h2 className="album-title">Stamp album</h2>
        <div className="flex gap-2" data-testid="album-sort">
          <button type="button" className="chip" data-active={sort === "recent"} onClick={() => setSort("recent")} data-testid="album-sort-recent">Most recent</button>
          <button type="button" className="chip" data-active={sort === "az"} onClick={() => setSort("az")} data-testid="album-sort-az">A–Z</button>
        </div>
      </div>
      <div className="album-grid">
        {list.map((b) => (
          <button type="button" key={b.country} className="album-slot" onClick={() => onOpen(b)} data-testid={`album-stamp-${b.country}`} aria-label={`${countryName(b.country)}, ${plural(b.count, "stamp")}`}>
            <Stamp code={b.country} tilt={stampTilt(b.country) * 0.6} />
            {b.count > 1 && <span className="album-count" data-testid={`album-count-${b.country}`}>×{b.count}</span>}
          </button>
        ))}
      </div>
    </section>
  );
}

function StampDetail({ b, onClose }) {
  return (
    <Dialog open={!!b} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="stamp-detail" data-testid="stamp-detail">
        {b && (
          <>
            <div className="w-40 mx-auto"><Stamp code={b.country} tilt={-2} /></div>
            <DialogTitle className="font-head text-2xl text-center text-[#2f2a24]">{b.country === "SEA" ? "At Sea" : countryName(b.country)}</DialogTitle>
            <DialogDescription className="text-center text-[#5a4f45]">First collected {fmtDate(b.first_collected)} · {plural(b.count, "stamp")}</DialogDescription>
            <ul className="stamp-letters" data-testid="stamp-detail-letters">
              {b.letters.map((l) => (
                <li key={l.id}><Link to={`/letter/${l.id}`} onClick={onClose} data-testid={`stamp-letter-${l.id}`}>{l.title ? <b>{l.title} — </b> : null}{l.first_line}</Link></li>
              ))}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function MapPage() {
  const book = useStamps((s) => s.book);
  const [open, setOpen] = useState(null);
  useEffect(() => { const st = useStamps.getState(); st.markSeen(); st.sync(); }, []);
  const { stamps, countries } = stampTotals(book);
  return (
    <main className="min-h-[100dvh] px-3 page-top pb-44 md:px-10" data-testid="map-page">
      <div className="map-sheet max-w-6xl mx-auto">
        <p className="map-progress font-hand" data-testid="map-progress">{plural(stamps, "stamp")} · {countries} {countries === 1 ? "country" : "countries"} of 195</p>
        <WorldMap book={book} />
        {book.length ? <Album book={book} onOpen={setOpen} /> : (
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
