import { SunHint } from "./SunHint";
import { Stamp, Postmark, PcFrame } from "@/components/Stamp";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useDragControls, useMotionValue, useTransform, animate } from "framer-motion";
import { Bookmark, BookmarkCheck, X } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { seaMood } from "@/lib/seaMood";
import { Ritual, Keepsake, keepsakeFor } from "./Ritual";
import { collectStamp } from "@/lib/stampBook";
import { loadThree147 } from "./loadThree147";
import { createHomeOcean } from "./homeOceanScene";
import FallbackOcean from "@/components/FallbackOcean";
import { ContentNote, NeedSupportLink } from "@/components/SupportPanel";
import { ReplyDialog } from "@/components/Dialogs";

const grainUrl = () => {
  const c = document.createElement("canvas"); c.width = c.height = 160;
  const g = c.getContext("2d"), img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
};

const isSheet = () => window.matchMedia("(max-width: 640px)").matches;
const splitLines = (text = "") => text.split(/\n+/).map((p) => p.split(/(?<=[.!?])\s+/));

function LetterText({ letter, shown }) {
  const [all, setAll] = useState(false);
  useEffect(() => { if (!shown) setAll(false); }, [shown]);
  const paras = splitLines(letter.content), total = paras.reduce((s, p) => s + p.length, 0) + 2;
  const step = Math.min(0.22, 1.5 / total);
  let n = 0;
  const ic = `ink ${shown ? "ink-on" : ""}`, d = () => ({ animationDelay: `${(n++) * step}s` });
  return (
    <div className={all ? "ink-all" : ""} onClick={() => setAll(true)} data-testid="home-letter-ink">
      {letter.title && <h2 className={`pc-title ${ic}`} style={d()} data-testid="home-letter-title">{letter.title}</h2>}
      <div id="hoLetterText" data-testid="home-letter-text" className="ho-text">
        {paras.map((sentences, i) => (
          <p key={i}>{sentences.map((s, j) => <span key={j} className={ic} style={d()}>{s}{" "}</span>)}</p>
        ))}
      </div>
      <p className={`ho-from ${ic}`} style={d()} data-testid="home-letter-from">— {letter.author}</p>
    </div>
  );
}
const inkTime = (letter) => { const t = splitLines(letter?.content).reduce((s, p) => s + p.length, 0) + 2; return Math.min(2, t * Math.min(0.22, 1.5 / t) + 0.45); };

function CardActions({ letter, onReply, onSave, onClose }) {
  return (
    <div className="flex flex-wrap items-center gap-3" data-testid="home-letter-actions">
      {!letter.is_mine && <button type="button" onClick={onReply} className="ho-btn ho-btn-fill" data-testid="home-letter-reply">Reply</button>}
      {!letter.is_mine && (
        <button type="button" onClick={onSave} className="ho-btn ho-btn-line" aria-pressed={!!letter.saved} data-testid="home-letter-save">
          {letter.saved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}{letter.saved ? "Saved" : "Save"}
        </button>
      )}
      <button type="button" onClick={onClose} className="ho-btn ho-btn-text" data-testid="home-letter-close">Let it drift back</button>
    </div>
  );
}

function Curl({ side, x, opacity }) {
  return <motion.span aria-hidden className={`ho-curl ho-curl-${side}`} style={{ x, opacity }} />;
}

