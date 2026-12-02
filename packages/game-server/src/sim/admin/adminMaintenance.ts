/** Authoritative server maintenance actions and status snapshot builder for the token-gated Admin console. */
import type {
  AdminAuditEvent, AdminIpSummary, AdminMaintenanceAction, AdminPlayerSummary, AdminStatusSnapshot,
} from "@dc2d/contracts";
import { PROTOCOL_VERSION, getHavenholdSpawn } from "@dc2d/engine";
import { createCombatState } from "../combatActions.js";
import type { SqliteWorldStore } from "../persistence/sqliteWorldStore.js";
import type { PersistedPlayerRecord } from "../survival/persistenceStore.js";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";
import { executeFullWorldReset, resetPlayerStateForFreshWorld } from "../survival/worldResetHelper.js";
import type { WorldSim } from "../worldSim.js";
import {
  formatRestrictionSummary, resolveRestrictedDisplayName, restrictionClosePayload, summarizeRestrictionOnlyPlayer,
} from "./accountRestrictions.js";

export type { AdminMaintenanceAction, AdminStatusSnapshot };

const OVERWORLD = "overworld";
const SIMPLE_ACTIONS = new Set(["resetWorld", "clearStructures", "clearDepleted", "saveNow", "resetAllPlayers"]);
const ACCOUNT_ACTIONS = new Set(["resetPlayer", "teleportPlayerSpawn", "kickPlayer", "banPlayer", "unbanPlayer"]);

export interface AdminAuditProvider {
  summary(): { readonly uniqueIps: number; readonly securityAlerts: number; readonly totalAuditEvents: number };
  listIps(limit?: number): readonly AdminIpSummary[];
  queryLogs(filter?: { readonly limit?: number }): { readonly total: number; readonly logs: readonly AdminAuditEvent[] };
  accountIpLookup(): Map<string, { readonly ip: string; readonly lastSeenMs: number }>;
}

export interface AdminMaintenanceHost {
  readonly sim: WorldSim;
  readonly savedProfiles: Map<string, PersistedPlayerRecord>;
  readonly store: SqliteWorldStore;
  readonly activePlayers: () => Iterable<SimPlayer>;
  readonly playerByAccountId: (accountId: string) => SimPlayer | undefined;
  readonly zoneIdFor: (playerId: string) => string;
  readonly persistPlayer: (player: SimPlayer) => void;
  readonly kickByAccountId?: ((accountId: string, code?: number, reason?: string) => boolean) | undefined;
  readonly audit?: AdminAuditProvider | undefined;
}

const parseAccountId = (raw: unknown): string | null =>
  typeof raw === "string" && raw.trim().length > 0 && raw.trim().length <= 128 ? raw.trim() : null;

const parseFloorNumber = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 20 ? raw : null;

function parseTimeAction(obj: Record<string, unknown>): AdminMaintenanceAction | null {
  const phase = obj.dayPhase;
  if (typeof phase !== "number" || !Number.isFinite(phase) || phase < 0 || phase > 1) return null;
  if (obj.dayPaused !== undefined && typeof obj.dayPaused !== "boolean") return null;
  return { action: "setTime", dayPhase: phase, ...(obj.dayPaused !== undefined ? { dayPaused: obj.dayPaused } : {}) };
}

function parseSpecialAction(action: string, obj: Record<string, unknown>): AdminMaintenanceAction | null {
  if (SIMPLE_ACTIONS.has(action)) return { action } as AdminMaintenanceAction;
  if (ACCOUNT_ACTIONS.has(action)) {
    const accountId = parseAccountId(obj.accountId);
    return accountId ? ({ action, accountId } as AdminMaintenanceAction) : null;
  }
  if (action === "setFloor") {
    const floorNumber = parseFloorNumber(obj.floorNumber);
    return floorNumber !== null ? { action: "setFloor", floorNumber } : null;
  }
  return action === "setTime" ? parseTimeAction(obj) : null;
}

