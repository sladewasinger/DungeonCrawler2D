/** Authoritative 20 Hz overworld simulation state. */
import {
  DAY_DURATION_SECONDS, HOTBAR_SLOT_COUNT, exportAllFogDeltas, sanitizeCharacterAppearance, wrapDayPhase,
  type ArmorSlotKey, type CharacterAppearance, type ChatEntry, type ClientMessage, type DiscoveryStateSnapshot,
  type DropItemRequest, type FogChunkDelta, type InventorySnapshot, type PlayerSnapshot,
  type WorldChunkCache, type WorldDeltaSnapshot, type WorldEvent,
} from "@dc2d/engine";
import { ProximityChatManager } from "./chat/proximityChat.js";
import { CityCoordinator } from "./city/cityCoordinator.js";
import type { CombatWorld } from "./combatSim.js";
import { WorldHubCoordinator, attachHubCombatHooks } from "./hubs/hubCoordinator.js";
import { FloorCoordinator, type FloorCoordinatorHost } from "./progression/floorCoordinator.js";
import {
  applyLoadoutEntries, buildInventorySnapshot, craftPlayerRecipe, equipPlayerArmor,
  isPlayerNearCampfire, isPlayerNearWorkbench, movePlayerInventorySlot, unequipPlayerArmor,
} from "./playerInventory.js";
import { normalizeOwnerKey } from "./survival/campStructures.js";
import type { PersistedPlayerRecord, PersistedWorldFile } from "./survival/persistenceStore.js";
import { SqliteWorldStore } from "./persistence/sqliteWorldStore.js";
import { queuePlayerActionInputs, updatePlayerFogOfWar } from "./survival/playerStepHelper.js";
import { applyPlayerAimInput, buildPlayerSnapshotRecord } from "./survival/playerSurvivalState.js";
import {
  buildFullWorldSaveSnapshot, createInitialSimPlayer, hydratePlayerProfileIfFound, loadWorldPersistence,
  persistPlayerSnapshotRecord, resolveSessionAuth, type SessionAuthResult, type SimPlayer,
} from "./survival/worldPersistenceSync.js";
import { executeFullWorldReset } from "./survival/worldResetHelper.js";
import { AccountRestrictionManager } from "./admin/accountRestrictions.js";
import type { AdminAuditProvider, AdminMaintenanceHost } from "./admin/adminMaintenance.js";
import { OVERWORLD_ZONE_ID, ZoneManager } from "./zones/zoneManager.js";

export type { SimPlayer } from "./survival/worldPersistenceSync.js";
const TICK_RATE = 20;
const INITIAL_DAY_PHASE = 0.62;
const MAX_QUEUED_COMMANDS = 4096;
export { TICK_RATE };

type PlayerInputCmd = { readonly seq: number; readonly moveX: number; readonly moveY: number; readonly aimX?: number | undefined; readonly aimY?: number | undefined; readonly jump?: boolean | undefined; readonly attack?: boolean | undefined; readonly attackHold?: boolean | undefined; readonly bowDraw?: boolean | undefined; readonly bowRelease?: boolean | undefined; readonly block?: boolean | undefined; readonly dodge?: boolean | undefined; readonly dodgeDirX?: number | undefined; readonly dodgeDirY?: number | undefined; readonly crouch?: boolean | undefined; readonly throwPebble?: boolean | undefined; readonly interact?: boolean | undefined };

export class WorldSim {
  readonly zones: ZoneManager;
  readonly hubs: WorldHubCoordinator;
  readonly city: CityCoordinator;
  readonly floor: FloorCoordinator;
  readonly chat = new ProximityChatManager();
  private readonly playersById = new Map<string, SimPlayer>();
  private readonly activeByAccountId = new Map<string, string>();
  private readonly commandQueue: (() => void)[] = [];
  readonly persistence: SqliteWorldStore;
  readonly restrictions: AccountRestrictionManager;
  private readonly savedProfiles: Map<string, PersistedPlayerRecord>;
  private lastSavedDeltaRev = 0;
  private nextPlayerNum = 1;
  tick = 0;
  worldClockSec = 0;
  dayPhase = INITIAL_DAY_PHASE;
  dayPaused = false;

