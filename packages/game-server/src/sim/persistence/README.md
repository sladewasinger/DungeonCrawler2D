# SQLite WAL Persistence (`packages/game-server/src/sim/persistence`)

Durable transactional server persistence powered by Node's built-in `node:sqlite` (`DatabaseSync` in WAL mode):

- `sqliteSchema.ts`: DDL (`world_meta`, `depleted_props`, `structures`, `bed_bindings`, `chests`, `lit_braziers`, `players`, `account_restrictions`, `audit_events`, `ip_history`, `schema_migrations`) and WAL pragmas.
- `sqliteWorldStore.ts`, `restrictionStoreHelper.ts`, & `auditStoreHelper.ts`: `SqliteWorldStore` supporting transactional snapshots, immediate per-player disconnect upserts (`loadPlayerProfile`/`savePlayerProfile`) so offline profiles evict from memory, persistent account kick/ban restriction storage (`account_restrictions`), persistent audit events & unique IP history (`audit_events`, `ip_history`), `WORLD_SAVE_PATH=none` opt-out, and one-time legacy `world-save.json` auto-migration.
