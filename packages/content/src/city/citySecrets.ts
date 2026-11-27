/** Twelve hidden Havenhold Lore Tomes & Curios placed across Plaza, Alleys & Interiors. */
import type { InteriorId } from "@dc2d/contracts";
import { TOWN_POINT_OVERRIDES, applyZonePointOverrides } from "./dressing/curatedDressing.js";

export interface CitySecretDef {
  readonly id: string;
  readonly title: string;
  readonly zoneId: "overworld" | InteriorId;
  readonly x: number;
  readonly y: number;
  readonly loreText: string;
  readonly rewardGold: number;
}

const Z_OV = "overworld" as const;

export const CITY_SECRETS: readonly CitySecretDef[] = applyZonePointOverrides([
  {
    id: "secret-charter-dais",
    title: "Charter of Newbury Walls",
    zoneId: Z_OV, x: -10.5, y: -10.5,
    loreText: "Carved in limestone: 'Three gates open to the bold; dressed ashlar keeps the dark at bay.'",
    rewardGold: 15,
  },
  {
    id: "secret-barnaby-ledger",
    title: "Barnaby's Watered-Ale Ledger",
    zoneId: "interior:tavern", x: 2.5, y: 9.5,
    loreText: "Smuggled customs marks stamped 'E-GATE' beside three missing oak barrels.",
    rewardGold: 25,
  },
  {
    id: "secret-bramwell-treatise",
    title: "Bramwell's Tempering Treatise",
    zoneId: "interior:blacksmith", x: 2.5, y: 5.5,
    loreText: "Quench sunstone-folded steel in rainwater before the third hammer strike.",
    rewardGold: 20,
  },
  {
    id: "secret-tariff-ledger",
    title: "Gilded Tariff Ledger",
    zoneId: "interior:merchant", x: 11.5, y: 4.2,
    loreText: "Valeria logs every spice crate and salvage haul passing East Gate.",
    rewardGold: 20,
  },
  {
    id: "secret-clara-sketch",
    title: "Clara's Clockwork Sketch",
    zoneId: "interior:artisan", x: 11.5, y: 4.2,
    loreText: "Drafted joints for self-closing gate portcullises and timber cottage trusses.",
    rewardGold: 20,
  },
  {
    id: "secret-guild-manifesto",
    title: "First Dungeon Delver's Manifesto",
    zoneId: "interior:guild", x: 13.5, y: 8.5,
    loreText: "Signed by the founders: 'Carry rope, carry light, and never leave a comrade behind.'",
    rewardGold: 30,
  },
  {
    id: "secret-mason-north",
    title: "Mason's Mark on North Tower",
    zoneId: Z_OV, x: 18.5, y: -121.5,
    loreText: "A chiseled compass rose left by Marcus during the first wall raising.",
    rewardGold: 25,
  },
  {
    id: "secret-gardener-note",
    title: "Gardener's Midnight Seed Note",
    zoneId: Z_OV, x: -9.5, y: 9.5,
    loreText: "Tucked beneath the herb bed: footprints leading away with a glint of sunstone.",
    rewardGold: 15,
  },
  {
    id: "secret-west-tally",
    title: "Watchman's West Gate Chalk Tally",
    zoneId: Z_OV, x: -118.5, y: -8.5,
    loreText: "Fourteen wolf sightings, three goblin scouts, and one missing relief shift.",
    rewardGold: 25,
  },
  {
    id: "secret-well-verse",
    title: "Forgotten Well Verse",
    zoneId: Z_OV, x: -82.5, y: -42.5,
    loreText: "A muddy watchman's cloak clasp rests beside rhyming stonework.",
    rewardGold: 25,
  },
  {
    id: "secret-archery-record",
    title: "Garrison Archery Record Board",
    zoneId: Z_OV, x: 88.5, y: -14.5,
    loreText: "Rowan's high mark stands at 6 bullseyes in 30 seconds.",
    rewardGold: 25,
  },
  {
    id: "secret-rooftop-cache",
    title: "Hidden South-East Alley Cache",
    zoneId: Z_OV, x: 92.5, y: 88.5,
    loreText: "A loose flagstone conceals a velvet pouch of old frontier sovereigns.",
    rewardGold: 35,
  },
], TOWN_POINT_OVERRIDES.secrets);

const SECRET_MAP = new Map<string, CitySecretDef>(CITY_SECRETS.map((s) => [s.id, s]));

export function getCitySecretDef(id: string): CitySecretDef | undefined {
  return SECRET_MAP.get(id);
}
