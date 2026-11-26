# Havenhold City Worldgen (`packages/engine/src/world/city`)

Deterministic spatial layout, perimeter fortifications, buildings, and Pocket Interiors for Havenhold (`256×256`):

- `cityLayout.ts`: `SANCTUARY_CITY_HALF_SIZE = 128`, `CITY_DISTRICTS` (`8`), `CITY_GATES` (`4` cardinal gates), `CITY_HERO_DOORS` (`6` enterable shops), `CITY_CUTAWAY_COTTAGES` (`14`).
- `cityWallsAndGates.ts`: Continuous 2-tile battlemented `CityWall`, corner/interval `CityWallTower`s, and `CityGateTower` pairs.
- `cityBuildings.ts`: Hero shop facades, cutaway cottages, market stalls, Plaza fountains, Botanical Herb Garden, Garrison Archery targets, and `LorePedestal`s.
- `cityGenerator.ts`: `generateCityChunk()` implementing `CityCobble`, `CityPlazaStone`, `CityWoodPlank`, `CityGardenGrass`, and legacy spawn/dais invariants.
- `interiorLayouts.ts`: `INTERIOR_SPECS` and `generateInteriorChunk()` for all 6 Pocket Interior Zones (`interior:tavern`, `blacksmith`, `merchant`, `artisan`, `guild`, `player-cottage`).
