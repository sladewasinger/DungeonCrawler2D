/** Per-NPC cinematic dialogue trees, tier secrets, rich topics, and service handoff choices. */
import { EXTRA_NPC_DIALOGUE_TREES } from "./dialogue/extraDialogueTrees.js";
import { buildRichDialogueForNpc, type DialogueTopicSpec, type NpcGiftResponses, type PortraitEmotion } from "./dialogue/dialogueSpecs.js";
import type { AffinityTier } from "./housingCatalog.js";
import { getCityNpcDef } from "./npcRoster.js";

export type { DialogueTopicSpec, NpcGiftResponses, PortraitEmotion };

export type DialogueServiceAction =
  | "openMerchant"
  | "openBlacksmith"
  | "openTavern"
  | "openArtisanCraft"
  | "openStash"
  | "openBounties"
  | "openGuide"
  | "startDiceGame"
  | "startArcheryChallenge"
  | "startSparringDuel"
  | "openHousing"
  | "advanceMystery"
  | "completeJob"
  | "townService"
  | "close";

export interface DialogueChoiceDef {
  readonly id: string;
  readonly label: string;
  readonly action: DialogueServiceAction;
  readonly payload?: string | undefined;
}

export interface NpcDialogueSpec {
  readonly greeting: string;
  readonly greetings: readonly string[];
  readonly tierLines: Readonly<Record<AffinityTier, string>>;
  readonly topics: readonly DialogueTopicSpec[];
  readonly worldReactiveLines: readonly string[];
  readonly nightLine: string;
  readonly giftResponses: NpcGiftResponses;
  readonly choices: readonly DialogueChoiceDef[];
}

interface RawDialogueSpec {
  readonly greeting: string;
  readonly tierLines: Readonly<Record<AffinityTier, string>>;
  readonly choices: readonly DialogueChoiceDef[];
}

const CHOICE_BYE: DialogueChoiceDef = { id: "bye", label: "Farewell", action: "close" };

