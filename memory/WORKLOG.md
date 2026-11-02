# Worklog (Nov 2026)
- DONE: Map click-to-album glow + detail; postcard universal; audio skip (tested by testing agent, all pass).
- DONE: Sparkles simplified (200/80 pts, sun band only, 1.5–3.5px, no rays, 0.6–1.2s fade), bloom threshold 7, sheen x0.5, Settings "Water sparkle: Subtle/Off" (prefs.waterSparkle, scene.setSparkle).
- DONE: White fog patches removed: culprit was the broad `path` term (cPath HDR ~9.6). Now narrow + streak-masked; cRefl broken by streak noise and faded near viewer; water fog blends to cHor*1.08 (not sky white); foam only sharp crests <60m.
- NEXT: Realistic creatures (gull, dolphin, turtle, jellyfish) from Sketchfab CC0/CC-BY via user's SKETCHFAB_API_TOKEN (backend env). Remove whale + fish school. GLTFLoader/DRACO/KTX2 from three r147 examples/js CDN. Credits on About page.
