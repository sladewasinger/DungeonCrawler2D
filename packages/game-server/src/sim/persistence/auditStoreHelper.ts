/** SQLite read/write helpers for persistent audit events and unique IP tracking. */
import type { DatabaseSync } from "node:sqlite";
import type {
  AdminAuditEvent, AdminIpAccountRef, AdminIpSummary, AuditEventCategory, AuditEventSeverity,
} from "@dc2d/contracts";

const MAX_AUDIT_ROWS = 10_000;
const MAX_ACCOUNTS_PER_IP = 32;

export interface AuditEventWrite {
  readonly tsMs: number;
  readonly category: AuditEventCategory;
  readonly event: string;
  readonly severity: AuditEventSeverity;
  readonly ip?: string | undefined;
  readonly accountId?: string | undefined;
  readonly playerName?: string | undefined;
  readonly detail: string;
}

export interface IpHitUpdate {
  readonly ip: string;
  readonly tsMs: number;
  readonly connectionDelta?: number | undefined;
  readonly rejectedDelta?: number | undefined;
  readonly botFlagDelta?: number | undefined;
  readonly accountId?: string | undefined;
  readonly playerName?: string | undefined;
}

export interface AuditQueryFilter {
  readonly category?: string | undefined;
  readonly severity?: string | undefined;
  readonly ip?: string | undefined;
  readonly q?: string | undefined;
  readonly limit?: number | undefined;
}

function parseAccountsJson(raw: unknown): AdminIpAccountRef[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AdminIpAccountRef[]) : [];
  } catch {
    return [];
  }
}

export function mergeIpAccountList(
  existing: readonly AdminIpAccountRef[],
  accountId: string | undefined,
  playerName: string | undefined,
): AdminIpAccountRef[] {
  if (!accountId) return [...existing];
  const name = playerName?.trim() || accountId;
  const filtered = existing.filter((a) => a.accountId !== accountId);
  return [{ accountId, name }, ...filtered].slice(0, MAX_ACCOUNTS_PER_IP);
}

export function insertAuditEventInDb(db: DatabaseSync, entry: AuditEventWrite): number {
  const res = db.prepare(
    "INSERT INTO audit_events (ts_ms, category, event, severity, ip, account_id, player_name, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    entry.tsMs, entry.category, entry.event, entry.severity,
    entry.ip ?? null, entry.accountId ?? null, entry.playerName ?? null, entry.detail,
  );
  return Number(res.lastInsertRowid);
}

export function pruneAuditEventsInDb(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) AS cnt FROM audit_events").get() as { cnt?: number } | undefined;
  const count = Number(row?.cnt ?? 0);
  if (count <= MAX_AUDIT_ROWS) return;
  const excess = count - MAX_AUDIT_ROWS;
  db.prepare("DELETE FROM audit_events WHERE id IN (SELECT id FROM audit_events ORDER BY id ASC LIMIT ?)").run(excess);
}

interface IpExistingRow {
  readonly last_account_id?: string | null;
  readonly last_player_name?: string | null;
  readonly accounts_json?: string;
}

const resolveOrNull = (primary: string | undefined, fallback: string | null | undefined): string | null =>
  primary ?? fallback ?? null;

function resolveUpsertFields(hit: IpHitUpdate, row: IpExistingRow | undefined) {
  const accounts = mergeIpAccountList(parseAccountsJson(row?.accounts_json), hit.accountId, hit.playerName);
  return {
    connDelta: hit.connectionDelta ?? 0,
    rejDelta: hit.rejectedDelta ?? 0,
    botDelta: hit.botFlagDelta ?? 0,
    lastAcct: resolveOrNull(hit.accountId, row?.last_account_id),
    lastName: resolveOrNull(hit.playerName, row?.last_player_name),
    accountsJson: JSON.stringify(accounts),
  };
}

export function upsertIpHistoryInDb(db: DatabaseSync, hit: IpHitUpdate): void {
  const row = db.prepare("SELECT last_account_id, last_player_name, accounts_json FROM ip_history WHERE ip = ?").get(hit.ip) as IpExistingRow | undefined;
  const fields = resolveUpsertFields(hit, row);
  db.prepare(
    `INSERT INTO ip_history (ip, first_seen_ms, last_seen_ms, total_connections, rejected_count, bot_flags, last_account_id, last_player_name, accounts_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(ip) DO UPDATE SET
       last_seen_ms = MAX(ip_history.last_seen_ms, excluded.last_seen_ms),
       total_connections = ip_history.total_connections + excluded.total_connections,
       rejected_count = ip_history.rejected_count + excluded.rejected_count,
       bot_flags = ip_history.bot_flags + excluded.bot_flags,
       last_account_id = COALESCE(excluded.last_account_id, ip_history.last_account_id),
       last_player_name = COALESCE(excluded.last_player_name, ip_history.last_player_name),
       accounts_json = excluded.accounts_json`,
  ).run(hit.ip, hit.tsMs, hit.tsMs, fields.connDelta, fields.rejDelta, fields.botDelta, fields.lastAcct, fields.lastName, fields.accountsJson);
}

