// Cormorant SC small caps with the last word written in Pinyon Script ("STAMP Album"); single words stay caps.
export function TitlePair({ text, className = "" }) {
  const words = String(text).trim().split(/\s+/);
  const script = words.length > 1 ? words.pop() : null;
  return (
    <span className={`title-pair ${className}`}>
      <span className="tp-caps">{words.join(" ")}</span>
      {script && <span className="tp-script">{script}</span>}
    </span>
  );
}

export const NoteLabel = ({ children }) => <span className="note-label">{children}</span>;

// One SVG filter that roughens glyph edges slightly so handwriting reads as pen ink.
export const InkFilter = () => (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden focusable="false">
    <filter id="pc-ink" x="-2%" y="-10%" width="104%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="0.9" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </svg>
);
