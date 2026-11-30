/** Client-side Sanctuary Hub & Fog state mirror, offline/online RPC dispatch, and UI sync helpers. */
import { FLOOR_GUIDE_QUESTS, generateFloorBounties } from "@dc2d/content";
import {
  applyFogChunkDeltas, createEmptyStashSlots, createFogState, WorldChunkCache,
  type ActiveBountyState, type ActiveQuestState, type CityNpcSnapshot, type CityProgressSnapshot,
  type ClientMessage, type FogState, type InteriorId, type InventorySlot, type InventorySnapshot,
  type PlayerSnapshot, type ServerMessage, type WorldEvent,
} from "@dc2d/engine";

const OVERWORLD_ZONE_ID = "overworld";
import type { AudioEngine } from "../audio/audioEngine.js";
import type { HubModalController, HubUiCallbacks } from "../ui/hubs/hubModalController.js";
import { applyOfflineCityMessage, createDefaultCityProgress, createInitialOfflineCityNpcs } from "./offline/offlineCity.js";
import { applyOfflineBlacksmithOp, applyOfflineGiveGold, applyOfflineMerchantBuy, applyOfflineMerchantSell, applyOfflineObjectiveAction, applyOfflineStashMove } from "./offline/offlineHubs.js";
import { applyOfflineFloorAdmin, applyOfflineFloorMessage, createInitialClientFloorState, syncServerFloorSnapshot, type ClientFloorProgressState } from "./offline/offlineProgression.js";
import type { OfflineWorldController, OfflineStateSlice } from "./offline/offlineWorldController.js";
import type { AdminSendRequest, WorldViewState } from "./worldClientHelpers.js";

export interface ClientHubState {
  gold: number; fog: FogState; fogVersion: number; lastFogKey: string;
  stash: InventorySlot[]; bounties: ActiveBountyState[]; quests: ActiveQuestState[];
  zoneId: string; cityNpcs: CityNpcSnapshot[]; cityProgress: CityProgressSnapshot;
  floor: ClientFloorProgressState;
}

export interface CityCommitPayload {
  readonly inv: InventorySnapshot; readonly player?: PlayerSnapshot | undefined; readonly nextCache?: WorldChunkCache | undefined;
}

export interface HubActionClient {
  merchantBuy(offerId: string, count?: number): void;
  merchantSell(slotIndex: number): void;
  blacksmithReforge(slotIndex: number): void;
  blacksmithUpgrade(slotIndex: number): void;
  bountyAccept(bountyId: string): void;
  bountyClaim(bountyId: string): void;
  questAccept(questId: string): void;
  questClaim(questId: string): void;
  stashQuickMove(req: { readonly from: "stash" | "inv"; readonly slotIndex: number }): boolean;
  stashTakeAll(): boolean;
  enterDoor(interiorId: InteriorId): boolean;
  exitInterior(): boolean;
  dialogueAction(npcId: string, action: string, payload?: string): boolean;
  setNpcFocus(npcId: string | null): void;
  tavernBuy(offerId: string, count?: number): boolean;
  tavernRest(): boolean;
  giftNpc(npcId: string, slotIndex: number): boolean;
  claimSecret(secretId: string): boolean;
  minigameAction(req: { readonly game: "dice" | "archery" | "sparring"; readonly op: "start" | "reroll" | "doubleDown" | "stand" | "cancel"; readonly wager?: number; readonly value?: number }): boolean;
  buyCottage(): boolean;
  placeCottageDecor(decorId: string, x: number, y: number): boolean;
  removeCottageDecor(instanceId: string): boolean;
  pickPerk(perkId: string): boolean;
  insertKeystone(pedestalId: string): boolean;
  descendStairwell(): boolean;
}

export interface HubActionBridgeDeps {
  readonly isServer: () => boolean;
  readonly nextSeq: () => number;
  readonly send: (msg: ClientMessage) => void;
  readonly getOfflineCtx: () => {
    readonly hub: ClientHubState;
    readonly inv: InventorySnapshot;
    readonly player: PlayerSnapshot;
    readonly cache: WorldChunkCache;
    readonly worldSeed: number;
    readonly events: WorldEvent[];
  };
  readonly commitOfflineState: (res: CityCommitPayload) => void;
}

function buildDefaultBounties(worldSeed: number): ActiveBountyState[] {
  return generateFloorBounties(worldSeed).map((def) => ({
    id: def.id, title: def.title, description: def.summary, targetKind: def.targetKind ?? def.objectiveKind,
    progress: 0, required: def.targetCount, rewardGold: def.rewardGold,
    ...(def.rewardItem ? { rewardItemId: def.rewardItem.itemId, rewardCount: def.rewardItem.count } : {}),
    accepted: false, claimed: false,
  }));
}

