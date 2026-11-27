/** Interactive Havenhold town readables, locked door knocks, and critter petting prompts [REQ-P14-16][REQ-P14-19][REQ-P14-20]. */
import { HAVENHOLD_LAYOUT, STATIC_TOWN_READABLES, type TownReadableDef } from "@dc2d/content";
import type { PlayerSnapshot } from "@dc2d/engine";
import { GOLDEN_AMBIENT_CRITTERS, sampleCritterPosition, type AmbientCritterSpec } from "../../render/world/city/ambientTownsfolk.js";

const LOCKED_DOORS = HAVENHOLD_LAYOUT.buildings.flatMap((b) =>
  b.enterable
    ? []
    : b.doors.map((d) => ({
      buildingId: b.id,
      name: b.name,
      lock: d.lock,
      x: d.x + 0.5,
      y: d.y + 0.5,
    })),
);

const LOCK_KNOCK_COPY: Readonly<Record<string, string>> = {
  "members-only": "A voice answers through the latch: \"Guild members and Watch officers only.\"",
  "locked-key": "Deadbolted tight—requires a brass custodian key.",
  blocked: "Boarded shut by order of the Guild.",
  renovation: "*Tap-tap* Hammering echoes inside—\"Watch your boots, beams are wet!\"",
  condemned: "Creaking timbers and scurrying feet behind the boards.",
  away: "*Knock, knock...* No one answers from inside.",
  sleeping: "*Knock...* Quiet murmurs inside—best come back at daylight.",
};

export interface TownLockedDoorMatch {
  readonly buildingId: string;
  readonly name: string;
  readonly lock: string;
  readonly x: number;
  readonly y: number;
}

export function findNearbyTownReadable(zoneId: string, local: PlayerSnapshot): TownReadableDef | null {
  for (const r of STATIC_TOWN_READABLES) {
    if (r.zoneId === zoneId && Math.hypot(r.x - local.x, r.y - local.y) <= 2.15) return r;
  }
  return null;
}

export function findNearbyLockedDoor(zoneId: string, local: PlayerSnapshot): TownLockedDoorMatch | null {
  if (zoneId !== "overworld") return null;
  for (const d of LOCKED_DOORS) {
    if (Math.hypot(d.x - local.x, d.y - local.y) <= 1.75) return d;
  }
  return null;
}

export function describeDoorKnock(door: TownLockedDoorMatch): string {
  return LOCK_KNOCK_COPY[door.lock] ?? LOCK_KNOCK_COPY.away!;
}

export interface CritterMatch {
  readonly critter: AmbientCritterSpec;
  readonly x: number;
  readonly y: number;
}

const PETTABLE_SPECIES = new Set(["cat", "duck", "pigeon", "chicken"]);

export function findNearbyPettableCritter(zoneId: string, local: PlayerSnapshot, timeSec = 0): CritterMatch | null {
  if (zoneId !== "overworld") return null;
  for (let i = 0; i < GOLDEN_AMBIENT_CRITTERS.length; i++) {
    const c = GOLDEN_AMBIENT_CRITTERS[i]!;
    if (!PETTABLE_SPECIES.has(c.species)) continue;
    const pos = sampleCritterPosition(c, i, timeSec);
    if (Math.hypot(pos.x - local.x, pos.y - local.y) <= 2.15) return { critter: c, x: pos.x, y: pos.y };
  }
  return null;
}

export function describeCritterInteraction(critter: AmbientCritterSpec): { readonly title: string; readonly subtitle: string } {
  if (critter.species === "cat") return { title: "Purr... Warm Heart", subtitle: "The Havenhold cat leans happily into your hand." };
  if (critter.species === "duck") return { title: "Quack! Happy Flock", subtitle: "Canal ducks paddle over eagerly for crumbs." };
  if (critter.species === "chicken") return { title: "Bawk! Feathers Flutter", subtitle: "The courtyard hen flaps around the laundry posts." };
  return { title: "Cooing Pigeons", subtitle: "Plaza pigeons bob their heads around your boots." };
}