  get cache(): WorldChunkCache { return this.zones.defaultZone.cache; }
  get combat(): CombatWorld { return this.zones.defaultZone.combat; }
  private zoneFor(playerId: string) { return this.zones.zoneForPlayer(playerId); }
  private floorHost(): FloorCoordinatorHost {
    return {
      worldSeed: this.worldSeed, combat: this.combat, cache: this.cache,
      getPlayer: (id) => this.playersById.get(id), activePlayers: () => this.playersById.values(), persistPlayer: (p) => this.persistPlayer(p),
    };
  }

  constructor(
    readonly worldSeed = 1337,
    options?: {
      readonly persistencePath?: string | undefined; readonly maxClients?: number | undefined;
      readonly floorDurationSec?: number | undefined; readonly hardcore?: boolean | undefined;
    },
  ) {
    const maxCachedChunks = Math.max(512, (options?.maxClients ?? 32) * 16);
    this.zones = new ZoneManager({ worldSeed, maxCachedChunks });
    this.hubs = new WorldHubCoordinator(worldSeed);
    this.city = new CityCoordinator(this.zones, worldSeed);
    this.floor = new FloorCoordinator({ worldSeed, floorDurationSec: options?.floorDurationSec, hardcore: options?.hardcore });
    this.persistence = new SqliteWorldStore(options?.persistencePath);
    this.restrictions = new AccountRestrictionManager(this.persistence);
    this.savedProfiles = loadWorldPersistence({ store: this.persistence, worldSeed, onHydrate: (file) => this.hydrateWorldFile(file) });
    attachHubCombatHooks({ combat: this.combat, hubs: this.hubs, playerForId: (id) => this.playersById.get(id) });
    this.city.attachCombatHooks({
      combat: this.combat,
      lookupPlayer: (id) => this.playersById.get(id),
      pushZoneEvent: (id, ev) => this.zoneFor(id).combat.pushEvent(ev),
    });
    this.floor.attachCombatHooks(this.floorHost());
  }

  private hydrateWorldFile(file: PersistedWorldFile): void {
    this.dayPhase = file.dayPhase;
    this.dayPaused = Boolean(file.dayPaused);
    this.worldClockSec = file.worldClockSec ?? 0;
    this.combat.harvester.importDepleted(file.depleted, this.cache);
    this.combat.structures.importState({ structures: file.structures, beds: file.beds, cache: this.cache, loot: this.combat.ecology.loot });
    this.combat.ecology.loot.importChests(file.chests);
    this.floor.hydrateWorldDeltas(file, this.cache);
    this.lastSavedDeltaRev = this.cache.deltaRevision();
  }

  private persistPlayer(p: SimPlayer, evictIfPersisted = false): void {
    persistPlayerSnapshotRecord({
      host: { savedProfiles: this.savedProfiles, store: this.persistence },
      player: p,
      discovery: this.combat.discovery.snapshotFor(p.id),
      hubExtras: { ...this.hubs.exportAccountExtras(p.accountId), cityProgress: this.city.exportAccount(p.accountId) },
      evictIfPersisted,
    });
  }

  offlineProfileCount(): number { return this.savedProfiles.size; }
  closePersistence(): void { this.persistence.close(); }

  authenticateSession(req?: { readonly accountId?: string | undefined; readonly resumeToken?: string | undefined }): SessionAuthResult {
    return resolveSessionAuth({ savedProfiles: this.savedProfiles, store: this.persistence, ...req });
  }

  private activatePlayer(player: SimPlayer, accountId: string, persistNew: boolean): void {
    this.zones.assignPlayer(player, OVERWORLD_ZONE_ID);
    this.playersById.set(player.id, player);
    this.activeByAccountId.set(accountId, player.id);
    hydratePlayerProfileIfFound({ host: { savedProfiles: this.savedProfiles, store: this.persistence }, player, onHydrateDiscovery: (id, d) => this.combat.discovery.hydratePlayer(id, d), onHydrateHubs: (acct, saved) => { this.hubs.hydrateAccount(acct, saved); this.city.hydrateAccount(acct, saved.cityProgress); } });
    updatePlayerFogOfWar(player, this.dayPhase);
    if (persistNew && !this.savedProfiles.has(accountId)) this.persistPlayer(player);
  }

