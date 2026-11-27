/** Offline Cottage Housing and Tavern/Arena Minigame parity handlers for Havenhold City. */
import { COTTAGE_DEED_COST, getCottageFurnitureDef, isBowItem, maxStackForItem } from "@dc2d/content";
import {
  ARCHERY_DURATION_SEC, ARCHERY_ENTRY_COST, SPARRING_DURATION_SEC, SPARRING_ENTRY_COST,
  TAVERN_DICE_WAGERS, WorldChunkCache, countItemInSlots, evaluateArcheryReward,
  insertIntoSlots, makeSlotItem, removeFromSlot, rerollTavernDice, resolveTavernDice, startTavernDice,
  type ClientMessage, type InventorySnapshot, type PlayerSnapshot, type TavernDiceState, type WorldEvent,
} from "@dc2d/engine";
import type { ClientHubState } from "../hubClientBridge.js";
import { consumeGold } from "./offlineHubs.js";

const NOTICE = "hubNotice" as const;
export const COTTAGE_ZONE_ID = "interior:player-cottage";
export const ERR_NOT_ENOUGH_GOLD = "Not enough Gold";

export interface OfflineActivityResult {
  readonly ok: boolean;
  readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot;
  readonly nextCache?: WorldChunkCache | undefined;
}

export function pushCityNotice(opts: {
  readonly events: WorldEvent[]; readonly player: PlayerSnapshot; readonly label: string; readonly subtitle?: string;
}): void {
  opts.events.push({
    kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id,
    label: opts.label, ...(opts.subtitle ? { subtitle: opts.subtitle } : {}),
  });
}

function buildCottageCache(hub: ClientHubState, cache: WorldChunkCache): WorldChunkCache | undefined {
  return cache.zoneId === COTTAGE_ZONE_ID
    ? new WorldChunkCache(cache.worldSeed, { zoneId: cache.zoneId, interiorFurniture: hub.cityProgress.cottageFurniture })
    : undefined;
}

