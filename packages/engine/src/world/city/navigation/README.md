# Havenhold Town Navigation (`packages/engine/src/world/city/navigation`)

- `townNavigation.ts`: A* town pathfinder respecting stairs, bridges, doorways, buildings, water tiles, and local NPC avoidance steering (`[REQ-P14-27]`).
- `npcSeparation.ts`: Lateral crowd-steering, stuck pass-through failsafe, soft settling separation, and speaker-facing helpers preventing town NPC traffic jams.
- `townNavigation.test.ts`: Verifies cross-district walkable pathing across bridges/stairs, local NPC avoidance, and head-on traffic jam recovery.
