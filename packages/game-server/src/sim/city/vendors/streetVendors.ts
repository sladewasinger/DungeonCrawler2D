/** Open-air Havenhold street vendors (6 stalls/carts, dusk pack-up schedule, atomic buy) [REQ-P14-21]. */
import { insertIntoSlots, makeSlotItem } from "@dc2d/engine";
import { maxStackForItem } from "@dc2d/content";
import type { SimPlayer } from "../../survival/worldPersistenceSync.js";

export interface StreetVendorDef {
  readonly id: string;
  readonly name: string;
  readonly specialty: string;
  readonly district: string;
  readonly x: number;
  readonly y: number;
  readonly itemId: string;
  readonly priceGold: number;
}

const DIST_MARKET = "lantern-market" as const;

export const STREET_VENDORS: readonly StreetVendorDef[] = [
  { id: "vendor-pretzel", name: "Marta's Pretzel Cart", specialty: "snacks", district: DIST_MARKET, x: -4.8, y: -12.0, itemId: "cooked-meat", priceGold: 4 },
  { id: "vendor-honey", name: "Pip's Honey Cake Cart", specialty: "snacks", district: DIST_MARKET, x: -15.2, y: -3.4, itemId: "berry", priceGold: 3 },
  { id: "vendor-flower", name: "Tamsin's Blossom Stall", specialty: "flowers", district: DIST_MARKET, x: -19.2, y: -0.5, itemId: "herb", priceGold: 3 },
  { id: "vendor-trinket", name: "Boro's Lucky Trinkets", specialty: "trinkets", district: DIST_MARKET, x: 9.2, y: -15.5, itemId: "torch", priceGold: 5 },
  { id: "vendor-skewer", name: "Docksider Fish Skewers", specialty: "fish-skewers", district: "canalside", x: 26.2, y: -9.5, itemId: "cooked-meat", priceGold: 4 },
  { id: "vendor-chem", name: "Sump Chem-Candy Peddler", specialty: "chem-candy", district: "the-sump", x: -3.5, y: 26.5, itemId: "minor-tonic", priceGold: 6 },
];

export function isStreetVendorOpen(dayPhase: number): boolean {
  return dayPhase >= 0.25 && dayPhase < 0.76;
}

export function buyFromStreetVendor(opts: {
  readonly vendorId: string;
  readonly dayPhase: number;
  readonly player: SimPlayer;
}): { readonly ok: boolean; readonly message: string } {
  const vendor = STREET_VENDORS.find((v) => v.id === opts.vendorId);
  if (!vendor) return { ok: false, message: "Vendor not found." };
  if (!isStreetVendorOpen(opts.dayPhase)) return { ok: false, message: `${vendor.name} has packed up for the night.` };
  if (opts.player.gold < vendor.priceGold) return { ok: false, message: "Not enough Gold." };
  const slots = [...opts.player.inventory.slots];
  if (insertIntoSlots(slots, makeSlotItem(vendor.itemId, 1), maxStackForItem) < 1) {
    return { ok: false, message: "Inventory full." };
  }
  opts.player.gold -= vendor.priceGold;
  opts.player.inventory = { ...opts.player.inventory, slots };
  opts.player.hubRev += 1;
  return { ok: true, message: `Bought 1 item from ${vendor.name}.` };
}
