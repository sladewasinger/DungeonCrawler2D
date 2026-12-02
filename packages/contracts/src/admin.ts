/** Pure Admin Maintenance HTTP API contracts shared between game-server and admin console UI. */

export interface AdminRestrictionSummary {
  readonly kind: "kick" | "ban";
  readonly expiresAtMs: number | null;
}

export type AuditEventCategory = "session" | "gameplay" | "security" | "admin" | "http";
export type AuditEventSeverity = "info" | "warn" | "alert";

export interface AdminAuditEvent {
  readonly id: number;
  readonly tsMs: number;
  readonly category: AuditEventCategory;
  readonly event: string;
  readonly severity: AuditEventSeverity;
  readonly ip?: string | undefined;
  readonly accountId?: string | undefined;
  readonly playerName?: string | undefined;
  readonly detail: string;
}

export interface AdminIpAccountRef {
  readonly accountId: string;
  readonly name: string;
}

export interface AdminIpSummary {
  readonly ip: string;
  readonly firstSeenMs: number;
  readonly lastSeenMs: number;
  readonly totalConnections: number;
  readonly rejectedCount: number;
  readonly botFlags: number;
  readonly lastAccountId?: string | undefined;
  readonly lastPlayerName?: string | undefined;
  readonly accounts: readonly AdminIpAccountRef[];
}

export interface AdminPlayerSummary {
  readonly accountId: string;
  readonly name: string;
  readonly online: boolean;
  readonly playerId?: string | undefined;
  readonly zoneId: string;
  readonly x: number;
  readonly y: number;
  readonly level: number;
  readonly gold: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly lastIp?: string | undefined;
  readonly lastSeenMs?: number | undefined;
  readonly restriction?: AdminRestrictionSummary | undefined;
}

export interface AdminStatusSnapshot {
  readonly protocol: number;
  readonly worldSeed: number;
  readonly tick: number;
  readonly worldClockSec: number;
  readonly dayPhase: number;
  readonly dayPaused: boolean;
  readonly floor: {
    readonly floorNumber: number;
    readonly phase: string;
    readonly remainingSec: number;
    readonly stairwellUnlocked: boolean;
    readonly hardcore: boolean;
  };
  readonly counts: {
    readonly onlinePlayers: number;
    readonly savedProfiles: number;
    readonly bannedPlayers: number;
    readonly structures: number;
    readonly depleted: number;
    readonly chests: number;
    readonly uniqueIps?: number | undefined;
    readonly securityAlerts?: number | undefined;
    readonly totalAuditEvents?: number | undefined;
  };
  readonly players: readonly AdminPlayerSummary[];
  readonly ips?: readonly AdminIpSummary[] | undefined;
  readonly auditLogs?: readonly AdminAuditEvent[] | undefined;
}

export interface AdminLogsResponse {
  readonly ok: boolean;
  readonly total: number;
  readonly logs: readonly AdminAuditEvent[];
}

export type AdminMaintenanceAction =
  | { readonly action: "resetWorld" }
  | { readonly action: "setFloor"; readonly floorNumber: number }
  | { readonly action: "clearStructures" }
  | { readonly action: "clearDepleted" }
  | { readonly action: "setTime"; readonly dayPhase: number; readonly dayPaused?: boolean | undefined }
  | { readonly action: "saveNow" }
  | { readonly action: "resetAllPlayers" }
  | { readonly action: "resetPlayer"; readonly accountId: string }
  | { readonly action: "teleportPlayerSpawn"; readonly accountId: string }
  | { readonly action: "kickPlayer"; readonly accountId: string }
  | { readonly action: "banPlayer"; readonly accountId: string }
  | { readonly action: "unbanPlayer"; readonly accountId: string };
