/** Offline preview simulation parity for Havenhold NPCs, Pocket Interiors, Mysteries, and Secrets. */
import {
  CITY_MYSTERIES, CITY_NPC_ROSTER, CITY_SECRETS, TAVERN_REST_COST,
  applyAffinityDiscount, findTavernOffer, getCityNpcDef, getCitySecretDef, maxStackForItem,
} from "@dc2d/content";
import {
  WorldChunkCache, evaluateArcheryReward, getHeroDoorById, getInteriorSpec,
  insertIntoSlots, makeSlotItem, removeFromSlot,
  type CityNpcSnapshot, type CityProgressSnapshot, type ClientMessage, type InteriorId,
  type InventorySnapshot, type PlayerSnapshot, type WorldEvent,
} from "@dc2d/engine";
import { setOfflineNpcFocus, stepOfflineNpcRoster, turnOfflineNpcToward } from "./offlineCityNpcState.js";
export { turnOfflineNpcToward };
import type { ClientHubState } from "../hubClientBridge.js";
import {
  COTTAGE_ZONE_ID, ERR_NOT_ENOUGH_GOLD, handleOfflineHousingMessage, handleOfflineMinigameMessage,
  pushCityNotice, reclaimOfflineLoanedBow, type OfflineActivityResult,
} from "./offlineCityActivities.js";
import { consumeGold } from "./offlineHubs.js";
import { applyOfflineTownJob, applyOfflineTownService } from "./offlineTownServices.js";

const OVERWORLD_ZONE_ID = "overworld";

export function createDefaultCityProgress(): CityProgressSnapshot {
  return { affinities: {}, mysteries: {}, discoveredSecrets: [], ownsCottage: false, cottageFurniture: [] };
}

export function createInitialOfflineCityNpcs(): CityNpcSnapshot[] {
  return CITY_NPC_ROSTER.map((def) => {
    const pt = def.dayRoute[0]!;
    return {
      id: def.id, name: def.name, title: def.title, role: def.role,
      x: pt.x, y: pt.y, facingX: 0, facingY: 1, moving: false, zoneId: pt.zoneId,
      appearance: def.appearance, ambientLine: def.ambientLines[0], voiceId: def.id, affinity: 0,
    };
  });
}

export function findCitySecretNear(zoneId: string, x: number, y: number): string | null {
  for (const s of CITY_SECRETS) {
    if (s.zoneId === zoneId && Math.hypot(s.x - x, s.y - y) <= 2.4) return s.id;
  }
  return null;
}

function resolveStageMatch(opts: {
  readonly stage: number; readonly completed: boolean; readonly def: (typeof CITY_MYSTERIES)[number];
  readonly npcId?: string | undefined; readonly secretId?: string | undefined;
}): boolean {
  if (opts.completed) return false;
  if (opts.stage === 0) return opts.npcId === opts.def.startNpcId;
  const st = opts.def.stages[opts.stage - 1];
  return Boolean(st && ((opts.npcId && st.targetNpcId === opts.npcId) || (opts.secretId && st.targetSecretId === opts.secretId)));
}

function grantMysteryReward(opts: {
  readonly def: (typeof CITY_MYSTERIES)[number]; readonly hub: ClientHubState;
  readonly inv: InventorySnapshot; readonly player: PlayerSnapshot; readonly events: WorldEvent[];
}): InventorySnapshot {
  const { def, hub, player, events } = opts;
  let inv = opts.inv;
  hub.cityProgress = { ...hub.cityProgress, mysteries: { ...hub.cityProgress.mysteries, [def.id]: { stage: def.stages.length, completed: true } } };
  hub.gold += def.rewardGold;
  if (def.rewardItem) {
    const slots = [...inv.slots];
    insertIntoSlots(slots, makeSlotItem(def.rewardItem.itemId, def.rewardItem.count), maxStackForItem);
    inv = { ...inv, slots };
  }
  pushCityNotice({ events, player, label: `Mystery Solved: ${def.title}`, subtitle: `+${def.rewardGold} Gold` });
  return inv;
}

