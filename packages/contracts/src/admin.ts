/** Pure Admin Maintenance HTTP API contracts shared between game-server and admin console UI. */

export interface AdminRestrictionSummary {
  readonly kind: "kick" | "ban";
  readonly expiresAtMs: number | null;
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
  };
  readonly players: readonly AdminPlayerSummary[];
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
