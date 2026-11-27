# Havenhold Town Doors (`packages/game-server/src/sim/city/doors`)

- `townDoors.ts`: Resolves door availability for all `HAVENHOLD_LAYOUT` buildings (~22 enterable + locked homes/vaults), open/closed shop hours, knock responses, and key unlocks (`[REQ-P14-15]`, `[REQ-P14-16]`).
- `townDoors.test.ts`: Covers door roster, hours transitions, knock barks, and persistent key unlocks.
