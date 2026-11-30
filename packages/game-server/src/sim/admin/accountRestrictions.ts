/** Authoritative 5-minute kick temp-ban and permanent account ban enforcement & persistence. */
import type { AdminRestrictionSummary } from "@dc2d/contracts";
import type { AccountRestriction, SqliteWorldStore } from "../persistence/sqliteWorldStore.js";

export type { AccountRestriction };

const KICK_TIMEOUT_MS = 5 * 60 * 1000;
const WS_CLOSE_KICKED = 4008;
const WS_CLOSE_BANNED = 4009;

function isRestrictionExpired(entry: AccountRestriction, nowMs: number): boolean {
  return entry.kind === "kick" && entry.expiresAtMs !== null && entry.expiresAtMs <= nowMs;
}

export function restrictionClosePayload(entry: AccountRestriction, nowMs = Date.now()): {
  readonly code: number;
  readonly reason: string;
} {
  if (entry.kind === "ban") return { code: WS_CLOSE_BANNED, reason: "BANNED" };
  return { code: WS_CLOSE_KICKED, reason: `KICKED:${entry.expiresAtMs ?? nowMs + KICK_TIMEOUT_MS}` };
}

export function formatRestrictionSummary(entry: AccountRestriction | null): AdminRestrictionSummary | undefined {
  return entry ? { kind: entry.kind, expiresAtMs: entry.expiresAtMs } : undefined;
}

export function resolveRestrictedDisplayName(opts: {
  readonly accountId: string;
  readonly onlineName?: string | undefined;
  readonly savedName?: string | undefined;
  readonly existing?: AccountRestriction | null | undefined;
}): string {
  return opts.onlineName ?? opts.savedName ?? opts.existing?.name ?? opts.accountId;
}

export function summarizeRestrictionOnlyPlayer(r: AccountRestriction) {
  return {
    accountId: r.accountId,
    name: r.name,
    online: false,
    zoneId: "—",
    x: 0,
    y: 0,
    level: 1,
    gold: 0,
    hp: 0,
    maxHp: 100,
    restriction: { kind: r.kind, expiresAtMs: r.expiresAtMs },
  } as const;
}

export class AccountRestrictionManager {
  private readonly entries = new Map<string, AccountRestriction>();

  constructor(private readonly store: SqliteWorldStore, nowMs = Date.now()) {
    for (const row of store.loadAccountRestrictions()) {
      if (isRestrictionExpired(row, nowMs)) store.deleteAccountRestriction(row.accountId);
      else this.entries.set(row.accountId, row);
    }
  }

  getActive(accountId: string, nowMs = Date.now()): AccountRestriction | null {
    const entry = this.entries.get(accountId);
    if (!entry) return null;
    if (isRestrictionExpired(entry, nowMs)) {
      this.entries.delete(accountId);
      this.store.deleteAccountRestriction(accountId);
      return null;
    }
    return entry;
  }

  listActive(nowMs = Date.now()): AccountRestriction[] {
    const active: AccountRestriction[] = [];
    for (const accountId of [...this.entries.keys()]) {
      const entry = this.getActive(accountId, nowMs);
      if (entry) active.push(entry);
    }
    return active;
  }

  kick(accountId: string, name: string, nowMs = Date.now()): AccountRestriction {
    const existing = this.getActive(accountId, nowMs);
    if (existing?.kind === "ban") return existing;
    const entry: AccountRestriction = {
      accountId,
      name: name.trim() || accountId,
      kind: "kick",
      expiresAtMs: nowMs + KICK_TIMEOUT_MS,
      createdAtMs: nowMs,
    };
    this.entries.set(accountId, entry);
    this.store.saveAccountRestriction(entry);
    return entry;
  }

  ban(accountId: string, name: string, nowMs = Date.now()): AccountRestriction {
    const entry: AccountRestriction = {
      accountId,
      name: name.trim() || accountId,
      kind: "ban",
      expiresAtMs: null,
      createdAtMs: nowMs,
    };
    this.entries.set(accountId, entry);
    this.store.saveAccountRestriction(entry);
    return entry;
  }

  unban(accountId: string): boolean {
    const existed = this.entries.delete(accountId);
    this.store.deleteAccountRestriction(accountId);
    return existed;
  }
}