function LetterCard({ letter, u, open, reduce, onClose, onLetter }) {
  const art = useRef(), closeBtn = useRef();
  const [shownId, setShownId] = useState(null);
  const [reply, setReply] = useState(false);
  const sheet = useMemo(isSheet, [letter?.id]);
  const drag = useDragControls();
  const veiled = letter?.heavy && !letter?.is_mine && shownId !== letter?.id;
  useEffect(() => { if (open) closeBtn.current?.focus(); }, [open]);

  const inset = (v) => { const w = art.current?.offsetWidth || 500, h = art.current?.offsetHeight || 600; const s = Math.min(w, h * 0.412); return ((w - s) / 2) * (1 - v); };
  const clipPath = useTransform(u, (v) => (reduce || sheet || v >= 1 ? "none" : `inset(0 ${inset(v)}px round 4px)`));
  const opacity = useTransform(u, (v) => (reduce ? v : Math.min(1, v / 0.14)));
  const y = useTransform(u, (v) => (sheet && !reduce ? `${(1 - v) * 100}%` : "0%"));
  const lx = useTransform(u, (v) => inset(v)), rx = useTransform(u, (v) => -inset(v));
  const curlOp = useTransform(u, (v) => (reduce || sheet ? 0 : 1 - Math.max(0, (v - 0.8) / 0.2)));
  const backlit = useTransform(u, (v) => (v <= 0.3 || v >= 0.95 ? 0 : Math.sin(((v - 0.3) / 0.65) * Math.PI) * 0.55));
  const keep = keepsakeFor(letter?.id);
  useEffect(() => {
    if (!open || !letter || reduce) return;
    const id = setTimeout(() => sound.play("paper-tuck", 0.3), inkTime(letter) * 1000 + 120);
    return () => clearTimeout(id);
  }, [open, letter?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open || !letter || veiled) return;
    const id = setTimeout(() => collectStamp(letter), Math.max(3000, inkTime(letter) * 1000 + 1500));
    return () => clearTimeout(id);
  }, [open, letter?.id, veiled]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    try {
      const { data } = letter.saved ? await http.delete(`/letters/${letter.id}/save`) : await http.post(`/letters/${letter.id}/save`);
      if (data.saved) { sound.play("paper-tuck"); toast.success("Saved to My Bottles"); }
      onLetter({ ...letter, saved: data.saved });
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className={`ho-letter ${open ? "open" : ""}`} data-testid="home-letter-card" data-open={open}>
      <motion.div className="ho-slide" style={{ y }}>
      <motion.article ref={art} className="pc" role="dialog" aria-modal="true" aria-labelledby="hoLetterText" style={{ clipPath, opacity }}
        drag={sheet && open ? "y" : false} dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, i) => { if (i.offset.y > 90) onClose(); }}>
        <div className="pc-paper" data-testid="postcard-paper">
          <PcFrame />
          {sheet && <span className="ho-handle" onPointerDown={(e) => drag.start(e)} aria-label="Drag down to close" data-testid="home-letter-handle"><i /></span>}
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close letter" className="ho-x" data-testid="home-letter-x"><X className="w-5 h-5" /></button>
          {letter && (veiled ? (
            <motion.div initial={false} animate={{ opacity: open ? 1 : 0 }} transition={{ duration: 0.4 }} className="pc-note">
              <ContentNote crisis={letter.crisis} onReveal={() => setShownId(letter.id)} onSkip={onClose} />
            </motion.div>
          ) : (
            <>
              <header className="pc-head" data-testid="postcard-header">
                <span>Carte Postale</span>
                <svg viewBox="0 0 160 10" aria-hidden><path d="M6 5 H62 M98 5 H154 M70 5 q5 -5 10 0 q5 5 10 0 M66 5 l2 -2 l2 2 l-2 2 Z M90 5 l2 -2 l2 2 l-2 2 Z" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" /></svg>
              </header>
              <div className="pc-grid">
                <div className="pc-left"><LetterText letter={letter} shown={open} />{keep && open && <Keepsake kind={keep} />}</div>
                <div className="pc-right">
                  <div className={`pc-stampbox ${open ? "pc-press" : "pc-unpressed"}`} style={{ animationDelay: `${inkTime(letter)}s` }}><Stamp code={letter.country} tilt={2.5} /><Postmark date={letter.created_at} className="pc-postmark" /></div>
                  <div className="pc-address font-hand" data-testid="postcard-address"><p>To a stranger,</p><p>somewhere at sea,</p><p>wherever this finds you.</p></div>
                </div>
              </div>
            </>
          ))}
          <Curl side="l" x={lx} opacity={curlOp} /><Curl side="r" x={rx} opacity={curlOp} />
          {letter && !veiled && !reduce && <motion.div className="pc-backlit" style={{ opacity: backlit }} aria-hidden><p>{letter.content}</p></motion.div>}
          <span className="pc-salt" aria-hidden />
        </div>
        {letter && !veiled && (
          <motion.div initial={false} animate={{ opacity: open ? 1 : 0 }} transition={{ duration: 0.4, delay: open ? 0.5 : 0 }} className="pc-actions space-y-2">
            <CardActions letter={letter} onReply={() => setReply(true)} onSave={save} onClose={onClose} />
            {letter.heavy && <NeedSupportLink className="ho-support" />}
          </motion.div>
        )}
      </motion.article>
      </motion.div>
      {letter && <ReplyDialog open={reply} onOpenChange={setReply} letter={letter} />}
    </div>
  );
}

