# Crawler Progression, Floor Clock & Stairwell Rules (`packages/engine/src/progression/`)

Pure platform-free Phase 10 simulation math:

- **`xpRules.ts`**: `xpForNextLevel(level)` (`Lv 1..20`), milestone 1-of-3 perk draft selection (`[2,4,6,8,10,12,15,18]`), `grantCrawlerXp`, `applyPerkChoice`, `grantMasteryXp` (`Lv 1..5`).
- **`floorClock.ts`**: `DEFAULT_FLOOR_DURATION_SEC = 1440`, `STORM_DURATION_SEC = 60`, `STORM_DPS = 8`, `FLOOR_1_COLLAPSE_DISABLED = true` / `isFloorCollapseDisabled`, `stepFloorClock`, `computeStormSafeRadius`, and `formatFloorClock` (Floor 1 collapse paused so players can leave Newbury freely; Floor 2+ countdown/storm intact).
