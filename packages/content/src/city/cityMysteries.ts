/** Declarative 5 multi-step Havenhold City questlines & mysteries. */

export interface MysteryStageDef {
  readonly stage: number;
  readonly prompt: string;
  readonly targetNpcId?: string | undefined;
  readonly targetSecretId?: string | undefined;
}

export interface CityMysteryDef {
  readonly id: string;
  readonly title: string;
  readonly startNpcId: string;
  readonly summary: string;
  readonly stages: readonly MysteryStageDef[];
  readonly rewardGold: number;
  readonly rewardItem?: { readonly itemId: string; readonly count: number } | undefined;
  readonly rewardAffinity: readonly { readonly npcId: string; readonly amount: number }[];
}

const NPC_CLARA = "artisan-clara";

export const CITY_MYSTERIES: readonly CityMysteryDef[] = [
  {
    id: "mystery-smugglers-cellar",
    title: "Shadows Beneath the Flagon",
    startNpcId: "barkeep-barnaby",
    summary: "Trace watered ale barrels and unmarked cellar manifests back to the East Gate fence.",
    stages: [
      { stage: 1, prompt: "Inspect Barnaby's cellar ledger inside The Rusty Flagon.", targetSecretId: "secret-barnaby-ledger" },
      { stage: 2, prompt: "Question Tomas the Caravan Teamster about the stamped casks.", targetNpcId: "npc-tomas" },
      { stage: 3, prompt: "Verify customs logs with Valeria and report back to Barnaby.", targetNpcId: "merchant-valeria" },
    ],
    rewardGold: 120,
    rewardItem: { itemId: "shadow-oil", count: 1 },
    rewardAffinity: [{ npcId: "barkeep-barnaby", amount: 20 }, { npcId: "merchant-valeria", amount: 20 }],
  },
  {
    id: "mystery-stolen-ingot",
    title: "The Missing Sun-Alloy",
    startNpcId: "smith-bramwell",
    summary: "Recover Bramwell's stolen sunstone alloy bar from Havenhold's northern gardens.",
    stages: [
      { stage: 1, prompt: "Ask Master Artisan Clara if she spotted sparks near the alleys.", targetNpcId: NPC_CLARA },
      { stage: 2, prompt: "Speak with Pip the Errand Runner on the Plaza.", targetNpcId: "npc-pip" },
      { stage: 3, prompt: "Recover the alloy clues in the Botanical Garden and return to Bramwell.", targetSecretId: "secret-gardener-note" },
    ],
    rewardGold: 150,
    rewardItem: { itemId: "copper-sword", count: 1 },
    rewardAffinity: [{ npcId: "smith-bramwell", amount: 25 }],
  },
  {
    id: "mystery-missing-watchman",
    title: "Silent Bell at West Gate",
    startNpcId: "guard-w",
    summary: "Track down Corporal Doran after he missed his West Gate relief shift.",
    stages: [
      { stage: 1, prompt: "Check with Commander Aldric at the East Garrison Yard.", targetNpcId: "npc-captain-aldric" },
      { stage: 2, prompt: "Inspect the Old Well in West Cottage Row for Doran's cloak badge.", targetSecretId: "secret-well-verse" },
      { stage: 3, prompt: "Confront Corporal Doran inside The Rusty Flagon.", targetNpcId: "npc-doran" },
    ],
    rewardGold: 100,
    rewardItem: { itemId: "ironbark-tonic", count: 1 },
    rewardAffinity: [{ npcId: "guard-w", amount: 20 }, { npcId: "npc-doran", amount: 15 }],
  },
  {
    id: "mystery-fountain-vault",
    title: "The Song of Old Havenhold",
    startNpcId: "npc-lyric",
    summary: "Piece together the founder's verse from ancient plaques across Havenhold.",
    stages: [
      { stage: 1, prompt: "Read the Charter of Havenhold Walls on the Plaza Dais.", targetSecretId: "secret-charter-dais" },
      { stage: 2, prompt: "Read the First Dungeon Delver's Manifesto in the Guild Hall.", targetSecretId: "secret-guild-manifesto" },
      { stage: 3, prompt: "Recite the complete verse to Elder Thorne in the Guild Hall.", targetNpcId: "guide-thorne" },
    ],
    rewardGold: 180,
    rewardItem: { itemId: "phoenix-salve", count: 1 },
    rewardAffinity: [{ npcId: "guide-thorne", amount: 20 }, { npcId: "npc-lyric", amount: 20 }],
  },
  {
    id: "mystery-cottage-deed",
    title: "Keys to Hearthstone Row",
    startNpcId: "npc-greta",
    summary: "Survey West Cottage Row and settle a timber shipment dispute for a housing rebate.",
    stages: [
      { stage: 1, prompt: "Speak with Elara about West Cottage Row soil and herbs.", targetNpcId: "npc-elara" },
      { stage: 2, prompt: "Resolve the cottage timber crate order with Clara.", targetNpcId: NPC_CLARA },
      { stage: 3, prompt: "Return to Estate Broker Greta for your deed rebate.", targetNpcId: "npc-greta" },
    ],
    rewardGold: 90,
    rewardItem: { itemId: "wood", count: 6 },
    rewardAffinity: [{ npcId: "npc-greta", amount: 20 }, { npcId: NPC_CLARA, amount: 12 }],
  },
];

const MYSTERY_MAP = new Map<string, CityMysteryDef>(CITY_MYSTERIES.map((m) => [m.id, m]));

export function getCityMysteryDef(id: string): CityMysteryDef | undefined {
  return MYSTERY_MAP.get(id);
}
