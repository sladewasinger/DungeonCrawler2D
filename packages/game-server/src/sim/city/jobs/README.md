# Havenhold Small Jobs (`packages/game-server/src/sim/city/jobs`)

- `townJobs.ts`: `4` repeatable Havenhold chores (`delivery`, `sweep`, `water-flowers`, `fish-crate`) with daily caps, `5–20g` payouts, and snapshot persistence (`[REQ-P14-22]`).
- `townJobs.test.ts`: Tests payouts, daily caps, and restart hydration.
