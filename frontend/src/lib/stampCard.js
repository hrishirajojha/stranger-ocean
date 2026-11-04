import { countryName } from "@/lib/stamps";

const W = 1500, H = 1000, INK = "#2f2a24", SOFT = "#6f5f4c";
const fmt = (s) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

const svgImage = (svg) => new Promise((res, rej) => {
  const c = svg.cloneNode(true);
  c.setAttribute("width", "400"); c.setAttribute("height", "496");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(c)], { type: "image/svg+xml" }));
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); res(img); };
  img.onerror = (e) => { URL.revokeObjectURL(url); rej(e); };
  img.src = url;
});

function airmail(ctx) {
  const p = document.createElement("canvas"); p.width = p.height = 60;
  const g = p.getContext("2d");
  g.fillStyle = "#f3ecdd"; g.fillRect(0, 0, 60, 60);
  [["#b5473f", 0], ["#3f5f8f", 30]].forEach(([c, o]) => { g.fillStyle = c; g.beginPath(); g.moveTo(o, 0); g.lineTo(o + 15, 0); g.lineTo(o - 45, 60); g.lineTo(o - 60, 60); g.fill(); g.beginPath(); g.moveTo(o + 60, 0); g.lineTo(o + 75, 0); g.lineTo(o + 15, 60); g.lineTo(o, 60); g.fill(); });
  ctx.fillStyle = ctx.createPattern(p, "repeat"); ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#f3ecdd"; ctx.fillRect(22, 22, W - 44, H - 44);
}

function grain(ctx) {
  const n = ctx.getImageData(0, 0, W, H), d = n.data;
  for (let i = 0; i < d.length; i += 4) { const v = (Math.random() - 0.5) * 14; d[i] += v; d[i + 1] += v; d[i + 2] += v * 0.8; }
  ctx.putImageData(n, 0, 0);
}

function postmark(ctx, x, y, date) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.14); ctx.globalAlpha = 0.62; ctx.strokeStyle = "#4a4038"; ctx.fillStyle = "#4a4038";
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 88, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.stroke();
  ctx.font = "20px 'Cormorant SC'"; ctx.textAlign = "center";
  [..."AT SEA · AT SEA · AT SEA · "].forEach((ch, i, a) => { ctx.save(); ctx.rotate((i / a.length) * Math.PI * 2); ctx.fillText(ch, 0, -67); ctx.restore(); });
  ctx.font = "16px 'Cormorant SC'"; ctx.fillText(date.toUpperCase(), 0, 6);
  ctx.lineWidth = 3.5;
  for (let r = 0; r < 5; r++) { ctx.beginPath(); for (let t = 0; t <= 210; t += 6) ctx.lineTo(-245 + t * 0.7, -48 + r * 24 + Math.sin(t / 20 + r) * 6); ctx.stroke(); }
  ctx.restore();
}

// Draws a shareable postcard for one collected stamp and resolves to a PNG blob.
export async function makeStampCard({ svg, entry }) {
  await Promise.all(["84px 'Cormorant SC'", "44px 'Pinyon Script'", "20px 'Cormorant SC'", "40px 'La Belle Aurore'", "40px 'La Belle Aurore'", "22px 'Cormorant SC'"].map((f) => document.fonts.load(f)));
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  airmail(ctx);
  ctx.strokeStyle = "#b9ab92"; ctx.lineWidth = 2; ctx.strokeRect(46, 46, W - 92, H - 92); ctx.lineWidth = 1; ctx.strokeRect(54, 54, W - 108, H - 108);
  ctx.setLineDash([10, 9]); ctx.strokeStyle = "#a8987e"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(860, 120); ctx.lineTo(860, H - 120); ctx.stroke(); ctx.setLineDash([]);

  const sea = entry.country === "SEA", name = sea ? "the open sea" : countryName(entry.country);
  ctx.fillStyle = SOFT; ctx.font = "22px 'Cormorant SC'"; ctx.letterSpacing = "6px"; ctx.fillText("A STAMP FROM", 120, 210); ctx.letterSpacing = "0px";
  ctx.fillStyle = INK; let size = 84; ctx.font = `600 ${size}px 'Cormorant SC'`; const label = name.toUpperCase();
  while (ctx.measureText(label).width > 660 && size > 44) { size -= 4; ctx.font = `600 ${size}px 'Cormorant SC'`; }
  ctx.letterSpacing = "4px"; ctx.fillText(label, 116, 210 + size + 10); ctx.letterSpacing = "0px";
  const y0 = 330 + size;
  ctx.font = "44px 'Pinyon Script'"; ctx.fillStyle = "#4a4036";
  ctx.fillText(`Found in a bottle on ${fmt(entry.first_collected)}.`, 120, y0);
  ctx.fillText(entry.count > 1 ? `${entry.count} letters have washed up from here so far.` : "The first letter to wash up from here.", 120, y0 + 52);
  ctx.font = "56px 'Pinyon Script'"; ctx.fillStyle = "#3b3026"; ctx.fillText("Some feelings are meant to travel.", 120, y0 + 170);
  ctx.font = "20px 'Cormorant SC'"; ctx.fillStyle = SOFT; ctx.letterSpacing = "5px"; ctx.fillText("LETTERS TO A STRANGER", 120, H - 130); ctx.letterSpacing = "0px";
  ctx.font = "20px 'Cormorant SC'"; ctx.fillText(window.location.host, 120, H - 98);

  const img = await svgImage(svg);
  ctx.save(); ctx.translate(1215, 330); ctx.rotate(0.035); ctx.shadowColor = "rgba(60,40,20,0.25)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.drawImage(img, -150, -186, 300, 372); ctx.restore();
  postmark(ctx, 1090, 500, new Date(entry.first_collected).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }));

  ctx.strokeStyle = "#a8987e"; ctx.lineWidth = 2;
  [720, 790, 860].forEach((y) => { ctx.beginPath(); ctx.moveTo(940, y); ctx.lineTo(1380, y); ctx.stroke(); });
  ctx.font = "40px 'La Belle Aurore'"; ctx.fillStyle = "#3b3026"; ctx.fillText("To a friend,", 950, 708); ctx.fillText("with love from the sea", 962, 778);
  grain(ctx);
  return new Promise((res) => cv.toBlob(res, "image/png"));
}

export async function shareStampCard(blob, entry) {
  const file = new File([blob], `stamp-${entry.country.toLowerCase()}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "A stamp from Letters to a Stranger", text: `I found a stamp from ${entry.country === "SEA" ? "the open sea" : countryName(entry.country)} in a bottle.` }); return "shared"; }
    catch (e) { if (e.name === "AbortError") return "cancelled"; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return "downloaded";
}
