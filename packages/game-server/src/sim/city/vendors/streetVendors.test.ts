/** Havenhold street vendor stalls & dusk schedule simulation tests [REQ-P14-21]. */
import { describe, expect, it } from "vitest";
import { WorldSim } from "../../worldSim.js";
import { STREET_VENDORS, buyFromStreetVendor, isStreetVendorOpen } from "./streetVendors.js";

describe("Havenhold Street Vendors [REQ-P14-21]", () => {
  it("runs 6 open-air vendors during daytime, packs up at dusk, and executes atomic purchases", () => {
    expect(STREET_VENDORS).toHaveLength(6);
    expect(isStreetVendorOpen(0.5)).toBe(true);
    expect(isStreetVendorOpen(0.84)).toBe(false);

    const sim = new WorldSim(1337);
    const pid = sim.addPlayer("Shopper");
    const player = sim.getPlayer(pid);
    expect(player).toBeDefined();
    if (!player) return;
    player.gold = 20;

    const closed = buyFromStreetVendor({ vendorId: "vendor-skewer", dayPhase: 0.84, player });
    expect(closed.ok).toBe(false);

    const bought = buyFromStreetVendor({ vendorId: "vendor-skewer", dayPhase: 0.5, player });
    expect(bought.ok).toBe(true);
    expect(player.gold).toBe(16);
  });
});
