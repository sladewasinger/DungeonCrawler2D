# Admin Slash Commands & Maintenance (`packages/game-server/src/sim/admin`)

Authenticated server chat commands and operator maintenance helpers:

- `adminSlashCommands.ts`: Executes verified admin slash commands (`/god`, `/give`, `/fillbag`, `/clearbag`, `/tp`, `/biome`, `/poi`) against `WorldSim` player and exploration state.
- `accountRestrictions.ts`: Authoritative 5-minute temporary kick ban (`kickPlayer`, WS close `4008`) and permanent ban (`banPlayer`, WS close `4009`, `unbanPlayer`) persisted via `SqliteWorldStore` (`account_restrictions` table).
- `adminMaintenance.ts`: Token-gated HTTP maintenance status snapshot (`buildAdminStatusSnapshot`, always surfacing active kicked/banned accounts), strict payload parser (`parseAdminActionPayload`), and operator actions (`executeAdminMaintenanceAction`: world/floor resets, structure/depleted clearing, day clock control, player reset/spawn-teleport/kick/ban/unban).