  addPlayer(
    name: string,
    appearance?: CharacterAppearance,
    auth?: { readonly accountId: string; readonly tokenHash?: string | undefined; readonly onEvict?: (oldPlayerId: string) => void },
  ): string {
    const accountId = auth?.accountId ?? normalizeOwnerKey(name);
    const existingId = this.activeByAccountId.get(accountId);
    if (existingId) { auth?.onEvict?.(existingId); this.removePlayer(existingId); }
    const id = `p${this.nextPlayerNum++}`;
    const player = createInitialSimPlayer({ id, accountId, tokenHash: auth?.tokenHash, name, appearance, activeCount: this.playersById.size });
    this.activatePlayer(player, accountId, Boolean(auth?.tokenHash));
    return id;
  }

  removePlayer(playerId: string): void {
    this.city.npcs.releasePlayerFocus(playerId);
    const p = this.playersById.get(playerId);
    if (p) {
      if (this.activeByAccountId.get(p.accountId) === p.id) this.activeByAccountId.delete(p.accountId);
      this.persistPlayer(p, true);
      this.zoneFor(playerId).combat.pushEvent({ kind: "playerLeave", x: p.x, y: p.y, actorId: p.id });
    }
    this.playersById.delete(playerId);
    this.chat.removePlayer(playerId);
    this.zones.removePlayer(playerId);
  }
  getPlayer(playerId: string): SimPlayer | undefined { return this.playersById.get(playerId); }
  markPersistenceDirty(): void { this.persistence.markDirty(); }
  discoverySnapshot(playerId: string): DiscoveryStateSnapshot { return this.combat.discovery.snapshotFor(playerId); }
  sendChat(playerId: string, text: string, shout?: boolean): ChatEntry | null { const p = this.playersById.get(playerId); return p ? this.chat.sendMessage({ senderId: p.id, senderName: p.name, x: p.x, y: p.y, rawText: text, shout, tick: this.tick }) : null; }
  useItem(playerId: string, slotIndex: number): void { const p = this.playersById.get(playerId); if (p && this.zoneFor(playerId).combat.useItemSlot(p, slotIndex)) this.persistPlayer(p); }
  drainChatMessages(): ChatEntry[] { return this.chat.drainMessages(); }
  setPlayerName(playerId: string, name: string): void { const p = this.playersById.get(playerId); if (p) p.name = name.trim().slice(0, 24) || p.name; }

  setAppearance(playerId: string, req: { readonly name?: string | undefined; readonly appearance: CharacterAppearance }): void {
    const p = this.playersById.get(playerId); if (!p) return;
    if (req.name) p.name = req.name.trim().slice(0, 24) || p.name;
    p.appearance = sanitizeCharacterAppearance(req.appearance); this.persistPlayer(p);
  }

  queueInput(playerId: string, input: PlayerInputCmd): void {
    const p = this.playersById.get(playerId);
    if (!p || input.seq <= p.lastAckSeq || input.seq > p.lastAckSeq + 1024) return;
    p.moveX = input.moveX; p.moveY = input.moveY; p.lastAckSeq = input.seq;
    p.crouching = Boolean(input.crouch) && !input.dodge && !input.jump;
    queuePlayerActionInputs(p, input);
    applyPlayerAimInput(p, input);
  }

