import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Copy, Eye, EyeOff } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { http, errMsg, getToken, setToken, createIdentity } from "@/lib/api";
import { useStore } from "@/lib/store";
import { PERIOD_LABEL } from "@/lib/environment";
import { Page } from "@/components/Page";

const TABS = [["profile", "Profile"], ["privacy", "Privacy"], ["sound", "Sound"], ["environment", "Environment"]];
const Card = ({ title, children, desc }) => (
  <section className="surface-light rounded-2xl p-5 sm:p-7 mb-5">
    <h2 className="font-head text-2xl mb-1">{title}</h2>
    {desc && <p className="text-sm text-[#9CB8C5] mb-4 leading-relaxed">{desc}</p>}
    {children}
  </section>
);

export default function Settings() {
  const { tab = "profile" } = useParams();
  const navigate = useNavigate();
  return (
    <Page testid="settings-page" eyebrow="Settings" title="Your quiet corner" subtitle="Tune how the ocean sounds, looks, and who can reach you.">
      <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 mb-8">
        <div className="glass rounded-full p-1 flex w-max">
          {TABS.map(([v, l]) => (
            <button key={v} data-testid={`settings-tab-${v}`} onClick={() => navigate(`/settings/${v}`)}
              className={`px-4 py-2 rounded-full text-[13px] transition-colors ${tab === v ? "bg-[#F2E5D7] text-[#071C31]" : ""}`}>{l}</button>
          ))}
        </div>
      </div>
      {tab === "profile" && <Profile />}
      {tab === "privacy" && <Privacy />}
      {tab === "sound" && <SoundSettings />}
      {tab === "environment" && <Environment />}
    </Page>
  );
}

