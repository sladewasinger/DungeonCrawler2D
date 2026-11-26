/** Player City Cottage deed & furniture catalog plus NPC affinity tiers & discounts. */
import { PropKind } from "@dc2d/contracts";

export const COTTAGE_DEED_COST = 150;

export interface CottageFurnitureDef {
  readonly id: string;
  readonly name: string;
  readonly propKind: PropKind;
  readonly goldCost: number;
  readonly description: string;
}

export const COTTAGE_FURNITURE_CATALOG: readonly CottageFurnitureDef[] = [
  { id: "furn-hearth", name: "Stone Hearth", propKind: PropKind.Campfire, goldCost: 20, description: "Warm indoor fire granting Rested & cooking." },
  { id: "furn-bed", name: "Oak Four-Post Bed", propKind: PropKind.Bed, goldCost: 25, description: "Rest cleanly to set your home bed & restore stamina." },
  { id: "furn-stash", name: "Vault Stash Chest", propKind: PropKind.StashChest, goldCost: 40, description: "Direct link to your 27-slot Sanctuary Stash." },
  { id: "furn-table", name: "Oak Trestle Table", propKind: PropKind.TavernTable, goldCost: 15, description: "Sturdy dining table with candle & tankards." },
  { id: "furn-bookshelf", name: "Scholar Bookshelf", propKind: PropKind.CottageBookshelf, goldCost: 30, description: "Carved oak bookcase stocked with frontier tomes." },
  { id: "furn-rug", name: "Woven Crimson Rug", propKind: PropKind.CottageRug, goldCost: 15, description: "Plush wool tapestry warming floorboards." },
  { id: "furn-trophy", name: "Garrison Trophy Rack", propKind: PropKind.TrophyRack, goldCost: 35, description: "Displays prized shields and arena chalices." },
  { id: "furn-lantern", name: "Wrought Brass Lantern", propKind: PropKind.CityLantern, goldCost: 12, description: "Amber glass post illuminating cozy corners." },
  { id: "furn-planter", name: "Herb Planter Box", propKind: PropKind.PlanterBox, goldCost: 10, description: "Lush indoor greenery & blossoms." },
  { id: "furn-barrel", name: "Cellar Ale Cask", propKind: PropKind.AleBarrel, goldCost: 18, description: "Iron-bound oak cask with brass tap." },
];

export type AffinityTier = "Stranger" | "Acquaintance" | "Trusted" | "Honored";

export function getAffinityTier(score: number): AffinityTier {
  if (score >= 80) return "Honored";
  if (score >= 50) return "Trusted";
  if (score >= 25) return "Acquaintance";
  return "Stranger";
}

export function getAffinityDiscount(score: number): number {
  if (score >= 80) return 0.2;
  if (score >= 50) return 0.1;
  return 0;
}

export function applyAffinityDiscount(baseCost: number, affinityScore: number): number {
  const discount = getAffinityDiscount(affinityScore);
  return Math.max(1, Math.round(baseCost * (1 - discount)));
}

export function getCottageFurnitureDef(id: string): CottageFurnitureDef | undefined {
  return COTTAGE_FURNITURE_CATALOG.find((f) => f.id === id);
}
