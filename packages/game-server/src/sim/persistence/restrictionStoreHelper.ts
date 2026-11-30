/** Pure SQLite persistence helpers for account kick/ban restrictions. */
import type { DatabaseSync } from "node:sqlite";

export interface AccountRestriction {
  readonly accountId: string;
  readonly name: string;
  readonly kind: "kick" | "ban";
  readonly expiresAtMs: number | null;
  readonly createdAtMs: number;
}

interface RestrictionRow {
  readonly account_id: string;
  readonly name: string;
  readonly kind: string;
  readonly expires_at_ms: number | null;
  readonly created_at_ms: number;
}

export function loadRestrictionsFromDb(db: DatabaseSync): AccountRestriction[] {
  const rows = db.prepare(
    "SELECT account_id, name, kind, expires_at_ms, created_at_ms FROM account_restrictions",
  ).all() as unknown as RestrictionRow[];
  return rows.map((r) => ({
    accountId: r.account_id,
    name: r.name,
    kind: r.kind === "ban" ? "ban" : "kick",
    expiresAtMs: typeof r.expires_at_ms === "number" ? r.expires_at_ms : null,
    createdAtMs: r.created_at_ms,
  }));
}

export function upsertRestrictionInDb(db: DatabaseSync, entry: AccountRestriction): void {
  db.prepare(
    "INSERT INTO account_restrictions (account_id, name, kind, expires_at_ms, created_at_ms) VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET name=excluded.name, kind=excluded.kind, expires_at_ms=excluded.expires_at_ms, created_at_ms=excluded.created_at_ms",
  ).run(entry.accountId, entry.name, entry.kind, entry.expiresAtMs, entry.createdAtMs);
}

export function deleteRestrictionFromDb(db: DatabaseSync, accountId: string): void {
  db.prepare("DELETE FROM account_restrictions WHERE account_id = ?").run(accountId);
}
