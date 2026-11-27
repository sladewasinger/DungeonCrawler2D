# Havenhold Living Town & Critters (`packages/game-server/src/sim/city/life`)

- `townLife.ts`: Simulated interactions for all `6` town critter species (cat, dog, duck, pigeon, chicken, rat), `10s` petting cooldown, daily Warm Heart buff, 1-item feeding, and `day/dusk/night/sleep` NPC indoor schedules (`[REQ-P14-20]`, `[REQ-P14-24]`).
- `townLife.test.ts`: Tests critter cooldowns, feeding consumption, sprint scattering, and 30-NPC schedules.
