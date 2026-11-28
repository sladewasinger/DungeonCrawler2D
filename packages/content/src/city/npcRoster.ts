/** Roster of 22 named animated 3D Havenhold citizens, shopkeepers, and gate guards with multi-stop job schedules. */
import { W_SAW, W_SIN, W_SQR, W_TRI, type InteriorId, type NpcKind, type VoiceWaveform, type ZoneKind } from "@dc2d/contracts";
import { applyNpcWaypointOverrides } from "./dressing/curatedDressing.js";
import { EXTRA_TOWN_NPCS } from "./extraTownNpcs.js";

export type { VoiceWaveform };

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
  readonly wakePhase?: number | undefined;
  readonly tipsyNightLines?: readonly string[] | undefined;
}

const ROLE_GUARD = "guard"; const ROLE_TOWN = "townsfolk"; const Z_OV = "overworld" as const;
const GIFT_MEAT = "cooked-meat"; const GIFT_RESIN = "amber-resin"; const GIFT_TEA = "herb-tea";
const GIFT_BERRY = "berry"; const GIFT_INGOT = "iron-ingot"; const GIFT_SUN = "sunstone";
const GIFT_SALVE = "healing-salve"; const GIFT_BANDAGE = "bandage"; const GIFT_TORCH = "torch";
const GIFT_ARROW = "arrow"; const Z_TAV: InteriorId = "interior:tavern"; const Z_BLK: InteriorId = "interior:blacksmith";
const Z_MER: InteriorId = "interior:merchant"; const Z_ART: InteriorId = "interior:artisan"; const Z_GLD: InteriorId = "interior:guild";

const wp = (zoneId: "overworld" | InteriorId, x: number, y: number): CityNpcWaypoint => ({ zoneId, x, y });

