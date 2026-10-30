import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { http } from "@/lib/api";
import { sound } from "@/lib/sound";
import { loadThree147 } from "./loadThree147";
import { createHomeOcean } from "./homeOceanScene";
import FallbackOcean from "@/three/FallbackOcean";
import { ContentNote, NeedSupportLink } from "@/components/SupportPanel";

const grainUrl = () => {
  const c = document.createElement("canvas"); c.width = c.height = 160;
  const g = c.getContext("2d"), img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
};

function LetterCard({ letter, open, onClose }) {
  const btn = useRef();
  const [shownId, setShownId] = useState(null);
  const veiled = letter?.heavy && !letter?.is_mine && shownId !== letter?.id;
  useEffect(() => { if (open) btn.current?.focus(); }, [open]);
  return (
    <div className={`ho-letter ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-labelledby="hoLetterText" data-testid="home-letter-card"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <article>
        {veiled ? <ContentNote onReveal={() => setShownId(letter.id)} /> : (
          <>
            {letter?.title && <h2 className="font-head text-2xl mb-2" data-testid="home-letter-title">{letter.title}</h2>}
            <div id="hoLetterText" data-testid="home-letter-text" className="whitespace-pre-line max-h-[38vh] overflow-y-auto">{letter?.content}</div>
            <div className="ho-from" data-testid="home-letter-from">— {letter?.author}</div>
          </>
        )}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-5">
          <button ref={btn} className="ho-close" type="button" onClick={onClose} data-testid="home-letter-close">Let it drift back</button>
          {letter && !veiled && <Link to={`/letter/${letter.id}`} className="ho-close" data-testid="home-letter-open-full">Reply or save this letter</Link>}
          {letter?.heavy && !veiled && <NeedSupportLink className="ho-close !text-sm" />}
        </div>
      </article>
    </div>
  );
}

export default function HomeOcean() {
  const canvasRef = useRef(), fadeRef = useRef(), tipRef = useRef(), oceanRef = useRef(), timer = useRef(0);
  const period = useStore((s) => s.period);
  const underwater = useStore((s) => s.homeUnderwater);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(null);
  const [open, setOpen] = useState(false);
  const overrides = useRef({});
  const lettersRef = useRef([]);
  const grain = useMemo(grainUrl, []);

  const close = () => { clearTimeout(timer.current); setOpen(false); oceanRef.current?.release(); };
  const closeRef = useRef(close); closeRef.current = close;

  useEffect(() => { http.get("/letters/ocean").then(({ data }) => { lettersRef.current = data; }).catch(() => {}); }, []);
  useEffect(() => { sound.setAmbientBlocked(true); return () => sound.setAmbientBlocked(false); }, []);

  useEffect(() => {
    let alive = true;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    loadThree147().then((THREE) => {
      if (!alive) return;
      const o = createHomeOcean({
        THREE, canvas: canvasRef.current, fadeEl: fadeRef.current, tipEl: tipRef.current, reduceMotion,
        onPick: (i, delay) => {
          const L = lettersRef.current, ref = overrides.current[i] || (L.length ? L[i % L.length] : null);
          delete overrides.current[i];
          setPicked(ref?.content ? ref : null);
          if (ref && !ref.content) http.get(`/letters/${ref.id}`).then(({ data }) => setPicked(data)).catch(() => {});
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setOpen(true), delay);
        },
        onClose: () => closeRef.current(),
      });
      oceanRef.current = o;
      o.switchTo(useStore.getState().period === "dusk" ? "dusk" : "day");
      o.setUnderwater(!!useStore.getState().homeUnderwater);
    }).catch(() => alive && setFailed(true));
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    const onMood = (e) => {
      const o = oceanRef.current; if (!o || !e.detail) return;
      closeRef.current();
      const i = Math.floor(Math.random() * Math.min(6, o.count));
      overrides.current[i] = e.detail;
      setTimeout(() => o.pickIndex(i), 450);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("lts-mood-letter", onMood);
    return () => {
      alive = false; clearTimeout(timer.current);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("lts-mood-letter", onMood);
      oceanRef.current?.dispose(); oceanRef.current = null;
    };
  }, []);

  useEffect(() => { oceanRef.current?.switchTo(period === "dusk" ? "dusk" : "day"); }, [period]);
  useEffect(() => { oceanRef.current?.setUnderwater(!!underwater); }, [underwater]);

  if (failed) return <FallbackOcean />;
  return (
    <div className={`ho-root ${underwater ? "under" : ""}`} data-testid="home-ocean">
      <canvas ref={canvasRef} className="ho-sea" data-testid="home-ocean-canvas" aria-label="An open sea with glass bottles drifting on the swell" />
      <div className="ho-shade" aria-hidden />
      <div className="ho-underhaze" aria-hidden /><div className="ho-seam" aria-hidden /><div className="ho-seam-line" aria-hidden />
      <div className="ho-grain" style={{ backgroundImage: `url(${grain})` }} aria-hidden />
      <div className="ho-fade" ref={fadeRef} />
      <div className="ho-tip" ref={tipRef} data-testid="home-bottle-tooltip">Read this letter</div>
      <LetterCard letter={picked} open={open} onClose={close} />
    </div>
  );
}
