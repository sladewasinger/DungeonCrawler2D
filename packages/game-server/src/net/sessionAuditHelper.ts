/** Concise audit helpers for HTTP probes, WebSocket security/bot flags, and player gameplay milestones. */
import type { IncomingMessage } from "node:http";
import type { AuditLogger } from "./auditLogger.js";
import type { SimPlayer } from "../sim/worldSim.js";

export interface SessionAuditTracker {
  readonly connectedAtMs: number;
  lastKnownLevel: number;
  wasDead: boolean;
}

export function createSessionAuditTracker(player: SimPlayer | undefined): SessionAuditTracker {
  return {
    connectedAtMs: Date.now(),
    lastKnownLevel: player?.progression.level ?? 1,
    wasDead: Boolean(player && player.combat.hp <= 0),
  };
}

export function logHttpProbe(audit: AuditLogger | undefined, req: IncomingMessage, ip: string): void {
  if (!audit) return;
  const method = req.method ?? "GET";
  const path = (req.url ?? "/").slice(0, 160);
  const ua = typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"].slice(0, 80) : "none";
  audit.log({
    category: "http",
    event: "bot_http_probe",
    severity: "warn",
    ip,
    detail: `${method} ${path} -> 404 (UA: ${ua})`,
    rejectedDelta: 1,
    botFlagDelta: 1,
    throttleKey: `probe:${ip}:${path}`,
  });
}

export function logPlayerJoin(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly accountId: string;
  readonly player: SimPlayer | undefined;
  readonly floorNumber: number;
  readonly resumed: boolean;
}): void {
  if (!opts.audit || !opts.player) return;
  const mode = opts.resumed ? "Resumed" : "New";
  opts.audit.log({
    category: "session",
    event: "player_join",
    severity: "info",
    ip: opts.ip,
    accountId: opts.accountId,
    playerName: opts.player.name,
    detail: `${mode} session on Floor ${opts.floorNumber} (Lv ${opts.player.progression.level})`,
    connectionDelta: 1,
  });
}

export function logPlayerLeave(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly accountId: string;
  readonly player: SimPlayer | undefined;
  readonly connectedAtMs: number;
}): void {
  if (!opts.audit || !opts.player) return;
  const durSec = Math.max(0, Math.round((Date.now() - opts.connectedAtMs) / 1000));
  opts.audit.log({
    category: "session",
    event: "player_leave",
    severity: "info",
    ip: opts.ip,
    accountId: opts.accountId,
    playerName: opts.player.name,
    detail: `Disconnected after ${durSec}s (Lv ${opts.player.progression.level})`,
  });
}

export function syncPlayerProgressAudit(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly player: SimPlayer | undefined;
  readonly tracker: SessionAuditTracker;
}): void {
  const { audit, ip, player, tracker } = opts;
  if (!audit || !player) return;
  if (player.progression.level > tracker.lastKnownLevel) {
    tracker.lastKnownLevel = player.progression.level;
    audit.log({
      category: "gameplay",
      event: "player_level_up",
      severity: "info",
      ip,
      accountId: player.accountId,
      playerName: player.name,
      detail: `Reached Level ${player.progression.level}`,
    });
  }
  const isDead = player.combat.hp <= 0;
  if (isDead && !tracker.wasDead) {
    audit.log({
      category: "gameplay",
      event: "player_death",
      severity: "info",
      ip,
      accountId: player.accountId,
      playerName: player.name,
      detail: `Died at (${Math.round(player.x)}, ${Math.round(player.y)})`,
    });
  }
  tracker.wasDead = isDead;
}

export function logRestrictedRejection(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly accountId: string;
  readonly playerName: string;
  readonly kind: "kick" | "ban";
  readonly reason: string;
}): void {
  opts.audit?.log({
    category: "security",
    event: opts.kind === "ban" ? "player_rejected_ban" : "player_rejected_kick",
    severity: "warn",
    ip: opts.ip,
    accountId: opts.accountId,
    playerName: opts.playerName,
    detail: `Rejected restricted join (${opts.reason})`,
    rejectedDelta: 1,
  });
}

export function logGameplayMilestone(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly accountId: string;
  readonly playerName: string | undefined;
  readonly event: string;
  readonly detail: string;
}): void {
  opts.audit?.log({
    category: "gameplay",
    event: opts.event,
    severity: "info",
    ip: opts.ip,
    accountId: opts.accountId,
    playerName: opts.playerName,
    detail: opts.detail,
  });
}

export function logAdminAuthResult(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly accountId: string;
  readonly playerName: string | undefined;
  readonly ok: boolean;
}): void {
  opts.audit?.log({
    category: "security",
    event: opts.ok ? "admin_auth_ok" : "admin_auth_fail",
    severity: opts.ok ? "info" : "warn",
    ip: opts.ip,
    accountId: opts.accountId,
    playerName: opts.playerName,
    detail: opts.ok ? "In-game admin auth succeeded" : "In-game admin auth failed",
    ...(opts.ok ? {} : { rejectedDelta: 1, botFlagDelta: 1 }),
  });
}

export function logInGameAdminAction(opts: {
  readonly audit: AuditLogger | undefined;
  readonly ip: string | undefined;
  readonly accountId: string;
  readonly playerName: string | undefined;
  readonly action: string;
}): void {
  opts.audit?.log({
    category: "admin",
    event: `ingame_admin_${opts.action}`,
    severity: "info",
    ip: opts.ip,
    accountId: opts.accountId,
    playerName: opts.playerName,
    detail: `In-game admin action: ${opts.action}`,
  });
}

