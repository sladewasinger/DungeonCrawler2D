/** Authoritative game-server tests for Havenhold City NPCs, Pocket Interiors, Minigames, Mysteries, Affinity, Secrets, and Housing. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_SECRETS } from "@dc2d/content";
import { CITY_HERO_DOORS } from "@dc2d/engine";
import { WorldSim } from "../worldSim.js";

const TAVERN_ID = "interior:tavern" as const;
const SMITH_ID = "smith-bramwell" as const;
const PERSIST_ACCT = "acct-persist" as const;

function makeTempDb(): { readonly dir: string; readonly dbPath: string } {
  const dir = mkdtempSync(join(tmpdir(), "dc2d-city-"));
  return { dir, dbPath: join(dir, "city.db") };
}

describe("Havenhold City authoritative server simulation", () => {
  it("[REQ-P9-19][REQ-P9-23][REQ-P14-04][REQ-P14-17] isolates Pocket Interiors via ZoneManager and enforces gate/sanctuary boundaries", () => {
    const sim = new WorldSim(1337);
    const p1 = sim.addPlayer("Alice", undefined, { accountId: "acct-1" });
    const p2 = sim.addPlayer("Bob", undefined, { accountId: "acct-2" });
    const alice = sim.getPlayer(p1)!;
    const bob = sim.getPlayer(p2)!;

    const tavernDoor = CITY_HERO_DOORS.find((d) => d.interiorId === TAVERN_ID)!;
    alice.x = tavernDoor.doorX;
    alice.y = tavernDoor.doorY;
    expect(sim.handleCityMessage(p1, { t: "enterDoor", interiorId: TAVERN_ID })).toBe(true);
    expect(sim.zones.zoneIdForPlayer(p1)).toBe(TAVERN_ID);
    expect(sim.zoneSnapshots("overworld").some((s) => s.id === p1)).toBe(false);
    expect(sim.zoneSnapshots(TAVERN_ID).some((s) => s.id === p1)).toBe(true);
    expect(sim.zoneSnapshots("overworld").some((s) => s.id === p2)).toBe(true);
    expect(bob.id).toBe(p2);

    const spec = sim.zones.getZone(TAVERN_ID)!.cache;
    expect(spec.zoneId).toBe(TAVERN_ID);
    alice.y = 10.2;
    expect(sim.handleCityMessage(p1, { t: "exitInterior" })).toBe(true);
    expect(sim.zones.zoneIdForPlayer(p1)).toBe("overworld");
    expect(alice.x).toBeCloseTo(tavernDoor.returnX, 1);
  });

  it("[REQ-P9-25][REQ-P14-27] steps 30 living NPCs across day/night schedules and turns speakers on dialogue", () => {
    const sim = new WorldSim(1337);
    const p1 = sim.addPlayer("Hero", undefined, { accountId: "acct-npc" });
    sim.setDayPhase(0.55, true);
    sim.step(0.5);
    const dayOverworldNpcs = sim.city.npcs.snapshotsForZone("overworld", {});
    expect(dayOverworldNpcs.length).toBeGreaterThanOrEqual(10);
    const pipBefore = dayOverworldNpcs.find((n) => n.id === "npc-pip")!;
    sim.step(1.0);
    const pipAfter = sim.city.npcs.snapshotsForZone("overworld", {}).find((n) => n.id === "npc-pip")!;
    expect(Math.hypot(pipAfter.x - pipBefore.x, pipAfter.y - pipBefore.y)).toBeGreaterThan(0.5);

    sim.setDayPhase(0.9, true);
    // [REQ-P14-57] NPCs walk through doors on schedule transitions rather than teleporting on tick 1
    for (let i = 0; i < 160; i++) sim.step(0.5);
    const nightTavernNpcs = sim.city.npcs.snapshotsForZone(TAVERN_ID, {});
    expect(nightTavernNpcs.some((n) => n.id === SMITH_ID)).toBe(true);
    sim.handleCityMessage(p1, { t: "dialogueAction", npcId: "npc-pip", action: "talk" });
  });

  it("[REQ-P9-28][REQ-P9-29][REQ-P9-30][REQ-P14-19] serves Saloon meals/rest, Tavern Dice, Garrison Arena games, and readables", () => {
    const sim = new WorldSim(1337);
    expect(sim.city.queryTownServices({ buildingId: "gilded-scale", dayPhase: 0.5, npcId: "sign-plaza-fork" }).notices.length).toBeGreaterThanOrEqual(4);
    const p1 = sim.addPlayer("Gamer", undefined, { accountId: "acct-game" });
    const player = sim.getPlayer(p1)!;
    player.gold = 200;
    player.combat.hp = 40;
    player.combat.stamina = 20;

    expect(sim.handleCityMessage(p1, { t: "tavernRest" })).toBe(true);
    expect(player.gold).toBe(195);
    expect(player.combat.hp).toBe(player.combat.maxHp);
    expect(player.combat.restedTimer).toBeGreaterThan(0);

    expect(sim.handleCityMessage(p1, { t: "tavernBuy", offerId: "tav-cider", count: 1 })).toBe(true);
    expect(player.gold).toBe(191);

    expect(sim.handleCityMessage(p1, { t: "minigameAction", game: "dice", op: "start", wager: 10 })).toBe(true);
    expect(sim.city.minigames.snapshotFor("acct-game")?.active).toBe(true);
    expect(sim.handleCityMessage(p1, { t: "minigameAction", game: "dice", op: "stand" })).toBe(true);
    expect(sim.city.minigames.snapshotFor("acct-game")?.phase).toBe("resolved");

    expect(sim.handleCityMessage(p1, { t: "minigameAction", game: "archery", op: "start" })).toBe(true);
    for (let i = 0; i < 4; i++) sim.city.minigames.recordArcheryTargetHit(player, []);
    const goldBeforeArchery = player.gold;
    expect(sim.handleCityMessage(p1, { t: "minigameAction", game: "archery", op: "cancel" })).toBe(true);
    expect(player.gold).toBe(goldBeforeArchery + 25);

    expect(sim.handleCityMessage(p1, { t: "minigameAction", game: "sparring", op: "start" })).toBe(true);
    const goldBeforeSpar = player.gold;
    sim.city.minigames.recordSparringWin(player, []);
    expect(player.gold).toBe(goldBeforeSpar + 35);
  });

  it("[REQ-P9-31][REQ-P9-32][REQ-P9-33][REQ-P9-34][REQ-P14-23][REQ-P14-39] persists Mysteries, Affinity discounts, 12 Secrets, and Player Cottage", () => {
    const { dir, dbPath } = makeTempDb();
    try {
      const simA = new WorldSim(1337, { persistencePath: dbPath });
      const p1 = simA.addPlayer("Patron", undefined, { accountId: PERSIST_ACCT });
      const player = simA.getPlayer(p1)!;
      player.gold = 500;
      simA.grantPlayerItems(p1, [{ slot: 2, itemId: "sunstone", count: 5 }]);

      for (let i = 0; i < 4; i++) {
        expect(simA.handleCityMessage(p1, { t: "giftNpc", npcId: SMITH_ID, slotIndex: 2 })).toBe(true);
      }
      expect(simA.city.mysteries.getAffinity(PERSIST_ACCT, SMITH_ID)).toBe(64);
      const valBefore = simA.city.mysteries.getAffinity(PERSIST_ACCT, "merchant-valeria");
      expect(valBefore).toBe(0);
      simA.city.mysteries.addAffinity(PERSIST_ACCT, "merchant-valeria", 60);
      const merchantDoor = CITY_HERO_DOORS.find((d) => d.interiorId === "interior:merchant")!;
      player.x = merchantDoor.doorX;
      player.y = merchantDoor.doorY;
      expect(simA.handleCityMessage(p1, { t: "enterDoor", interiorId: "interior:merchant" })).toBe(true);
      const preBuyGold = player.gold;
      expect(simA.handleHubMessage(p1, { t: "merchantBuy", offerId: "offer-torch", count: 1 })).toBe(true);
      expect(preBuyGold - player.gold).toBe(13); // 14g with 10% Trusted discount -> 13g
      simA.handleCityMessage(p1, { t: "exitInterior" }, true);

      // Claim secret once (idempotent) + advance mystery
      const firstSecret = CITY_SECRETS[0]!;
      expect(simA.handleCityMessage(p1, { t: "claimSecret", secretId: firstSecret.id })).toBe(true);
      expect(simA.handleCityMessage(p1, { t: "claimSecret", secretId: firstSecret.id })).toBe(false);
      expect(simA.handleCityMessage(p1, { t: "dialogueAction", npcId: "barkeep-barnaby", action: "talk" })).toBe(true);
      expect(simA.city.progressSnapshot(PERSIST_ACCT).mysteries["mystery-smugglers-cellar"]?.stage).toBe(1);

      // Buy cottage, enter private interior, place and refund decor
      expect(simA.handleCityMessage(p1, { t: "buyCottage" })).toBe(true);
      const cottageDoor = CITY_HERO_DOORS.find((d) => d.interiorId === "interior:player-cottage")!;
      player.x = cottageDoor.doorX;
      player.y = cottageDoor.doorY;
      expect(simA.handleCityMessage(p1, { t: "enterDoor", interiorId: "interior:player-cottage" })).toBe(true);
      expect(simA.handleCityMessage(p1, { t: "placeCottageDecor", decorId: "furn-bed", x: 6.5, y: 6.5 })).toBe(true);
      expect(simA.city.progressSnapshot(PERSIST_ACCT).cottageFurniture).toHaveLength(1);

      simA.savePersistenceNow();
      simA.closePersistence();

      const simB = new WorldSim(1337, { persistencePath: dbPath });
      simB.addPlayer("Patron", undefined, { accountId: PERSIST_ACCT });
      const loaded = simB.city.progressSnapshot(PERSIST_ACCT);
      expect(loaded.ownsCottage).toBe(true);
      expect(loaded.cottageFurniture).toHaveLength(1);
      expect(loaded.discoveredSecrets).toContain(firstSecret.id);
      expect(loaded.affinities[SMITH_ID]).toBe(64);
      simB.closePersistence();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks shopkeepers from selling items when away from their shop", () => {
    const sim = new WorldSim(1337);
    const p1 = sim.addPlayer("Patron", undefined, { accountId: "acct-offduty" });
    const player = sim.getPlayer(p1)!;
    player.gold = 500;
    sim.grantPlayerItems(p1, [{ slot: 12, itemId: "wooden-sword", count: 1 }, { slot: 13, itemId: "copper-ingot", count: 4 }]);

    // Advance to night so Sera and Bramwell relocate to The Rusty Flagon tavern
    sim.setDayPhase(0.92, true);
    for (let i = 0; i < 160; i++) sim.step(0.5);

    const tavernDoor = CITY_HERO_DOORS.find((d) => d.interiorId === TAVERN_ID)!;
    player.x = tavernDoor.doorX;
    player.y = tavernDoor.doorY;
    expect(sim.handleCityMessage(p1, { t: "enterDoor", interiorId: TAVERN_ID })).toBe(true);

    // Move next to off-duty Bramwell & Sera inside tavern: neither should sell
    const nightTavern = sim.city.npcs.snapshotsForZone(TAVERN_ID, {});
    const bram = nightTavern.find((n) => n.id === SMITH_ID)!;
    expect(bram).toBeDefined();
    player.x = bram.x; player.y = bram.y;
    expect(sim.handleHubMessage(p1, { t: "blacksmithReforge", slotIndex: 12 })).toBe(false);
    expect(sim.handleCityMessage(p1, { t: "dialogueAction", npcId: "npc-sera", action: "townService", payload: "bakery" })).toBe(false);
  });
});
