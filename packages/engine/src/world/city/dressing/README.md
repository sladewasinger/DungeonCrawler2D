# Havenhold Town Dressing (`packages/engine/src/world/city/dressing`)

Deterministic, pure placement rules for Gate G3+ Havenhold modular kit props, foliage, street lamps, and ground wear decals:

- `goldenBlock.ts`: `GOLDEN_BLOCK_BOUNDS` (`x ∈ [-24, 46]`, `y ∈ [-28, 16]`), `isInGoldenBlock()`, `getGoldenBlockBuildings()`, `getBuildingAtTile()`.
- `townDressingTypes.ts`: `KitPlacement` and `GroundDecalSpec` contracts.
- `townDressingRules.ts`: Curated market stalls, bunting, harbor boats, plaza seating, willow/cherry/linden trees, and night-only brass street lamps.
- `townDressing.ts`: `generateChunkKitDressing()` and `generateChunkGroundDecals()` honoring door-stoop clearance, shoreline rules, `>= 1/6` walkable decal density, and `6×6` non-repeating decal variants.