function buildWhereClause(filter: AuditQueryFilter): { readonly sql: string; readonly params: (string | number)[] } {
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (filter.category && filter.category !== "all") { clauses.push("category = ?"); params.push(filter.category); }
  if (filter.severity && filter.severity !== "all") { clauses.push("severity = ?"); params.push(filter.severity); }
  if (filter.ip) { clauses.push("ip = ?"); params.push(filter.ip); }
  if (filter.q) {
    const like = `%${filter.q.toLowerCase()}%`;
    clauses.push("(LOWER(event) LIKE ? OR LOWER(detail) LIKE ? OR LOWER(COALESCE(ip,'')) LIKE ? OR LOWER(COALESCE(player_name,'')) LIKE ? OR LOWER(COALESCE(account_id,'')) LIKE ?)");
    params.push(like, like, like, like, like);
  }
  return { sql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "", params };
}

function mapAuditRow(r: Record<string, unknown>): AdminAuditEvent {
  return {
    id: Number(r.id), tsMs: Number(r.ts_ms),
    category: r.category as AuditEventCategory, event: String(r.event),
    severity: r.severity as AuditEventSeverity,
    ...(typeof r.ip === "string" ? { ip: r.ip } : {}),
    ...(typeof r.account_id === "string" ? { accountId: r.account_id } : {}),
    ...(typeof r.player_name === "string" ? { playerName: r.player_name } : {}),
    detail: String(r.detail ?? ""),
  };
}

export function queryAuditEventsFromDb(db: DatabaseSync, filter: AuditQueryFilter): { readonly total: number; readonly logs: AdminAuditEvent[] } {
  const limit = Math.max(1, Math.min(500, filter.limit ?? 200));
  const where = buildWhereClause(filter);
  const cntRow = db.prepare(`SELECT COUNT(*) AS cnt FROM audit_events ${where.sql}`).get(...where.params) as { cnt?: number } | undefined;
  const rows = db.prepare(
    `SELECT id, ts_ms, category, event, severity, ip, account_id, player_name, detail FROM audit_events ${where.sql} ORDER BY id DESC LIMIT ?`,
  ).all(...where.params, limit) as Record<string, unknown>[];
  return { total: Number(cntRow?.cnt ?? 0), logs: rows.map(mapAuditRow) };
}

export function countAuditSummaryFromDb(db: DatabaseSync): { readonly uniqueIps: number; readonly securityAlerts: number; readonly totalAuditEvents: number } {
  const ipRow = db.prepare("SELECT COUNT(*) AS cnt FROM ip_history").get() as { cnt?: number } | undefined;
  const alertRow = db.prepare("SELECT COUNT(*) AS cnt FROM audit_events WHERE severity = 'alert' OR severity = 'warn'").get() as { cnt?: number } | undefined;
  const totalRow = db.prepare("SELECT COUNT(*) AS cnt FROM audit_events").get() as { cnt?: number } | undefined;
  return {
    uniqueIps: Number(ipRow?.cnt ?? 0),
    securityAlerts: Number(alertRow?.cnt ?? 0),
    totalAuditEvents: Number(totalRow?.cnt ?? 0),
  };
}

export function listIpHistoryFromDb(db: DatabaseSync, limit = 100): AdminIpSummary[] {
  const rows = db.prepare(
    "SELECT ip, first_seen_ms, last_seen_ms, total_connections, rejected_count, bot_flags, last_account_id, last_player_name, accounts_json FROM ip_history ORDER BY last_seen_ms DESC LIMIT ?",
  ).all(Math.max(1, Math.min(500, limit))) as Record<string, unknown>[];
  return rows.map((r) => ({
    ip: String(r.ip),
    firstSeenMs: Number(r.first_seen_ms),
    lastSeenMs: Number(r.last_seen_ms),
    totalConnections: Number(r.total_connections),
    rejectedCount: Number(r.rejected_count),
    botFlags: Number(r.bot_flags),
    ...(typeof r.last_account_id === "string" ? { lastAccountId: r.last_account_id } : {}),
    ...(typeof r.last_player_name === "string" ? { lastPlayerName: r.last_player_name } : {}),
    accounts: parseAccountsJson(r.accounts_json),
  }));
}