export function parseAdminActionPayload(raw: unknown): AdminMaintenanceAction | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  return typeof obj.action === "string" ? parseSpecialAction(obj.action, obj) : null;
}

function withIpMeta(
  summary: AdminPlayerSummary,
  ipMeta: { readonly ip: string; readonly lastSeenMs: number } | undefined,
): AdminPlayerSummary {
  if (!ipMeta) return summary;
  return { ...summary, lastIp: ipMeta.ip, lastSeenMs: ipMeta.lastSeenMs };
}

function summarizeOnlinePlayer(host: AdminMaintenanceHost, p: SimPlayer, ipMeta?: { readonly ip: string; readonly lastSeenMs: number }): AdminPlayerSummary {
  const restriction = formatRestrictionSummary(host.sim.restrictions.getActive(p.accountId));
  return withIpMeta({
    accountId: p.accountId, name: p.name, online: true, playerId: p.id, zoneId: host.zoneIdFor(p.id),
    x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)),
    level: p.progression.level, gold: p.gold, hp: Math.round(p.combat.hp), maxHp: Math.round(p.combat.maxHp),
    ...(restriction ? { restriction } : {}),
  }, ipMeta);
}

function summarizeOfflinePlayer(opts: {
  readonly host: AdminMaintenanceHost;
  readonly accountId: string;
  readonly rec: PersistedPlayerRecord;
  readonly ipMeta?: { readonly ip: string; readonly lastSeenMs: number } | undefined;
}): AdminPlayerSummary {
  const restriction = formatRestrictionSummary(opts.host.sim.restrictions.getActive(opts.accountId));
  return withIpMeta({
    accountId: opts.accountId, name: opts.rec.ownerKey, online: false, zoneId: OVERWORLD,
    x: Number(opts.rec.x.toFixed(2)), y: Number(opts.rec.y.toFixed(2)),
    level: opts.rec.progression?.level ?? 1, gold: opts.rec.gold ?? 0, hp: 100, maxHp: 100,
    ...(restriction ? { restriction } : {}),
  }, opts.ipMeta);
}

function appendOfflineAndRestricted(opts: {
  readonly host: AdminMaintenanceHost;
  readonly players: AdminPlayerSummary[];
  readonly seenAccounts: Set<string>;
  readonly ipByAcct: Map<string, { readonly ip: string; readonly lastSeenMs: number }> | undefined;
}): number {
  for (const [accountId, rec] of opts.host.savedProfiles) {
    if (opts.seenAccounts.has(accountId)) continue;
    opts.seenAccounts.add(accountId);
    opts.players.push(summarizeOfflinePlayer({ host: opts.host, accountId, rec, ipMeta: opts.ipByAcct?.get(accountId) }));
  }
  const activeRestrictions = opts.host.sim.restrictions.listActive();
  for (const r of activeRestrictions) {
    if (!opts.seenAccounts.has(r.accountId)) opts.players.push(withIpMeta(summarizeRestrictionOnlyPlayer(r), opts.ipByAcct?.get(r.accountId)));
  }
  return activeRestrictions.filter((r) => r.kind === "ban").length;
}

function collectPlayerSummaries(host: AdminMaintenanceHost): { readonly players: AdminPlayerSummary[]; readonly onlineCount: number; readonly bannedPlayers: number } {
  const seenAccounts = new Set<string>();
  const players: AdminPlayerSummary[] = [];
  const ipByAcct = host.audit?.accountIpLookup();
  let onlineCount = 0;
  for (const p of host.activePlayers()) { seenAccounts.add(p.accountId); onlineCount += 1; players.push(summarizeOnlinePlayer(host, p, ipByAcct?.get(p.accountId))); }
  const bannedPlayers = appendOfflineAndRestricted({ host, players, seenAccounts, ipByAcct });
  const rank = (p: AdminPlayerSummary) => (p.online ? 2 : p.restriction ? 1 : 0);
  players.sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
  return { players, onlineCount, bannedPlayers };
}

