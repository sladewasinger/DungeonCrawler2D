/** Rich non-repeating first-person greetings, character-specific topics, world-reactive lines & gifts for all 30 NPCs [REQ-P14-31][REQ-P14-32]. */
import type { CityNpcDef } from "../npcRoster.js";
import { buildGreetingsForNpc, pickOtherNpcGossip } from "./dialogueBanks.js";

export type PortraitEmotion = "neutral" | "happy" | "sad" | "angry" | "surprised" | "thinking";

export interface DialogueTopicSpec {
  readonly id: string;
  readonly label: string;
  readonly line: string;
  readonly emotion: PortraitEmotion;
}

export interface NpcGiftResponses {
  readonly loved: string;
  readonly liked: string;
  readonly neutral: string;
  readonly disliked: string;
}

export interface NpcRichDialogue {
  readonly greetings: readonly string[];
  readonly topics: readonly DialogueTopicSpec[];
  readonly worldReactiveLines: readonly string[];
  readonly nightLine: string;
  readonly giftResponses: NpcGiftResponses;
}

const CUSTOM_TOPICS: Readonly<Record<string, readonly [string, string, string]>> = {
  "npc-pip": ["Any parcels moving fast?", "See anyone sneaking around?", "Alleyway rumors"],
  "npc-sera": ["What's fresh in the oven?", "How's the morning market?", "Baker's rumor"],
  "npc-posy": ["Best blooms for window boxes", "Rare seeds in stock?", "Market chatter"],
  "npc-gill": ["What's biting in the canal?", "Harbor tides & boats", "Dockside rumor"],
  "npc-halden": ["How do the copper boilers work?", "Relaxing after a delve", "Civic Heights news"],
  "npc-wren": ["Tell me about your koi pond", "Steeping a proper pot", "Courtyard gossip"],
  "npc-silas": ["What moves down in The Sump?", "Unmarked casks & back-room deals", "Alley whispers"],
  "npc-rowan": ["Tips for hitting the east targets", "Range etiquette & bows", "Garrison chatter"],
  "npc-captain-aldric": ["Status of the Garrison", "Missing patrol reports", "Barracks talk"],
  "npc-lyric": ["Sing a verse of the Founders", "How's the tavern crowd?", "Bard's rumor"],
  "npc-finn": ["Tales from the deep floors", "Advice for surviving collapse", "Old-timer gossip"],
  "npc-elara": ["Herbs growing on the terraces", "Remedies for frontier venom", "Botanical rumors"],
  "npc-marcus": ["Tell me about Havenhold's stonework", "Where's your mason's mark?", "Builder's talk"],
  "npc-vesper": ["Missing Founder volumes", "Archives in the Guild Hall", "Scholar's rumor"],
  "npc-greta": ["Houses on Hearthstone Row", "How does a cottage deed work?", "Neighborhood news"],
  "npc-tomas": ["Caravan routes past the gates", "Those unmarked casks...", "Roadside rumors"],
  "npc-helena": ["Tell me about the dusk lamp route", "Darkest corners after sunset", "Evening gossip"],
  "npc-ottoline": ["New plum & verdigris dyes", "Tailoring for dungeon weather", "Workshop chatter"],
  "npc-ilsa": ["Clockwork springs & escapements", "Artificing on Anvil Row", "Tinker's gossip"],
  "npc-bertram": ["How's the waterwheel holding up?", "Farm carts past Mill Gate", "Mill road rumors"],
  "barkeep-barnaby": ["What's on tap tonight?", "Heard about the cellar ledger?", "Tavern gossip"],
  "smith-bramwell": ["Reforging & sun-alloy steel", "Missing bar from your rack?", "Forge rumors"],
  "merchant-valeria": ["Caravan supply rates", "Tips for profitable salvage", "Trade gossip"],
  "artisan-clara": ["Joinery & camp structures", "Sparks in the Market alleys", "Guild chatter"],
  "guide-thorne": ["How the Floor Collapse works", "Legends of the Founder plaques", "Council rumors"],
};

function defaultLabelsForRole(role: CityNpcDef["role"]): readonly [string, string, string] {
  if (role === "guard") return ["Gate patrol report", "Threats beyond the walls", "Watch rumors"];
  if (role === "merchant") return ["Best trade goods today", "Caravan routes", "Merchant chatter"];
  if (role === "artisan") return ["Craft & materials", "Workshop stories", "Guild rumors"];
  return ["Life on this terrace", "What keeps you busy?", "Word around town"];
}

function buildTopics(npc: CityNpcDef): readonly DialogueTopicSpec[] {
  const [l1, l2, l3] = CUSTOM_TOPICS[npc.id] ?? defaultLabelsForRole(npc.role);
  return [
    {
      id: "who",
      label: l1,
      line: `I'm ${npc.name}, ${npc.title} here in Havenhold. ${npc.ambientLines[0] ?? "Honest craft keeps every terrace running."}`,
      emotion: "happy",
    },
    {
      id: "work",
      label: l2,
      line: `${npc.ambientLines[1] ?? "There's always another ledger or errand waiting before dusk."} Keep your wits about you if you head out past the gates.`,
      emotion: "neutral",
    },
    {
      id: "gossip",
      label: l3,
      line: pickOtherNpcGossip(npc),
      emotion: "thinking",
    },
  ];
}

function buildWorldReactive(): readonly string[] {
  return [
    "Whenever Floor One starts trembling near collapse, I keep my pack strapped right by the door.",
    "Caravans beyond Mill Gate swear the wild beasts grow bolder every time you fell a floor boss.",
    "That delving gear on your shoulders looks sturdy enough for limestone caverns, so long as you watch the ledges.",
  ];
}

export function buildRichDialogueForNpc(npc: CityNpcDef): NpcRichDialogue {
  return {
    greetings: buildGreetingsForNpc(npc),
    topics: buildTopics(npc),
    worldReactiveLines: buildWorldReactive(),
    nightLine: "Keep your lantern trimmed after dusk—the watch lowers traffic down the side alleys once curfew rings.",
    giftResponses: {
      loved: "Oh—that's genuinely one of my favorite things in Havenhold! Thank you kindly!",
      liked: "Hey, this comes in handy right away. I appreciate you thinking of me.",
      neutral: "Much obliged, traveler. Kind of you to share.",
      disliked: "Hmm, I don't have much use for this, though I appreciate the thought.",
    },
  };
}
