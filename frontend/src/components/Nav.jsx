import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell, Compass, Feather, Inbox, Menu, MessageCircle, Settings, Shuffle, Waves, Info, Shield } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useStore } from "@/lib/store";
import { Logo, WaveMark } from "./Logo";

const Badge = ({ n, testid }) => (n > 0 ? (
  <span data-testid={testid} className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#D99A78] text-[#071C31] text-[10px] font-semibold flex items-center justify-center">{n > 9 ? "9+" : n}</span>
) : null);

export const MadeWithEmergent = ({ className = "" }) => (
  <a href="https://emergent.sh" target="_blank" rel="noopener noreferrer" data-testid="made-with-emergent-link"
    className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] tracking-wide text-[#F8F5EF]/85 bg-[#071C31]/40 border border-white/15 backdrop-blur-md hover:bg-white/10 hover:text-white transition-colors ${className}`}>
    <span className="w-1.5 h-1.5 rounded-full bg-[#D99A78]" /> Made with Emergent
  </a>
);

const Identity = () => {
  const me = useStore((s) => s.me);
  return me ? (
    <Link to="/settings" data-testid="identity-badge" className="text-xs text-[#F8F5EF] hover:text-white transition-colors font-medium tracking-wide px-3 py-1.5 rounded-full bg-[#071C31]/45 backdrop-blur-md border border-white/15">{me.stranger_id}</Link>
  ) : null;
};

const BellLink = () => {
  const unread = useStore((s) => s.counts.unread);
  return (
    <Link to="/notifications" data-testid="nav-notifications-link" aria-label="Notifications" className="relative p-2 rounded-full hover:bg-white/10 transition-colors">
      <Bell className="w-[18px] h-[18px]" strokeWidth={1.5} />
      <Badge n={unread} testid="nav-notifications-badge" />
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
    ["/bottles", "My Bottles", Inbox], ["/conversations", "Conversations", MessageCircle], ["/notifications", "Notifications", Bell],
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

export function AppNav() {
  const pending = useStore((s) => s.counts.pending_requests);
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 16);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const link = "px-3.5 py-2 rounded-full text-[13px] transition-colors hover:bg-white/10 whitespace-nowrap";
  const active = ({ isActive }) => `${link} ${isActive ? "bg-white/10 text-white" : "text-[#F8F5EF]/75"}`;
  return (
    <>
      <header className={`fixed top-0 inset-x-0 z-40 px-4 sm:px-6 lg:px-8 py-3 md:py-4 flex items-center justify-between gap-3 transition-colors duration-300 ${scrolled ? "glass-strong border-b border-white/10" : ""}`}>
        <div className="md:hidden"><Logo compact /></div>
        <Link to="/" data-testid="tablet-logo-link" aria-label="Home" className="hidden md:block lg:hidden"><WaveMark className="w-8 h-8 text-[#D99A78]" /></Link>
        <div className="hidden lg:flex items-center gap-4"><Logo /><MadeWithEmergent className="!hidden 2xl:!inline-flex" /></div>
        <nav className="hidden md:flex items-center gap-0.5 glass rounded-full p-1.5 absolute left-1/2 -translate-x-1/2">
          <NavLink to="/ocean" end data-testid="desktop-nav-explore" className={active}>Explore</NavLink>
          <button data-testid="desktop-nav-random" onClick={() => navigate("/ocean?random=" + Date.now())} className={`${link} text-[#F8F5EF]/75`}>Random Letter</button>
          <NavLink to="/write" data-testid="desktop-nav-write" className={active}>Write<span className="hidden lg:inline"> a Letter</span></NavLink>
          <NavLink to="/bottles" data-testid="desktop-nav-bottles" className={active}>My Bottles</NavLink>
          <NavLink to="/conversations" data-testid="desktop-nav-conversations" className={({ isActive }) => `${active({ isActive })} relative`}>
            Conversations<Badge n={pending} testid="desktop-nav-requests-badge" />
          </NavLink>
          <NavLink to="/settings" data-testid="desktop-nav-settings" aria-label="Settings" className={active}><Settings className="w-4 h-4" strokeWidth={1.5} /></NavLink>
        </nav>
        <div className="flex items-center gap-1 md:gap-3">
          <span className="hidden xl:inline"><Identity /></span>
          <BellLink />
          <MobileMenu testid="app-mobile-menu-button" />
        </div>
      </header>
      <MobileBottomNav />
    </>
  );
}

function MobileBottomNav() {
  const pending = useStore((s) => s.counts.pending_requests);
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && el.type === "text"));
    const on = (e) => isField(e.target) && setTyping(true);
    const off = () => setTimeout(() => setTyping(isField(document.activeElement)), 50);
    document.addEventListener("focusin", on); document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, []);
  if (typing) return null;
  const items = [["/ocean", "Ocean", Waves], ["/discover", "Discover", Compass], ["/write", "Write", Feather], ["/bottles", "My Bottles", Inbox], ["/conversations", "Chats", MessageCircle]];
  return (
    <nav data-testid="mobile-bottom-nav" className="md:hidden fixed bottom-0 inset-x-0 z-40 glass-strong border-t border-white/10 pb-safe">
      <div className="grid grid-cols-5">
        {items.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === "/ocean"} data-testid={`mobile-nav-${label.toLowerCase().replace(/\s+/g, "-")}`}
            className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[10.5px] tracking-wide transition-colors ${isActive ? "text-[#D99A78]" : "text-[#F8F5EF]/70"}`}>
            <span className="relative">
              {to === "/write" ? <span className="flex items-center justify-center w-9 h-9 -mt-1 rounded-full bg-[#D99A78] text-[#071C31]"><Icon className="w-4 h-4" strokeWidth={1.8} /></span> : <Icon className="w-5 h-5" strokeWidth={1.5} />}
              {to === "/conversations" && <Badge n={pending} testid="mobile-nav-requests-badge" />}
            </span>
            {to !== "/write" && label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
