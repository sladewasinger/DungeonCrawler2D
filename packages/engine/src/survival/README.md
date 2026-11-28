# Survival, Gathering, Camp Building & Chunk Deltas (`@dc2d/engine`)

Shared pure mechanics and deterministic delta overlay for resource gathering, camp construction, light survival buffs, and chunk synchronization:

- **`harvestRules.ts`**: Derives `HARVEST_NODE_SPECS` from `@dc2d/content`'s `PROP_SPECS` across all `14` resource nodes (`OakTree`, `PineTree`, `BirchTree`, `MapleTree`, `DeadTree`, `Stump`, `Boulder`, `CopperVein`, `IronVein`, `CursedCrystal`, `Bush`, `Wildflower`, `GiantMushroom`, `BogReed`), tool-gated damage (`computeHarvestDamage` — veins/crystals require `"stone"` pickaxe, trees/stumps reward `"wood"` axe), and loot drop rolls (`rollHarvestDrops`).
- **`campBuilding.ts`**: Data-driven `STRUCTURE_SPECS` for `campfire`, `torch`, `wood-chest`, `workbench`, `bed`, and `palisade`, plus placement validation (`canPlaceStructure` enforcing distance, water, elevation, obstacle, POI footprint, sanctuary exclusion, foreign-bed wards, and max 64 structures/owner) and `ChunkProp` / `PointLightSpec` adapters.
- **`survivalBuffs.ts`**: `SURVIVAL_BUFF_TUNING` and pure `computeSurvivalRegen` computing non-punitive Well-Fed and Rested HP/stamina regeneration bonuses.
- **`worldDeltas.ts` & `worldDeltaPatch.ts`**: `WorldDeltaOverlay` storing depleted resource props (`cx`/`cy` indexed) and placed structures per chunk with revision counters (`chunkRevision`), plus AOI-scoped incremental chunk patches (`ChunkWorldDelta`, `WorldDeltaPatch`) integrated directly into `WorldChunkCache` so terrain, collision obstacles, and lighting update cleanly per chunk.
