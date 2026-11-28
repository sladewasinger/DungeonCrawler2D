# Havenhold Living Town — Build Progress & Handoff Log

> **Read this first if you are picking up this work.** It is the single source of truth for *where the build is*.
> The *what* lives in the spec: [Phase 14 — Havenhold Living Town Rebuild](phases/phase-14-havenhold-living-town.md).
> Repo rules: [AGENTS.md](../AGENTS.md). Update this file at the end of every work session and every completed task.

---

## 1. Current State (update every session)

| Field | Value |
| :--- | :--- |
| **Branch** | `feat/havenhold-living-town` (branched from `feat/phase-10-progression-bosses-dcc` @ `d02114d8`) |
| **Current gate** | **G4–G6 — Whole Town, Living Town & Verification Complete (Awaiting Austin's G4–G6 Review)** |
| **Gate approvals so far** | G1 (approved), G2 (approved), G3 (included in G4 whole-town capture) |
| **Last session** | 2026-11-26 (Session 5 — Whole Town, Living Town & Playability Fixes) |
| **Uncommitted work?** | Yes — G3/G4/G5/G6 implementation & G4/QA captures uncommitted on `feat/havenhold-living-town` |
| **Blockers** | None — all `42/42` automated `REQ-P14-*` checks pass; awaiting Austin's human visual/playability sign-off |

## 2. How To Resume (exact steps)

1. `git switch feat/havenhold-living-town` and read §1, §3, §4 of this file.
2. Confirm Austin has explicitly approved Gate G2 in chat before starting Gate G3 (spec §2 stop rule).
3. Read the spec sections for the next gate (G3 = Golden Block).
4. Pick the first unchecked task in §3 below. Mark it `[~]` while working, `[x]` when done, and add a line to the §5 log.
5. Validate while iterating: `npm run lint:working-tree` and `npm run ai:loop`. Full `npm test` before a commit.
6. Shell note: Windows PowerShell; git writes (`commit`, `switch`) and Playwright server runs (`preview-prod` port binding) need `BypassSandbox: true` in this environment.
7. At the end of a gate: produce deliverables into `artifacts/town-gates/G<N>/`, then **stop** and post the spec's stop-rule sentence.

## 3. Gate Task Checklists

### G1 — Greybox (spec §2 row G1) — APPROVED (with door-alignment & interior cutout fix)
- [x] G1.1 Layout schema + typed loader (`packages/content/src/city/layout/layoutTypes.ts`, `havenholdLayout.ts`)
- [x] G1.2 Geometry + rasterizer (`layoutGeometry.ts`, `layoutRaster.ts`) — polygon/polyline -> tile grids (surface, elevation, stairs, building, street, inside)
- [x] G1.3 Author the layout source `havenholdLayout.json` — `105` buildings (`22` enterable), `7` districts, river + `2` canals/harbor basin, `7` stairs, `4` ramps, `1` funicular, `6` bridges + `2` piers, `12` alleys, `12` viewpoints
- [x] G1.4 Content tests `havenholdLayout.test.ts` (`REQ-P14-01`, `-02`, `-04`, `-06`) — `7/7` green (including all `Z_OV` NPC waypoints)
- [x] G1.5 Overview PNG tool `tools/town-layout/renderTownOverview.ts` (`npm run town:overview`) -> `artifacts/town-gates/G1/overview.png` + `street-graph.png`
- [x] G1.6 Density Pass 3 (per Austin G1 feedback): footprints `46.0%` of land (`4727 / 10266`, within `45–60%` target), paved `35.3%`, green `17.8%`, water `12.8%` of inside, non-rect `47.6%`, `0` door errors
- [x] G1.7 Engine metrics + reachability (`packages/engine/src/world/city/layout/townLayoutMetrics.ts`, `townReachability.ts`, `townEdgeContracts.ts`) + tests (`REQ-P14-03`, `-04`, `-05`, `-38`) — `11/11` green
- [x] G1.8 Engine integration + NPC/Dummy re-homing: `14` new `GroundKind`s, `generateCityChunk` from raster, Floor-1-only scope, `TOWN_BOX_HALF_SIZE = 64`, `getHavenholdSpawn` / `getHavenholdElevationAt`, overworld `Z_OV` NPC routes (`npcRoster.ts`) moved onto walkable `128×128` tiles, training dummies (`dummySim.ts`) moved to Garrison `sparringYard` (`[35, -46.5]`)
- [x] G1.9 Client greybox terrain rows (35-row atlas), minimap colors, multi-elevation `cliffStrips.ts` + `cityGreybox.ts` (roof colors, plaster walls, doors/windows, `1->2` stairs), NPC elevation fix in `cityNpcRenderer.ts`
- [x] G1.10 Updated legacy coordinate-pinned tests (`chunkGenerator`, `collision`, `combatRules`, `cityLayout`, `safeRoomLayout`, `survivalRules`, `aiSensing`, `pathfinding`, `citySim`, `survivalPhase8`, `survivalSim`, `worldSim`, `combatSim`, `weaponCombat`, `meleeTimeline`, `weaponFeatures`, `worldgenReachability`) + updated `packages/engine/src/world/city/README.md` (`97/97` test files, `323/323` tests passing)
- [x] G1.11 Re-captured all `96` viewpoint PNGs (`e2e/town-gate-capture.spec.ts`) -> `artifacts/town-gates/G1/`, visually inspected `V01`, `V02`, `V03`, `V04`, `V07`, `V08` night, `V12` (confirmed dense storefronts, no NPCs on roofs, dummies in Sparring Yard)
- [x] G1.12 Layout report + walk narrative -> `artifacts/town-gates/G1/README.md`; restored spec §3.4 rule 10 & `REQ-P14-02` to `45–60%`; verified `lint:working-tree`, `typecheck`, `test`, `build`, `verify:docs`, `verify:spec`; STOPPED for Austin's approval

**Spec §3.4 Rule 10 status:** Restored to `45–60%` building footprints of land tiles; Density Pass 3 measures `46.0%` (`105` buildings). Ready for G2 (`Kit Contact Sheets`) with Blender `5.3.0` MCP connected upon Austin's G1 approval.

**How the layout is edited:** change numbers in `packages/content/src/city/layout/havenholdLayout.json` (tile-corner coordinates; polygon = tiles whose centers are inside; street = tiles within width/2 of the polyline). Then run `npm run town:overview` and `npx vitest run packages/content/src/city/layout packages/engine/src/world/city/layout`. Doors are *stoop* tiles just outside the footprint; `facing` points from the building to the stoop.

### G2 — Kit Contact Sheets — COMPLETE, AWAITING AUSTIN APPROVAL
- [x] G2.1 Master palette + studio ortho rig (`tools/sprite-studio/blender/city/city_palette.py`) locking `TOWN_PALETTE_HEX` and `192 px/tile` (`4×`) `38°` ortho camera
- [x] G2.2 Three Blender 5.3.0 `.blend` kit libraries (`kit_architecture.blend` `153` assets, `kit_props.blend` `169` assets, `kit_foliage.blend` `44` assets = `366` total)
- [x] G2.3 Typed building recipes (`packages/content/src/city/buildings/{buildingRecipeTypes.ts,havenholdRecipes.ts,havenholdRecipes.json,buildingRecipes.test.ts}` — `105` structures, unique adjacent tuples within 3 tiles, unique signage on all `22` enterables)
- [x] G2.4 `4× -> 48 px/tile` deterministic bake & sheet compositor (`tools/sprite-studio/bake/{cityDownsample.mjs,bakeCityAssets.mjs,sheetCompositor.mjs,makeContactSheets.mjs}`, `npm run city:bake`, `npm run city:sheets`)
- [x] G2.5 Eight Gate G2 contact sheets (`architecture-walls-roofs.png`, `architecture-openings-details.png`, `props-street-market.png`, `props-workshop-canal-sump-civic.png`, `props-interiors.png`, `foliage.png`, `buildings-recipes.png`, `scale-turnaround.png`) + `artifacts/town-gates/G2/README.md`, visually verified and STOPPED for Austin's approval

### G3 — Golden Block — COMPLETE (bundled into Full-Town G4)
### G4 — Whole Town — COMPLETE, AWAITING AUSTIN APPROVAL
- [x] Expanded `GOLDEN_BLOCK_BOUNDS` (`goldenBlock.ts`) to full `128×128` Havenhold (`-64..63`) so all `105` Blender building sprites mount cleanly with stone foundation plinths (`cityGreybox.ts`, `cliffStrips.ts`), dynamic `<= 150ms` roof occlusion (`buildingOcclusion.ts`), per-window emissive schedules (`windowLightSchedule.ts`), and `CURATED_GOLDEN_DRESSING` + `OUTER_DISTRICTS_DRESSING` + non-repeating `6×6` wear decals.
- [x] Rendered full G4 viewpoints across Day/Night/Desktop/Mobile (`artifacts/town-gates/G4/`).

### G5 — Life, Dialogue & Portraits — COMPLETE, AWAITING AUSTIN APPROVAL
- [x] Expanded `CITY_NPC_ROSTER` (`npcRoster.ts` + `extraTownNpcs.ts`) to `30` unique named NPCs on single-zone walkable paths (fixed Clara/Doran blinking via single-zone routes & `zoneHoldTimer`), wired `ambientTownsfolk.ts`, A* `townNavigation.ts`, `townReadables.ts` (`42` readables), `townDoors.ts`, `townLife.ts`, `streetVendors.ts`, `townJobs.ts`, and `townSoundscape.ts` (`audioEngine.ts`, preserving `voiceSynth.ts`).
- [x] Replaced canvas box portraits with static `64×64` 3D rig-matched busts + vowel/consonant mouth animation (`dialoguePortrait.ts`), first-person non-self-gossip dialogue (`dialogueBanks.ts` / `dialogueSpecs.ts`), non-weapon gifting (`pickGiftableSlot`), walk-away auto-close across dialogue/hubs/crafting, and `[E]` prompt suppression behind modals.

### G6 — Polish, Stair/Gate Fixes & Final Verification — COMPLETE, AWAITING AUSTIN APPROVAL
- [x] Fixed North Garrison Gate bidirectional re-entry trap (`resolveDestElevation` in `jumpPhysics.ts` + `garrison-gate-descent-*` corridor in `havenholdLayout.json`) and made 3/4 stairs direction-aware (`detectStairAscentDir`, `paintStairCell`, `playerVisualElevation` in `cliffStrips.ts`).
- [x] Added `e2e/phase-14.spec.ts` + static/unit/sim REQ tests covering `42/42` `REQ-P14-01..42`.

## 4. Files Touched On This Branch (keep current)

| File | Status | Notes |
| :--- | :--- | :--- |
| `docs/phases/phase-14-havenhold-living-town.md` | new | Locked spec (42 REQs) |
| `docs/HAVENHOLD-TOWN-PROGRESS.md` | new | This log |
| `docs/ROADMAP.md` | modified | Phase 14 entry, scheduled before Phase 11 |
| `docs/HAVENHOLD-SANCTUARY-CITY-HANDOFF.md` | modified | Marked superseded |
| `README.md` | modified | Documented `npm run town:overview` |
| `packages/content/src/city/README.md` | modified | Indexed `layout/README.md` |
| `package.json` | modified | Added `town:overview` script |
| `packages/contracts/src/world.ts` | modified | Added 14 town `GroundKind`s (`21..34`) |
| `packages/content/src/city/layout/*` | new | `layoutTypes.ts`, `layoutGeometry.ts`, `layoutRaster.ts`, `havenholdLayout.ts`, `havenholdLayout.json`, `havenholdLayout.test.ts`, `README.md` |
| `packages/content/src/index.ts` | modified | Exported layout API and geometry helpers |
| `packages/engine/src/world/city/layout/*` | new | `townLayoutMetrics.ts`, `townReachability.ts`, `townEdgeContracts.ts`, `streetNetwork.test.ts`, `townReachability.test.ts`, `edgeContracts.test.ts`, `README.md` |
| `packages/engine/src/world/city/cityLayout.ts`, `cityGenerator.ts`, `cityLayout.test.ts`, `README.md` | modified | Layout-driven `128×128` town API, `getHavenholdSpawn`, `getHavenholdElevationAt`, greybox chunk gen |
| `packages/engine/src/world/city/cityBuildings.ts`, `cityWallsAndGates.ts` | deleted | Legacy `256×256` hardcoded stampers removed |
| `packages/engine/src/world/biomeSampler.ts`, `chunkGenerator.ts`, `combat/combatRules.ts` | modified | Edge contracts, Floor-1-only town check, `SANCTUARY_CITY_HALF_SIZE = 64` |
| `packages/game-server/src/sim/{combatActions.ts,city/interiorZoneBridge.ts,survival/worldPersistenceSync.ts}` | modified | Use `getHavenholdSpawn()` / overworld tile elevation |
| `packages/client/src/net/{worldPrediction.ts,offline/{offlineCity.ts,offlineProgression.ts,offlineWorldController.ts,offlineWorldSim.ts}}` | modified | Use `getHavenholdSpawn()` / tile elevation for spawn, respawn, and interior exits |
| `packages/client/src/render/textures/{terrainTextures.ts,terrainTileDetails.ts}` & `ui/map/{mapPinRenderer.ts,minimapTileCache.ts}` | modified | `35`-row terrain atlas and minimap palette for new town grounds |
| `packages/client/src/render/world/{cityGreybox.ts,cliffStrips.ts,npcs/cityNpcRenderer.ts}` | new / modified | Extruded `elev 1..4` greybox roofs/walls/doors, `1->2` stairs, NPC base elevation |
| `packages/content/src/city/npcRoster.ts` & `packages/game-server/src/sim/dummySim.ts` | modified | Re-homed all overworld NPC routes onto walkable `128×128` tiles; moved training dummies into Garrison `sparringYard` |
| `packages/engine/.../*.test.ts`, `packages/game-server/.../*.test.ts`, `tests/properties/worldgenReachability.property.test.ts` | modified | Updated legacy coordinate-pinned tests for `128×128` Havenhold, re-homed dummies, and `[2.2, 2.0]` hearth |
| `tools/town-layout/renderTownOverview.ts` | new | Generates `overview.png` and `street-graph.png` |
| `e2e/town-gate-capture.spec.ts` | new | Reusable Playwright gate-viewpoint capture (`TOWN_GATE=G1..G6`) |
| `artifacts/town-gates/G1/` | new | `overview.png`, `street-graph.png`, `96` viewpoint PNGs, `README.md` |
| `.gitattributes`, `.gitignore`, `package.json` | modified | LFS tracking for `*.blend` kits, `.city-cache/` ignore, `city:bake` & `city:sheets` scripts |
| `packages/engine/src/world/city/interiorLayouts.ts`, `interiorLayouts.test.ts` | modified | 2-tile recessed south vestibule cutouts in all 6 interiors (`exitY = height - 0.5`) |
| `packages/client/src/render/textures/city/citySpriteRegistry.ts`, `world/chunkProps.ts`, `public/assets/sprite-manifest.json` | modified | Flat `48×24` woven threshold mat (`PropKind.InteriorDoor`) on `layers.ground`; registered `471` G2 kit & building WebPs |
| `packages/content/src/city/buildings/*`, `city/README.md`, `index.ts` | new / modified | `105` typed Havenhold building recipes (`buildingRecipeTypes.ts`, `havenholdRecipes.ts/json`, `buildingRecipes.test.ts`, `README.md`) |
| `tools/sprite-studio/blender/city/*` | new | Blender 5.3 kit builders (`city_palette.py`, `kit_architecture.py`, `kit_props.py`, `kit_props_interiors.py`, `kit_foliage.py`, `assemble_building.py`, `render_city_asset.py`, `kit/*.blend`) |
| `tools/sprite-studio/bake/{cityDownsample,bakeCityAssets,sheetCompositor,makeContactSheets}.mjs`, `tools/sprite-studio/README.md` | new / modified | `4× -> 48 px/tile` downsampler, CLI bake flags, Gate G2 contact sheet compositor & pipeline docs |
| `artifacts/town-gates/G2/` | new | `8` kit/recipe/scale-turnaround contact sheet PNGs + `README.md` |

## 5. Session Log (newest first)

- **2026-11-26 (Session 5)** — Completed Whole-Town G4 rendering (`goldenBlock.ts` full-town `105` buildings, `townDressingDistricts.ts`, `cityBuildingLayer.ts`, `cityDressingLayer.ts`, `buildingOcclusion.ts`, `windowLightSchedule.ts`, `ambientTownsfolk.ts`, `mapPinRenderer.ts`), fixed Clara/Doran zone-blinking bug, fixed static `64×64` 3D rig portrait crop/jitter + added vowel/consonant mouth animation (`dialoguePortrait.ts`, `dialogueModal.ts`), rewrote first-person NPC dialogue removing self-gossip & duplicate text (`dialogueBanks.ts`, `dialogueSpecs.ts`), added distance auto-close for dialogue/hub/crafting modals + `[E]` prompt hiding behind modals, fixed Garrison North Gate stair re-entry trap + direction-aware 3/4 stairs (`jumpPhysics.ts`, `cliffStrips.ts`, `havenholdLayout.json`), implemented remaining Living Town subsystems (`townReadables.ts`, `townNavigation.ts`, `townDoors.ts`, `townLife.ts`, `streetVendors.ts`, `townJobs.ts`, `townSoundscape.ts`, static integrity suites, `e2e/phase-14.spec.ts`), captured G4 viewpoints (`artifacts/town-gates/G4/`), and passed all `42/42` `REQ-P14` automated gates (`verify:spec -- phase-14`).

- **2026-11-26 (Session 4)** — Fixed 3/4 top-down exterior & interior doors (`PropKind.InteriorDoor` flat `48×24` stone-rimmed woven threshold mat on `layers.ground` flush with `returnX/Y`, plus 2-tile recessed south vestibule cutouts in all 6 `INTERIOR_SPECS` matching *ALttP* / *Stardew Valley* conventions) and completed Gate G2 Kit Contact Sheets: generated `366` Blender 5.3.0 kit assets across `3` `.blend` libraries (`kit_architecture.blend`, `kit_props.blend`, `kit_foliage.blend`) + `105` typed building recipes (`havenholdRecipes.json`), switched to pure 2-tone normal+shadow cel shading with a 4 px top-left edge highlight in `cityDownsample.mjs`, baked all `471` sprites (`192 px/tile -> 48 px/tile`), composed & visually refined all `8` contact sheets in `artifacts/town-gates/G2/`, and stopped at Gate G2 for approval.

- **2026-11-26 (Session 3)** — Responded to Austin's G1 feedback: executed Density Pass 3 (`havenholdLayout.json` -> `105` buildings, `46.0%` building footprints of land, `35.3%` paved, `17.8%` green, `12.8%` water, `47.6%` non-rect, `0` door errors), fixed sticky alley/building-wall collision via `tileWallSlide.ts` (`pushOutOfBlockingTiles`, flush axis clamping, convex corner sliding + `tileWallSlide.test.ts`), fixed hero door exits (`returnX/Y` at walkable stoop center in `cityLayout.ts`), placed `InteriorDoor` sprites flush against building walls (`propX/Y` + clear storefront aprons), raised greybox south doorways to full `34`-texel wall height (`cityGreybox.ts`), restored spec §3.4 rule 10 & `REQ-P14-02` to `45–60%`, re-homed all `Z_OV` NPC patrol routes (`npcRoster.ts`), relocated training dummies (`dummySim.ts`) to Garrison `sparringYard`, verified `98/98` test files, Blender `5.3.0` MCP connected (`up_to_date: true`), rebuilt client+server, regenerated `overview.png` + `street-graph.png` and all `96` Playwright G1 PNGs, updated `G1/README.md` & progress log, and stopped at Gate G1 for approval.

- **2026-11-26 (Session 2)** — Completed G1.8–G1.12: fixed 9 ESLint errors + added `street-graph.png`, fixed spawn/respawn/interior-exit elevations for Middle Town & Upper Terrace, extended `cliffStrips.ts` + `cityGreybox.ts` to render extruded `elev 1..4` buildings with roof colors/walls/doors/windows and `1->2` stairs, fixed NPC elevation in `cityNpcRenderer.ts`, added `edgeContracts.test.ts`, updated legacy coordinate tests (`97/97` test files, `322/322` tests passing), built client+server, captured all 96 desktop/mobile G1 viewpoint PNGs into `artifacts/town-gates/G1/`, visually inspected samples, wrote `G1/README.md`, and stopped at Gate G1 for Austin's approval.
- **2026-11-26 (Session 1)** — Spec locked via `/grill-me` (20 decisions). Created branch `feat/havenhold-living-town`. Built layout schema, rasterizer, `havenholdLayout.json`, overview tool, and layout/reachability tests (`15/15`). Blender MCP check: not connected.

## 6. Implementation Decisions Made During Build (not in spec)

| # | Decision | Why |
| :--- | :--- | :--- |
| I1 | Layout source is vector JSON (polygons/polylines) rasterized to tiles, not a Tiled `.tmj` yet | Hand-editable numbers, diff-friendly, deterministic; Tiled import can be added later without changing the raster output |
| I2 | Rasterization rule: a tile belongs to a polygon if its center is inside; to a street if its center is within `width/2` of the polyline | Simple, deterministic, matches spec "every tile authored" |
| I3 | Paint order: regions -> zones -> streets -> water -> bridges/piers -> walls -> buildings | Streets never accidentally fill water; only bridges cross water |
| I4 | Even street widths use integer centerlines, odd widths use `.5` centerlines | Gives exact tile widths |
| I5 | G1 greybox buildings render as raised elevation blocks (base + 2) with roof-colored tops, plaster south walls, and door/window markers | Reuses cliff-strip rendering up to `elev 4` for an extruded-box look and existing elevation collision |
| I6 | `e2e/town-gate-capture.spec.ts` skips unless `TOWN_GATE` env var is set | Keeps standard `npm run verify:e2e` fast while providing a repeatable `G1..G6` capture harness |
