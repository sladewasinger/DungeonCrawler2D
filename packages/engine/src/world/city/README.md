# Havenhold City Worldgen (`packages/engine/src/world/city`)

Deterministic spatial layout, edge contracts, reachability rules, and Pocket Interiors for the `128×128` Havenhold Living Town (Floor 1 only):

- `cityLayout.ts`: `TOWN_BOX_HALF_SIZE = 64`, `CITY_DISTRICTS` (`7` districts), `CITY_GATES` (`3` gates), `CITY_HERO_DOORS` (`6` enterable hero doors), `getHavenholdSpawn()`, `getHavenholdElevationAt()`, `isInHavenholdCity()`.
- `cityGenerator.ts`: `generateCityChunk()` rasterizing `havenholdLayout.json` onto `32×32` chunks, lifting greybox buildings/walls, filling wilderness outside the outline, and stamping town service props.
- `interiorLayouts.ts`: `INTERIOR_SPECS` and `generateInteriorChunk()` for all 6 Pocket Interior Zones (`interior:tavern`, `blacksmith`, `merchant`, `artisan`, `guild`, `player-cottage`).
- `layout/townLayoutMetrics.ts`, `layout/townReachability.ts`, `layout/townEdgeContracts.ts` — see [`layout/README.md`](layout/README.md).
- `dressing/goldenBlock.ts`, `dressing/townDressingRules.ts`, `dressing/townDressing.ts` — see [`dressing/README.md`](dressing/README.md).
- `navigation/townNavigation.ts` — see [`navigation/README.md`](navigation/README.md): Elevation-aware A* pathfinder and NPC local avoidance steering.
