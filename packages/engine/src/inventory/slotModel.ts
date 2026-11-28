/** True 36-slot (9 hotbar + 27 backpack) inventory model enforcing maxStack=1 gear and optional prefixes. */
import { isHotbarAutoEligible } from "@dc2d/content";
import type { ArmorSlotKey } from "@dc2d/contracts";

export type { ArmorSlotKey };

export const HOTBAR_SLOT_COUNT = 9;
export const BACKPACK_SLOT_COUNT = 27;
export const TOTAL_INVENTORY_SLOTS = HOTBAR_SLOT_COUNT + BACKPACK_SLOT_COUNT;

export interface SlotItem {
  readonly itemId: string;
  readonly count: number;
  readonly prefixId?: string | undefined;
  readonly upgradeLevel?: number | undefined;
}

export type ArmorUpgradeMap = Partial<Record<ArmorSlotKey, number | undefined>>;

export type InventorySlot = SlotItem | null;

export interface ArmorEquipment {
  readonly head: string | null;
  readonly chest: string | null;
  readonly legs: string | null;
  readonly feet: string | null;
  readonly offhand: string | null;
}

export type ArmorPrefixMap = {
  head?: string | undefined;
  chest?: string | undefined;
  legs?: string | undefined;
  feet?: string | undefined;
  offhand?: string | undefined;
};

export interface PlayerInventoryState {
  readonly slots: InventorySlot[];
  readonly armor: ArmorEquipment;
  readonly armorPrefixes?: ArmorPrefixMap | undefined;
  readonly armorUpgrades?: ArmorUpgradeMap | undefined;
}

export type StackLimitLookup = (itemId: string) => number;

export function makeSlotItem(
  itemId: string,
  count: number,
  meta?: string | { readonly prefixId?: string | undefined; readonly upgradeLevel?: number | undefined } | undefined,
): SlotItem {
  const prefixId = typeof meta === "string" ? meta : meta?.prefixId;
  const upgradeLevel = typeof meta === "object" ? meta.upgradeLevel : undefined;
  const base: SlotItem = prefixId ? { itemId, count, prefixId } : { itemId, count };
  return upgradeLevel && upgradeLevel > 0 ? { ...base, upgradeLevel } : base;
}

export function createEmptyInventoryState(): PlayerInventoryState {
  return {
    slots: Array.from({ length: TOTAL_INVENTORY_SLOTS }, () => null),
    armor: { head: null, chest: null, legs: null, feet: null, offhand: null },
  };
}

function sameItemIdentity(
  a: SlotItem,
  target: { readonly itemId: string; readonly prefixId?: string | undefined; readonly upgradeLevel?: number | undefined },
): boolean {
  return (
    a.itemId === target.itemId
    && (a.prefixId ?? undefined) === (target.prefixId ?? undefined)
    && (a.upgradeLevel ?? 0) === (target.upgradeLevel ?? 0)
  );
}

function fillExistingStacks(input: {
  readonly slots: InventorySlot[];
  readonly itemId: string;
  readonly prefixId?: string | undefined;
  readonly upgradeLevel?: number | undefined;
  readonly maxStack: number;
  readonly remaining: number;
}): number {
  let rem = input.remaining;
  if (input.maxStack <= 1) return rem;
  for (let i = 0; i < input.slots.length && rem > 0; i++) {
    const slot = input.slots[i];
    if (!slot || !sameItemIdentity(slot, input) || slot.count >= input.maxStack) continue;
    const add = Math.min(rem, input.maxStack - slot.count);
    input.slots[i] = makeSlotItem(input.itemId, slot.count + add, { prefixId: input.prefixId, upgradeLevel: input.upgradeLevel });
    rem -= add;
  }
  return rem;
}

function fillEmptySlots(input: {
  readonly slots: InventorySlot[];
  readonly itemId: string;
  readonly prefixId?: string | undefined;
  readonly upgradeLevel?: number | undefined;
  readonly maxStack: number;
  readonly remaining: number;
  readonly startSlot: number;
}): number {
  let rem = input.remaining;
  for (let i = input.startSlot; i < input.slots.length && rem > 0; i++) {
    if (input.slots[i] !== null) continue;
    const add = Math.min(rem, input.maxStack);
    input.slots[i] = makeSlotItem(input.itemId, add, { prefixId: input.prefixId, upgradeLevel: input.upgradeLevel });
    rem -= add;
  }
  return rem;
}

