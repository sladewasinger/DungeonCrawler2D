/** Interactive Havenhold town readables, locked door knocks, and critter petting prompts [REQ-P14-16][REQ-P14-19][REQ-P14-20]. */
import { STATIC_TOWN_READABLES, getActiveTownLayout, getActiveTownMap, getCityNpcDef, isInteriorShopOwnerInShop, type TownLayoutSource, type TownReadableDef } from "@dc2d/content";

export function npcInteractRadiusTiles(npcId: string, zoneId: string): number {
  const def = getCityNpcDef(npcId);
  return def && isInteriorShopOwnerInShop(def, zoneId) ? 3.0 : 1.25;
}

type TownMapFile = ReturnType<typeof getActiveTownMap>;
import { PropKind, type ChunkProp, type PlayerSnapshot, type WorldChestSnapshot, type WorldChunkCache } from "@dc2d/engine";
import { GOLDEN_AMBIENT_CRITTERS, sampleCritterPosition, type AmbientCritterSpec } from "../../render/world/city/ambientTownsfolk.js";

const DISMANTLE_KINDS = new Set<PropKind>([
  PropKind.Campfire, PropKind.Torch, PropKind.WoodChest, PropKind.Workbench, PropKind.Bed, PropKind.Palisade,
]);

export function findNearestDismantleableProp(cache: WorldChunkCache | undefined, local: PlayerSnapshot | undefined): ChunkProp | null {
  if (!cache || !local) return null;
  let best: ChunkProp | null = null;
  let bestDist = 1.35;
  for (const prop of cache.propsNear(local.x, local.y)) {
    if (!prop.id.startsWith("struct-") || !DISMANTLE_KINDS.has(prop.kind) || prop.elevation !== local.elevation) continue;
    const d = Math.hypot(prop.x - local.x, prop.y - local.y);
    if (d <= bestDist) { bestDist = d; best = prop; }
  }
  return best;
}

export function sealedVaultHint(chest: Pick<WorldChestSnapshot, "braziersLit" | "braziersTotal">): string {
  return `Light all braziers (${chest.braziersLit ?? 0}/${chest.braziersTotal ?? 3}) with a Torch or fire weapon`;
}

let cachedDoorLayout: TownLayoutSource | null = null;
let cachedLockedDoors: readonly TownLockedDoorMatch[] = [];

function getActiveLockedDoors(): readonly TownLockedDoorMatch[] {
  const layout = getActiveTownLayout();
  if (layout === cachedDoorLayout) return cachedLockedDoors;
  cachedDoorLayout = layout;
  cachedLockedDoors = layout.buildings.flatMap((b) =>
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
  return cachedLockedDoors;
}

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

let cachedReadableMap: TownMapFile | null = null;
let cachedOverworldReadables: readonly TownReadableDef[] = [];

function closestBackingProp(props: TownMapFile["props"], r: TownReadableDef) {
  let best = null; let bestD = 1.1;
  for (const p of props) {
    const d = Math.hypot(p.x - r.x, p.y - r.y);
    if (d <= bestD) { bestD = d; best = p; }
  }
  return best;
}

function getActiveOverworldReadables(): readonly TownReadableDef[] {
  const map = getActiveTownMap();
  if (map === cachedReadableMap) return cachedOverworldReadables;
  cachedReadableMap = map;
  cachedOverworldReadables = STATIC_TOWN_READABLES.flatMap((r) => {
    if (r.zoneId !== "overworld") return [];
    const prop = closestBackingProp(map.props, r);
    return prop ? [{ ...r, x: prop.x, y: prop.y }] : [];
  });
  return cachedOverworldReadables;
}

export function findNearbyTownReadable(zoneId: string, local: PlayerSnapshot): TownReadableDef | null {
  const list = zoneId === "overworld" ? getActiveOverworldReadables() : STATIC_TOWN_READABLES;
  for (const r of list) {
    if (r.zoneId === zoneId && Math.hypot(r.x - local.x, r.y - local.y) <= 1.15) return r;
  }
  return null;
}

export function findNearbyLockedDoor(zoneId: string, local: PlayerSnapshot): TownLockedDoorMatch | null {
  if (zoneId !== "overworld") return null;
  for (const d of getActiveLockedDoors()) {
    if (Math.hypot(d.x - local.x, d.y - local.y) <= 1.0) return d;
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

function findNearbyPettableCritter(zoneId: string, local: PlayerSnapshot, timeSec = 0): CritterMatch | null {
  if (zoneId !== "overworld") return null;
  for (let i = 0; i < GOLDEN_AMBIENT_CRITTERS.length; i++) {
    const c = GOLDEN_AMBIENT_CRITTERS[i]!;
    if (!PETTABLE_SPECIES.has(c.species)) continue;
    const pos = sampleCritterPosition(c, i, timeSec);
    if (Math.hypot(pos.x - local.x, pos.y - local.y) <= 1.1) return { critter: c, x: pos.x, y: pos.y };
  }
  return null;
}

export interface TownFlavorCandidate {
  readonly tx: number;
  readonly ty: number;
  readonly kind: "readable" | "critter" | "knock-door";
  readonly label: string;
  readonly locked: boolean;
  readonly readable?: TownReadableDef | undefined;
  readonly critter?: AmbientCritterSpec | undefined;
  readonly lockedDoor?: TownLockedDoorMatch | undefined;
}

const critterVerbLabel = (species: AmbientCritterSpec["species"]): string =>
  species === "cat" ? "Pet Cat" : species === "duck" ? "Feed Ducks" : `Greet ${species}`;

export function pickTownFlavorCandidate(zoneId: string, local: PlayerSnapshot, timeSec = 0): TownFlavorCandidate | null {
  const readable = findNearbyTownReadable(zoneId, local);
  if (readable) return { tx: readable.x, ty: readable.y, kind: "readable", label: `[E] Read ${readable.title}`, locked: false, readable };
  const hit = findNearbyPettableCritter(zoneId, local, timeSec);
  if (hit) return { tx: hit.x, ty: hit.y, kind: "critter", label: `[E] ${critterVerbLabel(hit.critter.species)}`, locked: false, critter: hit.critter };
  const locked = findNearbyLockedDoor(zoneId, local);
  return locked ? { tx: locked.x, ty: locked.y, kind: "knock-door", label: `[E] Knock — ${locked.name}`, locked: true, lockedDoor: locked } : null;
}
