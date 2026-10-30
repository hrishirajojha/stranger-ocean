# Colour plan (user-provided; display colours = on-screen targets after tone mapping)
Implemented via T(hex) in homeOceanScene.js = exact inverse of the composite's ACES + sRGB (exposure 1).

DAY: sky top #2f78b0 → mid #62a9d3 → horizon haze #cfe6ee · sun #fff6e2 · sea horizon #5d9cc0 → middle #2e74a4 → near #124f7c · glitter #ffffff · waterline highlight #e9f7fb @30% · underwater top #3aa6c6 → middle/fog #1a7aa3 → bottom #0a3a5c · shafts #a6e3f2 · glass #d9eef0, cork #b07a4a, paper #e9dcbf
DUSK: sky top #2b2f5c → mid #7b5e92 → afterglow #e7a59a → horizon #f6c9a8 · sun #ffd7ad · sea horizon #b08a96 → middle #5a5478 → near #20264a · sun path #ffc79a · highlight #f3d9d2 @30% · underwater top #4b5f86 → middle/fog #2c3a62 → bottom #0f1730 · shafts #d4adc3 · glass #e3d6dc, cork #9c6a45, paper #e6d2bf
NIGHT (step 2, only after the user approves Day/Dusk): sky top #040a18 → mid #0e1d3a → horizon #2b3d5e + stars · moon #f3f1e6 · sea horizon #34486b → middle #13254a → near #07122a · moon path #cfd9ea · highlight #c9d6ea @30% · underwater top #13304f → middle/fog #0a1d36 → bottom #02070f · moonlight shafts #6f86b5 · bioluminescent sparkles #6fd6ff · glass #d9eef0 (darker), cork #7a5638, paper #bfb3a2
FOG: above = horizon colour (Day #cfe6ee, Dusk #f6c9a8, Night #2b3d5e); underwater = middle/fog colour (#1a7aa3 / #2c3a62 / #0a1d36).
Night must also be added to the sun/moon tap cycle and to Settings > Time of day (currently filtered out).

## Do not change (user rules)
Nav, hero text, letter pick-up animation and reading mode, sun tap, moderation, mood picker, sound setup. Eye 0.35 m, horizon ~45%, waterline ~72%. Bottles: MeshPhysicalMaterial without transmission, rendered after the water. No black streaks on the sea, no dark triangles or milky grey underwater.
