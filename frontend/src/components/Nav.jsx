import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutGroup, motion } from "framer-motion";
import { Bell, Info, Settings, Shield, SlidersHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useStore } from "@/lib/store";
import { Logo, WaveMark } from "./Logo";
import { useStamps, newStampCount } from "@/lib/stampBook";

const Seal = ({ n, testid }) => {
  const [last, setLast] = useState(n);
  useEffect(() => { if (n > 0) setLast(n); else { const id = setTimeout(() => setLast(0), 350); return () => clearTimeout(id); } }, [n]);
  if (!(n > 0) && !last) return null;
  return <span data-testid={testid} className={`wax-seal ${n > 0 ? "" : "wax-seal-out"}`}>{(n || last) > 9 ? "9+" : n || last}</span>;
};

export const MadeWithEmergent = ({ className = "" }) => (
  <a href="https://emergent.sh" target="_blank" rel="noopener noreferrer" data-testid="made-with-emergent-link"
    className={`nav-frost hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] tracking-wide text-[#F8F5EF]/55 hover:text-[#F8F5EF]/90 transition-colors ${className}`}>
    <span className="w-1 h-1 rounded-full bg-[#D99A78]/80" /> Made with Emergent
  </a>
);

const BellLink = () => {
  const unread = useStore((s) => s.counts.unread);
  return (
    <Link to="/notifications" data-testid="nav-notifications-link" aria-label="Notifications" className="relative w-10 h-10 flex items-center justify-center rounded-full text-[#F8F5EF]/80 hover:text-[#F8F5EF] transition-colors">
      <Bell className="w-[18px] h-[18px]" strokeWidth={1.5} />
      <Seal n={unread} testid="nav-notifications-badge" />
    </Link>
  );
};

const WAVE_D = "M0 5 C 4.5 2, 9 2.4, 13 4.8 S 21.5 8.2, 26 5.4 S 34 2.6, 38 5 C 42.5 7.4, 47 2.4, 51 4.8 S 59.5 8.2, 64 5.4 S 72 2.6, 76 5";
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function FlowWave({ id }) {
  const reducePref = useStore((s) => s.prefs.reducedMotion);
  return (
    <motion.span layoutId={id} className="nav-wave" data-testid="nav-active-wave" aria-hidden
      transition={{ duration: reducePref || reduceMotion() ? 0 : 0.5, ease: "easeInOut" }}>
      <svg viewBox="0 0 76 9" className="nav-wave-svg" fill="none">
        <path d={WAVE_D} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </motion.span>
  );
}

const svgProps = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const OceanIcon = () => (
  <svg {...svgProps} className="nav-svg ico-ocean">
    {[7, 12, 17].map((y) => <path key={y} d={`M2 ${y}c2-1.6 3.5-1.6 5 0s3 1.6 5 0 3.5-1.6 5 0 3 1.6 5 0`} />)}
  </svg>
);
const QuillIcon = () => (
  <svg {...svgProps} className="nav-svg ico-quill" overflow="visible">
    <g className="quill">
      <path d="M12.67 19a2 2 0 0 0 1.416-.588l6.154-6.172a6 6 0 0 0-8.49-8.49L5.586 9.914A2 2 0 0 0 5 11.328V18a1 1 0 0 0 1 1z" />
      <path d="M16 8 2 22" /><path d="M17.5 15H9" />
    </g>
    <path className="quill-stroke" d="M4 23.2c1.6-.8 3.2.6 5.2-.2" />
  </svg>
);
export const BottleIcon = () => (
  <svg {...svgProps} className="nav-svg ico-bottle">
    <g className="bottle">
      <path d="M10 2.5h4" /><path d="M10.6 2.5v3.4c0 .5-.3 1-.7 1.3C8.1 8.3 7 10 7 12v7a2.5 2.5 0 0 0 2.5 2.5h5A2.5 2.5 0 0 0 17 19v-7c0-2-1.1-3.7-2.9-4.8-.4-.3-.7-.8-.7-1.3V2.5" /><path d="M9.8 13.2h4.4v4.3H9.8z" />
    </g>
  </svg>
);
const MailIcon = () => (
  <svg {...svgProps} className="nav-svg ico-mail">
    <rect x="3" y="5.5" width="18" height="13" rx="2" /><path className="flap" d="m3.6 7 8.4 6 8.4-6" />
  </svg>
);

export const CompassIcon = () => (
  <svg {...svgProps} className="nav-svg ico-compass">
    <circle cx="12" cy="12" r="9" /><path d="M12 3.6v1.6M12 18.8v1.6M3.6 12h1.6M18.8 12h1.6" />
    <g className="needle"><path d="M14.8 9.2 13 13l-3.8 1.8L11 11z" /><circle cx="12" cy="12" r=".6" fill="currentColor" /></g>
  </svg>
);

const useNavCounts = () => {
  const c = useStore((s) => s.counts);
  const stamps = useStamps((s) => newStampCount(s.book, s.seenAt));
  return { letters: (c.letters_unread || 0) + (c.pending_requests || 0), bottles: c.bottles_unread || 0, stamps };
};

