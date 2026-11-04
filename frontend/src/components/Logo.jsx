import { Link } from "react-router-dom";

export const WaveMark = ({ className = "w-7 h-7" }) => (
  <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden>
    <circle cx="16" cy="16" r="14.5" opacity="0.45" />
    <path d="M5 18c2.2-2.4 4.4-2.4 6.6 0s4.4 2.4 6.6 0 4.4-2.4 6.6 0" />
    <path d="M7 22.5c1.8-1.8 3.6-1.8 5.4 0s3.6 1.8 5.4 0 3.6-1.8 5.4 0" opacity="0.6" />
    <path d="M14 13.5l2-6 2 6" opacity="0.8" />
  </svg>
);

export const Logo = ({ compact = false }) => (
  <Link to="/" data-testid="logo-home-link" className="flex items-center gap-2.5 text-[#F8F5EF] group">
    <WaveMark className="w-7 h-7 text-[#D99A78] transition-transform duration-700 group-hover:rotate-12" />
    <span className={`logo-pair ${compact ? "text-lg" : "text-xl"}`} data-testid="logo-text"><span className="tp-caps">Letters to a</span><span className="tp-script">Stranger</span></span>
  </Link>
);
