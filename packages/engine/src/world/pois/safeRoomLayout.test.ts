/** Unit tests for Havenhold Sanctuary City stations, hero doors, and outer Safe Room fixtures [REQ-P9-04]. */
import { PropKind } from "@dc2d/contracts";
import { describe, expect, it } from "vitest";
import { isInSanctuary } from "../../combat/combatRules.js";
import { generateChunk } from "../chunkGenerator.js";
import { CITY_HERO_DOORS } from "../city/cityLayout.js";
import { OUTER_SAFE_ROOM_PROPS, SPAWN_HUB_FIXTURES } from "./safeRoomLayout.js";

describe("[REQ-P9-04] Floor 1 Sanctuary Hub & outer Safe Room fixtures", () => {
  it("stamps Sanctuary City plaza stations, Hero Doors, and outer Safe Room kit inside sanctuary", () => {
    const chunks = [
      generateChunk(1337, 0, 0),
      generateChunk(1337, -1, 0),
      generateChunk(1337, 0, -1),
      generateChunk(1337, -1, -1),
    ];
    const allProps = chunks.flatMap((c) => c.props);
    const required = [
      PropKind.Campfire,
      PropKind.Workbench,
      PropKind.StashChest,
      PropKind.BountyBoard,
      PropKind.InteriorDoor,
      PropKind.CityFountain,
    ];
    for (const kind of required) {
      const found = allProps.find((p) => p.kind === kind);
      expect(found, `missing hub prop ${kind}`).toBeDefined();
      if (found) expect(isInSanctuary(found.x, found.y)).toBe(true);
    }
    expect(CITY_HERO_DOORS).toHaveLength(6);
    for (const door of CITY_HERO_DOORS) expect(isInSanctuary(door.doorX, door.doorY)).toBe(true);
  });

  it("keeps Workbench > 2.8 tiles from initial spawn (0.5, 0.5) and includes walkable outer safe-room kit", () => {
    const wb = SPAWN_HUB_FIXTURES.find((f) => f.kind === PropKind.Workbench);
    expect(wb).toBeDefined();
    if (wb) expect(Math.hypot(wb.x - 0.5, wb.y - 0.5)).toBeGreaterThan(2.8);
    expect(OUTER_SAFE_ROOM_PROPS.map((p) => p.kind)).toEqual(
      expect.arrayContaining([PropKind.Campfire, PropKind.Workbench, PropKind.StashChest, PropKind.NpcMerchant]),
    );
  });
});
