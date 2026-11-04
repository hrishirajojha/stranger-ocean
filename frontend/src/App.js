import { useEffect, useRef } from "react";
import "@/App.css";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { InkFilter } from "@/components/Title";
import { useStore } from "@/lib/store";
import { ensureIdentity, http } from "@/lib/api";
import { hourFor, periodOf } from "@/lib/environment";
import FallbackOcean from "@/components/FallbackOcean";
import { sound } from "@/lib/sound";
import { seaMood } from "@/lib/seaMood";
import { useStamps } from "@/lib/stampBook";
import { SoundButton } from "@/components/SoundButton";
import { AppNav } from "@/components/Nav";
import HomeOcean from "@/home/HomeOcean";
import Landing from "@/pages/Landing";
import Ocean from "@/pages/Ocean";
import Discover from "@/pages/Discover";
import LetterPage from "@/pages/LetterPage";
import Write from "@/pages/Write";
import MyBottles from "@/pages/MyBottles";
import Conversations from "@/pages/Conversations";
import Notifications from "@/pages/Notifications";
import Settings from "@/pages/Settings";
import Safety from "@/pages/Safety";
import About from "@/pages/About";
import StampSheet from "@/pages/StampSheet";
import MapPage from "@/pages/MapPage";
import Moderation from "@/pages/Moderation";

function useEnvironmentClock() {
  const env = useStore((s) => s.prefs.env);
  const forced = useStore((s) => s.forcedHour);
  const setHour = useStore((s) => s.setHour);
  useEffect(() => {
    const tick = () => {
      const h = hourFor(env, forced);
      const p = periodOf(h);
      setHour(h, p);
      document.documentElement.dataset.period = p;
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [env, forced, setHour]);
}

function useReducedMotionClass() {
  const reduced = useStore((s) => s.prefs.reducedMotion);
  useEffect(() => { document.documentElement.classList.toggle("reduce-motion", !!reduced); }, [reduced]);
}

function useSoundBoot() {
  const { soundOn, volume, ambientOn, effectsOn, musicOn, moodFollow, seaMood: moodPref } = useStore((s) => s.prefs);
  useEffect(() => { sound.setPrefs({ enabled: soundOn, volume, ambient: ambientOn, effects: effectsOn, music: musicOn, moodFollow: moodFollow !== false }); }, [soundOn, volume, ambientOn, effectsOn, musicOn, moodFollow]);
  useEffect(() => { seaMood.setPref(moodPref || "changing"); }, [moodPref]);
  useEffect(() => {
    const start = () => sound.start();
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return () => { window.removeEventListener("pointerdown", start); window.removeEventListener("keydown", start); };
  }, []);
}

function useIdentityAndCounts() {
  const me = useStore((s) => s.me);
  const setMe = useStore((s) => s.setMe);
  const setCounts = useStore((s) => s.setCounts);
  const latest = useRef(undefined);
  useEffect(() => { ensureIdentity().then(setMe).catch((e) => toast.error(e?.response?.status === 429 ? "The ocean is busy right now. Please try again in a few minutes." : "Could not reach the ocean. Please refresh.")); }, [setMe]);
  const meId = useStore((s) => s.me?.stranger_id);
  useEffect(() => { if (meId) useStamps.getState().sync(); }, [meId]);
  useEffect(() => {
    if (!me) return;
    const poll = async () => {
      try {
        const { data } = await http.get("/notifications/unread-count");
        setCounts(data);
        if (latest.current !== undefined && data.latest_id && data.latest_id !== latest.current && data.unread > 0) {
          if (me.settings?.notify_sound) sound.play("chime-soft");
          toast("A new message arrived from the sea", { description: "Check your notifications." });
        }
        latest.current = data.latest_id;
      } catch { /* offline */ }
    };
    poll();
    const id = setInterval(poll, 10000);
    return () => clearInterval(id);
  }, [me, setCounts]);
}

function Shell() {
  const loc = useLocation();
  const webgl = useStore((s) => s.webgl);
  const category = useStore((s) => s.oceanCategory);
  const me = useStore((s) => s.me);
  const landing = loc.pathname === "/";
  const explore = loc.pathname === "/ocean";
  useEnvironmentClock();
  useReducedMotionClass();
  useSoundBoot();
  useIdentityAndCounts();
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const onEmptyCategory = (c) => { toast(`No letters about ${c} yet`, { description: "Showing all letters instead." }); useStore.setState({ oceanCategory: null }); };

  return (
    <div className="App">
      {webgl ? <HomeOcean mode={landing ? "home" : explore ? "explore" : "ambient"} category={category} onEmptyCategory={onEmptyCategory} /> : <FallbackOcean />}
      <div className="ocean-dim" style={{ opacity: landing || explore ? 0 : 1 }} />
      <div className={`app-layer ${explore || landing ? "pointer-events-none" : ""}`}>
        <div className="pointer-events-auto"><AppNav /></div>
        {me ? (
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/ocean" element={<Ocean />} />
            <Route path="/discover" element={<Discover />} />
            <Route path="/letter/:id" element={<LetterPage />} />
            <Route path="/write" element={<Write />} />
            <Route path="/bottles" element={<MyBottles />} />
            <Route path="/saved" element={<Navigate to="/bottles?tab=saved" replace />} />
            <Route path="/my-letters" element={<Navigate to="/bottles?tab=letters" replace />} />
            <Route path="/conversations" element={<Conversations />} />
            <Route path="/conversations/:id" element={<Conversations />} />
            <Route path="/requests" element={<Navigate to="/conversations?tab=requests" replace />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/:tab" element={<Settings />} />
            <Route path="/safety" element={<Safety />} />
            <Route path="/about" element={<About />} />
            <Route path="/stamp-sheet" element={<StampSheet />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/moderation" element={<Moderation />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : (
          <div className="min-h-[100dvh] flex items-center justify-center" data-testid="app-loading">
            <p className="font-head italic text-2xl text-[#F8F5EF]/80 animate-pulse">The tide is coming in…</p>
          </div>
        )}
      </div>
      <SoundButton />
      <Toaster theme="dark" position="top-center" />
      <InkFilter />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