export const CITY_NPC_ROSTER: readonly CityNpcDef[] = applyNpcWaypointOverrides<CityNpcWaypoint, CityNpcDef>([
  {
    id: "guide-thorne", name: "Elder Thorne", title: "Guildmaster", role: "guide", homeZone: Z_GLD,
    dayRoute: [wp(Z_GLD, 9.0, 4.4), wp(Z_GLD, 6.2, 5.6), wp(Z_GLD, 11.8, 5.6)],
    nightRoute: [wp(Z_GLD, 9.0, 4.4), wp(Z_GLD, 12.2, 7.8)],
    appearance: { body: "male", skin: "fair", eyeColor: "blue", hairStyle: "long", hairColor: "silver" },
    voice: { waveform: W_TRI, baseHz: 175, cadenceMs: 58 }, favoriteGifts: [GIFT_TEA, GIFT_RESIN],
    ambientLines: ["Chart the frontier before dusk!", "Vault coffers remain sealed to thieves."],
  },
  {
    id: "smith-bramwell", name: "Bramwell", title: "Master Smith", role: "blacksmith", homeZone: Z_BLK,
    dayRoute: [wp(Z_BLK, 6.8, 4.6), wp(Z_BLK, 4.6, 5.2), wp(Z_BLK, 9.2, 5.2)],
    nightRoute: [wp(Z_TAV, 11.5, 8.2), wp(Z_TAV, 9.5, 6.2)],
    appearance: { body: "male", skin: "bronze", eyeColor: "amber", hairStyle: "short", hairColor: "red" },
    voice: { waveform: W_SAW, baseHz: 132, cadenceMs: 64 }, favoriteGifts: [GIFT_INGOT, GIFT_SUN],
    ambientLines: ["Good steel sings on the anvil.", "Bring sunstone if you want a real edge."],
    tipsyNightLines: ["*Hic*... best forge in Newb'ry! Ask anyone once my tongs cool down...", "Three pints o' stout... an' still stronger'n half the Watch!"],
  },
  {
    id: "merchant-valeria", name: "Valeria", title: "Emporium Factor", role: "merchant", homeZone: Z_MER,
    dayRoute: [wp(Z_MER, 7.5, 4.2), wp(Z_MER, 5.2, 4.6), wp(Z_MER, 9.8, 4.6)],
    nightRoute: [wp(Z_MER, 7.5, 4.2)],
    appearance: { body: "female", skin: "tan", eyeColor: "green", hairStyle: "ponytail", hairColor: "auburn" },
    voice: { waveform: W_SIN, baseHz: 315, cadenceMs: 44 }, favoriteGifts: [GIFT_RESIN, "phoenix-salve"],
    ambientLines: ["Fair coin for fair salvage!", "Supply caravans arrived from the east."],
  },
  {
    id: "barkeep-barnaby", name: "Barnaby", title: "Saloonkeeper", role: "barkeep", homeZone: Z_TAV,
    dayRoute: [wp(Z_TAV, 7.5, 3.85), wp(Z_TAV, 5.6, 3.85), wp(Z_TAV, 9.6, 3.85)],
    nightRoute: [wp(Z_TAV, 7.5, 3.85), wp(Z_TAV, 9.6, 3.85), wp(Z_TAV, 6.0, 3.85)],
    appearance: { body: "male", skin: "warm", eyeColor: "brown", hairStyle: "bald", hairColor: "brown" },
    voice: { waveform: W_TRI, baseHz: 158, cadenceMs: 52 }, favoriteGifts: ["bog-spore", GIFT_MEAT],
    ambientLines: ["Hot roast and cold cider on tap!", "Roll the dice at the east table!"],
  },
  {
    id: "artisan-clara", name: "Clara", title: "Master Artisan", role: "artisan", homeZone: Z_ART,
    dayRoute: [wp(Z_ART, 6.8, 4.6), wp(Z_ART, 4.8, 5.6), wp(Z_ART, 9.0, 5.4)],
    nightRoute: [wp(Z_OV, -21.5, -9.5), wp(Z_OV, -24.5, -6.5), wp(Z_OV, -34.5, -7.5), wp(Z_OV, -24.5, -6.5)],
    appearance: { body: "female", skin: "fair", eyeColor: "hazel", hairStyle: "short", hairColor: "teal" },
    voice: { waveform: W_SIN, baseHz: 345, cadenceMs: 46 }, favoriteGifts: ["wood", GIFT_RESIN],
    ambientLines: ["Measure twice, bevel once.", "Every plank in Newbury fits true."],
  },
  {
    id: "guard-n", name: "Watchman Kael", title: "Garrison Gate", role: ROLE_GUARD, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 43.5, -58.5), wp(Z_OV, 43.5, -51.5), wp(Z_OV, 43.5, -43.5), wp(Z_OV, 43.5, -51.5)],
    nightRoute: [wp(Z_OV, 43.5, -58.5), wp(Z_OV, 43.5, -53.5)],
    appearance: { body: "male", skin: "warm", eyeColor: "brown", hairStyle: "short", hairColor: "black" },
    voice: { waveform: W_SQR, baseHz: 145, cadenceMs: 55 }, favoriteGifts: [GIFT_MEAT, GIFT_BANDAGE],
    ambientLines: ["Highland Road stays clear on my watch.", "Stay armed beyond Garrison Gate."],
  },
  {
    id: "guard-s", name: "Watchwoman Mira", title: "Bridge Gate", role: ROLE_GUARD, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -11.5, 50.5), wp(Z_OV, -11.5, 43.5), wp(Z_OV, -10.5, 32.5), wp(Z_OV, -11.5, 43.5)],
    nightRoute: [wp(Z_OV, -11.5, 50.5), wp(Z_OV, -11.5, 44.5)],
    appearance: { body: "female", skin: "bronze", eyeColor: "brown", hairStyle: "ponytail", hairColor: "black" },
    voice: { waveform: W_TRI, baseHz: 265, cadenceMs: 50 }, favoriteGifts: [GIFT_TEA, GIFT_SALVE],
    ambientLines: ["South timber trail is quiet so far.", "Bridge Gate stays open for travelers."],
  },
  {
    id: "guard-e", name: "Captain Garrick", title: "Garrison Watch", role: ROLE_GUARD, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 43.5, -35.5), wp(Z_OV, 44.0, -22.5), wp(Z_OV, 42.0, -12.0), wp(Z_OV, 34.5, -6.0), wp(Z_OV, 42.0, -12.0), wp(Z_OV, 44.0, -22.5)],
    nightRoute: [wp(Z_OV, 43.5, -35.5), wp(Z_OV, 44.0, -22.5)],
    appearance: { body: "male", skin: "tan", eyeColor: "amber", hairStyle: "spiky", hairColor: "brown" },
    voice: { waveform: W_SAW, baseHz: 138, cadenceMs: 58 }, favoriteGifts: [GIFT_INGOT, "ironbark-tonic"],
    ambientLines: ["Raiders roam east of the river.", "Keep your shield ready outside the walls."],
  },
  {
    id: "guard-w", name: "Sentinel Orin", title: "Mill Gate", role: ROLE_GUARD, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -55.5, -7.5), wp(Z_OV, -49.5, -7.5), wp(Z_OV, -41.5, -7.0), wp(Z_OV, -49.5, -7.5)],
    nightRoute: [wp(Z_OV, -55.5, -7.5), wp(Z_OV, -51.5, -7.5)],
    appearance: { body: "male", skin: "deep", eyeColor: "brown", hairStyle: "bald", hairColor: "black" },
    voice: { waveform: W_SQR, baseHz: 155, cadenceMs: 56 }, favoriteGifts: [GIFT_MEAT, GIFT_TORCH],
    ambientLines: ["Have you seen Corporal Doran?", "Fog clings thick to the Mill Gate bridge."],
  },
  {
    id: "npc-captain-aldric", name: "Commander Aldric", title: "Garrison Commander", role: ROLE_GUARD, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 35.5, -48.0), wp(Z_OV, 37.5, -45.5), wp(Z_OV, 43.5, -45.5), wp(Z_OV, 41.5, -35.5), wp(Z_OV, 35.5, -35.5), wp(Z_OV, 35.5, -43.5)],
    nightRoute: [wp(Z_OV, 35.5, -48.0)],
    appearance: { body: "male", skin: "fair", eyeColor: "blue", hairStyle: "short", hairColor: "silver" },
    voice: { waveform: W_SAW, baseHz: 142, cadenceMs: 54 }, favoriteGifts: [GIFT_SUN, GIFT_MEAT],
    ambientLines: ["Step up for a sparring bout!", "Discipline keeps Newbury standing."],
  },
  {
    id: "npc-lyric", name: "Lyric", title: "Saloon Bard", role: ROLE_TOWN, homeZone: Z_TAV,
    dayRoute: [wp(Z_OV, 23.5, -6.5), wp(Z_OV, 15.5, -4.5), wp(Z_OV, 4.5, -1.5), wp(Z_OV, -2.5, -3.5), wp(Z_OV, 4.5, -1.5), wp(Z_OV, 15.5, -4.5)],
    nightRoute: [wp(Z_TAV, 3.6, 5.5), wp(Z_TAV, 5.2, 6.4)],
    appearance: { body: "female", skin: "fair", eyeColor: "violet", hairStyle: "long", hairColor: "blonde" },
    voice: { waveform: W_SIN, baseHz: 365, cadenceMs: 42 }, favoriteGifts: ["herb", GIFT_RESIN],
    ambientLines: ["Three seals guard the founders' verse...", "Come hear a ballad at The Rusty Flagon!"],
  },
  {
    id: "npc-finn", name: "Old Finn", title: "Retired Delver", role: ROLE_TOWN, homeZone: Z_TAV,
    dayRoute: [wp(Z_OV, -7.5, 2.5), wp(Z_OV, -1.5, 2.5), wp(Z_OV, 4.5, -0.5), wp(Z_OV, -1.5, -4.5), wp(Z_OV, -7.5, -2.5)],
    nightRoute: [wp(Z_TAV, 4.5, 8.5), wp(Z_TAV, 6.2, 8.2)],
    appearance: { body: "male", skin: "tan", eyeColor: "hazel", hairStyle: "long", hairColor: "white" },
    voice: { waveform: W_TRI, baseHz: 162, cadenceMs: 68 }, favoriteGifts: [GIFT_BERRY, "swiftness-draught"],
    ambientLines: ["Back in my day we fought spiders uphill!", "Never skimp on torches in the deep."],
    wakePhase: 0.34,
    tipsyNightLines: ["*Hic*! Told ya—four spiders uphill! Ask Barnaby!", "One more flagon an' I'll chart Floor Four before breakfast..."],
  },
  {
    id: "npc-elara", name: "Elara", title: "Botanical Herbalist", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 20.0, -38.5), wp(Z_OV, 19.5, -34.5), wp(Z_OV, 8.5, -34.0), wp(Z_OV, 19.5, -34.5), wp(Z_OV, 26.5, -35.5)],
    nightRoute: [wp(Z_OV, 20.0, -38.5)],
    appearance: { body: "female", skin: "warm", eyeColor: "green", hairStyle: "long", hairColor: "auburn" },
    voice: { waveform: W_SIN, baseHz: 335, cadenceMs: 48 }, favoriteGifts: ["herb", "bog-spore"],
    ambientLines: ["Wildflowers thrive in the terraced loam.", "Fresh herbs cure half the frontier's woes."],
  },
  {
    id: "npc-marcus", name: "Marcus", title: "Mason Overseer", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -35.0, -33.5), wp(Z_OV, -22.5, -34.0), wp(Z_OV, -9.5, -34.0), wp(Z_OV, -2.0, -36.5), wp(Z_OV, 5.5, -34.0), wp(Z_OV, -9.5, -34.0), wp(Z_OV, -22.5, -34.0)],
    nightRoute: [wp(Z_TAV, 11.5, 6.5)],
    appearance: { body: "male", skin: "bronze", eyeColor: "brown", hairStyle: "short", hairColor: "brown" },
    voice: { waveform: W_TRI, baseHz: 168, cadenceMs: 54 }, favoriteGifts: ["stone", "copper-ingot"],
    ambientLines: ["Ashlar joints hold for centuries.", "Left my mason mark on the north tower."],
    tipsyNightLines: ["Ev'ry plumb-line's leanin' sideways tonight... or maybe it's the cider *hic*..."],
  },
  {
    id: "npc-pip", name: "Pip", title: "Errand Runner", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -26.0, 35.5), wp(Z_OV, -10.5, 34.5), wp(Z_OV, -2.5, 0.5), wp(Z_OV, -22.5, -6.5), wp(Z_OV, -34.0, -32.0), wp(Z_OV, -2.0, -32.5), wp(Z_OV, 25.5, -34.5), wp(Z_OV, 43.0, -35.5), wp(Z_OV, 22.5, -5.5), wp(Z_OV, 14.5, 19.5), wp(Z_OV, -18.5, 16.5)],
    nightRoute: [wp(Z_OV, -26.0, 35.5), wp(Z_OV, -19.5, 17.5), wp(Z_OV, -10.5, 22.5)],
    appearance: { body: "male", skin: "fair", eyeColor: "blue", hairStyle: "spiky", hairColor: "blonde" },
    voice: { waveform: W_SIN, baseHz: 410, cadenceMs: 36 }, favoriteGifts: [GIFT_BERRY, GIFT_ARROW],
    ambientLines: ["Parcel coming through!", "Saw a hooded figure dart toward the north garden!"],
  },
  {
    id: "npc-sera", name: "Sera", title: "Market Baker", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -19.0, 15.5), wp(Z_OV, -13.5, 14.5), wp(Z_OV, -9.5, 5.5), wp(Z_OV, -8.5, -1.5), wp(Z_OV, -11.5, 6.5), wp(Z_OV, -14.5, 14.5)],
    nightRoute: [wp(Z_TAV, 4.5, 7.2)],
    appearance: { body: "female", skin: "warm", eyeColor: "amber", hairStyle: "ponytail", hairColor: "brown" },
    voice: { waveform: W_TRI, baseHz: 295, cadenceMs: 46 }, favoriteGifts: ["raw-meat", GIFT_BERRY],
    ambientLines: ["Warm honey loaves, straight from the brick oven!", "Market Square bustles till sundown."],
  },
  {
    id: "npc-vesper", name: "Vesper", title: "Cloakroom Scholar", role: ROLE_TOWN, homeZone: Z_GLD,
    dayRoute: [wp(Z_GLD, 5.0, 8.5), wp(Z_GLD, 9.0, 7.5), wp(Z_GLD, 12.5, 8.5)],
    nightRoute: [wp(Z_OV, -2.0, -36.5), wp(Z_OV, 7.5, -34.5), wp(Z_OV, 20.0, -38.5), wp(Z_OV, 7.5, -34.5)],
    appearance: { body: "female", skin: "fair", eyeColor: "violet", hairStyle: "long", hairColor: "midnight" },
    voice: { waveform: W_SIN, baseHz: 285, cadenceMs: 52 }, favoriteGifts: ["shadow-shard", GIFT_TEA],
    ambientLines: ["Twelve lost tomes lie scattered in Newbury.", "Old ink never truly fades."],
  },
  {
    id: "npc-rowan", name: "Rowan", title: "Archery Trainer", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 47.5, -51.5), wp(Z_OV, 47.5, -48.5), wp(Z_OV, 47.5, -46.0)],
    nightRoute: [wp(Z_OV, 47.5, -49.5)],
    appearance: { body: "female", skin: "tan", eyeColor: "green", hairStyle: "ponytail", hairColor: "red" },
    voice: { waveform: W_TRI, baseHz: 220, cadenceMs: 49 }, favoriteGifts: [GIFT_ARROW, "flint"],
    ambientLines: ["Draw steady, loose on the exhale!", "Test your aim on the three straw targets east of the line!"],
  },
  {
    id: "npc-greta", name: "Greta", title: "Estate Broker", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -50.0, -37.5), wp(Z_OV, -43.5, -35.5), wp(Z_OV, -36.5, -37.0), wp(Z_OV, -35.0, -33.0), wp(Z_OV, -43.5, -35.5)],
    nightRoute: [wp(Z_OV, -50.0, -37.5)],
    appearance: { body: "female", skin: "warm", eyeColor: "blue", hairStyle: "short", hairColor: "silver" },
    voice: { waveform: W_SIN, baseHz: 305, cadenceMs: 48 }, favoriteGifts: [GIFT_SUN, GIFT_RESIN],
    ambientLines: ["Finest timber cottage on Hearthstone Row!", "Deeds stamped right here, 150 Gold flat."],
  },
  {
    id: "npc-tomas", name: "Tomas", title: "Caravan Teamster", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 23.5, -5.5), wp(Z_OV, 33.5, -6.0), wp(Z_OV, 24.5, -2.5), wp(Z_OV, 7.5, 0.5), wp(Z_OV, 16.5, -4.0)],
    nightRoute: [wp(Z_TAV, 11.5, 6.2)],
    appearance: { body: "male", skin: "tan", eyeColor: "brown", hairStyle: "short", hairColor: "brown" },
    voice: { waveform: W_SAW, baseHz: 150, cadenceMs: 60 }, favoriteGifts: [GIFT_MEAT, "wood"],
    ambientLines: ["Axles greased and cargo strapped.", "Don't ask about the unmarked casks."],
  },
  {
    id: "npc-helena", name: "Helena", title: "Lantern Lighter", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -35.0, -35.5), wp(Z_OV, -12.5, -34.5), wp(Z_OV, 6.5, -32.5), wp(Z_OV, 26.5, -33.5)],
    nightRoute: [wp(Z_OV, -49.5, -7.5), wp(Z_OV, -25.5, -7.5), wp(Z_OV, -4.5, -0.5), wp(Z_OV, 23.5, -5.5), wp(Z_OV, 42.0, -14.5)],
    appearance: { body: "female", skin: "bronze", eyeColor: "amber", hairStyle: "short", hairColor: "black" },
    voice: { waveform: W_TRI, baseHz: 278, cadenceMs: 47 }, favoriteGifts: [GIFT_TORCH, GIFT_RESIN],
    ambientLines: ["Every streetlamp burns clean pitch.", "Dusk creeps in faster every week."],
  },
  {
    id: "npc-doran", name: "Corporal Doran", title: "Gate Watch", role: ROLE_GUARD, homeZone: Z_TAV,
    dayRoute: [wp(Z_OV, -49.5, -5.5), wp(Z_OV, -43.5, 2.0), wp(Z_OV, -44.5, 13.5), wp(Z_OV, -43.5, 2.0)],
    nightRoute: [wp(Z_TAV, 4.5, 8.8)],
    appearance: { body: "male", skin: "warm", eyeColor: "hazel", hairStyle: "spiky", hairColor: "auburn" },
    voice: { waveform: W_SQR, baseHz: 165, cadenceMs: 54 }, favoriteGifts: [GIFT_BANDAGE, GIFT_MEAT],
    ambientLines: ["Ugh... twisted my ankle by the old well.", "Keep it quiet from Orin, alright?"],
    wakePhase: 0.34,
    tipsyNightLines: ["Shhh... *hic*... don't tell Sentinel Orin my boots are in the washbasin..."],
  },
  ...EXTRA_TOWN_NPCS,
]);

const NPC_MAP = new Map<string, CityNpcDef>(CITY_NPC_ROSTER.map((npc) => [npc.id, npc]));

export function getCityNpcDef(npcId: string): CityNpcDef | undefined {
  return NPC_MAP.get(npcId);
}