function buildDefaultQuests(): ActiveQuestState[] {
  return FLOOR_GUIDE_QUESTS.map((def) => ({
    id: def.id, title: def.title, description: def.summary, dialogue: def.dialogue,
    hintText: "Explore outside Sanctuary to advance Floor Guide tasks.",
    progress: 0, required: def.targetCount, rewardGold: def.rewardGold,
    ...(def.rewardItem ? { rewardItemId: def.rewardItem.itemId, rewardCount: def.rewardItem.count } : {}),
    accepted: false, claimed: false,
  }));
}

export function createClientHubState(worldSeed: number): ClientHubState {
  return {
    gold: 0, fog: createFogState(), fogVersion: 0, lastFogKey: "",
    stash: createEmptyStashSlots(), bounties: buildDefaultBounties(worldSeed), quests: buildDefaultQuests(),
    zoneId: OVERWORLD_ZONE_ID, cityNpcs: createInitialOfflineCityNpcs(), cityProgress: createDefaultCityProgress(),
    floor: createInitialClientFloorState(worldSeed),
  };
}

export function resetClientHubState(hub: ClientHubState, worldSeed: number): void {
  hub.gold = 0; hub.fog = createFogState(); hub.fogVersion += 1; hub.lastFogKey = "";
  hub.stash = createEmptyStashSlots(); hub.bounties = buildDefaultBounties(worldSeed); hub.quests = buildDefaultQuests();
  hub.zoneId = OVERWORLD_ZONE_ID; hub.cityNpcs = createInitialOfflineCityNpcs(); hub.cityProgress = createDefaultCityProgress();
  hub.floor = createInitialClientFloorState(worldSeed);
}

function syncGoldFromSnapshot(
  hub: ClientHubState,
  msg: Extract<ServerMessage, { t: "snapshot" }>,
  localPlayer: PlayerSnapshot | undefined,
): void {
  const nextGold = msg.selfInventory?.gold ?? localPlayer?.gold;
  if (nextGold !== undefined) hub.gold = nextGold;
}

function syncCityHubFields(hub: ClientHubState, msg: Extract<ServerMessage, { t: "snapshot" }>): void {
  if (msg.zoneId) hub.zoneId = msg.zoneId;
  if (msg.cityNpcs) hub.cityNpcs = msg.cityNpcs.map((n) => ({ ...n }));
  else if (msg.floorState && msg.floorState.floorNumber !== 1 && hub.zoneId === OVERWORLD_ZONE_ID) hub.cityNpcs = [];
  if (msg.selfCityProgress) hub.cityProgress = { ...msg.selfCityProgress };
}

export function applyServerHubSnapshot(
  hub: ClientHubState,
  msg: Extract<ServerMessage, { t: "snapshot" }>,
  localPlayer: PlayerSnapshot | undefined,
): void {
  syncGoldFromSnapshot(hub, msg, localPlayer);
  if (msg.selfFogDelta?.length) { applyFogChunkDeltas(hub.fog, msg.selfFogDelta); hub.fogVersion += 1; }
  if (msg.selfStash) hub.stash = msg.selfStash.map((s) => (s ? { ...s } : null));
  if (msg.selfBounties) hub.bounties = msg.selfBounties.map((b) => ({ ...b }));
  if (msg.selfQuests) hub.quests = msg.selfQuests.map((q) => ({ ...q }));
  syncCityHubFields(hub, msg);
  syncServerFloorSnapshot(hub.floor, msg);
}

function dispatchOfflineMutation(
  deps: HubActionBridgeDeps,
  run: (ctx: ReturnType<HubActionBridgeDeps["getOfflineCtx"]>) => InventorySnapshot | null,
): boolean {
  const next = run(deps.getOfflineCtx());
  if (!next) return false;
  deps.commitOfflineState({ inv: next });
  return true;
}

function dispatchHubCall(
  deps: HubActionBridgeDeps,
  msg: ClientMessage,
  offlineRun: (ctx: ReturnType<HubActionBridgeDeps["getOfflineCtx"]>) => InventorySnapshot | null,
): boolean {
  if (deps.isServer()) { deps.send(msg); return true; }
  return dispatchOfflineMutation(deps, offlineRun);
}

function dispatchCityCall(deps: HubActionBridgeDeps, msg: ClientMessage): boolean {
  if (deps.isServer()) { deps.send(msg); return true; }
  const ctx = deps.getOfflineCtx();
  const res = applyOfflineCityMessage({ msg, hub: ctx.hub, cache: ctx.cache, player: ctx.player, inventory: ctx.inv, events: ctx.events });
  if (!res) return false;
  deps.commitOfflineState({ inv: res.inventory, player: res.player, nextCache: res.nextCache });
  return res.ok;
}

