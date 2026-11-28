# Crawler Progression, Masteries & Floor Boss Specs (`packages/content/src/progression/`)

Declarative Phase 10 definitions depending only on `@dc2d/contracts`:

- **`perks.ts`**: `PERK_CATALOG` (`20` unique non-stackable DCC perks across Combat, Stealth, Survival, and Scavenger tracks), `getPerkDef`, and `aggregatePerkModifiers`.
- **`masteries.ts`**: `MASTERY_DEFS` (`combat`, `stealth`, `harvesting`, `exploration`, `Lv 1..5`) and `computeMasteryBonuses`.
- **`bossSpecs.ts`**: `IRONBOUND_WARDEN_SPEC` (Phase 1 cleave + seismic slam, Phase 2 `<50%` HP enrage, `28`-tile HUD range) and `scaleWardenBossMaxHp`.
