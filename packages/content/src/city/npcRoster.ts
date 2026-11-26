/** Roster of 22 named animated 3D Havenhold citizens, shopkeepers, and gate guards. */
import type { InteriorId, NpcKind, ZoneKind } from "@dc2d/contracts";

export type VoiceWaveform = "sine" | "triangle" | "square" | "sawtooth";

export interface CityVoiceProfile {
  readonly waveform: VoiceWaveform;
  readonly baseHz: number;
  readonly cadenceMs: number;
}

export interface CityNpcAppearance {
  readonly body: "male" | "female";
  readonly skin: "fair" | "warm" | "tan" | "bronze" | "deep";
  readonly eyeColor: "brown" | "blue" | "green" | "hazel" | "amber" | "violet";
  readonly hairStyle: "short" | "long" | "spiky" | "ponytail" | "bald";
  readonly hairColor: "brown" | "black" | "blonde" | "red" | "silver" | "teal" | "auburn" | "midnight" | "white";
}

export interface CityNpcWaypoint {
  readonly zoneId: "overworld" | InteriorId;
  readonly x: number;
  readonly y: number;
}

export interface CityNpcDef {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly role: NpcKind;
  readonly homeZone: ZoneKind | InteriorId;
  readonly dayRoute: readonly CityNpcWaypoint[];
  readonly nightRoute: readonly CityNpcWaypoint[];
  readonly appearance: CityNpcAppearance;
  readonly voice: CityVoiceProfile;
  readonly favoriteGifts: readonly string[];
  readonly ambientLines: readonly string[];
}

const Z_OV = "overworld" as const;
const Z_TAV: InteriorId = "interior:tavern";
const Z_BLK: InteriorId = "interior:blacksmith";
const Z_MER: InteriorId = "interior:merchant";
const Z_ART: InteriorId = "interior:artisan";
const Z_GLD: InteriorId = "interior:guild";
const W_TRI: VoiceWaveform = "triangle";
const W_SIN: VoiceWaveform = "sine";
const W_SAW: VoiceWaveform = "sawtooth";
const W_SQR: VoiceWaveform = "square";
const ROLE_TOWN: NpcKind = "townsfolk";
const ROLE_GUARD: NpcKind = "guard";
const GIFT_MEAT = "cooked-meat";
const GIFT_RESIN = "amber-resin";
const GIFT_TEA = "herb-tea";
const GIFT_BERRY = "berry";
const GIFT_INGOT = "iron-ingot";
const GIFT_SUN = "sunstone";
const GIFT_SALVE = "healing-salve";
const GIFT_BANDAGE = "bandage";
const GIFT_TORCH = "torch";
const GIFT_ARROW = "arrow";

const wp = (zoneId: "overworld" | InteriorId, x: number, y: number): CityNpcWaypoint => ({ zoneId, x, y });