function dispatchFloorCall(deps: HubActionBridgeDeps, msg: ClientMessage): boolean {
  if (deps.isServer()) { deps.send(msg); return true; }
  const ctx = deps.getOfflineCtx();
  const res = applyOfflineFloorMessage({ state: ctx.hub.floor, msg, player: ctx.player, inventory: ctx.inv, cache: ctx.cache, worldSeed: ctx.worldSeed, events: ctx.events });
  if (!res.ok) return false;
  deps.commitOfflineState({ inv: res.inventory ?? ctx.inv, ...(res.player ? { player: res.player } : {}) });
  return true;
}

export function createHubActionClient(deps: HubActionBridgeDeps): HubActionClient {
  return {
    merchantBuy: (offerId, count = 1) => dispatchHubCall(deps, { t: "merchantBuy", offerId, count }, (ctx) => applyOfflineMerchantBuy(ctx, { offerId, count })),
    merchantSell: (slotIndex) => dispatchHubCall(deps, { t: "merchantSell", slotIndex }, (ctx) => applyOfflineMerchantSell(ctx, slotIndex)),
    blacksmithReforge: (slotIndex) => dispatchHubCall(deps, { t: "blacksmithReforge", slotIndex }, (ctx) => applyOfflineBlacksmithOp(ctx, { mode: "reforge", slotIndex })),
    blacksmithUpgrade: (slotIndex) => dispatchHubCall(deps, { t: "blacksmithUpgrade", slotIndex }, (ctx) => applyOfflineBlacksmithOp(ctx, { mode: "upgrade", slotIndex })),
    bountyAccept: (bountyId) => dispatchHubCall(deps, { t: "bountyAccept", bountyId }, (ctx) => applyOfflineObjectiveAction(ctx, { pool: "bounty", mode: "accept", id: bountyId })),
    bountyClaim: (bountyId) => dispatchHubCall(deps, { t: "bountyClaim", bountyId }, (ctx) => applyOfflineObjectiveAction(ctx, { pool: "bounty", mode: "claim", id: bountyId })),
    questAccept: (questId) => dispatchHubCall(deps, { t: "questAccept", questId }, (ctx) => applyOfflineObjectiveAction(ctx, { pool: "quest", mode: "accept", id: questId })),
    questClaim: (questId) => dispatchHubCall(deps, { t: "questClaim", questId }, (ctx) => applyOfflineObjectiveAction(ctx, { pool: "quest", mode: "claim", id: questId })),
    stashQuickMove: (req) => dispatchHubCall(deps, { t: "stashQuickMove", from: req.from, slotIndex: req.slotIndex }, (ctx) => applyOfflineStashMove(ctx, req)),
    stashTakeAll: () => dispatchHubCall(deps, { t: "stashTakeAll" }, (ctx) => applyOfflineStashMove(ctx, "takeAll")),
    enterDoor: (interiorId) => dispatchCityCall(deps, { t: "enterDoor", interiorId }),
    exitInterior: () => dispatchCityCall(deps, { t: "exitInterior" }),
    dialogueAction: (npcId, action, payload) => dispatchCityCall(deps, { t: "dialogueAction", npcId, action, ...(payload ? { payload } : {}) }),
    setNpcFocus: (npcId) => { dispatchCityCall(deps, { t: "npcFocus", npcId }); },
    tavernBuy: (offerId, count = 1) => dispatchCityCall(deps, { t: "tavernBuy", offerId, count }),
    tavernRest: () => dispatchCityCall(deps, { t: "tavernRest" }),
    giftNpc: (npcId, slotIndex) => dispatchCityCall(deps, { t: "giftNpc", npcId, slotIndex }),
    claimSecret: (secretId) => dispatchCityCall(deps, { t: "claimSecret", secretId }),
    minigameAction: (req) => dispatchCityCall(deps, { t: "minigameAction", ...req }),
    buyCottage: () => dispatchCityCall(deps, { t: "buyCottage" }),
    placeCottageDecor: (decorId, x, y) => dispatchCityCall(deps, { t: "placeCottageDecor", decorId, x, y }),
    removeCottageDecor: (instanceId) => dispatchCityCall(deps, { t: "removeCottageDecor", instanceId }),
    pickPerk: (perkId) => dispatchFloorCall(deps, { t: "pickPerk", perkId }),
    insertKeystone: (pedestalId) => dispatchFloorCall(deps, { t: "insertKeystone", pedestalId }),
    descendStairwell: () => dispatchFloorCall(deps, { t: "descendStairwell" }),
  };
}

