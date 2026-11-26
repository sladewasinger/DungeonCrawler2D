# Havenhold City Server Simulation (`packages/game-server/src/sim/city`)

Authoritative simulation, Pocket Interior bridging, and persistence for Havenhold City:

- `cityNpcSim.ts`: Ticks `22` named NPCs across daytime cobblestone routes and dusk/night Saloon shifts.
- `interiorZoneBridge.ts`: Door proximity validation and `ZoneManager` atomic transitions for all 6 Pocket Interiors.
- `mysteryTracker.ts`: `5` multi-step City Mysteries, `12` hidden Codex Secrets, and NPC Affinity (`0..100`) gifting.
- `minigameSim.ts`: Saloon Tavern Dice, Garrison Archery Challenge, and Sparring Bout wagering.
- `housingManager.ts`: Per-account buyable City Cottage deed (`150g`) and furniture placement/refunds.
- `cityCoordinator.ts`: Unified message dispatcher, Saloon Bar service (`tavernBuy`, `5g` `tavernRest`), and persistence sync.
