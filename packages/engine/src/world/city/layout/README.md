# Havenhold Layout Metrics & Reachability (`packages/engine/src/world/city/layout`)

Engine-side validation and edge contracts for the `128×128` Havenhold town layout:

- `townLayoutMetrics.ts`: Street-network rules (`measureStreetRules`: max straight run, 4-way crossings, alleys, plazas, loops).
- `townReachability.ts`: Elevation-aware BFS reachability (`floodReachable`, `unreachableTargets`).
- `townEdgeContracts.ts`: Gate-road continuation (and active town water if present) (`classifyTownEdgeTile`) outside the `128×128` town box.
