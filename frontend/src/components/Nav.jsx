import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Bell, Compass, Feather, Inbox, Mail, Menu, MessageCircle, Settings, Shuffle, Waves, Info, Shield } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useStore } from "@/lib/store";
import { Logo, WaveMark } from "./Logo";

const Seal = ({ n, testid }) => (n > 0 ? <span data-testid={testid} className="wax-seal">{n > 9 ? "9+" : n}</span> : null);

export const MadeWithEmergent = ({ className = "" }) => (
  <a href="https://emergent.sh" target="_blank" rel="noopener noreferrer" data-testid="made-with-emergent-link"
    className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] tracking-wide text-[#F8F5EF]/85 bg-[#071C31]/40 border border-white/15 backdrop-blur-md hover:bg-white/10 hover:text-white transition-colors ${className}`}>
    <span className="w-1.5 h-1.5 rounded-full bg-[#D99A78]" /> Made with Emergent
  </a>
);

const Identity = () => {
  const me = useStore((s) => s.me);
  return me ? (
    <Link to="/settings" data-testid="identity-badge" className="font-hand text-base text-[#F8F5EF] hover:text-white transition-colors px-3 py-1 rounded-full bg-[#071C31]/45 backdrop-blur-md border border-white/15">{me.stranger_id}</Link>
  ) : null;
};

const BellLink = () => {
  const unread = useStore((s) => s.counts.unread);
  return (
    <Link to="/notifications" data-testid="nav-notifications-link" aria-label="Notifications" className="relative w-10 h-10 flex items-center justify-center rounded-full text-[#F8F5EF]/80 hover:text-[#F8F5EF] transition-colors">
      <Bell className="w-[18px] h-[18px]" strokeWidth={1.5} />
      <Seal n={unread} testid="nav-notifications-badge" />
    </Link>
  );
};

export function LandingNav() {
  return (
    <header className="fixed top-0 inset-x-0 z-40 px-5 sm:px-10 py-5 flex items-center justify-between">
      <div className="flex items-center gap-4"><Logo /><MadeWithEmergent /></div>
      <nav className="hidden md:flex items-center gap-7 text-sm text-[#F8F5EF]/85">
        <NavLink to="/" data-testid="landing-nav-home" className="hover:text-white transition-colors">Home</NavLink>
        <NavLink to="/ocean" data-testid="landing-nav-ocean" className="hover:text-white transition-colors">The Ocean</NavLink>
        <NavLink to="/about" data-testid="landing-nav-about" className="hover:text-white transition-colors">About</NavLink>
        <NavLink to="/bottles" data-testid="landing-nav-bottles" className="hover:text-white transition-colors">My Bottles</NavLink>
        <Identity />
        <Link to="/ocean" data-testid="landing-nav-get-started" className="btn-ghost px-5 py-2 text-sm">Get Started</Link>
      </nav>
      <MobileMenu testid="landing-mobile-menu-button" />
    </header>
  );
}

function MobileMenu({ testid }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  const items = [["/", "Home", Waves], ["/ocean", "The Ocean", Compass], ["/discover", "Explore Letters", Shuffle], ["/write", "Write a Letter", Feather],
    ["/bottles", "My Bottles", Inbox], ["/conversations", "Letters", MessageCircle], ["/notifications", "Notifications", Bell],
    ["/settings", "Settings", Settings], ["/safety", "Safety", Shield], ["/about", "About", Info]];
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button data-testid={testid} aria-label="Open menu" className="md:hidden p-2 -mr-2 rounded-full hover:bg-white/10"><Menu className="w-5 h-5" /></button>
      </SheetTrigger>
      <SheetContent side="right" className="glass-strong border-l border-white/10 text-[#F8F5EF] w-[82vw] max-w-sm">
        <SheetTitle className="font-head text-2xl font-normal mb-2">Menu</SheetTitle>
        <Identity />
        <div className="mt-6 flex flex-col">
          {items.map(([to, label, Icon]) => (
            <Link key={to} to={to} data-testid={`mobile-menu-${label.toLowerCase().replace(/\s+/g, "-")}`} className="flex items-center gap-3 py-3.5 border-b border-white/5 text-[15px] hover:text-[#D99A78] transition-colors">
              <Icon className="w-4 h-4 opacity-70" strokeWidth={1.5} /> {label}
            </Link>
          ))}
          <MadeWithEmergent className="!inline-flex mt-6 self-start" />
        </div>
      </SheetContent>
    </Sheet>
  );
}

const WAVE_D = "M2 5.6 C 6.5 2.3, 10.5 2.9, 14.5 5.2 S 22.5 8.6, 27.5 5.3 S 35.5 2.2, 40 4.8 S 46.5 7.9, 50 5";
export function WaveUnderline({ className = "" }) {
  return (
    <svg viewBox="0 0 52 9" className={`nav-wave ${className}`} fill="none" aria-hidden data-testid="nav-active-wave">
      <motion.path d={WAVE_D} stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.9 }} transition={{ duration: 0.4, ease: "easeOut" }} />
    </svg>
  );
}

const BottleIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M10 2.5h4" /><path d="M10.6 2.5v3.4c0 .5-.3 1-.7 1.3C8.1 8.3 7 10 7 12v7a2.5 2.5 0 0 0 2.5 2.5h5A2.5 2.5 0 0 0 17 19v-7c0-2-1.1-3.7-2.9-4.8-.4-.3-.7-.8-.7-1.3V2.5" /><path d="M9.8 13.2h4.4v4.3H9.8z" />
  </svg>
);

const useNavCounts = () => {
  const c = useStore((s) => s.counts);
  return { letters: (c.letters_unread || 0) + (c.pending_requests || 0), bottles: c.bottles_unread || 0 };
};

function NavItem({ to, label, Icon, seal, testid, end, tab }) {
  return (
    <NavLink to={to} end={end} data-testid={testid} className={({ isActive }) => `nav-item ${tab ? "nav-item-tab" : ""} ${isActive ? "is-active" : ""}`}>
      {({ isActive }) => (
        <>
          <span className="nav-ico relative"><Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />{seal}</span>
          <span className={tab ? "text-[10.5px]" : ""}>{label}</span>
          {isActive && <WaveUnderline />}
        </>
      )}
    </NavLink>
  );
}

function WriteTag() {
  return (
    <NavLink to="/write" data-testid="desktop-nav-write" className={({ isActive }) => `nav-tag ${isActive ? "is-active" : ""}`}>
      {({ isActive }) => (
        <>
          <Feather className="w-3.5 h-3.5" strokeWidth={1.6} /> Write
          {isActive && <WaveUnderline />}
        </>
      )}
    </NavLink>
  );
}

const GearLink = () => (
  <NavLink to="/settings" data-testid="nav-settings-link" aria-label="Settings"
    className={({ isActive }) => `nav-frost w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isActive ? "text-[#F8F5EF]" : "text-[#F8F5EF]/80 hover:text-[#F8F5EF]"}`}>
    <Settings className="w-[18px] h-[18px]" strokeWidth={1.5} />
  </NavLink>
);

export function AppNav() {
  const { letters, bottles } = useNavCounts();
  return (
    <>
      <header className="reading-fade fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-8 py-3 md:py-4 flex items-center justify-between gap-3">
        <div className="md:hidden"><Logo compact /></div>
        <Link to="/" data-testid="tablet-logo-link" aria-label="Home" className="hidden md:block lg:hidden"><WaveMark className="w-8 h-8 text-[#D99A78]" /></Link>
        <div className="hidden lg:flex items-center gap-4"><Logo /><MadeWithEmergent className="!hidden 2xl:!inline-flex" /></div>
        <nav data-testid="desktop-nav" className="hidden md:flex items-center gap-1 nav-frost rounded-full px-2 py-1.5 absolute left-1/2 -translate-x-1/2">
          <NavItem to="/ocean" end label="Ocean" Icon={Waves} testid="desktop-nav-ocean" />
          <WriteTag />
          <NavItem to="/bottles" label="My Bottles" Icon={BottleIcon} testid="desktop-nav-bottles" seal={<Seal n={bottles} testid="desktop-nav-bottles-seal" />} />
          <NavItem to="/conversations" label="Letters" Icon={Mail} testid="desktop-nav-letters" seal={<Seal n={letters} testid="desktop-nav-letters-seal" />} />
        </nav>
        <div className="flex items-center gap-1.5 md:gap-2">
          <span className="hidden xl:inline"><Identity /></span>
          <BellLink />
          <GearLink />
        </div>
      </header>
      <MobileBottomNav letters={letters} bottles={bottles} />
    </>
  );
}

function MobileBottomNav({ letters, bottles }) {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "text"));
    const on = (e) => isField(e.target) && setTyping(true);
    const off = () => setTimeout(() => setTyping(isField(document.activeElement)), 50);
    document.addEventListener("focusin", on); document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);
  if (typing) return null;
  return (
    <nav data-testid="mobile-bottom-nav" className="reading-fade md:hidden fixed z-40 inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom,0px))] nav-frost rounded-full">
      <div className="grid grid-cols-4">
        <NavItem tab to="/ocean" end label="Ocean" Icon={Waves} testid="mobile-nav-ocean" />
        <NavItem tab to="/write" label="Write" Icon={Feather} testid="mobile-nav-write" />
        <NavItem tab to="/bottles" label="Bottles" Icon={BottleIcon} testid="mobile-nav-bottles" seal={<Seal n={bottles} testid="mobile-nav-bottles-seal" />} />
        <NavItem tab to="/conversations" label="Letters" Icon={Mail} testid="mobile-nav-letters" seal={<Seal n={letters} testid="mobile-nav-letters-seal" />} />
      </div>
    </nav>
  );
}
