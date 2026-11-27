# Havenhold Town Dressing (`packages/engine/src/world/city/dressing`)

Deterministic, pure placement rules for Gate G3+ Havenhold modular kit props, foliage, street lamps, and ground wear decals:

- `goldenBlock.ts`: `GOLDEN_BLOCK_BOUNDS` (`x ∈ [-24, 46]`, `y ∈ [-28, 16]`), `isInGoldenBlock()`, `getGoldenBlockBuildings()`, `getBuildingAtTile()`.
- `townDressingTypes.ts`: `KitPlacement` and `GroundDecalSpec` contracts.
- `townDressingRules.ts` & `townDressingDistricts.ts`: Re-export curated golden/outer district placements from `@dc2d/content` (`curatedDressing.json`).
- `dressingSuppression.ts`: Suppresses procedural foliage under building north roof overhangs or custom suppression boxes.
- `townDressing.ts`: `generateChunkKitDressing()` and `generateChunkGroundDecals()` honoring door-stoop clearance, shoreline rules, `>= 1/6` walkable decal density, and `6×6` non-repeating decal variants.
