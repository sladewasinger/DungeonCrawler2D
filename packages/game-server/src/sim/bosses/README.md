# Server Floor Boss Coordinator

- [`floorBossAi.ts`](./floorBossAi.ts): Scales `The Ironbound Warden` HP per floor (`650 + 350*(floor-1)`), drives `<50% HP` Phase 2 enrage + `2` Skeleton Sentinel summons, fires AoE Seismic Slam shockwaves, and streams `BossHudSnapshot` to players within `28` tiles.
