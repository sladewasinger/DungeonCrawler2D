/** Per-session snapshot filtering and admin/chat/gameplay command dispatch. */
import type {
  ChatEntry, ClientMessage, InventorySnapshot, PlayerSnapshot, ServerMessage, WorldEvent,
} from "@dc2d/engine";
import { WebSocket } from "ws";
import type { WorldSim } from "../sim/worldSim.js";
import { executeAdminSlashCommand } from "../sim/admin/adminSlashCommands.js";
import { attemptAdminAuth, type AdminAuthConfig } from "./adminAuth.js";
import type { AuditLogger } from "./auditLogger.js";
import { buildHubMessageHandlers, buildHubSnapshotExtras } from "./hubSessionSync.js";
import { buildSessionDeltaPatch } from "./chunkDeltaSync.js";
import {
  logAdminAuthResult, logGameplayMilestone, logInGameAdminAction, syncPlayerProgressAudit,
  type SessionAuditTracker,
} from "./sessionAuditHelper.js";
import {
  createSpatialBroadcastIndex, filterSnapshotForPlayer, inventorySignature,
  populateSpatialBroadcastIndex, type SpatialBroadcastIndex,
} from "./snapshotFilter.js";
import { MAX_WS_BUFFERED_BYTES } from "./wsSecurity.js";

const sharedSpatialIndex = createSpatialBroadcastIndex();

const DUMMY_ENTITY_KINDS = new Set(["dummy", "slime-dummy", "spar-dummy"]);

export function sendJson(ws: WebSocket, message: ServerMessage, onSlowConsumer?: () => void): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  if ((ws.bufferedAmount ?? 0) > MAX_WS_BUFFERED_BYTES) {
    onSlowConsumer?.();
    ws.close?.(1008, "Slow consumer");
    return;
  }
  ws.send(JSON.stringify(message));
}

export interface TickBroadcastData {
  readonly zoneId: string;
  readonly players: PlayerSnapshot[];
  readonly projectiles: ReturnType<WorldSim["combatSnapshots"]>["projectiles"];
  readonly entities: ReturnType<WorldSim["combatSnapshots"]>["entities"];
  readonly chests: ReturnType<WorldSim["combatSnapshots"]>["chests"];
  readonly groundLoot: ReturnType<WorldSim["combatSnapshots"]>["groundLoot"];
  readonly webs?: ReturnType<WorldSim["combatSnapshots"]>["webs"] | undefined;
  readonly events: WorldEvent[];
  readonly chatMessages?: ChatEntry[] | undefined;
  readonly spatialIndex?: SpatialBroadcastIndex | undefined;
}

export interface ClientSession {
  readonly playerId: string;
  readonly accountId: string;
  readonly clientIp?: string | undefined;
  readonly audit?: AuditLogger | undefined;
  readonly auditTracker?: SessionAuditTracker | undefined;
  readonly pendingAdminChat: ChatEntry[];
  sentDeltaZoneId: string;
  sentGlobalDeltaSig: string;
  readonly sentChunkDeltaRevs: Map<string, number>;
  lastInvSig: string;
  lastDiscSig?: string | undefined;
  lastHubRev: number;
  lastProgRev?: number | undefined;
  hasInitialFogSent?: boolean | undefined;
  alive: boolean;
  isAdmin: boolean;
  failedAuthAttempts: number;
  readonly cleanup: () => void;
}

function syncDiscoveryIfChanged(sim: WorldSim, session: ClientSession) {
  const d = sim.discoverySnapshot(session.playerId);
  const sig = `${d.discoveredPoiIds.length}:${d.discoveredPoiKinds.length}:${d.revealedBeacons.length}`;
  if (sig === session.lastDiscSig) return undefined;
  session.lastDiscSig = sig;
  return d;
}

function syncInventoryIfChanged(sim: WorldSim, session: ClientSession): InventorySnapshot | undefined {
  const inv = sim.inventorySnapshot(session.playerId);
  const sig = inventorySignature(inv);
  if (inv === undefined || sig === session.lastInvSig) return undefined;
  session.lastInvSig = sig;
  return inv;
}

function drainSessionChat(viewChat: readonly ChatEntry[] | undefined, pending: ChatEntry[]): readonly ChatEntry[] | undefined {
  if (pending.length === 0) return viewChat;
  const adminChat = pending.splice(0);
  return [...(viewChat ?? []), ...adminChat];
}

