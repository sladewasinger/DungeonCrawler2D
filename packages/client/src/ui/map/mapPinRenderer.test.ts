import { WorldChunkCache, getInteriorSpec } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { formatLocationCompassHint } from "./mapPinRenderer.js";

describe("formatLocationCompassHint [REQ-P14-46]", () => {
  it("shows Newbury outdoors inside town and concise building title without Safe inside interiors", () => {
    const overworld = new WorldChunkCache(1337, { zoneId: "overworld" });
    const outdoor = formatLocationCompassHint(overworld, 0.5, 0.5);
    expect(outdoor).toContain("Newbury");
    expect(outdoor).not.toContain("Havenhold");
    expect(outdoor).not.toContain("Safe");

    const floor2 = new WorldChunkCache(1337, { zoneId: "overworld", floorNumber: 2 });
    expect(formatLocationCompassHint(floor2, 0.5, 0.5)).not.toContain("Newbury");

    const guild = new WorldChunkCache(1337, { zoneId: "interior:guild" });
    expect(formatLocationCompassHint(guild, 8, 8)).toBe("Guild Hall");
    expect(getInteriorSpec("interior:guild").title).toBe("Guild Hall");

    const cottage = new WorldChunkCache(1337, { zoneId: "interior:player-cottage:acct-demo" });
    expect(formatLocationCompassHint(cottage, 6, 6)).toBe("Your Cottage");
  });
});