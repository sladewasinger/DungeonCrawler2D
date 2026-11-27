/** Unit tests for DCC Floor Collapse Countdown & 60s Storm [REQ-P10-05][REQ-P10-06]. */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FLOOR_DURATION_SEC, MIN_FLOOR_DURATION_SEC, STORM_DURATION_SEC,
  computeStormSafeRadius, createFloorClockState, formatFloorClock,
  sanitizeFloorDurationSec, stepFloorClock,
} from "./floorClock.js";

describe("DCC Floor Collapse Clock [REQ-P10-05][REQ-P14-68]", () => {
  it("sanitizes floor duration overrides and transitions active -> warning -> storm -> collapsed on Floor 2+", () => {
    expect(sanitizeFloorDurationSec(undefined)).toBe(DEFAULT_FLOOR_DURATION_SEC);
    expect(sanitizeFloorDurationSec(5)).toBe(MIN_FLOOR_DURATION_SEC);

    let clock = createFloorClockState({ floorNumber: 2, durationSec: 320, hardcore: false, stairwellX: 160, stairwellY: 0 });
    expect(clock.phase).toBe("active");
    expect(formatFloorClock(clock.remainingSec)).toBe("05:20");

    clock = stepFloorClock(clock, 25).next;
    expect(clock.phase).toBe("warning");
    expect(clock.remainingSec).toBe(295);

    const toStorm = stepFloorClock(clock, 296);
    expect(toStorm.enteredStorm).toBe(true);
    expect(toStorm.next.phase).toBe("storm");
    expect(toStorm.next.stormRemainingSec).toBe(STORM_DURATION_SEC - 1);
    expect(computeStormSafeRadius(toStorm.next.stormRemainingSec)).toBeLessThan(260);

    const toCollapse = stepFloorClock(toStorm.next, STORM_DURATION_SEC);
    expect(toCollapse.collapsedNow).toBe(true);
    expect(toCollapse.next.phase).toBe("collapsed");
  });

  it("[REQ-P14-68] keeps Floor 1 collapse disabled indefinitely so players can leave Newbury freely", () => {
    const start = createFloorClockState({ floorNumber: 1, durationSec: 320, hardcore: false, stairwellX: 160, stairwellY: 0 });
    const afterLongExplore = stepFloorClock(start, 5000);
    expect(afterLongExplore.enteredStorm).toBe(false);
    expect(afterLongExplore.collapsedNow).toBe(false);
    expect(afterLongExplore.next.remainingSec).toBe(320);
    expect(afterLongExplore.next.phase).toBe("active");
  });
});
