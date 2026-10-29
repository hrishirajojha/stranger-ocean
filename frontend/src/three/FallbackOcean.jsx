import { useStore } from "@/lib/store";
import { paramsAt } from "@/lib/environment";

export default function FallbackOcean() {
  const hour = useStore((s) => s.hour);
  const p = paramsAt(hour);
  const hex = (c) => `#${c.getHexString()}`;
  return (
    <div
      className="fallback-ocean" data-testid="fallback-ocean"
      style={{ background: `linear-gradient(180deg, ${hex(p.skyTop)} 0%, ${hex(p.skyHorizon)} 52%, ${hex(p.fog)} 55%, ${hex(p.water)} 70%, #030d17 100%)` }}
    >
      {p.stars > 0.3 && <div className="fallback-stars" />}
      <div className="fallback-wave w1" /><div className="fallback-wave w2" /><div className="fallback-wave w3" />
    </div>
  );
}