/** Inserts item quantity across slots; non-weapon/non-usable items never auto-populate empty player hotbar slots 0..8. */
export function insertIntoSlots(
  slots: InventorySlot[],
  item: {
    readonly itemId: string;
    readonly count: number;
    readonly prefixId?: string | undefined;
    readonly upgradeLevel?: number | undefined;
    readonly allowHotbar?: boolean | undefined;
  },
  maxStackFor: StackLimitLookup,
): number {
  const maxStack = Math.max(1, maxStackFor(item.itemId));
  const allowHotbar = item.allowHotbar ?? isHotbarAutoEligible(item.itemId);
  const startSlot = !allowHotbar && slots.length === TOTAL_INVENTORY_SLOTS ? HOTBAR_SLOT_COUNT : 0;
  let remaining = Math.max(0, Math.floor(item.count));
  remaining = fillExistingStacks({ slots, itemId: item.itemId, prefixId: item.prefixId, upgradeLevel: item.upgradeLevel, maxStack, remaining });
  remaining = fillEmptySlots({ slots, itemId: item.itemId, prefixId: item.prefixId, upgradeLevel: item.upgradeLevel, maxStack, remaining, startSlot });
  return item.count - remaining;
}

/** Returns true if at least one unit of `itemId` can fit into `slots`. */
export function canInsertSlotItem(
  slots: readonly InventorySlot[],
  itemId: string | { readonly itemId: string; readonly prefixId?: string | undefined; readonly upgradeLevel?: number | undefined },
  maxStackFor: StackLimitLookup,
): boolean {
  const target = typeof itemId === "string" ? { itemId } : itemId;
  const maxStack = Math.max(1, maxStackFor(target.itemId));
  return slots.some((slot) => slot === null || (maxStack > 1 && sameItemIdentity(slot, target) && slot.count < maxStack));
}

/** Removes up to `count` (or whole stack if omitted) from `slotIndex` and returns what was removed. */
export function removeFromSlot(slots: InventorySlot[], slotIndex: number, count?: number): SlotItem | null {
  if (!isValidSlotIndex(slotIndex, slots.length)) return null;
  const cur = slots[slotIndex];
  if (!cur) return null;
  const take = count === undefined ? cur.count : Math.min(cur.count, Math.max(1, Math.floor(count)));
  slots[slotIndex] = cur.count > take ? makeSlotItem(cur.itemId, cur.count - take, { prefixId: cur.prefixId, upgradeLevel: cur.upgradeLevel }) : null;
  return makeSlotItem(cur.itemId, take, { prefixId: cur.prefixId, upgradeLevel: cur.upgradeLevel });
}

function isValidSlotIndex(index: number, length: number): boolean {
  return index >= 0 && index < length;
}

function tryMergeStack(input: {
  readonly slots: InventorySlot[];
  readonly move: { readonly from: number; readonly to: number };
  readonly src: SlotItem;
  readonly dst: SlotItem;
  readonly maxStack: number;
}): boolean {
  const { slots, move, src, dst, maxStack } = input;
  if (!sameItemIdentity(dst, src) || maxStack <= 1 || dst.count >= maxStack) return false;
  const moved = Math.min(src.count, maxStack - dst.count);
  slots[move.to] = makeSlotItem(dst.itemId, dst.count + moved, { prefixId: dst.prefixId, upgradeLevel: dst.upgradeLevel });
  slots[move.from] = src.count > moved ? makeSlotItem(src.itemId, src.count - moved, { prefixId: src.prefixId, upgradeLevel: src.upgradeLevel }) : null;
  return true;
}

function isValidMove(slots: InventorySlot[], move: { readonly from: number; readonly to: number }): boolean {
  if (move.from === move.to) return false;
  return isValidSlotIndex(move.from, slots.length) && isValidSlotIndex(move.to, slots.length);
}

/** Moves, merges (up to maxStack), or swaps between any two indices in [0..35]. */
export function moveOrSwapSlot(
  slots: InventorySlot[],
  move: { readonly from: number; readonly to: number },
  maxStackFor: StackLimitLookup,
): boolean {
  if (!isValidMove(slots, move)) return false;
  const src = slots[move.from];
  if (!src) return false;
  const dst = slots[move.to];
  if (dst && tryMergeStack({ slots, move, src, dst, maxStack: Math.max(1, maxStackFor(src.itemId)) })) {
    return true;
  }
  slots[move.to] = src;
  slots[move.from] = dst ?? null;
  return true;
}

function countSlotItem(slots: readonly InventorySlot[], itemId: string): number {
  let total = 0;
  for (const s of slots) if (s?.itemId === itemId) total += s.count;
  return total;
}

/** Consumes `count` units of `itemId` across matching slots, returning false if insufficient. */
export function consumeItemFromSlots(slots: InventorySlot[], itemId: string, count = 1): boolean {
  let remaining = Math.max(1, Math.floor(count));
  if (countSlotItem(slots, itemId) < remaining) return false;
  for (let i = 0; i < slots.length && remaining > 0; i++) {
    const slot = slots[i];
    if (slot?.itemId !== itemId) continue;
    const take = Math.min(remaining, slot.count);
    slots[i] = slot.count > take ? makeSlotItem(itemId, slot.count - take, { prefixId: slot.prefixId, upgradeLevel: slot.upgradeLevel }) : null;
    remaining -= take;
  }
  return true;
}
