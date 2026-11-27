# Havenhold Town Navigation (`packages/engine/src/world/city/navigation`)

- `townNavigation.ts`: A* town pathfinder respecting stairs, bridges, doorways, buildings, water tiles, and local NPC avoidance steering (`[REQ-P14-27]`).
- `townNavigation.test.ts`: Verifies cross-district walkable pathing across bridges/stairs and local NPC avoidance.