function advanceOfflineMysteries(opts: {
  readonly hub: ClientHubState; readonly npcId?: string; readonly secretId?: string;
  readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): { readonly changed: boolean; readonly inventory: InventorySnapshot } {
  const { hub, events, player } = opts;
  let inv = opts.inventory;
  let changed = false;
  for (const def of CITY_MYSTERIES) {
    const cur = hub.cityProgress.mysteries[def.id] ?? { stage: 0, completed: false };
    if (!resolveStageMatch({ ...cur, def, npcId: opts.npcId, secretId: opts.secretId })) continue;
    changed = true;
    const next = cur.stage + 1;
    if (next <= def.stages.length) {
      hub.cityProgress = { ...hub.cityProgress, mysteries: { ...hub.cityProgress.mysteries, [def.id]: { stage: next, completed: false } } };
      pushCityNotice({ events, player, label: `Mystery Updated: ${def.title}` });
    } else inv = grantMysteryReward({ def, hub, inv, player, events });
  }
  return { changed, inventory: inv };
}

function handleOfflineDoor(opts: {
  readonly msg: Extract<ClientMessage, { t: "enterDoor" | "exitInterior" }>;
  readonly hub: ClientHubState; readonly cache: WorldChunkCache; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const { msg, hub, cache, player, inventory, events } = opts;
  if (msg.t === "enterDoor") {
    if (msg.interiorId === COTTAGE_ZONE_ID && !hub.cityProgress.ownsCottage) {
      pushCityNotice({ events, player, label: "Buy the Cottage Deed from Greta first (150g)" });
      return { ok: false, player, inventory };
    }
    const spec = getInteriorSpec(msg.interiorId);
    hub.zoneId = msg.interiorId;
    const nextCache = new WorldChunkCache(cache.worldSeed, { zoneId: msg.interiorId, interiorFurniture: hub.cityProgress.cottageFurniture });
    const nextPlayer: PlayerSnapshot = { ...player, x: spec.spawnX, y: spec.spawnY, elevation: 0 };
    pushCityNotice({ events, player: nextPlayer, label: `Entered ${spec.title}` });
    return { ok: true, player: nextPlayer, inventory, nextCache };
  }
  const door = getHeroDoorById(hub.zoneId as InteriorId);
  hub.zoneId = OVERWORLD_ZONE_ID;
  const nextCache = new WorldChunkCache(cache.worldSeed, { zoneId: OVERWORLD_ZONE_ID });
  const returnElev = nextCache.tileAt(Math.floor(door.returnX), Math.floor(door.returnY)).elevation;
  const nextPlayer: PlayerSnapshot = { ...player, x: door.returnX, y: door.returnY, elevation: returnElev };
  pushCityNotice({ events, player: nextPlayer, label: `Returned to ${door.name}` });
  return { ok: true, player: nextPlayer, inventory, nextCache };
}

function handleOfflineTavernBuy(opts: {
  readonly offerId: string; readonly count: number; readonly hub: ClientHubState;
  readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const offer = findTavernOffer(opts.offerId);
  const aff = opts.hub.cityProgress.affinities["barkeep-barnaby"] ?? 0;
  const cost = applyAffinityDiscount(offer?.goldCost ?? 0, aff) * opts.count;
  if (!offer || !consumeGold(opts.hub, cost)) {
    pushCityNotice({ events: opts.events, player: opts.player, label: ERR_NOT_ENOUGH_GOLD });
    return { ok: false, player: opts.player, inventory: opts.inventory };
  }
  const slots = [...opts.inventory.slots];
  insertIntoSlots(slots, makeSlotItem(offer.itemId, opts.count), maxStackForItem);
  pushCityNotice({ events: opts.events, player: opts.player, label: `Bought ${opts.count}× ${offer.itemId}` });
  return { ok: true, player: opts.player, inventory: { ...opts.inventory, slots } };
}

function handleOfflineTavernRest(opts: {
  readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  if (!consumeGold(opts.hub, TAVERN_REST_COST)) {
    pushCityNotice({ events: opts.events, player: opts.player, label: ERR_NOT_ENOUGH_GOLD });
    return { ok: false, player: opts.player, inventory: opts.inventory };
  }
  const nextPlayer = { ...opts.player, hp: opts.player.maxHp, stamina: opts.player.maxStamina, restedTimer: 300 };
  pushCityNotice({ events: opts.events, player: nextPlayer, label: "Rested at The Rusty Flagon Hearth" });
  return { ok: true, player: nextPlayer, inventory: opts.inventory };
}

function handleOfflineGiftNpc(opts: {
  readonly npcId: string; readonly slotIndex: number; readonly hub: ClientHubState;
  readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const npc = getCityNpcDef(opts.npcId);
  const slots = [...opts.inventory.slots];
  const removed = npc ? removeFromSlot(slots, opts.slotIndex, 1) : null;
  if (!npc || !removed) return { ok: false, player: opts.player, inventory: opts.inventory };
  const gain = npc.favoriteGifts.includes(removed.itemId) ? 16 : 6;
  const total = Math.min(100, (opts.hub.cityProgress.affinities[npc.id] ?? 0) + gain);
  opts.hub.cityProgress = { ...opts.hub.cityProgress, affinities: { ...opts.hub.cityProgress.affinities, [npc.id]: total } };
  pushCityNotice({ events: opts.events, player: opts.player, label: `${npc.name} +${gain} Affinity (${total}/100)` });
  return { ok: true, player: opts.player, inventory: { ...opts.inventory, slots } };
}

function handleOfflineClaimSecret(opts: {
  readonly secretId: string; readonly hub: ClientHubState; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const def = getCitySecretDef(opts.secretId);
  if (!def || opts.hub.cityProgress.discoveredSecrets.includes(opts.secretId)) return { ok: false, player: opts.player, inventory: opts.inventory };
  opts.hub.gold += def.rewardGold;
  opts.hub.cityProgress = { ...opts.hub.cityProgress, discoveredSecrets: [...opts.hub.cityProgress.discoveredSecrets, opts.secretId] };
  const next = advanceOfflineMysteries({ ...opts, secretId: opts.secretId }).inventory;
  pushCityNotice({ events: opts.events, player: opts.player, label: `Codex Secret: ${def.title}`, subtitle: `+${def.rewardGold} Gold` });
  return { ok: true, player: opts.player, inventory: next };
}

export function applyOfflineCityMessage(opts: {
  readonly msg: ClientMessage; readonly hub: ClientHubState; readonly cache: WorldChunkCache;
  readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult | null {
  const { msg } = opts;
  const dispatch: Partial<Record<ClientMessage["t"], () => OfflineActivityResult>> = {
    enterDoor: () => handleOfflineDoor({ ...opts, msg: msg as Extract<ClientMessage, { t: "enterDoor" | "exitInterior" }> }),
    exitInterior: () => handleOfflineDoor({ ...opts, msg: msg as Extract<ClientMessage, { t: "enterDoor" | "exitInterior" }> }),
    dialogueAction: () => {
      const m = msg as Extract<ClientMessage, { t: "dialogueAction" }>;
      turnOfflineNpcToward(opts.hub, m.npcId, opts.player);
      if (m.action === "completeJob" && m.payload) return applyOfflineTownJob({ ...opts, jobId: m.payload });
      if (m.action === "townService" && m.payload) return applyOfflineTownService({ ...opts, serviceId: m.payload });
      const res = advanceOfflineMysteries({ hub: opts.hub, npcId: m.npcId, player: opts.player, inventory: opts.inventory, events: opts.events });
      return { ok: res.changed, player: opts.player, inventory: res.inventory };
    },
    npcFocus: () => {
      const m = msg as Extract<ClientMessage, { t: "npcFocus" }>;
      setOfflineNpcFocus(opts.hub, m.npcId, opts.player);
      return { ok: false, player: opts.player, inventory: opts.inventory };
    },
    tavernBuy: () => { const m = msg as Extract<ClientMessage, { t: "tavernBuy" }>; return handleOfflineTavernBuy({ ...opts, offerId: m.offerId, count: m.count }); },
    tavernRest: () => handleOfflineTavernRest(opts),
    giftNpc: () => { const m = msg as Extract<ClientMessage, { t: "giftNpc" }>; return handleOfflineGiftNpc({ ...opts, npcId: m.npcId, slotIndex: m.slotIndex }); },
    claimSecret: () => { const m = msg as Extract<ClientMessage, { t: "claimSecret" }>; return handleOfflineClaimSecret({ ...opts, secretId: m.secretId }); },
    buyCottage: () => handleOfflineHousingMessage({ ...opts, msg: msg as Extract<ClientMessage, { t: "buyCottage" }> }),
    placeCottageDecor: () => handleOfflineHousingMessage({ ...opts, msg: msg as Extract<ClientMessage, { t: "placeCottageDecor" }> }),
    removeCottageDecor: () => handleOfflineHousingMessage({ ...opts, msg: msg as Extract<ClientMessage, { t: "removeCottageDecor" }> }),
    minigameAction: () => handleOfflineMinigameMessage({ ...opts, msg: msg as Extract<ClientMessage, { t: "minigameAction" }> }),
  };
  return dispatch[msg.t]?.() ?? null;
}

function finishActiveArena(opts: {
  readonly hub: ClientHubState; readonly kind: string; readonly hits: number; readonly inv?: InventorySnapshot | undefined;
}): InventorySnapshot | undefined {
  let nextInv = opts.inv;
  if (opts.kind === "archery") {
    opts.hub.gold += evaluateArcheryReward(opts.hits).gold;
    if (opts.inv) nextInv = reclaimOfflineLoanedBow(opts.hub, opts.inv);
  }
  const { activeMinigame: _, ...rest } = opts.hub.cityProgress;
  opts.hub.cityProgress = rest;
  return nextInv;
}

function stepActiveArenaTimer(hub: ClientHubState, dtSeconds: number, inv?: InventorySnapshot): InventorySnapshot | undefined {
  const mg = hub.cityProgress.activeMinigame;
  if (!mg?.active || mg.kind === "dice") return inv;
  const rem = Math.max(0, (mg.remainingSec ?? 0) - dtSeconds);
  if (rem > 0) {
    hub.cityProgress = { ...hub.cityProgress, activeMinigame: { ...mg, remainingSec: rem } };
    return inv;
  }
  return finishActiveArena({ hub, kind: mg.kind, hits: mg.hits ?? 0, inv });
}

export function stepOfflineCity(opts: {
  readonly hub: ClientHubState; readonly dtSeconds: number; readonly dayPhase: number;
  readonly inv?: InventorySnapshot | undefined;
}): InventorySnapshot | undefined {
  stepOfflineNpcRoster(opts.hub, opts.dtSeconds, opts.dayPhase);
  return stepActiveArenaTimer(opts.hub, opts.dtSeconds, opts.inv);
}