export const NPC_DIALOGUE_TREES: Readonly<Record<string, RawDialogueSpec>> = {
  "guide-thorne": {
    greeting: "Welcome to Havenhold Guild Hall, delver. The frontier rewards preparation.",
    tierLines: {
      Stranger: "Keep an eye on the Bounty Board and report back as you chart the wilds.",
      Acquaintance: "Rumor says three founder plaques still rest hidden across our plaza and halls.",
      Trusted: "You've earned my trust. Our Guild coffers offer 10% favors among loyal merchants.",
      Honored: "Few champions walk Havenhold with your renown. The city's oldest vaults know your name.",
    },
    choices: [
      { id: "guide", label: "View Guild Quests", action: "openGuide" },
      { id: "bounties", label: "Check Bounty Board", action: "openBounties" },
      { id: "stash", label: "Access Guild Vault Stash", action: "openStash" },
      CHOICE_BYE,
    ],
  },
  "smith-bramwell": {
    greeting: "Heat's roaring and the hammer's steady. Need edgework or a masterwork reforge?",
    tierLines: {
      Stranger: "Bring iron, copper, and honest coin if you want your blade upgraded.",
      Acquaintance: "Someone pilfered a bar of sun-alloy from my quenching shelf—keep an ear out.",
      Trusted: "For a comrade of the forge, I shave 10% off tempering and reforge fees.",
      Honored: "Masterwork rates for an honored blade: 20% off every strike of my hammer!",
    },
    choices: [
      { id: "forge", label: "Open Blacksmith Forge", action: "openBlacksmith" },
      CHOICE_BYE,
    ],
  },
  "merchant-valeria": {
    greeting: "Step into The Gilded Scale! Provisions, arrows, tonics, and fair salvage rates.",
    tierLines: {
      Stranger: "Gold speaks plainly here—buy what keeps you breathing outside the walls.",
      Acquaintance: "Watch Tomas's manifest numbers; something's been odd about the East Gate casks.",
      Trusted: "Preferred factor pricing unlocked: 10% off Emporium goods.",
      Honored: "VIP caravan partner! Enjoy 20% off everything on my counters.",
    },
    choices: [
      { id: "shop", label: "Browse Emporium Goods", action: "openMerchant" },
      CHOICE_BYE,
    ],
  },
  "barkeep-barnaby": {
    greeting: "Pull up a stool at The Rusty Flagon! Hot stew, dry beds, or a roll of the dice?",
    tierLines: {
      Stranger: "Five Gold buys a warm hearth rest and full wind in your lungs.",
      Acquaintance: "Someone's been watering my cellar kegs... check the ledger in the corner.",
      Trusted: "Trusted patrons get 10% off the bar and fair dice at the back table.",
      Honored: "Honored regular! First cider's practically family rate—20% off the menu.",
    },
    choices: [
      { id: "tavern", label: "Open Saloon Menu & Rest", action: "openTavern" },
      { id: "dice", label: "Play Tavern Dice (3d6)", action: "startDiceGame" },
      CHOICE_BYE,
    ],
  },
  "artisan-clara": {
    greeting: "Sawdust and lacquer! My workbenches are open if you've timber or ore to shape.",
    tierLines: {
      Stranger: "Every camp chest and palisade starts with square joinery.",
      Acquaintance: "I spotted bright forge sparks drifting toward Market alleys last dusk.",
      Trusted: "Your cottage furnishings couldn't be in steadier hands.",
      Honored: "Honored patron—ask me anytime about Havenhold's finest timberwork.",
    },
    choices: [
      { id: "craft", label: "Use Artisan Workbench", action: "openArtisanCraft" },
      CHOICE_BYE,
    ],
  },
  "npc-rowan": {
    greeting: "Wind's steady off the east wall. Ready to test your draw on the Garrison targets?",
    tierLines: {
      Stranger: "Ten Gold enters the 30-second Archery Challenge. Hit three targets to profit!",
      Acquaintance: "Lead moving shadows by half a pace—same rule on live boar.",
      Trusted: "Steady eye! Hit five bullseyes and I'll throw in extra arrows.",
      Honored: "Finest shot inside Havenhold's four walls.",
    },
    choices: [
      { id: "archery", label: "Start 30s Archery Challenge (10g — Range Bow Loaned)", action: "startArcheryChallenge" },
      CHOICE_BYE,
    ],
  },
  "npc-captain-aldric": {
    greeting: "Eyes sharp, soldier. Fancy a wagered sparring bout in the Garrison Yard?",
    tierLines: {
      Stranger: "Fifteen Gold on the mat. Drop the sparring champion inside 30 seconds for 35g.",
      Acquaintance: "Corporal Doran never reported in from his western errand.",
      Trusted: "Fine form—you fight like a seasoned shield-captain.",
      Honored: "Havenhold's gates stand taller knowing you patrol our frontier.",
    },
    choices: [
      { id: "spar", label: "Start Sparring Bout (15g)", action: "startSparringDuel" },
      CHOICE_BYE,
    ],
  },
  "npc-greta": {
    greeting: "Looking to put down roots on Hearthstone Row? Best limestone foundation in Havenhold.",
    tierLines: {
      Stranger: "150 Gold buys the freehold deed—and full access to decorate your own home.",
      Acquaintance: "Survey the neighborhood with Elara and Clara if you want a tidy rebate.",
      Trusted: "Your cottage deed is notarized in gold ink on Hearthstone Row.",
      Honored: "Finest homeowner on the west side—drop by the Estate Ledger anytime.",
    },
    choices: [
      { id: "housing", label: "Open Cottage Deed & Decor", action: "openHousing" },
      CHOICE_BYE,
    ],
  },
  ...EXTRA_NPC_DIALOGUE_TREES,
};

const DEFAULT_NPC_DEF = {
  id: "villager", name: "Havenhold Citizen", title: "Resident", role: "townsfolk" as const, homeZone: "overworld" as const,
  dayRoute: [], nightRoute: [], appearance: { body: "male" as const, skin: "warm" as const, eyeColor: "brown" as const, hairStyle: "short" as const, hairColor: "brown" as const },
  voice: { waveform: "sine" as const, baseHz: 220, cadenceMs: 50 }, favoriteGifts: [], ambientLines: [],
};

export function getNpcDialogueSpec(npcId: string, fallbackLine?: string): NpcDialogueSpec {
  const found = NPC_DIALOGUE_TREES[npcId];
  const npc = getCityNpcDef(npcId) ?? DEFAULT_NPC_DEF;
  const rich = buildRichDialogueForNpc(npc);
  if (found) return { ...rich, ...found };
  const line = fallbackLine ?? "Good day, traveler. Havenhold's walls hold firm.";
  return {
    ...rich,
    greeting: line,
    tierLines: {
      Stranger: "Stop by anytime—there's always news blowing up from the docks.",
      Acquaintance: "Always glad to see a familiar face walking the cobblestones.",
      Trusted: "You've proven a true friend to Havenhold.",
      Honored: "Every watchtower guard salutes when you pass.",
    },
    choices: [CHOICE_BYE],
  };
}
