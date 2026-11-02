import { PostmarkedStamp, PcFrame } from "@/components/Stamp";
import { countryName, ILLUSTRATED } from "@/lib/stamps";

const SAMPLES = [...Object.keys(ILLUSTRATED), "SEA", "IS", "SG"];
const DATES = ["2026-03-14", "2026-05-02", "2026-06-21", "2026-07-09", "2026-08-30", "2026-09-12", "2026-10-03", "2026-10-28"];

// Review sheet for stamp styles (not linked from the nav).
export default function StampSheet() {
  return (
    <main className="min-h-[100dvh] px-4 pt-32 pb-24 md:px-16 md:pt-36" data-testid="stamp-sheet">
      <div className="pc-paper proof-sheet max-w-5xl mx-auto">
        <PcFrame />
        <h1 className="pc-title" data-testid="stamp-sheet-title">Stamp proofs</h1>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-12 mt-8">
          {SAMPLES.map((c, i) => (
            <figure key={c} className="flex flex-col items-center gap-4" data-testid={`stamp-proof-${c}`}>
              <PostmarkedStamp code={c} date={DATES[i % DATES.length]} className="w-[104px] translate-x-5 sm:translate-x-6 sm:w-[140px]" />
              <figcaption className="text-center leading-tight">
                <span className="block font-head text-[17px] text-[#2f2a24]">{c === "SEA" ? "At Sea" : countryName(c)}</span>
                <span className="block font-head italic text-[14px] text-[#4a4036]">{c === "SEA" ? "Postmarked somewhere at sea" : `Postmarked from ${countryName(c)}`}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </main>
  );
}