export function buildHubUiCallbacks(client: HubActionClient, audio: AudioEngine): HubUiCallbacks {
  return {
    onMerchantBuy: (offerId, count) => { client.merchantBuy(offerId, count); audio.playUi("click"); },
    onMerchantSell: (slotIndex) => { client.merchantSell(slotIndex); audio.playUi("click"); },
    onBlacksmithReforge: (slotIndex) => { client.blacksmithReforge(slotIndex); audio.playUi("craft"); },
    onBlacksmithUpgrade: (slotIndex) => { client.blacksmithUpgrade(slotIndex); audio.playUi("craft"); },
    onBountyAccept: (bountyId) => { client.bountyAccept(bountyId); audio.playUi("open"); },
    onBountyClaim: (bountyId) => { client.bountyClaim(bountyId); audio.playUi("discover"); },
    onQuestAccept: (questId) => { client.questAccept(questId); audio.playUi("open"); },
    onQuestClaim: (questId) => { client.questClaim(questId); audio.playUi("discover"); },
    onStashQuickMove: (req) => { client.stashQuickMove(req); audio.playUi("click"); },
    onStashTakeAll: () => { client.stashTakeAll(); audio.playUi("equip"); },
    onTavernBuy: (offerId, count) => { client.tavernBuy(offerId, count); audio.playUi("click"); },
    onTavernRest: () => { client.tavernRest(); audio.playUi("discover"); },
    onMinigameAction: (req) => { client.minigameAction(req); audio.playUi("click"); },
    onBuyCottage: () => { client.buyCottage(); audio.playUi("discover"); },
    onPlaceCottageDecor: (decorId, x, y) => { client.placeCottageDecor(decorId, x, y); audio.playUi("equip"); },
    onRemoveCottageDecor: (id) => { client.removeCottageDecor(id); audio.playUi("click"); },
    onGiftNpc: (npcId, slotIndex) => { client.giftNpc(npcId, slotIndex); audio.playUi("discover"); },
  };
}

export function syncHubOverlayFrame(opts: {
  readonly hubs: HubModalController;
  readonly view: WorldViewState;
  readonly events: readonly WorldEvent[];
  readonly nowMs?: number | undefined;
}): void {
  const local = opts.view.players.find((p) => p.id === opts.view.localPlayerId);
  opts.hubs.sync({
    inv: opts.view.inventory, gold: opts.view.gold, worldSeed: opts.view.cache.worldSeed,
    stash: opts.view.stash, bounties: opts.view.bounties, quests: opts.view.quests,
    zoneId: opts.view.zoneId, cityProgress: opts.view.cityProgress,
    playerPos: local ? { x: local.x, y: local.y } : undefined,
    localPlayer: local, entities: opts.view.entities, events: opts.events,
    cityNpcs: opts.view.cityNpcs, nowMs: opts.nowMs ?? performance.now(),
  });
  if (!opts.hubs.isOpen()) return;
  for (const ev of opts.events) {
    if (ev.kind === "hubNotice" && ev.label) opts.hubs.showNotice(ev.label);
  }
}

function applyOfflineFloorMut(opts: { readonly req: AdminSendRequest; readonly slice: OfflineStateSlice; readonly commitPlayer?: ((p: PlayerSnapshot) => void) | undefined }): boolean {
  if (!opts.slice.hub) return false;
  const nextP = applyOfflineFloorAdmin({ state: opts.slice.hub.floor, sub: opts.req.subAction ?? "info", arg: opts.req.itemId, value: opts.req.value, player: opts.slice.player, cache: opts.slice.cache, worldSeed: opts.slice.cache.worldSeed, events: opts.slice.events });
  opts.commitPlayer?.(nextP);
  return true;
}

export function tryOfflineAdminMutation(opts: {
  readonly req: AdminSendRequest;
  readonly offline: OfflineWorldController;
  readonly slice: OfflineStateSlice;
  readonly commit: (inv: InventorySnapshot) => void;
  readonly commitPlayer?: ((player: PlayerSnapshot) => void) | undefined;
}): boolean {
  const { req, offline, slice, commit } = opts;
  if (req.action === "give" && req.itemId) { commit(offline.giveItem(slice, req.itemId, req.count ?? 1)); return true; }
  if (req.action === "giveGold" && slice.hub) { commit(applyOfflineGiveGold({ hub: slice.hub, inv: slice.inventory, player: slice.player, events: slice.events }, req.count ?? 200)); return true; }
  return req.action === "floor" ? applyOfflineFloorMut(opts) : false;
}
