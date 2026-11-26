# Phase 10 — Crawler Progression, Floor Bosses & DCC Collapse Countdown

> **Status**: ✅ Complete *(Verified — `9/9` Gate Checks, `16/16` REQs)*
> **Dependencies**: Phase 9 ✅, [Verification Gate](../VERIFICATION-GATE.md)
> **Shipped Modules**:
> `@dc2d/contracts` (`src/progression.ts`, `src/combat.ts`, `src/world.ts`),
> `@dc2d/content` (`src/progression/perks.ts`, `src/progression/masteries.ts`, `src/progression/bossSpecs.ts`, `src/items/tierMaterials.ts`, `src/props/propSpecsCity.ts`),
> `@dc2d/engine` (`src/progression/xpRules.ts`, `src/progression/floorClock.ts`, `src/world/pois/stairwellLayout.ts`, `src/world/movementSolver.ts`, `src/inventory/gearStats.ts`, `src/survival/worldDeltas.ts`, `src/net/progressionSchemas.ts`, `src/net/worldDeltaSchemas.ts`, `src/net/protocol.ts`),
> `@dc2d/game-server` (`src/sim/progression/xpTracker.ts`, `src/sim/progression/floorTimerSim.ts`, `src/sim/progression/floorCoordinator.ts`, `src/sim/bosses/floorBossAi.ts`, `src/sim/admin/adminSlashCommands.ts`, `src/sim/worldSim.ts`),
> `@dc2d/client` (`src/ui/progression/`, `src/ui/hud/boss/bossHealthBar.ts`, `src/ui/hud/collapseTimerHud.ts`, `src/ui/hud/characterPanel.ts`, `src/render/world/effects/collapseStormLayer.ts`, `src/render/textures/pois/stairwellTextures.ts`, `src/render/combat/creatureDrawers.ts`, `src/net/offline/offlineProgression.ts`, `src/admin/adminConsole.ts`)

---

## 1. Shipped Scope Summary

- **Crawler Progression & Mastery Tracks**: Unified Crawler XP (`Lv 1..20`) with `20` selectable non-stackable perks in `PERK_CATALOG` offered as 1-of-3 Milestone Drafts at levels `2, 4, 6, 8, 10, 12, 15, 18` via `PerkDraftModal` (`[P]` / `[1][2][3]` / touch cards) and `4` passive mastery tracks (`combat`, `stealth`, `harvesting`, `exploration`, `Lv 1..5`) persisted across reloads and displayed in `CharacterPanel`.
- **DCC Floor Collapse Countdown**: Server-authoritative `FloorClock` (`DC2D_FLOOR_DURATION_SEC = 1440s` default) driving top HUD countdown (`active` -> amber `warning` `<= 300s` -> crimson `storm` `<= 60s` at `00:00` with `CollapseStormLayer` crimson vignette + shrinking safe ring around the Stairwell). Supports Softcore Floor-1 respawn preserving account perks/masteries/stash and Hardcore (`DC2D_HARDCORE=1` or `/floor hardcore on`) full progression & inventory reset, plus `/floor` & `admin.floor(...)` controls (`reset`, `time`, `storm`, `collapse`, `hardcore`, `unlock`, `boss`, `next`, `xp`).
- **Floor Boss & Sealed Stairwell**: Deterministic `floor-stairwell` arena at `r = 160..200` (`StairwellSealed` + `3x SealPedestal`), 2-phase **The Ironbound Warden** (`scaleWardenBossMaxHp`, Phase 2 `<50%` HP enrage + `2x` Skeleton summons + Seismic Slam + `BossHealthBar`), alternate `3x floor-seal-keystone` pedestal unsealing (`StairwellSealed -> StairwellOpen`), `[E]` Floor `N+1` descent, and full offline solo preview parity (`offlineProgression.ts`).

---

## 5. Requirement Traceability Table

