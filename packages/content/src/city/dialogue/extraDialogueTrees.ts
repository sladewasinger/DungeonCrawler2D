/** Specialized service and chore dialogue trees for town tradesfolk and Hearthstone Row residents. */
import type { AffinityTier } from "../housingCatalog.js";

export interface RawServiceDialogueChoice {
  readonly id: string;
  readonly label: string;
  readonly action: "openMerchant" | "openArtisanCraft" | "completeJob" | "townService" | "close";
  readonly payload?: string | undefined;
}

export interface RawServiceDialogueSpec {
  readonly greeting: string;
  readonly tierLines: Readonly<Record<AffinityTier, string>>;
  readonly choices: readonly RawServiceDialogueChoice[];
}

const CHOICE_BYE: RawServiceDialogueChoice = { id: "bye", label: "Farewell", action: "close" };

export const EXTRA_NPC_DIALOGUE_TREES: Readonly<Record<string, RawServiceDialogueSpec>> = {
  "npc-pip": {
    greeting: "Whoa—watch the satchel! Got half a dozen parcels bound across the terraces today.",
    tierLines: {
      Stranger: "Need quick coin? Run a parcel across Lantern Market for me—12 Gold flat!",
      Acquaintance: "Saw someone ducking behind the Civic Heights gardens with a wrapped bar of brass.",
      Trusted: "Best runner partner in Havenhold. I save the prime routes for you.",
      Honored: "Half the town asks after you whenever I drop off post!",
    },
    choices: [
      { id: "job-delivery", label: "Chore: Deliver Pip's Parcel (+12g)", action: "completeJob", payload: "delivery" },
      CHOICE_BYE,
    ],
  },
  "npc-sera": {
    greeting: "Fresh honey loaves straight off the brick hearth! Smell that cinnamon?",
    tierLines: {
      Stranger: "Five Gold buys a warm loaf—or lend a hand sweeping the plaza cobbles for 8 Gold.",
      Acquaintance: "Posy traded me wild lavender this morning; makes the whole bakery sing.",
      Trusted: "I keep an extra glazed crust tucked behind the counter for you.",
      Honored: "Havenhold's hero never walks past my oven hungry!",
    },
    choices: [
      { id: "svc-bakery", label: "Buy Warm Honey Loaf (5g)", action: "townService", payload: "bakery" },
      { id: "job-sweep", label: "Chore: Sweep Market Plaza (+8g)", action: "completeJob", payload: "sweep" },
      CHOICE_BYE,
    ],
  },
  "npc-posy": {
    greeting: "Mind the buckets! Just cut fresh bellblossoms and rosemary for the market.",
    tierLines: {
      Stranger: "Pick up fresh herbs for 3 Gold, or water the Hearthstone window boxes for 10 Gold.",
      Acquaintance: "Elara swears the upper-terrace soil blooms twice as bright after a warm rain.",
      Trusted: "You've got a gentle hand with the flower beds—thank you!",
      Honored: "Every windowsill on Hearthstone Row blooms brighter for your help.",
    },
    choices: [
      { id: "svc-florist", label: "Buy Fresh Blossom Bundle (3g)", action: "townService", payload: "florist" },
      { id: "job-water", label: "Chore: Water Hearthstone Flower Boxes (+10g)", action: "completeJob", payload: "water-flowers" },
      CHOICE_BYE,
    ],
  },
  "npc-gill": {
    greeting: "Silver-perch on crushed canal ice! Fresh off the morning skiffs.",
    tierLines: {
      Stranger: "Five Gold for smoked perch—or haul a dock fish crate up the quay for 18 Gold.",
      Acquaintance: "Keep clear of the lower Sump sluice at midnight; strange green eddies drift down.",
      Trusted: "Saved the plumpest catch from the east lock just for you.",
      Honored: "Every boatman on Canalside raises a paddle when you cross the arch!",
    },
    choices: [
      { id: "svc-fish", label: "Buy Smoked Canal Perch (5g)", action: "townService", payload: "fishmonger" },
      { id: "job-fish", label: "Chore: Haul Dock Fish Crate (+18g)", action: "completeJob", payload: "fish-crate" },
      CHOICE_BYE,
    ],
  },
  "npc-wren": {
    greeting: "Step out of the market bustle, dear. The kettle's singing and the koi are calm.",
    tierLines: {
      Stranger: "Four Gold for a steaming pot of Oolong—steadies your stamina for the road.",
      Acquaintance: "Sit by the courtyard pond a moment; you'll hear the bell tower chime clearer.",
      Trusted: "Your favorite blend is always steeping on the back brazier.",
      Honored: "Always a warm cushion waiting for you in my tea courtyard.",
    },
    choices: [
      { id: "svc-tea", label: "Buy Hot Oolong Tea (4g)", action: "townService", payload: "tea" },
      CHOICE_BYE,
    ],
  },
  "npc-halden": {
    greeting: "Welcome to the Cedar Bathhouse. Steam's thick and the copper boilers are humming.",
    tierLines: {
      Stranger: "Eight Gold for a cedar steam soak—full health, full stamina, and Rested warmth.",
      Acquaintance: "Half the Garrison watch stops by after shift change to thaw out their knees.",
      Trusted: "Fresh cedar boughs in the north pool just for you.",
      Honored: "Havenhold's finest delver always gets first turn at the hot spring.",
    },
    choices: [
      { id: "svc-bath", label: "Cedar Steam Soak (8g — Full HP & Rested)", action: "townService", payload: "bathhouse" },
      CHOICE_BYE,
    ],
  },
  "npc-silas": {
    greeting: "Keep your voice low down here in The Sump. Buying, selling, or asking favors?",
    tierLines: {
      Stranger: "No receipts, no questions. Browse my goods if your coin is honest.",
      Acquaintance: "Tomas's unmarked casks? Never heard of 'em... unless you've got proof.",
      Trusted: "You don't blab to the Watch. I like that.",
      Honored: "Back-room curios are always open to a friend of The Sump.",
    },
    choices: [{ id: "silas-shop", label: "Browse Sump Fence Goods", action: "openMerchant" }, CHOICE_BYE],
  },
  "npc-ilsa": {
    greeting: "Careful with the brass springs on the counter—just calibrated that escapement!",
    tierLines: {
      Stranger: "My clockwork bench is open if you need to shape frontier gear.",
      Acquaintance: "The plaza clock tower runs on three of my main gears.",
      Trusted: "Bring me sun-alloy anytime and we'll build something marvelous.",
      Honored: "Precision and courage—you've got both in spades.",
    },
    choices: [{ id: "ilsa-craft", label: "Use Clockwork Workbench", action: "openArtisanCraft" }, CHOICE_BYE],
  },
};