export function buildAdminStatusSnapshot(host: AdminMaintenanceHost): AdminStatusSnapshot {
  const { players, onlineCount, bannedPlayers } = collectPlayerSummaries(host);
  const delta = host.sim.worldDeltaSnapshot();
  const combat = host.sim.combatSnapshots();
  const clk = host.sim.floor.clock;
  const auditSummary = host.audit?.summary();
  return {
    protocol: PROTOCOL_VERSION, worldSeed: host.sim.worldSeed, tick: host.sim.tick,
    worldClockSec: Math.round(host.sim.worldClockSec), dayPhase: host.sim.dayPhase, dayPaused: host.sim.dayPaused,
    floor: { floorNumber: clk.floorNumber, phase: clk.phase, remainingSec: Math.round(clk.remainingSec), stairwellUnlocked: clk.stairwellUnlocked, hardcore: clk.hardcore },
    counts: {
      onlinePlayers: onlineCount, savedProfiles: host.savedProfiles.size, bannedPlayers,
      structures: delta.structures.length, depleted: delta.depleted.length, chests: combat.chests.length,
      ...(auditSummary ? auditSummary : {}),
    },
    players,
    ...(host.audit ? { ips: host.audit.listIps(100), auditLogs: host.audit.queryLogs({ limit: 150 }).logs } : {}),
  };
}

function resolveFloorSpawn(host: AdminMaintenanceHost, floorNumber: number): { readonly x: number; readonly y: number; readonly elevation: number } {
  if (floorNumber === 1) return getHavenholdSpawn();
  return { x: 0.5, y: 0.5, elevation: host.sim.cache.tileAt(0, 0).elevation };
}

function movePlayerToOverworldSpawn(host: AdminMaintenanceHost, p: SimPlayer, floorNumber: number): void {
  const spawn = resolveFloorSpawn(host, floorNumber);
  host.sim.zones.assignPlayer(p, OVERWORLD);
  p.x = spawn.x; p.y = spawn.y; p.elevation = spawn.elevation;
  p.jumpZ = 0; p.jumpVz = 0; p.moveX = 0; p.moveY = 0;
  p.inWater = false; p.inDeepWater = false;
  Object.assign(p.combat, createCombatState());
  host.persistPlayer(p);
}

function handleSetFloor(host: AdminMaintenanceHost, floorNumber: number) {
  host.sim.floor.timer.resetForFloor({ floorNumber, worldSeed: host.sim.worldSeed, cache: host.sim.cache });
  host.sim.floor.boss.resetForFloor();
  for (const p of host.activePlayers()) {
    movePlayerToOverworldSpawn(host, p, floorNumber);
    host.sim.combat.pushEvent({ kind: "hubNotice", x: p.x, y: p.y, actorId: p.id, label: `Floor ${floorNumber} Active`, subtitle: "Moved to Floor spawn by admin" });
  }
  host.sim.savePersistenceNow();
  return { ok: true, message: `World set to Floor ${floorNumber}.` };
}

function handleResetAllPlayers(host: AdminMaintenanceHost) {
  host.savedProfiles.clear();
  host.store.deleteAllPlayers();
  const exported = host.sim.combat.structures.exportState();
  host.sim.combat.structures.importState({ structures: exported.structures, beds: [], cache: host.sim.cache, loot: host.sim.combat.ecology.loot });
  for (const p of host.activePlayers()) {
    resetPlayerStateForFreshWorld(host.sim, p);
    host.persistPlayer(p);
  }
  host.sim.savePersistenceNow();
  return { ok: true, message: "All player profiles reset." };
}

function handleResetSinglePlayer(host: AdminMaintenanceHost, accountId: string) {
  const online = host.playerByAccountId(accountId);
  if (online) {
    resetPlayerStateForFreshWorld(host.sim, online);
    host.savedProfiles.delete(accountId);
    host.store.deletePlayerProfile(accountId);
    host.persistPlayer(online);
    host.sim.savePersistenceNow();
    return { ok: true, message: `Reset online player ${online.name}.` };
  }
  const saved = host.savedProfiles.get(accountId);
  if (!saved) return { ok: false, message: "Player not found." };
  host.savedProfiles.delete(accountId);
  host.store.deletePlayerProfile(accountId);
  host.sim.savePersistenceNow();
  return { ok: true, message: `Deleted saved profile for ${saved.ownerKey}.` };
}

