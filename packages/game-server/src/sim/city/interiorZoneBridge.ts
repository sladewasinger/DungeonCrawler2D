/** ZoneManager bridge handling Pocket Interior entry, exit, proximity validation, and cottage isolation. */
import { INTERIOR_IDS, type InteriorId } from "@dc2d/contracts";
import { getHeroDoorById, getInteriorSpec, type PlacedFurnitureItem } from "@dc2d/engine";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";
import { OVERWORLD_ZONE_ID, type ZoneManager } from "../zones/zoneManager.js";

const DOOR_INTERACT_RANGE = 4.2;
const COTTAGE_PREFIX = "interior:player-cottage";

export function toPublicZoneId(rawZoneId: string): string {
  return rawZoneId.startsWith(`${COTTAGE_PREFIX}:`) ? COTTAGE_PREFIX : rawZoneId;
}

export function resolveTargetZoneKey(interiorId: InteriorId, accountId: string): string {
  return interiorId === COTTAGE_PREFIX ? `${COTTAGE_PREFIX}:${accountId}` : interiorId;
}

function extractInteriorId(zoneKey: string): InteriorId | null {
  const pub = toPublicZoneId(zoneKey);
  return INTERIOR_IDS.includes(pub as InteriorId) ? (pub as InteriorId) : null;
}

export function ensureCityInteriors(zones: ZoneManager, worldSeed: number): void {
  for (const id of INTERIOR_IDS) {
    if (id === COTTAGE_PREFIX) continue;
    zones.ensureZone({ zoneId: id, kind: "interior", floor: 1, seed: worldSeed });
  }
}

export interface EnterDoorResult {
  readonly ok: boolean;
  readonly message: string;
}

export function tryEnterInteriorDoor(opts: {
  readonly zones: ZoneManager;
  readonly player: SimPlayer;
  readonly interiorId: InteriorId;
  readonly ownsCottage: boolean;
  readonly furniture: readonly PlacedFurnitureItem[];
  readonly worldSeed: number;
  readonly isAdmin?: boolean | undefined;
}): EnterDoorResult {
  const { zones, player, interiorId, ownsCottage, furniture, worldSeed } = opts;
  if (interiorId === COTTAGE_PREFIX && !ownsCottage) {
    return { ok: false, message: "Buy the Cottage Deed from Greta first (150g)" };
  }
  const curZone = zones.zoneIdForPlayer(player.id);
  if (curZone !== OVERWORLD_ZONE_ID) {
    return { ok: false, message: "Exit current building first" };
  }
  const door = getHeroDoorById(interiorId);
  if (!opts.isAdmin && Math.hypot(player.x - door.doorX, player.y - door.doorY) > DOOR_INTERACT_RANGE) {
    return { ok: false, message: "Move closer to the doorway" };
  }
  const zoneKey = resolveTargetZoneKey(interiorId, player.accountId);
  const zone = zones.ensureZone({ zoneId: zoneKey, kind: "interior", floor: 1, seed: worldSeed });
  if (interiorId === COTTAGE_PREFIX) zone.cache.setInteriorFurniture(furniture);
  const spec = getInteriorSpec(interiorId);
  zones.transferPlayer({ player, targetZoneId: zoneKey, spawnPos: { x: spec.spawnX, y: spec.spawnY, elevation: 0 } });
  player.hubRev += 1;
  return { ok: true, message: `Entered ${spec.title}` };
}

export function tryExitInteriorDoor(opts: {
  readonly zones: ZoneManager;
  readonly player: SimPlayer;
  readonly isAdmin?: boolean | undefined;
}): EnterDoorResult {
  const { zones, player } = opts;
  const curKey = zones.zoneIdForPlayer(player.id);
  const interiorId = extractInteriorId(curKey);
  if (!interiorId) return { ok: false, message: "Not inside a building" };
  const spec = getInteriorSpec(interiorId);
  if (!opts.isAdmin && Math.hypot(player.x - spec.exitX, player.y - spec.exitY) > DOOR_INTERACT_RANGE + 1.5) {
    return { ok: false, message: "Move closer to the exit door" };
  }
  const door = getHeroDoorById(interiorId);
  const owZone = zones.getZone(OVERWORLD_ZONE_ID);
  const returnElev = owZone ? owZone.cache.tileAt(Math.floor(door.returnX), Math.floor(door.returnY)).elevation : 0;
  zones.transferPlayer({ player, targetZoneId: OVERWORLD_ZONE_ID, spawnPos: { x: door.returnX, y: door.returnY, elevation: returnElev } });
  player.hubRev += 1;
  return { ok: true, message: `Returned to ${door.name}` };
}