function Profile() {
  const me = useStore((s) => s.me);
  const setMe = useStore((s) => s.setMe);
  const [show, setShow] = useState(false);
  const [restore, setRestore] = useState("");
  const token = getToken();

  const doRestore = async () => {
    try {
      const { data } = await http.post("/identity/restore", { token: restore.trim() });
      setToken(data.token); setMe(data); setRestore("");
      toast.success(`Welcome back, ${data.stranger_id}.`);
    } catch (e) { toast.error(errMsg(e)); }
  };
  const fresh = async () => { const d = await createIdentity(); setMe(d); toast.success(`You are now ${d.stranger_id}.`); };
  const del = async () => {
    try { await http.delete("/me"); localStorage.removeItem("lts_draft"); const d = await createIdentity(); setMe(d); toast.success("Your account and letters were deleted. A fresh identity was created."); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <>
      <Card title="Your anonymous identity" desc="Strangers only ever see this name. There's no email, no real name, no profile.">
        <p className="font-head text-4xl text-[#D99A78]" data-testid="settings-stranger-id">{me?.stranger_id}</p>
        <p className="text-xs text-[#9CB8C5] mt-2">Here since {me && new Date(me.created_at).toLocaleDateString()}</p>
      </Card>
      <Card title="Private key" desc="This key is your identity on this device. Keep it secret. Use it to restore your letters and conversations on another device.">
        <div className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
          <code data-testid="settings-private-key" className="flex-1 text-xs sm:text-sm truncate">{show ? token : "•".repeat(28)}</code>
          <button data-testid="settings-toggle-key" onClick={() => setShow(!show)} className="p-1.5 hover:text-white text-[#9CB8C5]" aria-label="Show key">{show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
          <button data-testid="settings-copy-key" onClick={() => { navigator.clipboard?.writeText(token); toast.success("Key copied"); }} className="p-1.5 hover:text-white text-[#9CB8C5]" aria-label="Copy key"><Copy className="w-4 h-4" /></button>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 mt-4">
          <input data-testid="settings-restore-input" value={restore} onChange={(e) => setRestore(e.target.value)} placeholder="Paste a key to restore an identity"
            className="flex-1 rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-sm outline-none focus:border-[#D99A78]/60" />
          <button data-testid="settings-restore-button" disabled={restore.trim().length < 10} onClick={doRestore} className="btn-ghost px-5 py-2.5 text-sm disabled:opacity-40">Restore</button>
        </div>
      </Card>
      <Card title="Start over" desc="Become a new stranger, or delete everything you've written.">
        <div className="flex flex-col sm:flex-row gap-3">
          <AlertDialog>
            <AlertDialogTrigger asChild><button data-testid="settings-new-identity" className="btn-ghost px-5 py-2.5 text-sm">Become a new stranger</button></AlertDialogTrigger>
            <AlertDialogContent className="glass-strong border-white/10 text-[#F8F5EF]">
              <AlertDialogTitle className="font-head text-2xl font-normal">Become someone new?</AlertDialogTitle>
              <AlertDialogDescription className="text-[#9CB8C5]">Copy your private key first if you ever want to come back to this identity.</AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-transparent border-white/20 text-[#F8F5EF] hover:bg-white/10 hover:text-white">Cancel</AlertDialogCancel>
                <AlertDialogAction data-testid="settings-new-identity-confirm" onClick={fresh} className="bg-[#D99A78] text-[#071C31] hover:bg-[#e4ab8b]">Continue</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog>
            <AlertDialogTrigger asChild><button data-testid="settings-delete-account" className="px-5 py-2.5 text-sm rounded-full border border-[#8B261D]/60 text-[#8B261D] hover:bg-[#8B261D]/10 transition-colors">Delete my account</button></AlertDialogTrigger>
            <AlertDialogContent className="glass-strong border-white/10 text-[#F8F5EF]">
              <AlertDialogTitle className="font-head text-2xl font-normal">Delete everything?</AlertDialogTitle>
              <AlertDialogDescription className="text-[#9CB8C5]">Your letters, saved letters, messages and notifications will be permanently deleted. This can't be undone.</AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel className="bg-transparent border-white/20 text-[#F8F5EF] hover:bg-white/10 hover:text-white">Cancel</AlertDialogCancel>
                <AlertDialogAction data-testid="settings-delete-account-confirm" onClick={del} className="bg-[#8B261D] hover:bg-[#a3332a] text-white">Delete forever</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </Card>
    </>
  );
}

function Privacy() {
  const me = useStore((s) => s.me);
  const setMe = useStore((s) => s.setMe);
  const s = me?.settings || {};
  const update = async (k, v) => {
    try { const { data } = await http.patch("/me/settings", { [k]: v }); setMe(data); toast.success("Saved"); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const rows = [
    ["accept_requests", "Accept replies to my letters", "When off, strangers can read your letters but can't write back."],
    ["allow_messages", "Receive messages in open conversations", "Pause all incoming messages without leaving conversations."],
    ["notify_replies", "Notify me about replies and requests", null],
    ["notify_messages", "Notify me about new messages", null],
    ["notify_sound", "Play a soft chime for notifications", null],
  ];
  return (
    <>
      <Card title="Who can reach you">
        {rows.map(([k, label, desc]) => (
          <label key={k} className="flex items-start justify-between gap-6 py-3.5 border-b border-white/5 last:border-none">
            <span><span className="text-[15px]">{label}</span>{desc && <span className="block text-xs text-[#9CB8C5] mt-1">{desc}</span>}</span>
            <Switch data-testid={`privacy-${k}`} checked={!!s[k]} onCheckedChange={(v) => update(k, v)} />
          </label>
        ))}
      </Card>
      <Card title="Anonymous publicly, private behind the scenes" desc="Here is exactly what is and isn't shared.">
        <ul className="text-sm text-[#F8F5EF]/85 space-y-2.5 leading-relaxed list-disc pl-5">
          <li><b className="font-medium">Strangers see:</b> your letters, your replies, and your name as “{me?.stranger_id}”.</li>
          <li><b className="font-medium">Strangers never see:</b> your private key, device, location, which letters you saved, or who you've blocked.</li>
          <li><b className="font-medium">Our system stores:</b> your letters and messages linked privately to your key, so you can manage and delete them and so we can moderate harmful content.</li>
          <li>Letters and messages are checked automatically for harassment, threats, hate, explicit content, spam, scams and personal information.</li>
        </ul>
      </Card>
    </>
  );
}

function SoundSettings() {
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const rows = [["soundOn", "Sound", "Mute or unmute everything."], ["ambientOn", "Ocean ambience", "A quiet, looping open sea."], ["effectsOn", "Effects", "Soft cork, paper and glass sounds as you open bottles."], ["musicOn", "Letter music", "Soft music that matches each letter's feeling while you read."]];
  return (
    <Card title="Sound" desc="Sound starts after your first tap or key press. The app works fully in silence.">
      <div className="space-y-4">
        {rows.map(([k, label, desc]) => (
          <label key={k} className="flex items-center justify-between gap-4">
            <span><span className="block text-sm">{label}</span><span className="block text-xs text-[#9CB8C5]">{desc}</span></span>
            <Switch data-testid={`settings-sound-${k}`} checked={!!prefs[k]} onCheckedChange={(v) => setPrefs({ [k]: v })} />
          </label>
        ))}
        <label className="block">
          <span className="block text-sm mb-2">Volume</span>
          <input type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={(e) => setPrefs({ volume: parseFloat(e.target.value) })}
            data-testid="settings-sound-volume" aria-label="Volume" className="w-full accent-[#F2E5D7]" />
        </label>
      </div>
    </Card>
  );
}

function Environment() {
  const prefs = useStore((s) => s.prefs);
  const setPrefs = useStore((s) => s.setPrefs);
  const period = useStore((s) => s.period);
  const Opt = ({ k, v, label, testid }) => (
    <button data-testid={testid} data-active={prefs[k] === v} onClick={() => setPrefs({ [k]: v })} className="chip">{label}</button>
  );
  return (
    <>
      <Card title="Time of day" desc={`By default the ocean follows your local time. It is currently ${PERIOD_LABEL[period].toLowerCase()} on your sea.`}>
        <div className="flex flex-wrap gap-2" data-testid="settings-environment-select">
          <Opt k="env" v="auto" label="Automatic (local time)" testid="env-auto" />
          {Object.entries(PERIOD_LABEL).filter(([v]) => v !== "night").map(([v, l]) => <Opt key={v} k="env" v={v} label={l} testid={`env-${v}`} />)}
        </div>
        <p className="text-xs text-[#9CB8C5] mt-3" data-testid="settings-sun-tip">Tip: you can also tap the sun.</p>
      </Card>
      <Card title="Sea mood" desc="By default the sea slowly changes between peaceful, calm, rough and the occasional storm. It always settles while you read.">
        <div className="flex flex-wrap gap-2" data-testid="settings-sea-mood-select">
          <Opt k="seaMood" v="changing" label="Changing" testid="sea-mood-changing" />
          <Opt k="seaMood" v="peaceful" label="Always peaceful" testid="sea-mood-peaceful" />
          <Opt k="seaMood" v="calm" label="Always calm" testid="sea-mood-calm" />
        </div>
      </Card>
      <Card title="Opening letters" desc="Each bottle opens as a small ritual: cork, scroll, twine and paper. It plays on its own if you just watch.">
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4">
            <span><span className="block text-sm">Always open letters instantly</span><span className="block text-xs text-[#9CB8C5]">Skip the ritual and go straight to the letter.</span></span>
            <Switch data-testid="settings-instant-open" checked={!!prefs.instantOpen} onCheckedChange={(v) => setPrefs({ instantOpen: v })} />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span><span className="block text-sm">Ocean follows the letter's mood</span><span className="block text-xs text-[#9CB8C5]">The sea's sound and light shift gently with the feeling of the letter you're reading.</span></span>
            <Switch data-testid="settings-mood-follow" checked={prefs.moodFollow !== false} onCheckedChange={(v) => setPrefs({ moodFollow: v })} />
          </label>
        </div>
      </Card>
      <Card title="Letter text" desc="Letters are shown in a pen handwriting. Print uses a clear typewriter face. You can also switch with the Aa button on any letter.">
        <div className="flex flex-wrap gap-2" data-testid="settings-letter-font-select">
          <Opt k="letterFont" v="hand" label="Handwriting" testid="letter-font-hand" />
          <Opt k="letterFont" v="print" label="Print" testid="letter-font-print" />
        </div>
      </Card>
      <Card title="Visual quality" desc="Auto adjusts to how smoothly the ocean runs on your device. Light is easier on phones and batteries.">
        <div className="flex flex-wrap gap-2" data-testid="settings-quality-select">
          <Opt k="quality" v="auto" label="Auto" testid="quality-auto" />
          <Opt k="quality" v="high" label="High" testid="quality-high" />
          <Opt k="quality" v="light" label="Light" testid="quality-light" />
        </div>
      </Card>
      <Card title="Water sparkle" desc="Tiny glints of sunlight in the band of water below the sun.">
        <div className="flex flex-wrap gap-2" data-testid="settings-sparkle-select">
          <Opt k="waterSparkle" v="subtle" label="Subtle" testid="sparkle-subtle" />
          <Opt k="waterSparkle" v="off" label="Off" testid="sparkle-off" />
        </div>
      </Card>
      <Card title="Motion">
        <label className="flex items-center justify-between gap-6">
          <span className="text-[15px]">Reduce motion<span className="block text-xs text-[#9CB8C5] mt-1">Calmer waves, shorter camera movements and simpler transitions.</span></span>
          <Switch data-testid="settings-reduced-motion" checked={!!prefs.reducedMotion} onCheckedChange={(v) => setPrefs({ reducedMotion: v })} />
        </label>
      </Card>
    </>
  );
}
