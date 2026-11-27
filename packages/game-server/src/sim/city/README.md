# Havenhold City Server Simulation (`packages/game-server/src/sim/city`)

Authoritative simulation, Pocket Interior bridging, and persistence for Havenhold City:

- `cityNpcSim.ts`: Ticks `30` named NPCs across daytime single-zone routes, dusk/night Saloon shifts, and local collision avoidance.
- `interiorZoneBridge.ts`: Door proximity validation and `ZoneManager` atomic transitions for all 6 Pocket Interiors.
- `mysteryTracker.ts`: `5` multi-step City Mysteries, `12` hidden Codex Secrets, and NPC Affinity (`0..100`) gifting.
- `minigameSim.ts`: Saloon Tavern Dice, Garrison Archery Challenge, and Sparring Bout wagering.
- `housingManager.ts`: Per-account buyable City Cottage deed (`150g`) and furniture placement/refunds.
- [`doors/README.md`](doors/README.md), [`jobs/README.md`](jobs/README.md), [`life/README.md`](life/README.md), [`vendors/README.md`](vendors/README.md): City door states/knocks, repeatable chores (`delivery`, `sweep`, `water-flowers`, `fish-crate`), 6 critter behaviors & sleep schedules, and 6 open-air street vendors.
- `cityCoordinator.ts`: Unified message dispatcher, Saloon Bar service (`tavernBuy`, `5g` `tavernRest`), town activity helpers, and persistence sync.
