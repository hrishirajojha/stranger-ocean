import { useEffect, useMemo, useState } from "react";
import { http } from "@/lib/api";
import { countryList, countryName } from "@/lib/stamps";
import { Stamp } from "@/components/Stamp";

// Country for the letter's stamp: detected once (country only), changeable, or hidden as "Somewhere at sea".
export function StampPicker({ value, onChange }) {
  const [editing, setEditing] = useState(false);
  const list = useMemo(countryList, []);
  useEffect(() => {
    if (value) return;
    http.get("/geo/country").then(({ data }) => onChange(data.code || "SEA")).catch(() => onChange("SEA"));
  }, [value, onChange]);
  const code = value || "SEA";
  return (
    <div className="flex items-center gap-3" data-testid="write-stamp-picker">
      <span className="w-9 shrink-0"><Stamp code={code} /></span>
      {editing ? (
        <select autoFocus value={code} onChange={(e) => { onChange(e.target.value); setEditing(false); }} onBlur={() => setEditing(false)}
          data-testid="write-stamp-select" className="rounded-xl bg-[#0b2238] border border-white/15 h-10 px-3 text-sm text-[#F8F5EF] max-w-[16rem]">
          <option value="SEA">Somewhere at sea (hide my country)</option>
          {list.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      ) : (
        <p className="text-sm text-[#F8F5EF]/85">
          Your stamp: <span data-testid="write-stamp-country">{countryName(code)}</span>
          <span className="mx-1.5 opacity-50">·</span>
          <button type="button" onClick={() => setEditing(true)} data-testid="write-stamp-change" className="underline underline-offset-2 decoration-white/40 hover:text-white">change</button>
        </p>
      )}
    </div>
  );
}