| ID | Domain | Measurable Requirement & Pass Criteria | Verification Layer(s) | Automated Test Target |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-P10-01` | XP Curve | `xpForNextLevel` computes deterministic `1..20` curve; combat kills, POI discovery, and bounties grant XP and trigger level-up events cleanly. | `unit`, `sim` | `packages/engine/src/progression/xpRules.test.ts`, `packages/game-server/src/sim/progression/progressionSim.test.ts` |
| `REQ-P10-02` | Perk Catalog | `PERK_CATALOG` defines `>= 18` unique perks with non-empty descriptions and measurable stat/effect modifiers wired into `computePlayerGearStats` / combat math. | `unit`, `static` | `packages/content/src/progression/perks.test.ts`, `scripts/verify/content-integrity.mjs` |
| `REQ-P10-03` | Perk Draft UI | Milestone levels (`2,4,6,8,10,12,15,18`) enqueue `3` non-duplicate `pendingDraftChoices`; selecting `1` via Desktop or Mobile modal applies the perk and persists across reload. | `sim`, `e2e-desktop`, `e2e-mobile`, `visual` | `packages/game-server/src/sim/progression/progressionSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-04` | Masteries | 4 passive masteries (`combat`, `stealth`, `harvesting`, `exploration`, `Lv 1..5`) advance from gameplay actions and apply exact passive bonuses. | `unit`, `sim`, `e2e-desktop` | `packages/engine/src/progression/xpRules.test.ts`, `packages/game-server/src/sim/progression/progressionSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-05` | Floor Clock | `FloorClock` ticks down deterministically from `FLOOR_DURATION_SEC`, displays `FL N · MM:SS` in HUD, turns amber at `<= 300s` and crimson at `<= 60s`. | `unit`, `sim`, `e2e-desktop`, `e2e-mobile` | `packages/engine/src/progression/floorClock.test.ts`, `packages/game-server/src/sim/progression/progressionSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-06` | Collapse Storm | Reaching `00:00` enters `storm` (`60s`), shrinks safe radius toward `(stairwellX, stairwellY)`, and deals `8` storm DoT/s outside safe zones. | `sim`, `e2e-desktop`, `visual` | `packages/game-server/src/sim/progression/progressionSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-07` | Softcore Wipe | Collapse at `stormRemainingSec === 0` in default Softcore mode keeps `Sanctuary Stash`, `chosenPerks`, `masteries`, and `level`, while clearing unbanked bag/floor `gold` and respawning at Floor 1. | `sim`, `e2e-desktop` | `packages/game-server/src/sim/progression/progressionSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-08` | Hardcore Wipe | Collapse with `HARDCORE_MODE=1` wipes character level, perks, bag, gold, and floor structures cleanly back to Floor 1 starter state. | `sim` | `packages/game-server/src/sim/progression/progressionSim.test.ts` |
| `REQ-P10-09` | Stairwell POI | Deterministic `floor-stairwell` arena stamps at `r = 140..220` tiles on Floor 1 with `stairwellUnlocked: false` and blocks descent while sealed. | `unit`, `sim`, `static` | `packages/engine/src/world/pois/stairwellLayout.test.ts`, `packages/game-server/src/sim/bosses/floorBossSim.test.ts`, `scripts/verify/content-integrity.mjs` |
| `REQ-P10-10` | Boss Phase 1 | `warden-boss` spawns in the Stairwell arena, locks telegraph facing during cleave/slam windups, and renders the top-center `BossHealthBar` within `28` tiles. | `sim`, `e2e-desktop`, `visual` | `packages/game-server/src/sim/bosses/floorBossSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-11` | Boss Phase 2 | Dropping `warden-boss` below `50%` HP triggers Phase 2 enrage (`0.78×` cooldowns), summons `2` skeleton adds once, and updates boss HUD phase badge. | `sim`, `e2e-desktop` | `packages/game-server/src/sim/bosses/floorBossSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-12` | Stairwell Unlock | Defeating `warden-boss` (or activating `3` `SealPedestal`s) sets `stairwellUnlocked: true`, swaps `StairwellSealed -> StairwellOpen`, and spawns an `Epic+` Boss Relic Chest. | `sim`, `e2e-desktop`, `e2e-mobile` | `packages/game-server/src/sim/bosses/floorBossSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-13` | Floor Descent | Interacting `[E]`/tap at an unlocked Stairwell advances `floorNumber + 1`, preserves carried gear/Gold/perks, and resets the floor countdown cleanly. | `sim`, `e2e-desktop`, `e2e-mobile` | `packages/game-server/src/sim/bosses/floorBossSim.test.ts`, `e2e/phase-10.spec.ts` |
| `REQ-P10-14` | Boss Integrity | `warden-boss` sprites/animations, `StairwellSealed`, `StairwellOpen`, `SealPedestal`, and `floor-seal-keystone` pass static asset & bounds checks. | `static`, `unit` | `scripts/verify/content-integrity.mjs`, `packages/client/src/render/textures/pois/stairwellTextures.test.ts` |
| `REQ-P10-15` | Admin Floor Cmds | `/floor set-timer <sec>` and `/floor trigger-collapse` work strictly for `session.isAdmin` and are rejected for non-admins. | `sim` | `packages/game-server/src/sim/progression/progressionSim.test.ts` |
| `REQ-P10-16` | Offline Parity | Solo offline preview runs Floor Clock, XP/Perk Drafts, Boss fight, and Stairwell descent identically without server crashes. | `e2e-desktop` | `e2e/phase-10.spec.ts` |

---

## 6. Phase Exit Gate

Phase 10 may be marked `✅ Complete` only when `npm run verify:phase -- phase-10` exits `0` per [VERIFICATION-GATE.md](../VERIFICATION-GATE.md) with all `16` requirements (`REQ-P10-01`..`REQ-P10-16`) passing.
