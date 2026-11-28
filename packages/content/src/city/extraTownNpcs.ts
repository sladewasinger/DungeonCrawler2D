/** Eight additional Havenhold shopkeepers & craftspeople with multi-stop town job schedules [REQ-P14-24]. */
import type { CityNpcDef, CityVoiceProfile, CityNpcWaypoint } from "./npcRoster.js";

const Z_OV = "overworld" as const;
const Z_TAV = "interior:tavern" as const;
const ROLE_TOWN = "townsfolk" as const;
const GIFT_TEA = "herb-tea" as const;
const GIFT_RESIN = "amber-resin" as const;
const wp = (zoneId: "overworld" | "interior:tavern", x: number, y: number): CityNpcWaypoint => ({ zoneId, x, y });
const voice = (waveform: CityVoiceProfile["waveform"], baseHz: number, cadenceMs: number): CityVoiceProfile => ({ waveform, baseHz, cadenceMs });

export const EXTRA_TOWN_NPCS: readonly CityNpcDef[] = [
  {
    id: "npc-posy", name: "Posy", title: "Florist & Seeds", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -37.0, 18.5), wp(Z_OV, -29.5, 19.5), wp(Z_OV, -19.5, 17.5), wp(Z_OV, -12.5, 10.5), wp(Z_OV, -19.5, 17.5), wp(Z_OV, -29.5, 19.5)],
    nightRoute: [wp(Z_OV, -37.0, 18.5)],
    appearance: { body: "female", skin: "fair", eyeColor: "violet", hairStyle: "ponytail", hairColor: "blonde" },
    voice: voice("sine", 375, 40), favoriteGifts: ["berry", GIFT_TEA],
    ambientLines: ["Fresh bellblossoms cut this morning!", "Window boxes brighten any timber facade."],
  },
  {
    id: "npc-ottoline", name: "Madame Ottoline", title: "Tailor & Dyer", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -36.5, -7.5), wp(Z_OV, -28.5, -7.0), wp(Z_OV, -19.5, -6.5), wp(Z_OV, -11.5, -3.5), wp(Z_OV, -19.5, -6.5), wp(Z_OV, -28.5, -7.0)],
    nightRoute: [wp(Z_TAV, 11.2, 8.2)],
    appearance: { body: "female", skin: "tan", eyeColor: "amber", hairStyle: "long", hairColor: "silver" },
    voice: voice("triangle", 255, 52), favoriteGifts: [GIFT_RESIN, GIFT_TEA],
    ambientLines: ["Plum and verdigris vats are fresh-brewed.", "Every stitch holds through gale and delve."],
  },
  {
    id: "npc-ilsa", name: "Ilsa Brassfeather", title: "Clockwork Artificer", role: "artisan", homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -25.5, -6.5), wp(Z_OV, -20.5, -6.5), wp(Z_OV, -12.5, -2.5), wp(Z_OV, -5.5, -0.5), wp(Z_OV, -12.5, -2.5), wp(Z_OV, -20.5, -6.5)],
    nightRoute: [wp(Z_OV, -25.5, -6.5)],
    appearance: { body: "female", skin: "warm", eyeColor: "blue", hairStyle: "spiky", hairColor: "red" },
    voice: voice("square", 290, 44), favoriteGifts: ["copper-ingot", GIFT_RESIN],
    ambientLines: ["Listen to that escapement tick cleanly.", "Every brass spring is balanced to the grain."],
  },
  {
    id: "npc-gill", name: "Gill Harrow", title: "Canalside Fishmonger", role: "merchant", homeZone: Z_OV,
    dayRoute: [
      wp(Z_OV, 34.0, 33.5), wp(Z_OV, 34.5, 22.5), wp(Z_OV, 21.5, 19.5),
      wp(Z_OV, 19.5, 6.5), wp(Z_OV, 26.5, 3.0), wp(Z_OV, 31.5, 6.5),
      wp(Z_OV, 38.5, 3.0), wp(Z_OV, 47.0, 9.5), wp(Z_OV, 46.5, 18.5),
      wp(Z_OV, 38.5, 22.5),
    ],
    nightRoute: [wp(Z_TAV, 11.8, 8.6)],
    appearance: { body: "male", skin: "bronze", eyeColor: "green", hairStyle: "short", hairColor: "auburn" },
    voice: voice("sawtooth", 148, 56), favoriteGifts: ["cooked-meat", "herb"],
    ambientLines: ["Silver-perch on crushed ice, straight off the canal!", "Keep an eye on your bootlaces near the harbor nets."],
    tipsyNightLines: ["Smell o' smoked perch stays in a coat through three pints!", "Dock lanterns sway nicer after midnight ale, aye?"],
  },
  {
    id: "npc-wren", name: "Auntie Wren", title: "Tea House Proprietor", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, 8.5, 19.5), wp(Z_OV, 14.5, 18.5), wp(Z_OV, 14.5, 9.5), wp(Z_OV, 7.5, 3.5), wp(Z_OV, 14.5, 9.5), wp(Z_OV, 14.5, 18.5)],
    nightRoute: [wp(Z_OV, 8.5, 19.5)],
    appearance: { body: "female", skin: "deep", eyeColor: "brown", hairStyle: "short", hairColor: "white" },
    voice: voice("sine", 268, 56), favoriteGifts: [GIFT_TEA, "berry"],
    ambientLines: ["Steep calm thoughts in hot oolong, dear.", "Courtyard koi grow sleek in afternoon shade."],
  },
  {
    id: "npc-halden", name: "Halden", title: "Bathhouse Keeper", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -11.5, -34.5), wp(Z_OV, -2.0, -31.5), wp(Z_OV, 6.5, -34.5), wp(Z_OV, -2.0, -35.0)],
    nightRoute: [wp(Z_OV, -11.5, -34.5)],
    appearance: { body: "male", skin: "warm", eyeColor: "hazel", hairStyle: "long", hairColor: "black" },
    voice: voice("triangle", 160, 62), favoriteGifts: [GIFT_TEA, "healing-salve"],
    ambientLines: ["Cedar steam takes dungeon chill straight out of your joints.", "Copper boilers hum all evening long."],
  },
  {
    id: "npc-silas", name: "Silas Vane", title: "Sump Fence & Broker", role: "merchant", homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -11.5, 36.5), wp(Z_OV, -4.5, 43.5), wp(Z_OV, 8.5, 36.5), wp(Z_OV, 22.5, 36.5), wp(Z_OV, 8.5, 36.5), wp(Z_OV, -9.5, 35.5)],
    nightRoute: [wp(Z_OV, -11.5, 36.5), wp(Z_OV, -4.5, 43.5), wp(Z_OV, -9.5, 44.5)],
    appearance: { body: "male", skin: "fair", eyeColor: "violet", hairStyle: "short", hairColor: "midnight" },
    voice: voice("sawtooth", 172, 50), favoriteGifts: ["shadow-shard", GIFT_RESIN],
    ambientLines: ["No questions asked, no receipts inked.", "Mind the green runoff along Sump gutters."],
  },
  {
    id: "npc-bertram", name: "Bertram", title: "Mill Gate Miller", role: ROLE_TOWN, homeZone: Z_OV,
    dayRoute: [wp(Z_OV, -50.5, 13.5), wp(Z_OV, -44.5, 12.5), wp(Z_OV, -43.5, 1.5), wp(Z_OV, -48.5, -7.5), wp(Z_OV, -43.5, 1.5), wp(Z_OV, -44.5, 12.5)],
    nightRoute: [wp(Z_OV, -50.5, 13.5)],
    appearance: { body: "male", skin: "tan", eyeColor: "blue", hairStyle: "bald", hairColor: "silver" },
    voice: voice("triangle", 144, 64), favoriteGifts: ["cooked-meat", "wood"],
    ambientLines: ["Grain sacks stay dry so long as the mill wheel turns!", "West farm carts roll in at first light."],
  },
];
