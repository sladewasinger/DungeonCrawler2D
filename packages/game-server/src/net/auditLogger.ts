/** Persistent + in-memory security, session, and gameplay audit logger with per-IP flood throttling. */
import type {
  AdminAuditEvent, AdminIpAccountRef, AdminIpSummary, AuditEventCategory, AuditEventSeverity,
} from "@dc2d/contracts";
import { mergeIpAccountList, type AuditQueryFilter } from "../sim/persistence/auditStoreHelper.js";
import type { SqliteWorldStore } from "../sim/persistence/sqliteWorldStore.js";

const MEMORY_RING_LIMIT = 400;
const THROTTLE_WINDOW_MS = 10_000;
const MAX_THROTTLE_KEYS = 2048;

export interface LogAuditInput {
  readonly category: AuditEventCategory;
  readonly event: string;
  readonly severity?: AuditEventSeverity | undefined;
  readonly ip?: string | undefined;
  readonly accountId?: string | undefined;
  readonly playerName?: string | undefined;
  readonly detail: string;
  readonly connectionDelta?: number | undefined;
  readonly rejectedDelta?: number | undefined;
  readonly botFlagDelta?: number | undefined;
  readonly throttleKey?: string | undefined;
}

interface MemoryIpRecord {
  readonly ip: string;
  readonly firstSeenMs: number;
  lastSeenMs: number;
  totalConnections: number;
  rejectedCount: number;
  botFlags: number;
  lastAccountId?: string | undefined;
  lastPlayerName?: string | undefined;
  accounts: AdminIpAccountRef[];
}

const matchesField = (expected: string | undefined, actual: string): boolean =>
  !expected || expected === "all" || actual === expected;

function matchesSearchText(ev: AdminAuditEvent, query: string | undefined): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return [ev.event, ev.detail, ev.ip, ev.playerName, ev.accountId].some((v) => v?.toLowerCase().includes(q));
}

function matchesFilter(ev: AdminAuditEvent, filter: AuditQueryFilter): boolean {
  if (!matchesField(filter.category, ev.category) || !matchesField(filter.severity, ev.severity)) return false;
  if (filter.ip && ev.ip !== filter.ip) return false;
  return matchesSearchText(ev, filter.q);
}

function applyMemoryIpHit(rec: MemoryIpRecord, input: LogAuditInput, tsMs: number): void {
  rec.lastSeenMs = tsMs;
  rec.totalConnections += input.connectionDelta ?? 0;
  rec.rejectedCount += input.rejectedDelta ?? 0;
  rec.botFlags += input.botFlagDelta ?? 0;
  rec.lastAccountId = input.accountId ?? rec.lastAccountId;
  rec.lastPlayerName = input.playerName ?? rec.lastPlayerName;
  rec.accounts = mergeIpAccountList(rec.accounts, input.accountId, input.playerName);
}

const cleanIp = (raw: string | undefined): string | undefined => (raw && raw !== "unknown" ? raw : undefined);

export class AuditLogger {
  private readonly events: AdminAuditEvent[] = [];
  private readonly ips = new Map<string, MemoryIpRecord>();
  private readonly throttleMap = new Map<string, number>();
  private nextId = 1;

  constructor(private readonly store?: SqliteWorldStore | undefined) {}

  private shouldThrottle(key: string | undefined, nowMs: number): boolean {
    if (!key) return false;
    const prev = this.throttleMap.get(key);
    if (prev !== undefined && nowMs - prev < THROTTLE_WINDOW_MS) return true;
    if (this.throttleMap.size >= MAX_THROTTLE_KEYS) this.throttleMap.clear();
    this.throttleMap.set(key, nowMs);
    return false;
  }

  private getOrCreateIpRecord(ip: string, tsMs: number): MemoryIpRecord {
    const existing = this.ips.get(ip);
    if (existing) return existing;
    if (this.ips.size >= 1000) {
      const oldest = this.ips.keys().next().value;
      if (oldest) this.ips.delete(oldest);
    }
    const created: MemoryIpRecord = { ip, firstSeenMs: tsMs, lastSeenMs: tsMs, totalConnections: 0, rejectedCount: 0, botFlags: 0, accounts: [] };
    this.ips.set(ip, created);
    return created;
  }

