import { Volume2, VolumeX } from "lucide-react";
import { useStore } from "@/lib/store";

export function SoundButton({ landing }) {
  const on = useStore((s) => s.prefs.soundOn);
  const setPrefs = useStore((s) => s.setPrefs);
  const Icon = on ? Volume2 : VolumeX;
  return (
    <button type="button" onClick={() => setPrefs({ soundOn: !on })} aria-label={on ? "Mute sound" : "Turn sound on"} aria-pressed={on} data-testid="sound-toggle-button"
      className={`nav-frost fixed z-40 right-4 md:right-[76px] md:bottom-6 w-11 h-11 rounded-full flex items-center justify-center text-[#F8F5EF]/80 hover:text-[#F8F5EF] transition-colors ${landing ? "bottom-[4.2rem]" : "bottom-[calc(84px+env(safe-area-inset-bottom,0px))]"}`}>
      <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />
    </button>
  );
}