export const CITY_NPC_ROSTER: readonly CityNpcDef[] = [
  {
    id: "guide-thorne", name: "Elder Thorne", title: "Guildmaster", role: "guide", homeZone: Z_GLD,
    dayRoute: [wp(Z_GLD, 12.5, 4.5), wp(Z_GLD, 10.5, 6.5)], nightRoute: [wp(Z_GLD, 18.5, 9.5), wp(Z_GLD, 12.5, 4.5)],
    appearance: { body: "male", skin: "fair", eyeColor: "blue", hairStyle: "long", hairColor: "silver" },
    voice: { waveform: W_TRI, baseHz: 175, cadenceMs: 58 }, favoriteGifts: [GIFT_TEA, GIFT_RESIN],
    ambientLines: ["Chart the frontier before dusk!", "Vault coffers remain sealed to thieves."],
  },
  {
    id: "smith-bramwell", name: "Bramwell", title: "Master Smith", role: "blacksmith", homeZone: Z_BLK,
    dayRoute: [wp(Z_BLK, 10.5, 5.5), wp(Z_BLK, 8.5, 5.0)], nightRoute: [wp(Z_TAV, 18.5, 13.5), wp(Z_TAV, 16.5, 13.5)],
    appearance: { body: "male", skin: "bronze", eyeColor: "amber", hairStyle: "short", hairColor: "red" },
    voice: { waveform: W_SAW, baseHz: 132, cadenceMs: 64 }, favoriteGifts: [GIFT_INGOT, GIFT_SUN],
    ambientLines: ["Good steel sings on the anvil.", "Bring sunstone if you want a real edge."],
  },
  {
    id: "merchant-valeria", name: "Valeria", title: "Emporium Factor", role: "merchant", homeZone: Z_MER,
    dayRoute: [wp(Z_MER, 11.5, 4.5), wp(Z_MER, 9.5, 5.5)], nightRoute: [wp(Z_MER, 11.5, 4.5)],
    appearance: { body: "female", skin: "tan", eyeColor: "green", hairStyle: "ponytail", hairColor: "auburn" },
    voice: { waveform: W_SIN, baseHz: 315, cadenceMs: 44 }, favoriteGifts: [GIFT_RESIN, "phoenix-salve"],
    ambientLines: ["Fair coin for fair salvage!", "Supply caravans arrived from the east."],
  },
  {
    id: "barkeep-barnaby", name: "Barnaby", title: "Saloonkeeper", role: "barkeep", homeZone: Z_TAV,
    dayRoute: [wp(Z_TAV, 12.5, 4.0), wp(Z_TAV, 10.5, 4.0)], nightRoute: [wp(Z_TAV, 12.5, 4.0), wp(Z_TAV, 14.5, 4.0)],
    appearance: { body: "male", skin: "warm", eyeColor: "brown", hairStyle: "bald", hairColor: "brown" },
    voice: { waveform: W_TRI, baseHz: 158, cadenceMs: 52 }, favoriteGifts: ["bog-spore", GIFT_MEAT],
    ambientLines: ["Hot roast and cold cider on tap!", "Roll the dice at the east table!"],
  },
  {
    id: "artisan-clara", name: "Clara", title: "Master Artisan", role: "artisan", homeZone: Z_ART,
    dayRoute: [wp(Z_ART, 10.5, 5.0), wp(Z_ART, 8.5, 6.5)], nightRoute: [wp(Z_OV, -8.5, 8.5), wp(Z_ART, 10.5, 5.0)],
    appearance: { body: "female", skin: "fair", eyeColor: "hazel", hairStyle: "short", hairColor: "teal" },
    voice: { waveform: W_SIN, baseHz: 345, cadenceMs: 46 }, favoriteGifts: ["wood", GIFT_RESIN],
    ambientLines: ["Measure twice, bevel once.", "Every plank in Havenhold fits true."],
  },
  {
    id: "guard-n", name: "Watchman Kael", title: "North Gate", role: ROLE_GUARD, homeZone: "overworld",
    dayRoute: [wp(Z_OV, -2.5, -124.5), wp(Z_OV, 2.5, -124.5)], nightRoute: [wp(Z_OV, -2.5, -124.5), wp(Z_OV, 2.5, -124.5)],
    appearance: { body: "male", skin: "warm", eyeColor: "brown", hairStyle: "short", hairColor: "black" },
    voice: { waveform: W_SQR, baseHz: 145, cadenceMs: 55 }, favoriteGifts: [GIFT_MEAT, GIFT_BANDAGE],
    ambientLines: ["Highland Road stays clear on my watch.", "Stay armed beyond the North Gate."],
  },
  {
    id: "guard-s", name: "Watchwoman Mira", title: "South Gate", role: ROLE_GUARD, homeZone: "overworld",
    dayRoute: [wp(Z_OV, -2.5, 124.5), wp(Z_OV, 2.5, 124.5)], nightRoute: [wp(Z_OV, -2.5, 124.5), wp(Z_OV, 2.5, 124.5)],
    appearance: { body: "female", skin: "bronze", eyeColor: "brown", hairStyle: "ponytail", hairColor: "black" },
    voice: { waveform: W_TRI, baseHz: 265, cadenceMs: 50 }, favoriteGifts: [GIFT_TEA, GIFT_SALVE],
    ambientLines: ["South timber trail is quiet so far.", "Gates stay open for travelers."],
  },
  {
    id: "guard-e", name: "Captain Garrick", title: "East Gate", role: ROLE_GUARD, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 124.5, -2.5), wp(Z_OV, 124.5, 2.5)], nightRoute: [wp(Z_OV, 124.5, -2.5), wp(Z_OV, 96.5, 0.5)],
    appearance: { body: "male", skin: "tan", eyeColor: "amber", hairStyle: "spiky", hairColor: "brown" },
    voice: { waveform: W_SAW, baseHz: 138, cadenceMs: 58 }, favoriteGifts: [GIFT_INGOT, "ironbark-tonic"],
    ambientLines: ["Raiders roam just east of the moat.", "Keep your shield ready out there."],
  },
  {
    id: "guard-w", name: "Sentinel Orin", title: "West Gate", role: ROLE_GUARD, homeZone: "overworld",
    dayRoute: [wp(Z_OV, -124.5, -2.5), wp(Z_OV, -124.5, 2.5)], nightRoute: [wp(Z_OV, -124.5, -2.5), wp(Z_OV, -124.5, 2.5)],
    appearance: { body: "male", skin: "deep", eyeColor: "brown", hairStyle: "bald", hairColor: "black" },
    voice: { waveform: W_SQR, baseHz: 155, cadenceMs: 56 }, favoriteGifts: [GIFT_MEAT, GIFT_TORCH],
    ambientLines: ["Have you seen Corporal Doran?", "Fog clings thick to the western causeway."],
  },
  {
    id: "npc-captain-aldric", name: "Commander Aldric", title: "Garrison Commander", role: ROLE_GUARD, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 10.5, 3.5), wp(Z_OV, 74.5, 2.5)], nightRoute: [wp(Z_OV, 10.5, 3.5)],
    appearance: { body: "male", skin: "fair", eyeColor: "blue", hairStyle: "short", hairColor: "silver" },
    voice: { waveform: W_SAW, baseHz: 142, cadenceMs: 54 }, favoriteGifts: [GIFT_SUN, GIFT_MEAT],
    ambientLines: ["Step up for a sparring bout!", "Discipline keeps Havenhold standing."],
  },
  {
    id: "npc-lyric", name: "Lyric", title: "Saloon Bard", role: ROLE_TOWN, homeZone: Z_TAV,
    dayRoute: [wp(Z_OV, -2.5, -4.5), wp(Z_OV, 3.5, -4.5)], nightRoute: [wp(Z_TAV, 7.5, 7.5), wp(Z_TAV, 9.5, 7.5)],
    appearance: { body: "female", skin: "fair", eyeColor: "violet", hairStyle: "long", hairColor: "blonde" },
    voice: { waveform: W_SIN, baseHz: 365, cadenceMs: 42 }, favoriteGifts: ["herb", GIFT_RESIN],
    ambientLines: ["Three seals guard the founders' verse...", "Come hear a ballad at The Rusty Flagon!"],
  },
  {
    id: "npc-finn", name: "Old Finn", title: "Retired Delver", role: ROLE_TOWN, homeZone: Z_TAV,
    dayRoute: [wp(Z_OV, -7.5, 6.5), wp(Z_OV, -4.5, 6.5)], nightRoute: [wp(Z_TAV, 5.5, 11.5), wp(Z_TAV, 7.5, 11.5)],
    appearance: { body: "male", skin: "tan", eyeColor: "hazel", hairStyle: "long", hairColor: "white" },
    voice: { waveform: W_TRI, baseHz: 162, cadenceMs: 68 }, favoriteGifts: [GIFT_BERRY, "swiftness-draught"],
    ambientLines: ["Back in my day we fought spiders uphill!", "Never skimp on torches in the deep."],
  },
  {
    id: "npc-elara", name: "Elara", title: "Botanical Herbalist", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, -8.5, 8.5), wp(Z_OV, 16.5, 18.5)], nightRoute: [wp(Z_OV, -8.5, 8.5)],
    appearance: { body: "female", skin: "warm", eyeColor: "green", hairStyle: "long", hairColor: "auburn" },
    voice: { waveform: W_SIN, baseHz: 335, cadenceMs: 48 }, favoriteGifts: ["herb", "bog-spore"],
    ambientLines: ["Wildflowers thrive in the plaza loam.", "Fresh herbs cure half the frontier's woes."],
  },
  {
    id: "npc-marcus", name: "Marcus", title: "Mason Overseer", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, -32.5, -24.5), wp(Z_OV, -4.5, -6.5)], nightRoute: [wp(Z_TAV, 18.5, 11.5)],
    appearance: { body: "male", skin: "bronze", eyeColor: "brown", hairStyle: "short", hairColor: "brown" },
    voice: { waveform: W_TRI, baseHz: 168, cadenceMs: 54 }, favoriteGifts: ["stone", "copper-ingot"],
    ambientLines: ["Ashlar joints hold for centuries.", "Left my mason mark on the north tower."],
  },
  {
    id: "npc-pip", name: "Pip", title: "Errand Runner", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 0.5, 10.5), wp(Z_OV, 22.5, 14.5), wp(Z_OV, -14.5, 14.5)],
    nightRoute: [wp(Z_OV, 0.5, 2.5), wp(Z_OV, 4.5, 2.5)],
    appearance: { body: "male", skin: "fair", eyeColor: "blue", hairStyle: "spiky", hairColor: "blonde" },
    voice: { waveform: W_SIN, baseHz: 410, cadenceMs: 36 }, favoriteGifts: [GIFT_BERRY, GIFT_ARROW],
    ambientLines: ["Parcel coming through!", "Saw a hooded figure dart toward the north garden!"],
  },
  {
    id: "npc-sera", name: "Sera", title: "Market Baker", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 28.5, 22.5), wp(Z_OV, 24.5, 22.5)], nightRoute: [wp(Z_TAV, 5.5, 13.5)],
    appearance: { body: "female", skin: "warm", eyeColor: "amber", hairStyle: "ponytail", hairColor: "brown" },
    voice: { waveform: W_TRI, baseHz: 295, cadenceMs: 46 }, favoriteGifts: ["raw-meat", GIFT_BERRY],
    ambientLines: ["Warm honey loaves, straight from the brick oven!", "Market Square bustles till sundown."],
  },
  {
    id: "npc-vesper", name: "Vesper", title: "Cloakroom Scholar", role: ROLE_TOWN, homeZone: Z_GLD,
    dayRoute: [wp(Z_GLD, 6.5, 10.5), wp(Z_GLD, 16.5, 10.5)], nightRoute: [wp(Z_OV, 0.5, -3.5)],
    appearance: { body: "female", skin: "fair", eyeColor: "violet", hairStyle: "long", hairColor: "midnight" },
    voice: { waveform: W_SIN, baseHz: 285, cadenceMs: 52 }, favoriteGifts: ["shadow-shard", GIFT_TEA],
    ambientLines: ["Twelve lost tomes lie scattered in Havenhold.", "Old ink never truly fades."],
  },
  {
    id: "npc-rowan", name: "Rowan", title: "Archery Trainer", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 82.5, -16.5), wp(Z_OV, 86.5, -16.5)], nightRoute: [wp(Z_OV, 82.5, -16.5)],
    appearance: { body: "female", skin: "tan", eyeColor: "green", hairStyle: "ponytail", hairColor: "red" },
    voice: { waveform: W_TRI, baseHz: 220, cadenceMs: 49 }, favoriteGifts: [GIFT_ARROW, "flint"],
    ambientLines: ["Draw steady, loose on the exhale!", "Test your aim at the Garrison range!"],
  },
  {
    id: "npc-greta", name: "Greta", title: "Estate Broker", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, -76.5, 18.5), wp(Z_OV, -74.5, 18.5)], nightRoute: [wp(Z_OV, -76.5, 18.5)],
    appearance: { body: "female", skin: "warm", eyeColor: "blue", hairStyle: "short", hairColor: "silver" },
    voice: { waveform: W_SIN, baseHz: 305, cadenceMs: 48 }, favoriteGifts: [GIFT_SUN, GIFT_RESIN],
    ambientLines: ["Finest timber cottage on Hearthstone Row!", "Deeds stamped right here, 150 Gold flat."],
  },
  {
    id: "npc-tomas", name: "Tomas", title: "Caravan Teamster", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 102.5, 4.5), wp(Z_OV, 32.5, 16.5)], nightRoute: [wp(Z_TAV, 15.5, 9.5)],
    appearance: { body: "male", skin: "tan", eyeColor: "brown", hairStyle: "short", hairColor: "brown" },
    voice: { waveform: W_SAW, baseHz: 150, cadenceMs: 60 }, favoriteGifts: [GIFT_MEAT, "wood"],
    ambientLines: ["Axles greased and cargo strapped.", "Don't ask about the unmarked casks."],
  },
  {
    id: "npc-helena", name: "Helena", title: "Lantern Lighter", role: ROLE_TOWN, homeZone: "overworld",
    dayRoute: [wp(Z_OV, 0.5, -30.5), wp(Z_OV, 0.5, 30.5)], nightRoute: [wp(Z_OV, -30.5, 0.5), wp(Z_OV, 30.5, 0.5)],
    appearance: { body: "female", skin: "bronze", eyeColor: "amber", hairStyle: "short", hairColor: "black" },
    voice: { waveform: W_TRI, baseHz: 278, cadenceMs: 47 }, favoriteGifts: [GIFT_TORCH, GIFT_RESIN],
    ambientLines: ["Every streetlamp burns clean pitch.", "Dusk creeps in faster every week."],
  },
  {
    id: "npc-doran", name: "Corporal Doran", title: "Gate Watch", role: ROLE_GUARD, homeZone: Z_TAV,
    dayRoute: [wp(Z_OV, -82.5, -40.5), wp(Z_TAV, 5.5, 9.5)], nightRoute: [wp(Z_TAV, 5.5, 9.5)],
    appearance: { body: "male", skin: "warm", eyeColor: "hazel", hairStyle: "spiky", hairColor: "auburn" },
    voice: { waveform: W_SQR, baseHz: 165, cadenceMs: 54 }, favoriteGifts: [GIFT_BANDAGE, GIFT_MEAT],
    ambientLines: ["Ugh... twisted my ankle by the old well.", "Keep it quiet from Orin, alright?"],
  },
];

const NPC_MAP = new Map<string, CityNpcDef>(CITY_NPC_ROSTER.map((npc) => [npc.id, npc]));

export function getCityNpcDef(npcId: string): CityNpcDef | undefined {
  return NPC_MAP.get(npcId);
}