  respawnPlayer(playerId: string): void { const p = this.playersById.get(playerId); if (p) this.zoneFor(playerId).combat.respawnPlayerNow(p, this.combat.structures.respawnPointFor(p.accountId)); }
  toggleTorch(playerId: string): void { const p = this.playersById.get(playerId); if (p) p.torchLit = !p.torchLit; }
  setDayPhase(dayPhase: number, paused?: boolean): void { this.dayPhase = wrapDayPhase(dayPhase); if (paused !== undefined) this.dayPaused = paused; }
  ackActionSeq(playerId: string, seq?: number): void { const p = this.playersById.get(playerId); if (p && seq !== undefined && seq > p.lastActionAckSeq && seq <= p.lastActionAckSeq + 1024) p.lastActionAckSeq = seq; }
  actionAckSeq(playerId: string): number { return this.playersById.get(playerId)?.lastActionAckSeq ?? 0; }
  selectHotbar(playerId: string, slot: number): void { const p = this.playersById.get(playerId); if (p && slot >= -1 && slot < HOTBAR_SLOT_COUNT) p.selectedHotbar = slot; }
  grantPlayerItems(playerId: string, entries: readonly { readonly slot: number; readonly itemId: string; readonly count: number }[]): void { const p = this.playersById.get(playerId); if (p) applyLoadoutEntries(p.inventory, entries); }
  moveSlot(playerId: string, move: { readonly from: number; readonly to: number }): void { const p = this.playersById.get(playerId); if (p && movePlayerInventorySlot(p.inventory, move)) this.persistPlayer(p); }
  equipArmor(playerId: string, req: { readonly slotIndex: number; readonly targetArmor?: ArmorSlotKey | undefined }): void {
    const p = this.playersById.get(playerId);
    const u = p ? equipPlayerArmor(p.inventory, req) : null;
    if (p && u) { p.inventory = u; this.persistPlayer(p); }
  }
  unequipArmor(playerId: string, req: { readonly armorSlot: ArmorSlotKey; readonly targetSlot?: number | undefined }): void {
    const p = this.playersById.get(playerId);
    const u = p ? unequipPlayerArmor(p.inventory, req) : null;
    if (p && u) { p.inventory = u; this.persistPlayer(p); }
  }
  craftRecipe(playerId: string, recipeId: string): boolean {
    const p = this.playersById.get(playerId);
    const zc = p ? this.zoneFor(playerId).cache : null;
    const u = p && zc ? craftPlayerRecipe(p.inventory, { recipeId, nearCampfire: isPlayerNearCampfire(zc, p), nearWorkbench: isPlayerNearWorkbench(zc, p) }) : null;
    if (!p || !u) return false;
    p.inventory = u; this.persistPlayer(p); return true;
  }
  placeStructure(playerId: string, req: { readonly itemId: string; readonly x: number; readonly y: number; readonly rotation?: number | undefined }): boolean { const p = this.playersById.get(playerId); const ok = p ? this.zoneFor(playerId).combat.placeStructure({ player: p, playerName: p.name, accountId: p.accountId, ...req }) : false; if (p && ok) this.persistPlayer(p); return ok; }
  dismantleStructure(playerId: string, structureId: string): boolean { const p = this.playersById.get(playerId); const ok = p ? this.zoneFor(playerId).combat.dismantleStructure({ player: p, playerName: p.name, accountId: p.accountId, structureId }) : false; if (p && ok) this.persistPlayer(p); return ok; }
  setRespawnBed(playerId: string, structureId: string): boolean { const p = this.playersById.get(playerId); return p ? this.zoneFor(playerId).combat.setRespawnBed({ player: p, playerName: p.name, accountId: p.accountId, structureId }) : false; }
  worldDeltaSnapshot(): WorldDeltaSnapshot { return this.cache.worldDeltaSnapshot(); }
  private buildSaveSnapshot() { return buildFullWorldSaveSnapshot({ worldSeed: this.worldSeed, dayPhase: this.dayPhase, dayPaused: this.dayPaused, worldClockSec: this.worldClockSec, floorNumber: this.floor.clock.floorNumber, collapseRemainingSec: this.floor.clock.remainingSec, stairwellUnlocked: this.floor.clock.stairwellUnlocked, sim: this, savedProfiles: this.savedProfiles, activePlayers: this.playersById.values(), beds: this.combat.structures.exportState().beds }); }
  savePersistenceNow(): void { this.persistence.saveNow(this.buildSaveSnapshot()); }
  debugSpawnNearPlayer(playerId: string, kind: Parameters<CombatWorld["debugSpawnNearPlayer"]>[1], count = 1): void { const p = this.playersById.get(playerId); if (p) this.zoneFor(playerId).combat.debugSpawnNearPlayer(p, kind, count); }
  adminMaintenanceHost(kickByAccountId?: (accountId: string, code?: number, reason?: string) => boolean, audit?: AdminAuditProvider): AdminMaintenanceHost {
    return { sim: this, savedProfiles: this.savedProfiles, store: this.persistence, activePlayers: () => this.playersById.values(), playerByAccountId: (acct) => { const pid = this.activeByAccountId.get(acct); return pid ? this.playersById.get(pid) : undefined; }, zoneIdFor: (id) => this.zones.zoneIdForPlayer(id), persistPlayer: (p) => this.persistPlayer(p), kickByAccountId, audit };
  }
  handleAdminAction(playerId: string, req: Parameters<CombatWorld["handleAdminAction"]>[1]): void {
    const p = this.playersById.get(playerId);
    if (!p) return;
    if (req.action === "resetWorld") { executeFullWorldReset({ sim: this, savedProfiles: this.savedProfiles, store: this.persistence, players: this.playersById.values() }); return; }
    if (req.action === "floor") { this.floor.runCommand({ host: this.floorHost(), player: p, sub: req.subAction ?? "info", rawArg: req.itemId, value: req.value }); this.persistPlayer(p); return; }
    if (this.zoneFor(playerId).combat.handleAdminAction(p, req)) this.persistPlayer(p);
  }
  handleFloorSlash(playerId: string, args: readonly string[]): string {
    const p = this.playersById.get(playerId);
    if (!p) return "Player not found.";
    const reply = this.floor.runCommand({ host: this.floorHost(), player: p, sub: args[0] ?? "info", rawArg: args[1] }); this.persistPlayer(p); return reply;
  }
  handleFloorMessage(playerId: string, msg: ClientMessage): boolean { const p = this.playersById.get(playerId); return p ? this.floor.handleMessage({ msg, player: p, host: this.floorHost() }) : false; }
  bossHudFor(playerId: string) { const p = this.playersById.get(playerId); return p ? this.floor.boss.hudForPlayer(p, this.combat.ecology) : undefined; }
  private dispatchZoneMsg(playerId: string, res: { readonly mut: boolean; readonly ev: WorldEvent[]; readonly p: SimPlayer }): boolean {
    for (const e of res.ev) this.zoneFor(playerId).combat.pushEvent(e); if (res.mut) this.persistPlayer(res.p); return res.mut;
  }
  handleChestAction(playerId: string, req: Parameters<CombatWorld["handleChestRequest"]>[1]): void { const p = this.playersById.get(playerId); if (p) { this.zoneFor(playerId).combat.handleChestRequest(p, req); this.persistPlayer(p); } }
  handleHubMessage(playerId: string, msg: ClientMessage): boolean { const p = this.playersById.get(playerId); const ev: WorldEvent[] = []; const zc = p ? this.zoneFor(playerId).cache : null; return p && zc ? this.dispatchZoneMsg(playerId, { mut: this.hubs.handleMessage({ msg, player: p, cache: zc, events: ev, getAffinity: (id) => this.city.mysteries.getAffinity(p.accountId, id), findNearbyNpc: (role) => this.city.npcs.findNearbyNpc({ zoneId: zc.zoneId, x: p.x, y: p.y, role, maxDist: 4.5, requireInShop: role === "merchant" || role === "blacksmith" }) }), ev, p }) : false; }
  handleCityMessage(playerId: string, msg: ClientMessage, isAdmin?: boolean): boolean { const p = this.playersById.get(playerId); const ev: WorldEvent[] = []; return p ? this.dispatchZoneMsg(playerId, { mut: this.city.handleMessage({ msg, player: p, events: ev, isAdmin }), ev, p }) : false; }
  drainFogDeltas(playerId: string): FogChunkDelta[] { const p = this.playersById.get(playerId); return p ? p.pendingFogDeltas.splice(0) : []; }
  fullFogDeltas(playerId: string): FogChunkDelta[] { const p = this.playersById.get(playerId); if (!p) return []; p.pendingFogDeltas.splice(0); return exportAllFogDeltas(p.fog); }
  pickupLoot(playerId: string, lootId?: string): void { const p = this.playersById.get(playerId); if (p && this.zoneFor(playerId).combat.pickupLoot(p, lootId)) this.persistPlayer(p); }
  dropItem(playerId: string, req: DropItemRequest): void { const p = this.playersById.get(playerId); if (p && this.zoneFor(playerId).combat.dropPlayerItem(p, req)) this.persistPlayer(p); }
  inventorySnapshot(playerId: string): InventorySnapshot | undefined { const p = this.playersById.get(playerId); if (!p) return undefined; const zc = this.zoneFor(playerId).cache; return buildInventorySnapshot({ state: p.inventory, selectedHotbar: p.selectedHotbar, gold: p.gold, nearCampfire: isPlayerNearCampfire(zc, p), nearWorkbench: isPlayerNearWorkbench(zc, p), ackSeq: p.lastActionAckSeq }); }
  enqueueCommand(cmd: () => void): void { if (this.commandQueue.length < MAX_QUEUED_COMMANDS) this.commandQueue.push(cmd); }
  drainCommands(): void { if (this.commandQueue.length > 0) for (const cmd of this.commandQueue.splice(0)) cmd(); }
  private flushCityEvents(events: readonly WorldEvent[]): void {
    for (const e of events) {
      const p = e.actorId ? this.playersById.get(e.actorId) : undefined;
      (p ? this.zoneFor(p.id) : this.zones.defaultZone).combat.pushEvent(e);
    }
  }