  private persistIpHit(input: LogAuditInput, tsMs: number, ip: string): void {
    this.store?.recordIpHit({
      ip, tsMs, connectionDelta: input.connectionDelta, rejectedDelta: input.rejectedDelta,
      botFlagDelta: input.botFlagDelta, accountId: input.accountId, playerName: input.playerName,
    });
  }

  private recordIpHit(input: LogAuditInput, tsMs: number, ip: string | undefined): void {
    if (!ip) return;
    applyMemoryIpHit(this.getOrCreateIpRecord(ip, tsMs), input, tsMs);
    if (this.store?.isEnabled()) this.persistIpHit(input, tsMs, ip);
  }

  private appendEvent(entry: AdminAuditEvent): void {
    this.events.unshift(entry);
    if (this.events.length > MEMORY_RING_LIMIT) this.events.length = MEMORY_RING_LIMIT;
    if (entry.severity !== "info" || entry.category === "security" || entry.category === "admin") {
      console.log(JSON.stringify(entry));
    }
  }

  private insertDbEvent(opts: { readonly input: LogAuditInput; readonly tsMs: number; readonly severity: AuditEventSeverity; readonly ip?: string | undefined }): number | null {
    if (!this.store?.isEnabled()) return null;
    const { input, tsMs, severity, ip } = opts;
    return this.store.recordAuditEvent({ tsMs, category: input.category, event: input.event, severity, ip, accountId: input.accountId, playerName: input.playerName, detail: input.detail });
  }

  log(input: LogAuditInput): void {
    const tsMs = Date.now();
    const severity = input.severity ?? "info";
    const ip = cleanIp(input.ip);
    this.recordIpHit(input, tsMs, ip);
    if (this.shouldThrottle(input.throttleKey, tsMs)) return;
    const dbId = this.insertDbEvent({ input, tsMs, severity, ip });
    this.appendEvent({
      id: dbId ?? this.nextId++, tsMs, category: input.category, event: input.event, severity,
      ...(ip ? { ip } : {}), ...(input.accountId ? { accountId: input.accountId } : {}),
      ...(input.playerName ? { playerName: input.playerName } : {}), detail: input.detail,
    });
  }

  queryLogs(filter: AuditQueryFilter = {}): { readonly total: number; readonly logs: AdminAuditEvent[] } {
    if (this.store?.isEnabled()) return this.store.queryAuditEvents(filter);
    const limit = Math.max(1, Math.min(500, filter.limit ?? 200));
    const filtered = this.events.filter((ev) => matchesFilter(ev, filter));
    return { total: filtered.length, logs: filtered.slice(0, limit) };
  }

  listIps(limit = 100): AdminIpSummary[] {
    if (this.store?.isEnabled()) return this.store.listIpHistory(limit);
    return [...this.ips.values()]
      .sort((a, b) => b.lastSeenMs - a.lastSeenMs)
      .slice(0, limit)
      .map((r) => ({ ...r, accounts: [...r.accounts] }));
  }

  summary(): { readonly uniqueIps: number; readonly securityAlerts: number; readonly totalAuditEvents: number } {
    if (this.store?.isEnabled()) return this.store.countAuditSummary();
    return {
      uniqueIps: this.ips.size,
      securityAlerts: this.events.filter((e) => e.severity === "alert" || e.severity === "warn").length,
      totalAuditEvents: this.events.length,
    };
  }

  accountIpLookup(): Map<string, { readonly ip: string; readonly lastSeenMs: number }> {
    const out = new Map<string, { readonly ip: string; readonly lastSeenMs: number }>();
    for (const row of this.listIps(500)) {
      for (const acct of row.accounts) {
        const prev = out.get(acct.accountId);
        if (!prev || row.lastSeenMs > prev.lastSeenMs) out.set(acct.accountId, { ip: row.ip, lastSeenMs: row.lastSeenMs });
      }
    }
    return out;
  }
}
