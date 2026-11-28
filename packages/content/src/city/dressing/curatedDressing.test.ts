/** Unit tests for curatedDressing.json data migration, round-trip serialization, and live overrides. */
import { describe, expect, it } from "vitest";
import {
  ALL_CURATED_DRESSING, CURATED_DRESSING_DATA, CURATED_GOLDEN_DRESSING,
  OUTER_DISTRICTS_DRESSING, getActiveCuratedDressing, setActiveCuratedDressingOverride,
} from "./curatedDressing.js";

describe("Curated Town Dressing JSON", () => {
  it("loads all golden and outer curated dressing placements with valid schema", () => {
    expect(CURATED_DRESSING_DATA.version).toBe(1);
    expect(CURATED_DRESSING_DATA.townId).toBe("newbury");
    expect(CURATED_GOLDEN_DRESSING.length).toBe(60);
    expect(OUTER_DISTRICTS_DRESSING.length).toBe(50);
    expect(ALL_CURATED_DRESSING.length).toBe(110);
    const ids = new Set(ALL_CURATED_DRESSING.map((p) => p.id));
    expect(ids.size).toBe(ALL_CURATED_DRESSING.length);
  });

  it("supports live override set/reset and clean JSON round-trip", () => {
    const cloned = JSON.parse(JSON.stringify(CURATED_DRESSING_DATA)) as typeof CURATED_DRESSING_DATA;
    expect(cloned).toEqual(CURATED_DRESSING_DATA);
    const override = {
      ...cloned,
      suppressProcedural: { northRoofOverhangs: true, zones: [] },
    };
    setActiveCuratedDressingOverride(override);
    expect(getActiveCuratedDressing().suppressProcedural.northRoofOverhangs).toBe(true);
    setActiveCuratedDressingOverride(null);
    expect(getActiveCuratedDressing().suppressProcedural.northRoofOverhangs).toBe(false);
  });
});
