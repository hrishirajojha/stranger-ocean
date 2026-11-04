# Letters to a Stranger — PRD (current state)

## Product
An anonymous, cinematic web app where people write heartfelt letters, put them in glass bottles on an open sea, and open bottles from strangers. Every visitor gets an anonymous identity ("Stranger #1234").

## Experience
- **Ocean scene** (vanilla Three.js r147 via CDN, `frontend/src/home/`). The same component runs on Home (`/`), The Ocean (`/ocean`) and, dimmed, behind the other pages.
  - The camera is fixed at eye level (about 1 m) with a gentle swell sway and a small mouse look-around. There's no scrolling movement.
  - **Day/Dusk via the sun**: tapping the sun blends between Day and Dusk over 2.5 s (sky, water, light, fog, exposure). The PMREM environment is regenerated during the blend. The starting scene comes from Settings (Auto by local time, Day or Dusk), and a tap only lasts for that visit.
  - **Bottles** are scattered close on an even, seeded jittered grid (1.35 m spacing, up to 12 m away, only in view) and bob with the waves. The glass is non-transmissive, transparent physical glass (clear, green or amber).
  - **Pick-up animation**: the bottle flies up, uncorks, tilts, and the scroll slides out through the neck (squeezes, then wobbles free). The scroll floats to the centre of the screen and crossfades into the HTML letter card, which unrolls from the centre. Closing plays the same steps in reverse. The lifted bottle is hidden from the water reflection. With reduced motion, the card simply fades in.
  - **Reading mode**: a 40% dark, 4 px blur backdrop covers the scene. Everything else fades out and the nav dims. The card shows × close, the letter text, a handwritten sign-off, and Reply / Save / Let it drift back. On mobile it's a bottom sheet with a drag handle. Esc or tapping the backdrop closes it.