function handleTeleportPlayer(host: AdminMaintenanceHost, accountId: string) {
  const online = host.playerByAccountId(accountId);
  if (!online) return { ok: false, message: "Player is not online." };
  movePlayerToOverworldSpawn(host, online, host.sim.floor.clock.floorNumber);
  return { ok: true, message: `Teleported ${online.name} to spawn.` };
}

function handleClearStructures(host: AdminMaintenanceHost) {
  const snap = host.sim.worldDeltaSnapshot();
  host.sim.cache.applyWorldDeltaSnapshot({ ...snap, structures: [] });
  host.sim.combat.structures.importState({ structures: [], beds: [], cache: host.sim.cache, loot: host.sim.combat.ecology.loot });
  host.sim.savePersistenceNow();
  return { ok: true, message: "Cleared all placed structures and beds." };
}

function handleKickOrBan(host: AdminMaintenanceHost, accountId: string, kind: "kick" | "ban") {
  const online = host.playerByAccountId(accountId);
  const name = resolveRestrictedDisplayName({
    accountId,
    onlineName: online?.name,
    savedName: host.savedProfiles.get(accountId)?.ownerKey,
    existing: host.sim.restrictions.getActive(accountId),
  });
  const entry = kind === "ban" ? host.sim.restrictions.ban(accountId, name) : host.sim.restrictions.kick(accountId, name);
  const close = restrictionClosePayload(entry);
  host.kickByAccountId?.(accountId, close.code, close.reason);
  if (entry.kind === "ban") return { ok: true, message: `Banned ${name}.` };
  return { ok: true, message: `Kicked ${name} for 5 minutes.` };
}

function handleUnban(host: AdminMaintenanceHost, accountId: string) {
  return host.sim.restrictions.unban(accountId)
    ? { ok: true, message: `Removed kick/ban restriction for ${accountId}.` }
    : { ok: false, message: "Account is not currently kicked or banned." };
}

export function executeAdminMaintenanceAction(host: AdminMaintenanceHost, req: AdminMaintenanceAction): { readonly ok: boolean; readonly message: string } {
  const table: { readonly [K in AdminMaintenanceAction["action"]]: (act: Extract<AdminMaintenanceAction, { action: K }>) => { readonly ok: boolean; readonly message: string } } = {
    resetWorld: () => {
      executeFullWorldReset({ sim: host.sim, savedProfiles: host.savedProfiles, store: host.store, players: host.activePlayers() });
      return { ok: true, message: "Full world reset complete (Floor 1 & Newbury restored)." };
    },
    setFloor: (a) => handleSetFloor(host, a.floorNumber),
    clearStructures: () => handleClearStructures(host),
    clearDepleted: () => { host.sim.combat.harvester.importDepleted([], host.sim.cache); host.sim.savePersistenceNow(); return { ok: true, message: "Regrew all depleted trees, rocks, and bushes." }; },
    setTime: (a) => { host.sim.setDayPhase(a.dayPhase, a.dayPaused); host.sim.savePersistenceNow(); return { ok: true, message: `Day phase updated (${a.dayPhase.toFixed(2)}).` }; },
    saveNow: () => { host.sim.savePersistenceNow(); return { ok: true, message: "World persistence flushed to SQLite." }; },
    resetAllPlayers: () => handleResetAllPlayers(host),
    resetPlayer: (a) => handleResetSinglePlayer(host, a.accountId),
    teleportPlayerSpawn: (a) => handleTeleportPlayer(host, a.accountId),
    kickPlayer: (a) => handleKickOrBan(host, a.accountId, "kick"),
    banPlayer: (a) => handleKickOrBan(host, a.accountId, "ban"),
    unbanPlayer: (a) => handleUnban(host, a.accountId),
  };
  return table[req.action](req as never);
}
