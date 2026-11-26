/** Unit tests for DCC Floor Collapse Countdown & 60s Storm [REQ-P10-05][REQ-P10-06]. */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FLOOR_DURATION_SEC, MIN_FLOOR_DURATION_SEC, STORM_DURATION_SEC,
  computeStormSafeRadius, createFloorClockState, formatFloorClock,
  sanitizeFloorDurationSec, stepFloorClock,
} from "./floorClock.js";

describe("DCC Floor Collapse Clock [REQ-P10-05]", () => {
  it("sanitizes floor duration overrides and transitions active -> warning -> storm -> collapsed", () => {
    expect(sanitizeFloorDurationSec(undefined)).toBe(DEFAULT_FLOOR_DURATION_SEC);
    expect(sanitizeFloorDurationSec(5)).toBe(MIN_FLOOR_DURATION_SEC);

    let clock = createFloorClockState({ floorNumber: 1, durationSec: 320, hardcore: false, stairwellX: 160, stairwellY: 0 });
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
});
