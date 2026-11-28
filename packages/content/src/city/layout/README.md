# Havenhold Town Layout Source (`packages/content/src/city/layout`)

Hand-authored `128×128` Havenhold layout source, typed schema, geometry helpers, and deterministic tile rasterizer:

- `layoutTypes.ts`: Surface vocabulary (`TOWN_SURFACES`), layout JSON interfaces, and `TownRaster` grids.
- `layoutGeometry.ts`: Point-in-polygon, polyline distance, segment length, and turn-angle helpers.
- `layoutRaster.ts`: Deterministic rasterizer (`rasterizeTownLayout`) painting surfaces, elevation, stairs, buildings, streets, and inside mask.
- `havenholdLayout.ts` & `havenholdLayout.json`: Authored districts, plazas, streets, alleys, river/canals, buildings/doors, and `cityAnchor()` lookup.
