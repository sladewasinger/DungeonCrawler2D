# `@dc2d/game-server`

Tier-4 authoritative 20 Hz Node + `ws` multiplayer game server built over `@dc2d/contracts`, `@dc2d/content`, and `@dc2d/engine`:

## Architecture & Directories
| Directory | Covers |
| --- | --- |
| [`src/net/`](./src/net/README.md) | WebSocket `/health` & game server, 20 Hz coalesced broadcasts, rate/origin limits, session/admin auth, AOI redaction |
| [`src/sim/`](./src/sim/README.md) | `WorldSim` loop, combat, inventory, proximity chat, training dummies |
| [`src/sim/city/`](./src/sim/city/README.md) | Havenhold NPCs, Pocket Interiors, Mysteries, Saloon, Minigames, and Cottage Housing |
| [`src/sim/admin/`](./src/sim/admin/README.md) | Authenticated server chat slash commands (`/god`, `/give`, `/tp`, `/biome`, `/poi`) |
| [`src/sim/exploration/`](./src/sim/exploration/README.md) | Shrines, waystones, brazier puzzles, and biome/POI discovery tracking |
| [`src/sim/wildlife/`](./src/sim/wildlife/README.md) | Living wildlife/POI ecology, scent trails, wolf packs, swept projectiles, and seeded loot |
| [`src/sim/progression/`](./src/sim/progression/README.md) | Crawler XP/Level (`1–20`), Milestone Perk Drafts, 4 Masteries, DCC Floor Collapse Clock & Keystones |
| [`src/sim/bosses/`](./src/sim/bosses/README.md) | `The Ironbound Warden` floor boss scaling, Phase 2 Skeleton summons, Seismic Slam, and HUD |
| [`src/sim/persistence/`](./src/sim/persistence/README.md) | `node:sqlite` WAL transactional persistence, schema migrations, and offline profile eviction |
| `src/sim/survival/`, `src/sim/webs/` | Node depletion, camp building, persistence DTOs, and dynamic cloth spider webs (see [`src/sim/README.md`](./src/sim/README.md)) |
| [`src/testing/`](./src/testing/README.md) | Headless deterministic `SimScenario` harness for multi-tick & persistence-reboot tests |

Production builds bundle to `dist/main.cjs` for Fly.io `dfw` deployment (see [`docs/FLY-DEPLOYMENT.md`](../../docs/FLY-DEPLOYMENT.md)).
