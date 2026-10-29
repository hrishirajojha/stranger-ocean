export default function FallbackOcean() {
  return (
    <div className="fallback-ocean" data-testid="fallback-ocean" style={{ background: "#071C31" }}>
      <video
        data-testid="fallback-ocean-video" src="/video/night-sea.mp4" autoPlay muted loop playsInline preload="auto" aria-hidden
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(7,28,49,0.15) 0%, rgba(7,28,49,0.35) 100%)" }} />
      <div className="ocean-vignette" aria-hidden /><div className="ocean-grain" aria-hidden />
    </div>
  );
}