function buyOfflineCottage(opts: {
  readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const { hub, player, inventory, events } = opts;
  if (hub.cityProgress.ownsCottage) {
    pushCityNotice({ events, player, label: "You already own a Cottage" });
    return { ok: false, player, inventory };
  }
  if (!consumeGold(hub, COTTAGE_DEED_COST)) {
    pushCityNotice({ events, player, label: "Need 150 Gold for Cottage Deed" });
    return { ok: false, player, inventory };
  }
  hub.cityProgress = { ...hub.cityProgress, ownsCottage: true };
  pushCityNotice({ events, player, label: "Bought Havenhold Cottage Deed!" });
  return { ok: true, player, inventory };
}

function placeOfflineDecor(opts: {
  readonly msg: Extract<ClientMessage, { t: "placeCottageDecor" }>;
  readonly hub: ClientHubState; readonly cache: WorldChunkCache; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const { msg, hub, cache, player, inventory, events } = opts;
  const def = getCottageFurnitureDef(msg.decorId);
  if (!hub.cityProgress.ownsCottage || !def || !consumeGold(hub, def.goldCost)) return { ok: false, player, inventory };
  const rec = { instanceId: `cottage-${Date.now()}`, decorId: def.id, propKind: def.propKind, x: msg.x, y: msg.y };
  hub.cityProgress = { ...hub.cityProgress, cottageFurniture: [...hub.cityProgress.cottageFurniture, rec] };
  pushCityNotice({ events, player, label: `Placed ${def.name}` });
  return { ok: true, player, inventory, nextCache: buildCottageCache(hub, cache) };
}

function removeOfflineDecor(opts: {
  readonly instanceId: string; readonly hub: ClientHubState; readonly cache: WorldChunkCache;
  readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot;
}): OfflineActivityResult {
  const { instanceId, hub, cache, player, inventory } = opts;
  const found = hub.cityProgress.cottageFurniture.find((f) => f.instanceId === instanceId);
  if (!found) return { ok: false, player, inventory };
  hub.gold += getCottageFurnitureDef(found.decorId)?.goldCost ?? 0;
  hub.cityProgress = { ...hub.cityProgress, cottageFurniture: hub.cityProgress.cottageFurniture.filter((f) => f.instanceId !== instanceId) };
  return { ok: true, player, inventory, nextCache: buildCottageCache(hub, cache) };
}

export function handleOfflineHousingMessage(opts: {
  readonly msg: Extract<ClientMessage, { t: "buyCottage" | "placeCottageDecor" | "removeCottageDecor" }>;
  readonly hub: ClientHubState; readonly cache: WorldChunkCache; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  if (opts.msg.t === "buyCottage") return buyOfflineCottage(opts);
  if (opts.msg.t === "placeCottageDecor") return placeOfflineDecor({ ...opts, msg: opts.msg });
  return removeOfflineDecor({ ...opts, instanceId: opts.msg.instanceId });
}

function startOfflineDice(opts: {
  readonly wager: number; readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly events: WorldEvent[];
}): boolean {
  const valid = TAVERN_DICE_WAGERS.includes(opts.wager as (typeof TAVERN_DICE_WAGERS)[number]);
  if (!valid || !consumeGold(opts.hub, opts.wager)) {
    pushCityNotice({ events: opts.events, player: opts.player, label: ERR_NOT_ENOUGH_GOLD });
    return false;
  }
  const d = startTavernDice(opts.wager, Math.random);
  opts.hub.cityProgress = {
    ...opts.hub.cityProgress,
    activeMinigame: {
      kind: "dice", active: true, wager: d.wager, phase: d.phase,
      playerDice: [...d.playerDice], houseDice: [...d.houseDice], rerolled: false, doubled: false, payout: 0,
    },
  };
  return true;
}

function resolveOfflineDiceRound(opts: {
  readonly msg: Extract<ClientMessage, { t: "minigameAction" }>;
  readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly events: WorldEvent[];
  readonly cur: NonNullable<ClientHubState["cityProgress"]["activeMinigame"]>;
}): boolean {
  const { msg, hub, player, events, cur } = opts;
  const diceState: TavernDiceState = {
    phase: "rolled", wager: cur.wager ?? 10, playerDice: cur.playerDice!, houseDice: cur.houseDice!,
    rerolled: Boolean(cur.rerolled), doubled: Boolean(cur.doubled), payout: 0,
  };
  if (msg.op === "reroll") {
    const next = rerollTavernDice({ state: diceState, holdMask: msg.value ?? 0, rng: Math.random });
    hub.cityProgress = { ...hub.cityProgress, activeMinigame: { ...cur, playerDice: [...next.playerDice], rerolled: true } };
    return true;
  }
  const dbl = msg.op === "doubleDown" && consumeGold(hub, diceState.wager);
  const done = resolveTavernDice(diceState, dbl);
  hub.gold += done.payout;
  hub.cityProgress = {
    ...hub.cityProgress,
    activeMinigame: { ...cur, active: false, phase: "resolved", wager: done.wager, doubled: done.doubled, ...(done.outcome ? { outcome: done.outcome } : {}), payout: done.payout },
  };
  pushCityNotice({ events, player, label: done.payout > 0 ? `Tavern Dice: Won ${done.payout}g!` : "House Wins the Roll" });
  return true;
}

function stepOfflineDice(opts: {
  readonly msg: Extract<ClientMessage, { t: "minigameAction" }>;
  readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly events: WorldEvent[];
}): boolean {
  if (opts.msg.op === "start") return startOfflineDice({ wager: opts.msg.wager ?? 10, hub: opts.hub, player: opts.player, events: opts.events });
  const cur = opts.hub.cityProgress.activeMinigame;
  if (cur?.kind !== "dice" || cur.phase !== "rolled" || !cur.playerDice || !cur.houseDice) return false;
  return resolveOfflineDiceRound({ ...opts, cur });
}

const loanedBowSlotByHub = new WeakMap<ClientHubState, number>();

function equipOfflineRangeBow(hub: ClientHubState, inventory: InventorySnapshot): { readonly ok: boolean; readonly inventory: InventorySnapshot; readonly loaned: boolean } {
  const slots = inventory.slots.map((s) => (s ? { ...s } : null));
  let bowIdx = slots.findIndex((s) => isBowItem(s?.itemId ?? null));
  let loaned = false;
  if (bowIdx < 0) {
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx < 0) return { ok: false, inventory, loaned: false };
    slots[emptyIdx] = makeSlotItem("bow", 1);
    bowIdx = emptyIdx;
    loaned = true;
    loanedBowSlotByHub.set(hub, emptyIdx);
  }
  const haveArrows = countItemInSlots(slots, "arrow");
  if (haveArrows < 15) insertIntoSlots(slots, makeSlotItem("arrow", 15 - haveArrows), maxStackForItem);
  const selectedHotbar = bowIdx >= 0 && bowIdx < 9 ? bowIdx : inventory.selectedHotbar;
  return { ok: true, inventory: { ...inventory, slots, selectedHotbar }, loaned };
}

export function reclaimOfflineLoanedBow(hub: ClientHubState, inventory: InventorySnapshot): InventorySnapshot {
  const slotIdx = loanedBowSlotByHub.get(hub);
  if (slotIdx === undefined) return inventory;
  loanedBowSlotByHub.delete(hub);
  const slots = inventory.slots.map((s) => (s ? { ...s } : null));
  if (slots[slotIdx]?.itemId === "bow") removeFromSlot(slots, slotIdx, 1);
  return { ...inventory, slots };
}

function startOfflineArenaGame(opts: {
  readonly game: "archery" | "sparring";
  readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const isArchery = opts.game === "archery";
  const cost = isArchery ? ARCHERY_ENTRY_COST : SPARRING_ENTRY_COST;
  const dur = isArchery ? ARCHERY_DURATION_SEC : SPARRING_DURATION_SEC;
  if (opts.hub.gold < cost) { pushCityNotice({ events: opts.events, player: opts.player, label: ERR_NOT_ENOUGH_GOLD }); return { ok: false, player: opts.player, inventory: opts.inventory }; }
  let nextInv = opts.inventory;
  let loaned = false;
  if (isArchery) {
    const gear = equipOfflineRangeBow(opts.hub, opts.inventory);
    if (!gear.ok) { pushCityNotice({ events: opts.events, player: opts.player, label: "Free 1 inventory slot for Rowan's range bow!" }); return { ok: false, player: opts.player, inventory: opts.inventory }; }
    nextInv = gear.inventory;
    loaned = gear.loaned;
  }
  consumeGold(opts.hub, cost);
  opts.hub.cityProgress = { ...opts.hub.cityProgress, activeMinigame: { kind: opts.game, active: true, remainingSec: dur, hits: 0, wager: cost } };
  const label = isArchery
    ? (loaned ? "Range Bow & Arrows loaned! Shoot the 3 east targets (30s)!" : "Archery Started! Shoot the 3 bullseye targets east of the line (30s)!")
    : "Sparring Bout! Defeat the armored Sparring Dummy (30s)!";
  pushCityNotice({ events: opts.events, player: opts.player, label });
  return { ok: true, player: opts.player, inventory: nextInv };
}

export function handleOfflineMinigameMessage(opts: {
  readonly msg: Extract<ClientMessage, { t: "minigameAction" }>;
  readonly hub: ClientHubState; readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const { msg, hub, player, inventory, events } = opts;
  if (msg.op === "cancel") {
    const active = hub.cityProgress.activeMinigame;
    let nextInv = inventory;
    if (active?.kind === "archery") {
      const reward = evaluateArcheryReward(active.hits ?? 0);
      hub.gold += reward.gold;
      nextInv = reclaimOfflineLoanedBow(hub, inventory);
      pushCityNotice({ events, player, label: `Archery: ${active.hits ?? 0} hits (+${reward.gold}g)` });
    }
    const { activeMinigame: _, ...rest } = hub.cityProgress;
    hub.cityProgress = rest;
    return { ok: true, player, inventory: nextInv };
  }
  if (msg.game === "dice") return { ok: stepOfflineDice(opts), player, inventory };
  return startOfflineArenaGame({ game: msg.game, hub, player, inventory, events });
}