function buildOptionalSnapshotFields(opts: {
  readonly sim: WorldSim; readonly session: ClientSession; readonly data: TickBroadcastData;
  readonly view: ReturnType<typeof filterSnapshotForPlayer>;
}) {
  const selfInventory = syncInventoryIfChanged(opts.sim, opts.session);
  const selfDiscovery = syncDiscoveryIfChanged(opts.sim, opts.session);
  const chatMessages = drainSessionChat(opts.view.chatMessages, opts.session.pendingAdminChat);
  const worldDeltaPatch = buildSessionDeltaPatch({ sim: opts.sim, session: opts.session, zoneId: opts.data.zoneId });
  return {
    ...(selfInventory ? { selfInventory } : {}),
    ...(selfDiscovery ? { selfDiscovery } : {}),
    ...buildHubSnapshotExtras(opts.sim, opts.session),
    ...(opts.session.isAdmin ? { selfAdmin: true } : {}),
    ...(chatMessages?.length ? { chatMessages: [...chatMessages] } : {}),
    ...(opts.view.webs ? { webs: opts.view.webs } : {}),
    ...(worldDeltaPatch ? { worldDeltaPatch } : {}),
  };
}

export function buildClientSnapshot(input: {
  readonly sim: WorldSim; readonly session: ClientSession; readonly data: TickBroadcastData; readonly onlinePlayers: number;
}): ServerMessage {
  const view = filterSnapshotForPlayer({ data: input.data, playerId: input.session.playerId });
  return {
    t: "snapshot", tick: input.sim.tick, dayPhase: input.sim.dayPhase, dayPaused: input.sim.dayPaused,
    actionAckSeq: input.sim.actionAckSeq(input.session.playerId), onlinePlayers: input.onlinePlayers, players: view.players,
    projectiles: view.projectiles, entities: view.entities, chests: view.chests, groundLoot: view.groundLoot, events: view.events,
    ...buildOptionalSnapshotFields({ ...input, view }),
  };
}

export function makeZoneBroadcastData(opts: {
  readonly sim: WorldSim; readonly zoneId: string; readonly includeEvents: boolean; readonly allChat: readonly ChatEntry[];
}): TickBroadcastData {
  const { sim, zoneId, includeEvents, allChat } = opts;
  const { projectiles, entities, chests, groundLoot, webs } = sim.zoneCombatSnapshots(zoneId, true);
  const players = sim.zoneSnapshots(zoneId);
  const playerIds = new Set(players.map((p) => p.id));
  const chatMessages = allChat.filter((m) => playerIds.has(m.senderId));
  const base: TickBroadcastData = {
    zoneId, players, projectiles, entities, chests, groundLoot, ...(webs ? { webs } : {}),
    events: includeEvents ? sim.drainZoneEvents(zoneId) : [],
    ...(chatMessages.length > 0 ? { chatMessages } : {}),
  };
  return { ...base, spatialIndex: populateSpatialBroadcastIndex(sharedSpatialIndex, base) };
}

function sendClientTickSnapshot(opts: {
  readonly ws: WebSocket; readonly session: ClientSession; readonly sim: WorldSim;
  readonly byZone: Map<string, TickBroadcastData>; readonly withEvents: boolean; readonly allChat: readonly ChatEntry[]; readonly onlinePlayers: number;
}): void {
  const { ws, session, sim, byZone, withEvents, allChat, onlinePlayers } = opts;
  if (ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) { session.cleanup(); return; }
  if (session.auditTracker) {
    syncPlayerProgressAudit({ audit: session.audit, ip: session.clientIp, player: sim.getPlayer(session.playerId), tracker: session.auditTracker });
  }
  const zId = sim.zones.zoneIdForPlayer(session.playerId);
  let data = byZone.get(zId);
  if (!data) { data = makeZoneBroadcastData({ sim, zoneId: zId, includeEvents: withEvents, allChat }); byZone.set(zId, data); }
  sendJson(ws, buildClientSnapshot({ sim, session, data, onlinePlayers }), () => {
    session.audit?.log({ category: "security", event: "slow_consumer", severity: "warn", ip: session.clientIp, accountId: session.accountId, detail: "Disconnected slow WebSocket consumer (>512 KiB buffered)", rejectedDelta: 1 });
  });
}

export function broadcastTickSnapshots(ctx: { readonly clients: Map<WebSocket, ClientSession>; readonly sim: WorldSim; readonly includeEvents?: boolean }): void {
  ctx.sim.drainCommands();
  const withEvents = ctx.includeEvents !== false;
  if (ctx.clients.size === 0) {
    if (withEvents) { ctx.sim.drainCombatEvents(); ctx.sim.drainChatMessages(); }
    return;
  }
  const allChat = withEvents ? ctx.sim.drainChatMessages() : [];
  const byZone = new Map<string, TickBroadcastData>();
  const onlinePlayers = Math.max(1, ctx.clients.size);
  for (const [ws, session] of ctx.clients) {
    sendClientTickSnapshot({ ws, session, sim: ctx.sim, byZone, withEvents, allChat, onlinePlayers });
  }
}

function handleAdminPacket(opts: {
  readonly msg: Extract<ClientMessage, { t: "admin" }>;
  readonly session: ClientSession; readonly sim: WorldSim; readonly authConfig: AdminAuthConfig;
}): void {
  const { msg, session, sim, authConfig } = opts;
  const playerName = sim.getPlayer(session.playerId)?.name;
  if (msg.action === "auth") {
    const ok = attemptAdminAuth(session, msg.token, authConfig);
    logAdminAuthResult({ audit: session.audit, ip: session.clientIp, accountId: session.accountId, playerName, ok });
    return;
  }
  if (!session.isAdmin) return;
  logInGameAdminAction({ audit: session.audit, ip: session.clientIp, accountId: session.accountId, playerName, action: msg.action });
  sim.handleAdminAction(session.playerId, { ...msg, action: msg.action });
}

