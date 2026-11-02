import { Stamp, Postmark, PcFrame } from "@/components/Stamp";
import { countryName } from "@/lib/stamps";

const SAMPLES = ["IN", "JP", "IT", "SEA", "KE", "BR", "IS", "SG"];

// Review sheet for stamp styles (not linked from the nav).
export default function StampSheet() {
  return (
    <main className="min-h-[100dvh] px-4 pt-32 pb-24 md:px-16 md:pt-36" data-testid="stamp-sheet">
      <div className="pc-paper proof-sheet max-w-5xl mx-auto">
        <PcFrame />
        <h1 className="pc-title" data-testid="stamp-sheet-title">Stamp proofs</h1>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-10 mt-6">
          {SAMPLES.map((c, i) => (
            <figure key={c} className="flex flex-col items-center gap-3" data-testid={`stamp-proof-${c}`}>
              <div className="w-[130px] sm:w-[150px]"><Stamp code={c} tilt={i % 2 ? 2 : -2} /></div>
              <figcaption className="text-center leading-tight">
                <span className="block font-head text-[17px] text-[#2f2a24]">{c === "SEA" ? "At Sea" : countryName(c)}</span>
                <span className="block font-head italic text-[14px] text-[#4a4036]">{c === "SEA" ? "Postmarked somewhere at sea" : `Postmarked from ${countryName(c)}`}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="relative w-[160px] mt-14 mx-auto" data-testid="stamp-proof-postmarked"><Stamp code="TR" tilt={2.5} /><Postmark date="2026-10-12" className="pc-postmark" /></div>
      </div>
    </main>
  );
}
