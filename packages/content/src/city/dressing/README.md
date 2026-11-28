# Havenhold Curated Dressing Data (`packages/content/src/city/dressing`)

Data-driven curated props, foliage, street lamps, procedural suppression rules, and point overrides for Newbury:

- `dressingTypes.ts`: Typed schemas (`KitPlacement`, `GroundDecalSpec`, `CuratedDressingFile`, `TownPointOverridesFile`, `ProceduralSuppressConfig`).
- `curatedDressing.json`: Authored curated `golden` and `outer` district dressing entries plus `suppressProcedural` configuration.
- `pointOverrides.json`: Optional `[x, y]` coordinate overrides for readables, secrets, and overworld NPC waypoints.
- `curatedDressing.ts`: Exports `CURATED_DRESSING_DATA`, `CURATED_GOLDEN_DRESSING`, `OUTER_DISTRICTS_DRESSING`, `ALL_CURATED_DRESSING`, `TOWN_POINT_OVERRIDES`, and live editor override setters.
