import { motion, AnimatePresence } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useStore } from "@/lib/store";
import { sound } from "@/lib/sound";
import { WaveMark } from "./Logo";

export function SoundGate() {
  const decided = useStore((s) => s.prefs.soundDecided);
  const setPrefs = useStore((s) => s.setPrefs);
  const choose = (on) => {
    setPrefs({ soundDecided: true, soundEnabled: on });
    sound.setPrefs({ enabled: on });
    if (on) setTimeout(() => sound.play("open"), 300);
  };
  return (
    <AnimatePresence>
      {!decided && (
        <motion.div data-testid="sound-gate" className="fixed inset-0 z-[60] flex items-center justify-center px-6 bg-[#071C31]/70 backdrop-blur-md"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 1 } }}>
          <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3, duration: 1 }} className="max-w-md w-full text-center">
            <WaveMark className="w-12 h-12 mx-auto text-[#D99A78] mb-8" />
            <p className="eyebrow text-[#9CB8C5] mb-4">Letters to a Stranger</p>
            <h2 className="font-head text-4xl sm:text-5xl leading-tight mb-10">Would you like to hear the ocean?</h2>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button data-testid="sound-enter-with-sound-button" onClick={() => choose(true)} className="btn-peach px-7 py-3.5 text-sm flex items-center justify-center gap-2">
                <Volume2 className="w-4 h-4" /> Enter with Sound
              </button>
              <button data-testid="sound-enter-silently-button" onClick={() => choose(false)} className="btn-ghost px-7 py-3.5 text-sm flex items-center justify-center gap-2">
                <VolumeX className="w-4 h-4" /> Enter Silently
              </button>
            </div>
            <p className="text-xs text-[#9CB8C5]/70 mt-8">You can change this anytime from the sound control.</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SoundControls({ prefix = "audio" }) {
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const update = (p) => {
    setPrefs({ ...p, soundDecided: true });
    const m = { enabled: p.soundEnabled, volume: p.volume, ambient: p.ambient, effects: p.effects };
    Object.keys(m).forEach((k) => m[k] === undefined && delete m[k]);
    sound.setPrefs(m);
  };
  const Row = ({ label, k, testid, disabled }) => (
    <label className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className={disabled ? "opacity-50" : ""}>{label}</span>
      <Switch data-testid={testid} checked={!!prefs[k]} disabled={disabled} onCheckedChange={(v) => update({ [k]: v })} />
    </label>
  );
  return (
    <div className="space-y-1">
      <Row label="Sound" k="soundEnabled" testid={`${prefix}-sound-toggle`} />
      <div className="py-3">
        <div className="flex justify-between text-xs text-[#9CB8C5] mb-3"><span>Volume</span><span>{Math.round(prefs.volume * 100)}%</span></div>
        <Slider data-testid={`${prefix}-volume-slider`} value={[prefs.volume * 100]} max={100} step={1} disabled={!prefs.soundEnabled}
          onValueChange={([v]) => update({ volume: v / 100 })} />
      </div>
      <Row label="Ocean ambience" k="ambient" testid={`${prefix}-ambient-toggle`} disabled={!prefs.soundEnabled} />
      <Row label="Interaction sounds" k="effects" testid={`${prefix}-effects-toggle`} disabled={!prefs.soundEnabled} />
    </div>
  );
}

export function AudioControl() {
  const on = useStore((s) => s.prefs.soundEnabled);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button data-testid="audio-control-button" aria-label="Sound settings"
          className="fixed z-40 right-4 bottom-[84px] md:bottom-6 md:left-6 md:right-auto w-11 h-11 rounded-full glass flex items-center justify-center hover:bg-white/10 transition-colors">
          {on ? <Volume2 className="w-[18px] h-[18px]" strokeWidth={1.5} /> : <VolumeX className="w-[18px] h-[18px] opacity-70" strokeWidth={1.5} />}
          {on && <span className="absolute inset-0 rounded-full border border-[#D99A78]/40 animate-ping [animation-duration:3s]" />}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="glass-strong w-72 text-[#F8F5EF] border-white/10">
        <p className="eyebrow text-[#9CB8C5] mb-2">Sound</p>
        <SoundControls />
      </PopoverContent>
    </Popover>
  );
}