- **Home**: a single screen with the hero, Write a Letter / Explore the Ocean buttons, a handwritten "Some feelings are meant to travel." line, and the "How are you feeling?" mood pill.
- **The Ocean**: the same scene without the hero. It has an "All letters" category pill at the top (picking a category fills the bottles with that category; an empty category falls back to all letters) and the mood pill with "Surprise me". `?random=1` opens a random bottle. After you release a letter, a "Your words are out there now" message appears.
- **Fonts**: Newsreader (headlines and letter text), Figtree (UI), Nothing You Could Do (sign-offs and the Stranger badge).
- **Fallback** (no WebGL): a looping calm daytime sea video (`/video/day-sea.mp4`, about 1.6 MB).
- Favicons and `manifest.webmanifest` (theme and background #0a2a45).

## Navigation (app pages)
- A frosted strip with Ocean, Write, My Bottles and Letters (/conversations), all styled the same: Figtree 15px with an 18px line icon. The settings gear and bell sit at the far right.
- One shared hand-drawn wave underline glides between items (framer layoutId) and drifts gently in a loop.
- Each icon animates on hover and when you arrive on its page (ripple, quill, bobbing bottle, envelope flap).
- Wax-seal badges show letters_unread + pending_requests and bottles_unread.
- Below 768px the items move to a bottom tab bar.
- Reduced motion (OS setting or the in-app setting) turns off the glide, drift and icon animations.
- /ocean category pill: one line, centred 16px below the nav, "Letters about *anything*".

## Sound (frontend/src/lib/sound.js, Web Audio)
- Files in /public/audio: ocean.mp3 and sfx/*.mp3.
- The ambient loop plays at gain 0.25 with a 4s fade-in on the first gesture and dips to half while reading.
- Effects play at 0.5 (splash at 0.4): no duplicates, at most 3 at once, and glass-tink no more than once per 400 ms and never on mobile.
- The sound button bottom-right and the Settings > Sound tab (on, ambience, effects, volume) control it. Choices are saved in lts_prefs. Reduced motion starts muted.
- There's an optional notification chime (notify_sound).

## AI (Emergent LLM key, emergentintegrations)
- **Moderation**: Claude Sonnet 5.5 checks letters, replies and messages. It blocks harassment, threats, hate, sexual content, spam, scams and personal info. It also flags heavy, crisis and danger signals. If the AI is unavailable, a regex fallback runs instead.
- **Crisis handling**:
  - Crisis letters: the writer sees a warm message with helplines (findahelpline.com; Tele-MANAS 14416 for India) and chooses to send, edit or keep private.
  - Danger letters (methods, plans or immediate risk) are held private.
  - Readers of heavy letters see a content note first, plus a "Need support?" link.
  - Replies to heavy letters get stricter moderation.
- **Mood picker** (`POST /api/letters/mood`): Claude Haiku 5.5 with an 8 s timeout. If there's no match or Claude fails, it returns a random eligible letter with `match: false`, and the UI says "Here's one the tide brought instead."

## Backend (FastAPI + MongoDB)
- Anonymous identity: `POST /api/identity` with an `X-Device-Id` header, then `X-Stranger-Token`.
- Rate limits are stored in MongoDB (`rate_hits`, TTL index on `exp`):
  - New identities: 3 per hour per device and 100 per 10 minutes per IP. The IP is the last X-Forwarded-For hop.
  - Writing letters, replies, messages, reports and mood picks have their own limits.
- CORS_ORIGINS is set to the app's own domain.
- Letters, saves, replies → conversations, messages, notifications, blocks, reports, moderation queue (`X-Admin-Key`).

## Half-submerged lens scene (June 2026, see memory/COLOUR_PLAN.md)
- The scene loads only three.min.js; Water and Sky are not used. There are 3 passes: above water into aboveRT (HalfFloat, MSAA on High), underwater into underRT (lower resolution), then a composite with the living waterline, wash-ups, droplets, refraction wobble, caustics, the 30% highlight, ACES, exposure and sRGB, which all happen once, here. `?debug=1` exposes `window.__ocean.sample([[x,y]])` for pixel readback.
- Gerstner waves roll toward the viewer: a swell of 16 m, 0.6 m and 6 s, plus crossing medium waves and fine ripples. The CPU `wave()` matches the GPU `gerstner()` within 25 m. There's no drift. The camera rises, falls and tilts with the wave.
- Bottles: 35 on desktop and 18 on mobile, placed 0.8–6 m away inside the field of view on a 1.1 m jittered grid, plus 3 bottles right in front. Each is ~0.6 m long, half above the water, and rides in place.
- Bottles have their own lighting, injected with onBeforeCompile: fill, sunset rim, glass fresnel, shoulder highlight, and emissive paper and cork. It's on at Dusk and off at Day.
- Visual quality is Auto / High / Light in Settings (lts_prefs.quality). Auto estimates the level from the device on load, then adapts to the real frame rate across levels 0–4. Battery saver or reduced motion caps it at Light.
- Sound: the ambience breathes with the wave under the viewer, through a breath gain and a lowpass filter (different per scene).
- Nav: Home uses the same AppNav. The gear opens a menu with the Stranger number, Settings, Safety and About. The Made with Emergent badge is small and next to the logo.

## Stamps & postcard v2 (Nov 2026) — AWAITING USER APPROVAL
- `lib/stamps.js`: per-stamp palettes {frame, bg, fill, ink}; ILLUSTRATED (IN lotus, JP fuji, IT olive) + SEA; MAPS overrides KE/BR/IS/SG/TR; others hash into PALETTES.
- `components/Stamp.jsx`: white perforated paper, solid colour frame, "1 LETTER" denomination, bold country band, "LETTERS TO A STRANGER" microtext, filled art + hatching, grain; hover lift/tilt via CSS `--tilt`. Postmark: circle on right, wavy lines left, ink 72%. `PcFrame` = airmail stripes, double rule, corner flourishes.
- Postcard (`.pc-*` in index.css): max 760px, 6px radius, no notches, dashed divider, 15px typewriter text, actions 16px below. Mobile: 12px side margins.
- Screenshot tip: opening a bottle in headless only works with `emulate_media(reduced_motion="reduce")` + `?debug=1` + `window.__oceanApi.pickNear()`.
- Next after approval: 34 more illustrated stamps → collection (server-side per Stranger identity, local cache + offline queue, once per letter, demo/mock count, is_test & own letters don't, nav count, 3rd-stamp restore-key note, deleted with identity) → Map tab ("7 stamps · 4 countries") → sea creatures.


## Backlog
- Live arrivals (Oct 2026): GET /api/letters/ocean/new?since= returns at most 5 newest letters plus `now`. /letters/ocean now lists the 10 newest unread first, then a random sample of unread letters, then read ones; reads are tracked in `reads` and counted in letters.read_count. HomeOcean polls every 30 s (paused when the tab is hidden) and only starts once `me` exists, retrying at 1/2/4 s. Each bottle carries a letter (userData.letter). Tapping a bottle with no letter yet falls back to /letters/random. scene.arrive(letter) pins a new bottle, which drifts in with a glow and a "Just arrived" label while an old read bottle drifts away. With ?debug=1: window.__oceanApi.arrive / arrivalInfo().
- Data (Oct 2026): `backend/scripts/cleanup_test_data.py [--dry]` removes non-demo letters and linked data. `seed_mock` (startup, background, idempotent by content) inserts 40 MOCK_LETTERS with is_demo + mock:true, AI-moderated, and adds authors 1189…9061. Remove all mock letters in one go with `db.letters.deleteMany({mock:true})`.
- P0 (after the user approves Day/Dusk): Night mode from the colour plan (moon, stars, moon path, moonlight shafts, bioluminescence), added to the sun tap and Settings.
- P1: Next/previous letter inside the home letter card.
- P2: Bottle-release animation on the ocean after writing a letter.
- P2: Let the "Graphics quality" setting control the scene's resolution.
- Test-data hygiene (Oct 2026): `backend/maintenance.py` holds `purge_test_data`, which matches `\btest` (case-insensitive) or `is_test`, deletes everything linked, and is shared by the CLI script, the moderator endpoint and a one-time startup migration (`migrations` _id `purge_test_data_2026_10`). `is_test` comes from the X-Test-Run header or the frontend's lts_test=1 flag, and `eligible_filter` hides `is_test` letters from non-test users. Pytest runs on an isolated `_test` DB through conftest.py.

## Nov 2026 updates (this fork)
- Universal postcard everywhere; audio files that fail to load are skipped quietly (console.warn).
- Water: subtle THREE.Points sparkle layer (200/80, Settings "Water sparkle: Subtle/Off", prefs.waterSparkle) + per-facet GGX glitter path in the water shader (3 fine normal layers faded by fwidth, stochastic glint cells, Fresnel sky + 15% cloud reflection), trough darkening; sun = HDR core + halo (blooms). White fog patches removed (water fog -> sea-horizon colour, sharp foam only).
- Creatures (creatures.js): CC0 Grab3D photoreal dolphin, sea turtle (surfacing + underwater glide), jellyfish; Draco+WebP hi/lo GLBs in /public/models, lazy-loaded, vertex-shader animation, spray/ripples/contact shadow, wet gloss. Gull/whale/fish removed (no realistic free gull without Sketchfab token; user skipped token). Credits on About. Debug: __oceanApi.creature(kind,{at,x,z,...}), creatureFreeze(bool).
- Map: no popups; uncollected countries only hover-highlight; collected country/pin click -> gentle zoom toward it, scroll to album, glow, open detail. Zoom controls (+, −, globe reset), Ctrl/⌘+wheel zoom only (plain wheel scrolls page, one-time hint), touch: one finger scrolls page, two fingers pan/pinch (one-time hint), double-click/tap zoom, bounded 1–8×, 300 ms eased.
- Map nav badge = stamps since last Map visit; GET/POST /api/stamps/seen (users.stamps_seen_at).
- Page spacing: AppNav measures its height into --nav-h; .page-top = nav + 24px.
- Sun discovery: first-visit hint (4 s, halo pulses twice, note+arrow, 10 s, once), reminder pulse on visits 2–3 after 30 s if never tapped (lts_visits, lts_sun_tapped), hover label, time-of-day word after tap, sun hit area ~3× disc; About + Settings tips. Fixed a long-standing unclosed `.ho-arrive` CSS rule that had swallowed the sun-hint styles.

## Nov 2026 (fork 3)
- Map page E2E verified (iterations 14–15): wheel scrolls page, Ctrl/⌘+wheel zooms 1–8x with clamped pan, hover labels, Qatar reachable, click collected = zoom + scroll to album + detail. Mobile: zoom controls moved into a row under the map (they covered Japan's pin).
- 34 new illustrated stamps in `components/stampMotifs.jsx` (US GB FR DE ES PT NL SE GR TR EG MA NG KE ZA AE BD NP LK TH KR CN FJ BR AR CO PE CA MX AU IE NO PH ID) → 37 illustrated + SEA; others keep map-shape stamps. `/stamp-sheet` shows all proofs. Name overrides (South Korea, Netherlands).
- Stamp gift card: stamp detail → "Send as a postcard" draws a 1500×1000 airmail postcard PNG on canvas (`lib/stampCard.js`), Share (Web Share with file) or Download fallback.
- Letters now return `replied`; Reply button shows disabled "Replied" (reader + ocean card), updates right after sending.
- Universal postcard confirmed on Discover, My Bottles (Saved/My letters) and Conversations (desktop + mobile).
- Nov 3 2026 — Map/album mismatch fix: in PRODUCTION builds i18n-iso-countries numeric↔alpha-2 returned undefined, so no map country matched a stamp (also broke map-shape stamp art). Now a static table `lib/isoCodes.js`; `countryKey()` (alpha-2, upper, variant stripped) + `normalizeBook()`/`collectedIndex()` in stampBook feed map fill, pins, hover, header and album; backend `_stamp_book` normalises too; Map re-syncs when identity is ready. Stamps are still only collected from Ocean bottles (not /letter pages).
- Nov 4 2026 — Typography: ONLY 3 Google Fonts (index.html): La Belle Aurore (letter body/title/sign-off, Write live preview `write-preview`; chosen over Cedarville), Cormorant SC 400–600 (all UI text; replaced Federant on Nov 4; "LETTERS TO A" weight 500 + 0.14em uppercase; nav/buttons/headings in its small caps), Pinyon Script ("Stranger", notes ≥20px, category word). Helpers in components/Title.jsx (TitlePair, InkFilter #pc-ink). Print toggle / letter-text setting removed by user request. text-xs/text-sm bumped to 13/15px for Federant legibility.