export default function HomeOcean({ mode = "home", category = null, onEmptyCategory }) {
  const canvasRef = useRef(), tipRef = useRef(), oceanRef = useRef();
  const period = useStore((s) => s.period);
  const quality = useStore((s) => s.prefs.quality);
  const meKey = useStore((s) => s.me?.stranger_id || null);
  const meRef = useRef(meKey); meRef.current = meKey;
  const failRef = useRef(false);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(null);
  const [open, setOpen] = useState(false);
  const pending = useRef(null), unrolled = useRef(false);
  const lettersRef = useRef([]);
  const modeRef = useRef(mode); modeRef.current = mode;
  const grain = useMemo(grainUrl, []);
  const u = useMotionValue(0);
  const backdrop = useTransform(u, (v) => Math.min(1, v * 1.4));
  const reduce = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const [ritual, setRitual] = useState({ stage: null, dir: 0 });
  const skipped = useRef(false);
  const twinePoint = useCallback(() => oceanRef.current?.twinePoint(), []);
  const skip = () => {
    oceanRef.current?.skip(); skipped.current = true;
    const n = Number(localStorage.getItem("lts_skips") || 0) + 1;
    localStorage.setItem("lts_skips", String(n));
    if (n === 3 && !useStore.getState().prefs.instantOpen) {
      toast("You often skip the opening.", { description: "Open letters instantly from now on? You can change this in Settings.", action: { label: "Always open instantly", onClick: () => useStore.getState().setPrefs?.({ instantOpen: true }) } });
    }
  };

  const close = () => {
    const o = oceanRef.current; if (!o || u.get() < 1) return;
    setOpen(false); sound.play("paper-unroll"); sound.stopMusic(); sound.letterEnd(); o.setLetterMood(null); seaMood.setReading(false);
    if (reduce) animate(u, 0, { duration: 0.4, onComplete: () => o.release() });
    else o.release();
  };
  const closeRef = useRef(close); closeRef.current = close;
  const emptyRef = useRef(onEmptyCategory); emptyRef.current = onEmptyCategory;

  useEffect(() => {
    if (mode === "ambient" || !meKey) return;
    let live = true, since = null, timer = 0, retry = 0;
    const cat = (mode === "explore" && category) || undefined;
    const load = (n) => http.get("/letters/ocean", { params: { limit: 120, category: cat } }).then(({ data }) => {
      if (!live) return;
      if (category && !data.length) { emptyRef.current?.(category); return; }
      lettersRef.current = data;
      oceanRef.current?.setLetters(data);
      since = data.reduce((m, d) => (d.created_at > m ? d.created_at : m), "2000-01-01T00:00:00+00:00");
      return http.get("/letters/ocean/new", { params: { since, category: cat } }).then((r) => { if (live) since = r.data.now; });
    }).catch((e) => {
      console.error("Could not load the ocean's letters", e);
      if (live && n < 3) retry = setTimeout(() => load(n + 1), 1000 * 2 ** n);
    });
    load(0);
    const poll = async () => {
      if (!live || !since || document.hidden) return;
      try {
        const { data } = await http.get("/letters/ocean/new", { params: { since, category: cat } });
        if (!live) return;
        since = data.now;
        const fresh = data.letters.filter((l) => !lettersRef.current.some((x) => x.id === l.id)).reverse();
        fresh.forEach((l, i) => setTimeout(() => {
          if (!live) return;
          lettersRef.current = [l, ...lettersRef.current];
          oceanRef.current?.arrive(l);
        }, i * 2500));
      } catch { /* try again next tick */ }
    };
    timer = setInterval(poll, 30000);
    const onVis = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { live = false; clearInterval(timer); clearTimeout(retry); document.removeEventListener("visibilitychange", onVis); };
  }, [mode, category, meKey]);
  useEffect(() => () => { delete document.body.dataset.reading; }, []);
  useEffect(() => {
    const art = document.querySelector(".ho-letter article");
    if (picked && art) oceanRef.current?.setCardHeight(art.offsetHeight);
  }, [picked]);

  useEffect(() => {
    oceanRef.current?.setMode(mode);
    if (mode === "ambient") closeRef.current();
  }, [mode]);

  useEffect(() => {
    let alive = true, unsubMood = null;
    loadThree147().then((THREE) => {
      if (!alive) return;
      const o = createHomeOcean({
        THREE, canvas: canvasRef.current, tipEl: tipRef.current, reduceMotion: reduce, mode: modeRef.current,
        quality: useStore.getState().prefs.quality, startLight: reduce || !!useStore.getState().prefs.reducedMotion,
        canPick: () => !!pending.current || !!meRef.current,
        onPick: (letter, id) => {
          const L = lettersRef.current, ref = pending.current || letter || (L.length ? L[id % L.length] : null);
          pending.current = null; failRef.current = false;
          document.body.dataset.reading = "true"; unrolled.current = false; sound.dip(true); seaMood.setReading(true);
          if (ref?.emotion) sound.preloadMusic(ref.emotion);
          sound.preloadLetterMood(ref?.emotion || "tender");
          setPicked(ref?.content ? ref : null);
          if (!ref?.content) (ref ? http.get(`/letters/${ref.id}`) : http.get("/letters/random")).then(({ data }) => setPicked(data)).catch((e) => {
            console.error("Could not open this bottle", e);
            toast.error(errMsg(e, "This bottle drifted away. Try another one."));
            failRef.current = true;
            if (u.get() >= 1) closeRef.current();
          });
        },
        onProgress: (v) => {
          if (v >= 1 && failRef.current) { u.set(1); closeRef.current(); return; }
          if (v >= 1 && !unrolled.current) { unrolled.current = true; sound.play("paper-unroll"); }
          if (reduce) { if (v === 1) animate(u, 1, { duration: 0.45, onComplete: () => setOpen(true) }); return; }
          u.set(v); if (v >= 1) setOpen(true);
        },
        onClosed: () => { u.set(0); setOpen(false); setPicked(null); delete document.body.dataset.reading; sound.dip(false); sound.stopMusic(); sound.letterEnd(); oceanRef.current?.setLetterMood(null); seaMood.setReading(false); },
        onSound: (n, g) => sound.play(n, g ?? (n === "bottle-splash" ? 0.4 : 0.5)),
        onStage: (s, d) => {
          setRitual({ stage: s, dir: d });
          if (s === "open" && d > 0) { if (!skipped.current) localStorage.setItem("lts_skips", "0"); skipped.current = false; }
        },
        instant: () => !!useStore.getState().prefs.instantOpen,
        onScene: (k) => { sound.setScene(k); useStore.setState({ homeScene: k }); },
        onSwell: (k) => sound.swell(k),
      });
      oceanRef.current = o;
      unsubMood = seaMood.subscribe((m, secs) => m && o.setMood(m, secs));
      seaMood.start();
      if (lettersRef.current.length) o.setLetters(lettersRef.current);
      if (/[?&]debug=1/.test(window.location.search)) window.__oceanApi = o;
      o.switchTo(useStore.getState().period || "day");
      if (pending.current) setTimeout(() => oceanRef.current?.pickNear(), 1200);
    }).catch(() => alive && setFailed(true));
    const onKey = (e) => { if (e.key === "Escape" && !document.querySelector('[role="dialog"][data-state="open"]')) closeRef.current(); };
    const onMood = (e) => {
      const o = oceanRef.current; if (!e.detail || o?.busy()) return;
      pending.current = e.detail;
      o?.pickNear();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("lts-mood-letter", onMood);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("lts-mood-letter", onMood);
      oceanRef.current?.dispose(); oceanRef.current = null; unsubMood?.();
    };
  }, [reduce, u]);

  useEffect(() => { if (open && picked?.emotion) sound.playMusic(picked.emotion); }, [open, picked?.id, picked?.emotion]);
  useEffect(() => {
    if (!picked || useStore.getState().prefs.moodFollow === false) return;
    const e = picked.emotion || "tender";
    sound.letterMood(e); oceanRef.current?.setLetterMood(e);
  }, [picked?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { oceanRef.current?.switchTo(period || "day"); }, [period]);
  useEffect(() => { oceanRef.current?.setQuality(quality); }, [quality]);

  if (failed) return <FallbackOcean />;
  return (
    <div className="ho-root" data-testid="home-ocean" data-mode={mode}>
      <canvas ref={canvasRef} className="ho-sea" data-testid="home-ocean-canvas" aria-label="An open sea with glass bottles drifting on the swell. Tap the sun to change the time of day." />
      <div className="ho-shade" aria-hidden />
      <div className="ho-grain" style={{ backgroundImage: `url(${grain})` }} aria-hidden />
      <div className="ho-tip" ref={tipRef} data-testid="home-bottle-tooltip">Read this letter</div>
      {!failed && <SunHint oceanRef={oceanRef} active={mode !== "ambient"} />}
      {createPortal(
        <>
          <motion.div className="ho-backdrop" style={{ opacity: backdrop, pointerEvents: open ? "auto" : "none" }} onClick={() => closeRef.current()} data-testid="home-letter-backdrop" aria-hidden />
          <LetterCard letter={picked} u={u} open={open} reduce={reduce} onClose={() => closeRef.current()} onLetter={setPicked} />
          {!reduce && ritual.stage && <Ritual stage={ritual.stage} dir={ritual.dir} onSkip={skip} onPull={() => oceanRef.current?.advance("twine")} getPoint={twinePoint} />}
        </>,
        document.body,
      )}
    </div>
  );
}
