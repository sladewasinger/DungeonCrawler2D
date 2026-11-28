/** Pure DCC Floor Collapse Countdown & 60s Storm state transitions [REQ-P10-05][REQ-P10-06]. */
import type { CollapsePhase } from "@dc2d/contracts";
import type { FloorClockSnapshot } from "../net/progressionSchemas.js";

export const DEFAULT_FLOOR_DURATION_SEC = 1440;
export const MIN_FLOOR_DURATION_SEC = 30;
export const WARNING_THRESHOLD_SEC = 300;
export const CRITICAL_THRESHOLD_SEC = 60;
export const STORM_DURATION_SEC = 60;
export const STORM_DPS = 8;
export const STORM_MAX_RADIUS_TILES = 260;
export const STORM_MIN_RADIUS_TILES = 12;

/** Floor 1 collapse is currently disabled so players can freely leave Newbury without collapse death [REQ-P14-68]. */
export const FLOOR_1_COLLAPSE_DISABLED = true;

export function isFloorCollapseDisabled(floorNumber: number): boolean {
  return FLOOR_1_COLLAPSE_DISABLED && floorNumber <= 1;
}

export function sanitizeFloorDurationSec(raw?: number | undefined): number {
  if (raw === undefined || !Number.isFinite(raw)) return DEFAULT_FLOOR_DURATION_SEC;
  return Math.max(MIN_FLOOR_DURATION_SEC, Math.floor(raw));
}

export function computeStormSafeRadius(stormRemainingSec: number): number {
  const ratio = Math.max(0, Math.min(1, stormRemainingSec / STORM_DURATION_SEC));
  return Math.max(STORM_MIN_RADIUS_TILES, STORM_MAX_RADIUS_TILES * ratio);
}

export function resolveCollapsePhase(remainingSec: number, stormRemainingSec: number): CollapsePhase {
  if (remainingSec > WARNING_THRESHOLD_SEC) return "active";
  if (remainingSec > 0) return "warning";
  return stormRemainingSec > 0 ? "storm" : "collapsed";
}

export function formatFloorClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function createFloorClockState(opts: {
  readonly floorNumber: number;
  readonly durationSec?: number | undefined;
  readonly hardcore: boolean;
  readonly stairwellX: number;
  readonly stairwellY: number;
  readonly stairwellUnlocked?: boolean | undefined;
}): FloorClockSnapshot {
  const remainingSec = opts.durationSec ?? DEFAULT_FLOOR_DURATION_SEC;
  const floorNumber = Math.max(1, Math.floor(opts.floorNumber));
  return {
    floorNumber,
    remainingSec,
    stormRemainingSec: STORM_DURATION_SEC,
    phase: isFloorCollapseDisabled(floorNumber) ? "active" : resolveCollapsePhase(remainingSec, STORM_DURATION_SEC),
    hardcore: opts.hardcore,
    stairwellX: opts.stairwellX,
    stairwellY: opts.stairwellY,
    stairwellUnlocked: Boolean(opts.stairwellUnlocked),
  };
}

export function stepFloorClock(state: FloorClockSnapshot, dtSeconds: number): {
  readonly next: FloorClockSnapshot;
  readonly enteredStorm: boolean;
  readonly collapsedNow: boolean;
} {
  if (isFloorCollapseDisabled(state.floorNumber)) return { next: state, enteredStorm: false, collapsedNow: false };
  if (state.phase === "collapsed") return { next: state, enteredStorm: false, collapsedNow: false };
  const dt = Math.max(0, dtSeconds);
  let remainingSec = state.remainingSec;
  let stormRemainingSec = state.stormRemainingSec;
  if (remainingSec > 0) {
    const over = Math.max(0, dt - remainingSec);
    remainingSec = Math.max(0, remainingSec - dt);
    if (remainingSec === 0) stormRemainingSec = Math.max(0, stormRemainingSec - over);
  } else {
    stormRemainingSec = Math.max(0, stormRemainingSec - dt);
  }
  const nextPhase = resolveCollapsePhase(remainingSec, stormRemainingSec);
  const enteredStorm = state.phase !== "storm" && nextPhase === "storm";
  const collapsedNow = nextPhase === "collapsed";
  return {
    enteredStorm,
    collapsedNow,
    next: { ...state, remainingSec, stormRemainingSec, phase: nextPhase },
  };
}
