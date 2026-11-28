# Local-Only Headed Chrome QA & Visual Craft Audit (`tests/headed-qa`)

Excluded from CI/PR (`./e2e` and `.github/workflows/quality.yml` remain untouched).

- `walkHelper.ts`: Real WASD+Shift continuous route walking controller (`0` stuck windows), GPU FPS sampler (`medianFps >= 58`, `p5Fps >= 50`), HUD overlap detector, and 450ms PNG motion diff.
- `activityChecks.ts`: Town feature interaction helpers (day/night door knocks, readables, critters, secrets, 5+ live NPC dialogues with freeze + zoom lock + walk-away auto-close, world-anchored `[E]` prompt, pocket interior void clamp, `[M]` world map).
- `uxAndHudChecks.ts`: HUD layout checks (gold coin icon, `[T]` torch toggle, wheel non-zoom + button zoom, mobile `0.25x` reach), Journal `[J]`, Discovery Codex `[K]`, Pause-style tabbed Settings + Confirm Respawn + `"I'm a parent!"` censor unlock, and zero-scrollbar checks across all modals/screens.
- `havenhold-playthrough.spec.ts`: Plays the full live game in real Google Chrome (`1280×720` desktop + `390×844` mobile) across all 7 districts, 3 wilderness gates (`26+` tiles out & back), 3 Pocket Interiors, 3 Roof-Fade 1-room shops, locked door knocks day/night, NPC dialogue zoom lock, jobs/chores, map `[M]`, and Dawn/Noon/Dusk/Night captures (`V01`–`V12`).
- `visual-craft-audit.mjs` (`npm run qa:art-audit`): Hard quantitative anti-programmer-art gates on baked building sprites (flat-run % <= 18%, >= 20 colors), >= 60% baked vines/greenery, emissive window masks, no hard square tile seams, night luminance, and 450ms world motion.
