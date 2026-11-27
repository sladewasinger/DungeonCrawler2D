/** First-person gossip, district greetings, and gift banks for Havenhold NPCs [REQ-P14-31][REQ-P14-32]. */
import type { CityNpcDef } from "../npcRoster.js";

export interface GossipEntry {
  readonly aboutIds: readonly string[];
  readonly line: string;
}

const CURATED_GOSSIP_POOL: readonly GossipEntry[] = [
  { aboutIds: ["npc-elara"], line: "Elara's bottled glow-moss from the Terraced Beds sells out before noon whenever delve parties march north." },
  { aboutIds: ["npc-silas"], line: "Word in the alleyways says Silas Vane trades strange brass gears down in The Sump after midnight." },
  { aboutIds: ["npc-wren"], line: "If you visit Auntie Wren's tea courtyard, watch your bootlaces—her orange koi nearly snap at fingers!" },
  { aboutIds: ["npc-posy", "npc-sera"], line: "Posy swapped three fresh lavender bundles with Sera for honey buns before sunrise." },
  { aboutIds: ["npc-marcus", "npc-gill"], line: "Marcus checked every keystone on the East Canal arch at dawn; even Gill says it'll stand another century." },
  { aboutIds: ["npc-bramwell", "smith-bramwell"], line: "Someone swore a bar of sun-alloy vanished right off Bramwell's cooling rack at the anvil." },
  { aboutIds: ["npc-vesper"], line: "Vesper keeps muttering about twelve missing founder volumes scattered around the plaza and gates." },
  { aboutIds: ["npc-aldric", "npc-captain-aldric", "npc-doran"], line: "Captain Aldric's still waiting on Corporal Doran's patrol report from the West Mill road." },
  { aboutIds: ["npc-helena"], line: "You can set your pocketwatch by Helena walking the dusk lamp circuit across every terrace." },
  { aboutIds: ["npc-ottoline"], line: "Madame Ottoline brewed a new plum dye vat so bright you can spot her drying silks from Civic Heights." },
  { aboutIds: ["npc-ilsa"], line: "Ilsa Brassfeather's latest clockwork escapement ticks so quietly only the pigeons notice." },
  { aboutIds: ["npc-barnaby", "barkeep-barnaby"], line: "Old Finn swears The Rusty Flagon's cellar cider tastes twice as sharp after a storm." },
  { aboutIds: ["npc-halden"], line: "Half the garrison sneaks over to Halden's bathhouse after shift change for cedar steam and sore-joint soaks." },
  { aboutIds: ["npc-bertram"], line: "Bertram timed the Mill Gate waterwheel against the Civic Clocktower and found they keep near-identical rhythm." },
  { aboutIds: ["npc-greta"], line: "Greta's ledger has a whole row of brass keys waiting for anyone brave enough to buy on Hearthstone Row." },
];

export function pickOtherNpcGossip(npc: CityNpcDef): string {
  const eligible = CURATED_GOSSIP_POOL.filter(
    (g) => !g.aboutIds.includes(npc.id) && !g.line.includes(npc.name),
  );
  let seed = 0;
  for (let i = 0; i < npc.id.length; i++) seed = (seed * 31 + npc.id.charCodeAt(i)) >>> 0;
  return eligible[seed % eligible.length]?.line ?? "Havenhold's watch bells always seem to ring right when trade picks up.";
}

export function buildGreetingsForNpc(npc: CityNpcDef): readonly string[] {
  const lead = npc.ambientLines[0] ?? "Welcome to Havenhold—hope the road treated you kindly.";
  const second = npc.ambientLines[1] ?? "Every terrace stays lively from sunup till the curfew bell.";
  const lines = [
    lead,
    `Good to see a traveler on the cobbles—I'm ${npc.name}, ${npc.title.toLowerCase()}.`,
    second,
    "Sun's holding steady over the walls today. Stay sharp beyond the gates.",
    "Stock up on food and torches while you're inside the sanctuary.",
    "Afternoon breezes carry spice-smoke from Lantern Market halfway across town.",
    "Mind the slick coping stones near the canal basins when you sprint.",
  ];
  return Array.from(new Set(lines));
}
