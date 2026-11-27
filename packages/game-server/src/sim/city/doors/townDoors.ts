/** Pure Havenhold door lock catalog, knock responses, open-hours rules, and persistent unlocks [REQ-P14-15][REQ-P14-16]. */
import { getActiveTownLayout } from "@dc2d/content";

export type DoorStateKind = "open" | "closed-hours" | "members-only" | "sleeping" | "away" | "locked-key" | "blocked";

export interface TownDoorSummary {
  readonly buildingId: string;
  readonly buildingName: string;
  readonly doorCount: number;
  readonly enterable: boolean;
  readonly primaryLock: DoorStateKind;
}

export interface DoorKnockResult {
  readonly enterableNow: boolean;
  readonly state: DoorStateKind;
  readonly message: string;
}

const NIGHT_START = 0.85;
const NIGHT_END = 0.23;

function normalizeReason(lock: string): DoorStateKind {
  if (lock === "open" || lock === "closed-hours" || lock === "members-only" || lock === "sleeping" || lock === "away" || lock === "locked-key" || lock === "blocked") {
    return lock;
  }
  return "away";
}

export function listAllTownDoors(): readonly TownDoorSummary[] {
  return getActiveTownLayout().buildings.map((b) => ({
    buildingId: b.id,
    buildingName: b.name,
    doorCount: b.doors.length,
    enterable: b.enterable,
    primaryLock: normalizeReason(b.doors[0]?.lock ?? "away"),
  }));
}

const ALWAYS_OPEN_SERVICES = new Set(["guild-hall", "garrison-barracks", "rusty-flagon", "vane-pawn-curios", "player-cottage"]);

function resolveOpenBuildingDoor(opts: {
  readonly buildingId: string;
  readonly buildingName: string;
  readonly use: string;
  readonly dayPhase: number;
}): DoorKnockResult {
  const night = opts.dayPhase >= NIGHT_START || opts.dayPhase < NIGHT_END;
  const timedBusiness = (opts.use === "shop" || opts.use === "service") && !ALWAYS_OPEN_SERVICES.has(opts.buildingId);
  if (timedBusiness && night) {
    return { enterableNow: false, state: "closed-hours", message: `${opts.buildingName} is closed for the night.` };
  }
  return { enterableNow: true, state: "open", message: `Entered ${opts.buildingName}.` };
}

const LOCK_MESSAGES: Readonly<Record<string, string>> = {
  "members-only": "Members and Watch officers only.",
  "locked-key": "Deadbolted—requires the brass custodian key.",
  blocked: "Swollen timbers jam the frame shut.",
};

function resolveLockedKnock(buildingName: string, rawLock: string, dayPhase: number): DoorKnockResult {
  const lock = normalizeReason(rawLock);
  const fixedMsg = LOCK_MESSAGES[lock];
  if (fixedMsg) return { enterableNow: false, state: lock, message: fixedMsg };
  const sleeping = dayPhase >= NIGHT_START || dayPhase < NIGHT_END;
  return sleeping
    ? { enterableNow: false, state: "sleeping", message: `Quiet murmurs inside ${buildingName}—everyone's asleep.` }
    : { enterableNow: false, state: "away", message: "No one answers the knock." };
}

export function resolveDoorInteraction(opts: {
  readonly buildingId: string;
  readonly dayPhase: number;
  readonly unlockedIds: ReadonlySet<string>;
}): DoorKnockResult {
  const b = getActiveTownLayout().buildings.find((x) => x.id === opts.buildingId);
  if (!b) return { enterableNow: false, state: "blocked", message: "No door here." };
  if (b.enterable || opts.unlockedIds.has(b.id)) {
    return resolveOpenBuildingDoor({ buildingId: b.id, buildingName: b.name, use: b.use, dayPhase: opts.dayPhase });
  }
  return resolveLockedKnock(b.name, b.doors[0]?.lock ?? "away", opts.dayPhase);
}

export function unlockTownDoor(unlockedIds: Set<string>, buildingId: string): boolean {
  if (unlockedIds.has(buildingId)) return false;
  unlockedIds.add(buildingId);
  return true;
}