  step(dtSeconds = 1 / TICK_RATE): void {
    this.drainCommands(); this.tick += 1; this.worldClockSec += dtSeconds;
    if (!this.dayPaused) this.dayPhase = wrapDayPhase(this.dayPhase + dtSeconds / DAY_DURATION_SECONDS);
    this.chat.step(dtSeconds);
    const cityEvents: WorldEvent[] = [];
    this.city.step({ dtSeconds, dayPhase: this.dayPhase, playerLookup: (acct) => { const id = this.activeByAccountId.get(acct); return id ? this.playersById.get(id) : undefined; }, events: cityEvents });
    this.flushCityEvents(cityEvents);
    if (this.zones.stepActiveZones({ dtSeconds, dayPhase: this.dayPhase, worldClockSec: this.worldClockSec })) this.persistence.markDirty();
    if (this.playersById.size > 0) this.floor.step({ dtSeconds, host: this.floorHost() });
    if (this.cache.deltaRevision() !== this.lastSavedDeltaRev) { this.lastSavedDeltaRev = this.cache.deltaRevision(); this.persistence.markDirty(); }
    this.persistence.maybeFlush(Date.now(), () => this.buildSaveSnapshot());
  }
  combatSnapshots(redactUnopened = false) { return this.combat.snapshots(redactUnopened); }
  zoneCombatSnapshots(zoneId: string, redactUnopened = false) { return (this.zones.getZone(zoneId) ?? this.zones.defaultZone).combat.snapshots(redactUnopened); }
  drainCombatEvents(): WorldEvent[] { return this.combat.drainEvents(); }
  drainZoneEvents(zoneId: string): WorldEvent[] { return (this.zones.getZone(zoneId) ?? this.zones.defaultZone).combat.drainEvents(); }
  zoneSnapshots(zoneId: string): PlayerSnapshot[] { const z = this.zones.getZone(zoneId) ?? this.zones.defaultZone; return Array.from(z.players.values(), (p) => { const bed = this.combat.structures.respawnPointFor(p.accountId); return buildPlayerSnapshotRecord(p, { hasBedRespawn: bed !== null, ...(bed ? { respawnBedPos: { x: bed.x, y: bed.y } } : {}), bubble: this.chat.activeBubbleFor(p.id), cache: z.cache, gold: p.gold }); }); }
  snapshots(): PlayerSnapshot[] { return this.zoneSnapshots(OVERWORLD_ZONE_ID); }
}
