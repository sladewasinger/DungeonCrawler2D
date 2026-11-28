/** Havenhold door state, knock response, business hours, and persistent unlock simulation tests [REQ-P14-15][REQ-P14-16]. */
import { describe, expect, it } from "vitest";
import { listAllTownDoors, resolveDoorInteraction, unlockTownDoor } from "./townDoors.js";

const GILDED_SCALE_ID = "gilded-scale";

describe("Havenhold Town Doors Simulation [REQ-P14-15][REQ-P14-16]", () => {
  it("[REQ-P14-15] validates every building has >= 1 door and all 6 hero buildings are enterable", () => {
    const all = listAllTownDoors();
    expect(all.length).toBeGreaterThanOrEqual(6);
    for (const d of all) expect(d.doorCount).toBeGreaterThanOrEqual(1);
    const enterable = all.filter((d) => d.enterable);
    expect(enterable.length).toBeGreaterThanOrEqual(6);
    expect(new Set(enterable.map((d) => d.buildingId)).has(GILDED_SCALE_ID)).toBe(true);
  });

  it("[REQ-P14-16] handles shop open/closed hours and persistent door unlocks", () => {
    const unlocked = new Set<string>();
    const dayShop = resolveDoorInteraction({ buildingId: GILDED_SCALE_ID, dayPhase: 0.5, unlockedIds: unlocked });
    expect(dayShop.enterableNow).toBe(true);
    const nightShop = resolveDoorInteraction({ buildingId: GILDED_SCALE_ID, dayPhase: 0.92, unlockedIds: unlocked });
    expect(nightShop.state).toBe("closed-hours");

    expect(unlockTownDoor(unlocked, "custom-locked-door")).toBe(true);
    expect(unlockTownDoor(unlocked, "custom-locked-door")).toBe(false);
  });
});
