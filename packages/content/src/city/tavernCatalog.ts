/** The Rusty Flagon Saloon bar menu, Hearth Rest cost, and rotating Frontier rumors. */

export interface TavernOfferDef {
  readonly id: string;
  readonly label: string;
  readonly itemId: string;
  readonly quantity: number;
  readonly goldCost: number;
  readonly flavor: string;
}

export const TAVERN_REST_COST = 5;

export const TAVERN_MENU: readonly TavernOfferDef[] = [
  { id: "tav-cider", label: "Spiced Berry Cider", itemId: "berry", quantity: 2, goldCost: 4, flavor: "Sweet warm cider pressed from frontier brambles." },
  { id: "tav-roast", label: "Seared Tavern Roast", itemId: "cooked-meat", quantity: 1, goldCost: 12, flavor: "Hearty sizzling roast granting Well-Fed." },
  { id: "tav-brew", label: "Minty Flagon Brew", itemId: "herb-tea", quantity: 1, goldCost: 15, flavor: "Steeped mint tea restoring stamina flow." },
  { id: "tav-tonic", label: "Barkeep's Tonic", itemId: "healing-salve", quantity: 1, goldCost: 22, flavor: "Soothing green salve mending deep bruises." },
  { id: "tav-quicksilver", label: "Ginger Quicksilver", itemId: "swiftness-draught", quantity: 1, goldCost: 30, flavor: "Fiery draught for brisk sprints between gates." },
];

export const FRONTIER_RUMORS: readonly string[] = [
  "Caravan scouts spotted an ancient Waystone glowing beyond the Garrison Gate.",
  "Bramwell swears sunstone alloys still turn up in highland ruins.",
  "Twelve old tomes are tucked into Newbury's alleys, gardens, and halls.",
  "Win three rounds at Tavern Dice and Barnaby might pour the good reserve.",
  "Greta's Hearthstone Row cottage comes with direct access to the Guild Hall stash.",
];

export function findTavernOffer(offerId: string): TavernOfferDef | undefined {
  return TAVERN_MENU.find((o) => o.id === offerId);
}