function logAction(opts: { readonly session: ClientSession; readonly sim: WorldSim; readonly event: string; readonly detail: string }): void {
  logGameplayMilestone({ audit: opts.session.audit, ip: opts.session.clientIp, accountId: opts.session.accountId, playerName: opts.sim.getPlayer(opts.session.playerId)?.name, event: opts.event, detail: opts.detail });
}

function handleChatPacket(ctx: { readonly msg: Extract<ClientMessage, { t: "chat" }>; readonly session: ClientSession; readonly sim: WorldSim }): void {
  const { msg, session, sim } = ctx;
  const reply = session.isAdmin ? executeAdminSlashCommand(sim, session.playerId, msg.text) : null;
  if (!reply) {
    const sent = sim.sendChat(session.playerId, msg.text, msg.shout);
    if (sent) logAction({ session, sim, event: "player_chat", detail: sent.text.slice(0, 120) });
    return;
  }
  logAction({ session, sim, event: "admin_slash", detail: msg.text.slice(0, 120) });
  const p = sim.getPlayer(session.playerId);
  session.pendingAdminChat.push({ id: `adm-${Date.now()}`, senderId: session.playerId, senderName: "Admin", text: reply, shout: true, x: p?.x ?? 0, y: p?.y ?? 0, sentAtTick: sim.tick });
}

export function buildMessageHandlers(ctx: {
  readonly msg: ClientMessage; readonly session: ClientSession; readonly sim: WorldSim; readonly authConfig: AdminAuthConfig;
}): Record<ClientMessage["t"], () => void> {
  const { msg, session, sim, authConfig } = ctx;
  const { playerId } = session;
  return {
    hello: () => {},
    setAppearance: () => msg.t === "setAppearance" && sim.setAppearance(playerId, msg),
    input: () => msg.t === "input" && sim.queueInput(playerId, msg),
    respawn: () => { sim.respawnPlayer(playerId); logAction({ session, sim, event: "player_respawn", detail: "Respawned" }); },
    toggleTorch: () => sim.toggleTorch(playerId),
    setDayPhase: () => msg.t === "setDayPhase" && session.isAdmin && sim.setDayPhase(msg.dayPhase, msg.paused),
    selectHotbar: () => msg.t === "selectHotbar" && sim.selectHotbar(playerId, msg.slot),
    moveSlot: () => msg.t === "moveSlot" && sim.moveSlot(playerId, msg),
    equipArmor: () => msg.t === "equipArmor" && sim.equipArmor(playerId, msg),
    unequipArmor: () => msg.t === "unequipArmor" && sim.unequipArmor(playerId, msg),
    craft: () => { if (msg.t === "craft" && sim.craftRecipe(playerId, msg.recipeId)) logAction({ session, sim, event: "player_craft", detail: `Crafted ${msg.recipeId}` }); },
    openChest: () => msg.t === "openChest" && sim.handleChestAction(playerId, msg),
    chestTransfer: () => msg.t === "chestTransfer" && sim.handleChestAction(playerId, msg),
    chestTakeAll: () => msg.t === "chestTakeAll" && sim.handleChestAction(playerId, msg),
    placeStructure: () => { if (msg.t === "placeStructure" && sim.placeStructure(playerId, msg)) logAction({ session, sim, event: "player_build", detail: `Placed ${msg.itemId}` }); },
    dismantleStructure: () => { if (msg.t === "dismantleStructure" && sim.dismantleStructure(playerId, msg.structureId)) logAction({ session, sim, event: "player_dismantle", detail: `Dismantled ${msg.structureId}` }); },
    setRespawnBed: () => msg.t === "setRespawnBed" && sim.setRespawnBed(playerId, msg.structureId),
    pickupLoot: () => msg.t === "pickupLoot" && sim.pickupLoot(playerId, msg.lootId),
    dropItem: () => msg.t === "dropItem" && sim.dropItem(playerId, msg),
    useItem: () => msg.t === "useItem" && sim.useItem(playerId, msg.slotIndex),
    chat: () => msg.t === "chat" && handleChatPacket({ msg, session, sim }),
    ping: () => {},
    debugSpawn: () => msg.t === "debugSpawn" && session.isAdmin && !DUMMY_ENTITY_KINDS.has(msg.kind) && sim.debugSpawnNearPlayer(playerId, msg.kind as Exclude<typeof msg.kind, "dummy" | "slime-dummy" | "spar-dummy">, msg.count),
    admin: () => msg.t === "admin" && handleAdminPacket({ msg, session, sim, authConfig }),
    ...buildHubMessageHandlers({ msg, session, sim }),
  };
}