const ITEMS = [
  ["/ocean", "Ocean", "Ocean", OceanIcon, null],
  ["/write", "Write", "Write", QuillIcon, null],
  ["/bottles", "My Bottles", "Bottles", BottleIcon, "bottles"],
  ["/conversations", "Letters", "Letters", MailIcon, "letters"],
  ["/map", "Map", "Map", CompassIcon, "stamps"],
];

function NavItem({ to, label, Icon, seal, testid, tab, waveId }) {
  return (
    <NavLink to={to} end={to === "/ocean"} data-testid={testid} className={({ isActive }) => `nav-item ${tab ? "nav-item-tab" : ""} ${isActive ? "is-active" : ""}`}>
      {({ isActive }) => (
        <>
          <span className="nav-ico relative"><Icon />{seal}</span>
          <span>{label}</span>
          {isActive && <FlowWave id={waveId} />}
        </>
      )}
    </NavLink>
  );
}

function NavItems({ tab }) {
  const counts = useNavCounts();
  const pre = tab ? "mobile-nav" : "desktop-nav";
  return (
    <LayoutGroup id={pre}>
      {ITEMS.map(([to, label, short, Icon, key]) => {
        const id = (tab ? short : label).toLowerCase().replace(/\s+/g, "-");
        return (
          <NavItem key={to} to={to} tab={tab} label={tab ? short : label} Icon={Icon} testid={`${pre}-${id === "my-bottles" ? "bottles" : id}`} waveId={`${pre}-wave`}
            seal={key === "stamps" ? <Seal n={counts.stamps} testid={`${pre}-stamps-badge`} /> : key ? <Seal n={counts[key]} testid={`${pre}-${key}-seal`} /> : null} />
        );
      })}
    </LayoutGroup>
  );
}

const MENU = [["/settings", "Settings", SlidersHorizontal], ["/safety", "Safety", Shield], ["/about", "About", Info]];
function GearMenu() {
  const me = useStore((s) => s.me);
  const nav = useNavigate();
  const onSettings = useLocation().pathname.startsWith("/settings");
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger data-testid="nav-settings-link" aria-label="Settings and identity"
        className={`nav-frost w-10 h-10 rounded-full flex items-center justify-center transition-colors outline-none focus-visible:ring-1 focus-visible:ring-white/50 ${onSettings ? "text-[#F8F5EF] !border-[rgba(248,245,239,0.6)]" : "text-[#F8F5EF]/70 hover:text-[#F8F5EF]"}`}>
        <Settings className="w-[18px] h-[18px]" strokeWidth={1.5} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} data-testid="nav-gear-menu"
        className="nav-frost min-w-[200px] rounded-2xl border-white/15 text-[#F8F5EF] p-1.5 !bg-[rgba(10,30,50,0.55)]">
        {me && (
          <>
            <DropdownMenuLabel className="px-3 pt-2 pb-1.5">
              <span className="block text-[10px] uppercase tracking-[0.18em] text-[#F8F5EF]/50 font-normal">You are</span>
              <span data-testid="identity-badge" className="block font-hand text-xl font-normal leading-tight">{me.stranger_id}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-white/10" />
          </>
        )}
        {MENU.map(([to, label, Icon]) => (
          <DropdownMenuItem key={to} onSelect={() => nav(to)} data-testid={`nav-menu-${label.toLowerCase()}`}
            className="rounded-xl px-3 py-2 text-sm gap-2.5 cursor-pointer focus:bg-white/10 focus:text-[#F8F5EF]">
            <Icon className="w-4 h-4 opacity-70" strokeWidth={1.5} /> {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppNav() {
  const navRef = useRef(null);
  useEffect(() => {
    const el = navRef.current; if (!el) return;
    const set = () => document.documentElement.style.setProperty("--nav-h", `${Math.ceil(el.getBoundingClientRect().bottom)}px`);
    const ro = new ResizeObserver(set); ro.observe(el); set();
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <header ref={navRef} className="reading-fade fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-8 py-3 md:py-4 flex items-center justify-between gap-3">
        <div className="md:hidden"><Logo compact /></div>
        <Link to="/" data-testid="tablet-logo-link" aria-label="Home" className="hidden md:block lg:hidden"><WaveMark className="w-8 h-8 text-[#D99A78]" /></Link>
        <div className="hidden lg:flex items-center gap-3"><Logo /><MadeWithEmergent /></div>
        <nav data-testid="desktop-nav" className="hidden md:flex items-center gap-0.5 nav-frost nav-bar rounded-full px-1.5 py-0.5 absolute left-1/2 -translate-x-1/2">
          <NavItems />
        </nav>
        <div className="flex items-center gap-1.5 md:gap-2">
          <BellLink />
          <GearMenu />
        </div>
      </header>
      <MobileBottomNav />
    </>
  );
}

function MobileBottomNav() {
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
    <nav data-testid="mobile-bottom-nav" className="reading-fade md:hidden fixed z-40 inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom,0px))] nav-frost nav-bar rounded-full">
      <div className="grid grid-cols-5"><NavItems tab /></div>
    </nav>
  );
}
