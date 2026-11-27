/** Havenhold door state, knock response, business hours, and persistent unlock simulation tests [REQ-P14-15][REQ-P14-16]. */
import { describe, expect, it } from "vitest";
import { listAllTownDoors, resolveDoorInteraction, unlockTownDoor } from "./townDoors.js";

describe("Havenhold Town Doors Simulation [REQ-P14-15][REQ-P14-16]", () => {
  it("[REQ-P14-15] validates every building has >= 1 door and ~22 enterable doors across lock reasons", () => {
    const all = listAllTownDoors();
    expect(all.length).toBeGreaterThanOrEqual(70);
    for (const d of all) expect(d.doorCount).toBeGreaterThanOrEqual(1);
    const enterable = all.filter((d) => d.enterable);
    expect(enterable.length).toBe(22);
    const reasons = new Set(all.map((d) => d.primaryLock));
    expect(reasons.size).toBeGreaterThanOrEqual(4);
  });

  it("[REQ-P14-16] handles shop open/closed hours, knocks, and persistent door unlocks", () => {
    const unlocked = new Set<string>();
    const dayShop = resolveDoorInteraction({ buildingId: "gilded-scale", dayPhase: 0.5, unlockedIds: unlocked });
    expect(dayShop.enterableNow).toBe(true);
    const nightShop = resolveDoorInteraction({ buildingId: "gilded-scale", dayPhase: 0.92, unlockedIds: unlocked });
    expect(nightShop.state).toBe("closed-hours");

    const lockedHouse = listAllTownDoors().find((d) => !d.enterable);
    expect(lockedHouse).toBeDefined();
    if (!lockedHouse) return;
    const nightKnock = resolveDoorInteraction({ buildingId: lockedHouse.buildingId, dayPhase: 0.92, unlockedIds: unlocked });
    expect(nightKnock.enterableNow).toBe(false);

    expect(unlockTownDoor(unlocked, lockedHouse.buildingId)).toBe(true);
    const afterUnlock = resolveDoorInteraction({ buildingId: lockedHouse.buildingId, dayPhase: 0.5, unlockedIds: unlocked });
    expect(afterUnlock.enterableNow).toBe(true);
  });
});
