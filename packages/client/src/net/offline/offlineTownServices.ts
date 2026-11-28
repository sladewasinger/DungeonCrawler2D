/** Offline Havenhold town chores, shop services, and archery target shot resolution. */
import { isBowItem, maxStackForItem } from "@dc2d/content";
import {
  PropKind, consumeItemFromSlots, insertIntoSlots, makeSlotItem, segmentHitsEllipse,
  type InventorySnapshot, type PlayerSnapshot, type WorldChunkCache, type WorldEvent,
} from "@dc2d/engine";
import type { ClientHubState } from "../hubClientBridge.js";
import { ERR_NOT_ENOUGH_GOLD, pushCityNotice, type OfflineActivityResult } from "./offlineCityActivities.js";
import { consumeGold } from "./offlineHubs.js";

const offlineJobCounts = new WeakMap<ClientHubState, Record<string, number>>();
const OFFLINE_JOBS: Readonly<Record<string, { readonly label: string; readonly gold: number; readonly cap: number }>> = {
  delivery: { label: "Deliver Pip's Parcel", gold: 12, cap: 2 },
  sweep: { label: "Sweep Plaza Cobbles", gold: 8, cap: 2 },
  "water-flowers": { label: "Water Hearthstone Boxes", gold: 10, cap: 2 },
  "fish-crate": { label: "Haul Dock Fish Crate", gold: 18, cap: 1 },
};

const SERVICE_ITEMS: Readonly<Record<string, { readonly itemId: string; readonly cost: number; readonly label: string }>> = {
  tea: { itemId: "herb-tea", cost: 4, label: "Bought Hot Oolong Tea" },
  bakery: { itemId: "cooked-meat", cost: 5, label: "Bought Warm Honey Loaf" },
  florist: { itemId: "herb", cost: 3, label: "Bought Fresh Blossom Bundle" },
  fishmonger: { itemId: "cooked-meat", cost: 5, label: "Bought Smoked Canal Perch" },
};

export function applyOfflineTownJob(opts: {
  readonly jobId: string; readonly hub: ClientHubState; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  const def = OFFLINE_JOBS[opts.jobId];
  if (!def) return { ok: false, player: opts.player, inventory: opts.inventory };
  const rec = offlineJobCounts.get(opts.hub) ?? {};
  const done = rec[opts.jobId] ?? 0;
  if (done >= def.cap) {
    pushCityNotice({ events: opts.events, player: opts.player, label: "All done for today—check back tomorrow!" });
    return { ok: false, player: opts.player, inventory: opts.inventory };
  }
  rec[opts.jobId] = done + 1;
  offlineJobCounts.set(opts.hub, rec);
  opts.hub.gold += def.gold;
  pushCityNotice({ events: opts.events, player: opts.player, label: `${def.label}: +${def.gold}g` });
  return { ok: true, player: opts.player, inventory: opts.inventory };
}

export function applyOfflineTownService(opts: {
  readonly serviceId: string; readonly hub: ClientHubState; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly events: WorldEvent[];
}): OfflineActivityResult {
  if (opts.serviceId === "bathhouse") {
    if (!consumeGold(opts.hub, 8)) {
      pushCityNotice({ events: opts.events, player: opts.player, label: "Need 8 Gold for Cedar Bath" });
      return { ok: false, player: opts.player, inventory: opts.inventory };
    }
    const nextPlayer = { ...opts.player, hp: opts.player.maxHp, stamina: opts.player.maxStamina, restedTimer: 300 };
    pushCityNotice({ events: opts.events, player: nextPlayer, label: "Cedar Steam Soak: Full HP, Stamina & Rested!" });
    return { ok: true, player: nextPlayer, inventory: opts.inventory };
  }
  const spec = SERVICE_ITEMS[opts.serviceId];
  if (!spec || !consumeGold(opts.hub, spec.cost)) {
    pushCityNotice({ events: opts.events, player: opts.player, label: ERR_NOT_ENOUGH_GOLD });
    return { ok: false, player: opts.player, inventory: opts.inventory };
  }
  const slots = [...opts.inventory.slots];
  insertIntoSlots(slots, makeSlotItem(spec.itemId, 1), maxStackForItem);
  pushCityNotice({ events: opts.events, player: opts.player, label: spec.label });
  return { ok: true, player: opts.player, inventory: { ...opts.inventory, slots } };
}

function scoreArcheryHit(opts: {
  readonly hub: ClientHubState | undefined; readonly player: PlayerSnapshot;
  readonly prop: { readonly x: number; readonly y: number }; readonly dx: number; readonly dy: number; readonly events: WorldEvent[];
}): void {
  opts.events.push({ kind: "arrowEmbed", x: opts.prop.x, y: opts.prop.y, dirX: opts.dx, dirY: opts.dy });
  const mg = opts.hub?.cityProgress.activeMinigame;
  if (!opts.hub || !mg?.active || mg.kind !== "archery") return;
  const hits = (mg.hits ?? 0) + 1;
  opts.hub.cityProgress = { ...opts.hub.cityProgress, activeMinigame: { ...mg, hits } };
  pushCityNotice({ events: opts.events, player: opts.player, label: `Bullseye! (${hits} hits)` });
}

function recordArcheryTargetHits(opts: {
  readonly cache: WorldChunkCache; readonly hub: ClientHubState | undefined;
  readonly player: PlayerSnapshot; readonly dx: number; readonly dy: number; readonly events: WorldEvent[];
}): void {
  const x0 = opts.player.x; const y0 = opts.player.y;
  const x1 = x0 + opts.dx * 11; const y1 = y0 + opts.dy * 11;
  for (const prop of opts.cache.propsNear(x0 + opts.dx * 5, y0 + opts.dy * 5)) {
    if (prop.kind !== PropKind.ArcheryTarget || prop.elevation !== opts.player.elevation) continue;
    const hit = segmentHitsEllipse({ x0, y0, x1, y1, box: { cx: prop.x, cy: prop.y - 0.15, rx: prop.radius + 0.18, ry: prop.radius + 0.34 } });
    if (hit === null) continue;
    scoreArcheryHit({ hub: opts.hub, player: opts.player, prop, dx: opts.dx, dy: opts.dy, events: opts.events });
    return;
  }
}

/** Resolves offline bow shots against physical ArcheryTarget props so Garrison Archery works in offline preview. */
export function tryOfflineBowArcheryShot(opts: {
  readonly cache: WorldChunkCache; readonly hub: ClientHubState | undefined;
  readonly player: PlayerSnapshot; readonly inventory: InventorySnapshot;
  readonly aim: { readonly x: number; readonly y: number } | undefined; readonly events: WorldEvent[];
}): InventorySnapshot {
  const held = opts.inventory.slots[opts.inventory.selectedHotbar]?.itemId ?? null;
  if (!isBowItem(held)) return opts.inventory;
  const slots = opts.inventory.slots.map((s) => (s ? { ...s } : null));
  if (!consumeItemFromSlots(slots, "arrow", 1)) return opts.inventory;
  const dir = opts.aim ?? { x: opts.player.facingX || 1, y: opts.player.facingY || 0 };
  const mag = Math.max(0.01, Math.hypot(dir.x, dir.y));
  const dx = dir.x / mag; const dy = dir.y / mag;
  opts.events.push({ kind: "arrowFire", x: opts.player.x, y: opts.player.y, dirX: dx, dirY: dy, actorId: opts.player.id });
  recordArcheryTargetHits({ cache: opts.cache, hub: opts.hub, player: opts.player, dx, dy, events: opts.events });
  return { ...opts.inventory, slots };
}
