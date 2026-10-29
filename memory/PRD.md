# Letters to a Stranger — PRD

## Original problem statement
Immersive, cinematic, anonymous ocean of human stories: a photorealistic interactive 3D ocean with floating glass bottles carrying letters. Users can read, write and release letters, reply privately, chat, save letters, and use safety tools. The ocean follows the visitor's local time of day, and the app has optional ambient and interaction sound. (Full master prompt is in the conversation.)

## User choices
- No auth or login: each visitor gets an anonymous device identity ("Stranger #XXXX") backed by a private key token, which can be restored from Settings.
- AI moderation of letters and messages (Emergent LLM key, Jev classifier, with a regex fallback).
- Sounds are generated live in the browser (Web Audio).
- Redesign follows the user's reference image: split above/below-waterline ocean, underwater bottles, cream buttons, torn parchment and light frosted panels.
- Bottles follow the user's Pinterest reference: clear glass, a long neck, a cork, and a rolled scroll tied with twine. The white hover glow was removed.

## Architecture
- Frontend: React (CRA), Tailwind, shadcn, framer-motion, three, @react-three/fiber v9, @react-three/drei, zustand.
  - Two-camera split render: the above-water scene goes to the screen; the underwater scene renders into a render target and is composited below a wavy waterline by a shader.
  - Pointer events use the camera that matches the screen region (above or below the waterline).
  - Day/night is driven by five keyframed environments with smooth interpolation. Append `?hour=N` to force a time.
- Backend: FastAPI and MongoDB (uuid ids). Key files: `server.py`, `moderation.py`, `seed.py` (24 demo letters, `is_demo: true`) and `jev.py`.

## Implemented (2026-06)
- Landing, Ocean exploration (sidebar categories, Find Me a Letter, bottle hover label and click), letter reading (torn parchment; touched, reply, save, report and block; previous/next; swipe), Write (draft, Select category, release animation, 3D splash release).
- Conversations (requests with accept/decline, chat with 3s polling, report, block and leave), My Bottles (four tabs), Notifications (with sound), Settings (profile and private key, privacy, sound, environment, quality, reduced motion), Safety (blocked list), About, Moderation queue (`X-Admin-Key`).
- Rate limiting, moderation hold queue, auto-hide after 3 reports, WebGL fallback, adaptive quality (PerformanceMonitor and tiers).

## 2026-06 Realistic ocean rebuild
- The custom ocean shader combines eight Gerstner waves with three scales of ripple detail on a camera-centred polar grid. It has a 2% fresnel reflection of an analytic sky, sun glitter, turquoise light through thin crests, rare whitecaps and horizon haze.
- There are two scenes, Day (5:00 to 17:30) and Dusk, with a switcher on the home page. Settings offers auto, day or dusk.
- Bottles are life-size (0.3 m), placed 3 to 20 m away in an even, non-overlapping screen layout. There are 200 on desktop, 150 on lower-end desktops and 90 on mobile. Each bottle is two-thirds underwater, follows the waves with a slight smoothing lag, and comes in clear, green or amber glass. Paper shows handwriting and corks are textured.
- Film grain and a vignette sit over the scene. The WebGL fallback is a looping, muted night-sea video at /video/night-sea.mp4 (Mixkit).
- The ocean sound uses a real recording at /audio/ocean.mp3, looped with a crossfade. **The file has not been provided yet, so ambience stays silent.**

## Backlog
- P1: Real-time WebSocket delivery instead of polling; code-split the three.js bundle for a faster first load.
- P1: Polish the sun and moon discs in the morning and night scenes.
- P2: Recorded audio option, push notifications, multi-device identity sync, N+1 query optimisation.
