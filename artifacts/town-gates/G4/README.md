# Havenhold Town — Gate G4: Whole Town & Living Town Capture

All `105` Blender 5.3.0 building recipes, `48 px/tile` kit props & foliage, ground decals, `12` terrain surfaces, dynamic roof occlusion, night emissive glow/streetlights, `30` named NPCs, static `64×64` 3D bust portraits + mouth animation, ambient townsfolk, critters, readables, town soundscape, and direction-aware 3/4 stairs verified live in Playwright across Desktop (`1280×720`) & Mobile (`390×844`) at Noon & 22:00.

## Viewpoint Gallery (`artifacts/town-gates/G4/`)

| Viewpoint | Noon (Clean) | Night 22:00 (Clean) |
| --- | --- | --- |
| `V01` Lantern Market Plaza | [desktop-V01-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V01-noon-hud-off.png) | [desktop-V01-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V01-2200-hud-off.png) |
| `V02` Stall Street | [desktop-V02-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V02-noon-hud-off.png) | [desktop-V02-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V02-2200-hud-off.png) |
| `V03` Anvil Row | [desktop-V03-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V03-noon-hud-off.png) | [desktop-V03-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V03-2200-hud-off.png) |
| `V04` Canalside & Rusty Flagon | [desktop-V04-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V04-noon-hud-off.png) | [desktop-V04-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V04-2200-hud-off.png) |
| `V05` Civic Heights | [desktop-V05-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V05-noon-hud-off.png) | [desktop-V05-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V05-2200-hud-off.png) |
| `V06` Terraced Gardens | [desktop-V06-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V06-noon-hud-off.png) | [desktop-V06-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V06-2200-hud-off.png) |
| `V07` Hearthstone Row | [desktop-V07-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V07-noon-hud-off.png) | [desktop-V07-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V07-2200-hud-off.png) |
| `V08` The Sump | [desktop-V08-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V08-noon-hud-off.png) | [desktop-V08-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V08-2200-hud-off.png) |
| `V12` Garrison Yard & North Gate | [desktop-V12-noon-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V12-noon-hud-off.png) | [desktop-V12-2200-hud-off.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/desktop-V12-2200-hud-off.png) |
| Mobile HUD Check (`390×844`) | [mobile-V01-noon-hud-on.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G4/mobile-V01-noon-hud-on.png) | — |

## QA Playability Captures (`artifacts/qa/phase-14/`)

- Civic Stairs & Terraces (`REQ-P14-05`): [desktop-REQ-P14-05.png](file:///d:/repos/dungeoncrawler2D/artifacts/qa/phase-14/desktop-REQ-P14-05.png)
- `[M]` Overworld Map (`REQ-P14-28`): [desktop-REQ-P14-28.png](file:///d:/repos/dungeoncrawler2D/artifacts/qa/phase-14/desktop-REQ-P14-28.png)
- Night Canalside Emissives (`REQ-P14-36`): [desktop-REQ-P14-36.png](file:///d:/repos/dungeoncrawler2D/artifacts/qa/phase-14/desktop-REQ-P14-36.png)
- Sera Dialogue, Static 64×64 Bust & Non-Self-Gossip (`REQ-P14-32`): [desktop-REQ-P14-32.png](file:///d:/repos/dungeoncrawler2D/artifacts/qa/phase-14/desktop-REQ-P14-32.png)

## Whole-Town Checklist (Pass Criteria)

- [x] **105 / 105** buildings mount baked Blender sprites (zero greybox roofs left; stone plinths at base elevation)
- [x] **All 7 Districts** (`lantern-market`, `anvil-row`, `canalside`, `civic-heights`, `hearthstone-row`, `the-sump`, `garrison-gate`) dressed with deterministic props, foliage, boats, lamps, and `6×6` unique wear decals
- [x] **30 Named NPCs** on single-zone walkable routes (fixed Clara/Doran door-blinking bug + local avoidance)
- [x] **Dialogue & Portraits**: `64×64` static 3D rig busts + vowel/consonant mouth animation, zero self-gossip or duplicate text, non-weapon gift filtering, walk-away auto-close across dialogue/hubs/crafting, `[E]` prompt suppressed behind modals
- [x] **Navigation & Stairs**: Bidirectional exit and re-entry verified at all `3` town gates (`gateGarrison`, `gateMill`, `gateBridge`), plus direction-aware 3/4 stairs rendering
