/** Resolves contextual [E] prompts for chests, pickups, City NPCs, Hero Doors, secrets, craft stations, and shrines. */
import { getItemDef } from "@dc2d/content";
import {
  AI_TUNING, CITY_HERO_DOORS, INTERIOR_SPECS, PropKind, getPoiCatalogEntry,
  type ChunkPoi, type ChunkProp, type CityNpcSnapshot, type CityProgressSnapshot,
  type GroundLootSnapshot, type InteriorId, type PlayerSnapshot, type PoiKind,
  type WorldChestSnapshot, type WorldChunkCache,
} from "@dc2d/engine";

const OVERWORLD_ZONE_ID = "overworld";
import { findCitySecretNear } from "../../net/offline/offlineCity.js";

export type WorldPromptKind =
  | "chest" | "loot" | "workbench" | "campfire" | "bed" | "forage" | "poi"
  | "merchant" | "blacksmith" | "bounty-board" | "guide" | "stash"
  | "city-npc" | "enter-door" | "exit-interior" | "housing" | "secret"
  | "seal-pedestal" | "descend-stairwell" | "stairwell-sealed";

export interface WorldPromptResult {
  readonly label: string;
  readonly locked: boolean;
  readonly kind: WorldPromptKind;
  readonly prop?: ChunkProp | undefined;
  readonly cityNpc?: CityNpcSnapshot | undefined;
  readonly doorId?: InteriorId | undefined;
  readonly secretId?: string | undefined;
}

const SHRINE_PROMPT: Readonly<Record<string, string>> = {
  waystone: "[E] Attune Waystone",
  swiftness: "[E] Activate Wind Shrine",
  vigor: "[E] Activate Vigor Wellspring",
  shadow: "[E] Activate Shadow Altar",
};

const FORAGE_KINDS = new Set<PropKind>([
  PropKind.Bush, PropKind.Wildflower, PropKind.GiantMushroom, PropKind.BogReed,
]);

const DISMANTLE_KINDS = new Set<PropKind>([
  PropKind.Campfire, PropKind.Torch, PropKind.WoodChest, PropKind.Workbench, PropKind.Bed, PropKind.Palisade,
]);

const STATION_PROMPT: Readonly<Partial<Record<PropKind, { readonly label: string; readonly kind: WorldPromptKind }>>> = {
  [PropKind.Workbench]: { label: "[E] Craft (Workbench)", kind: "workbench" },
  [PropKind.Campfire]: { label: "[E] Cook & Smelt", kind: "campfire" },
  [PropKind.Bed]: { label: "[E] Set Respawn Bed", kind: "bed" },
  [PropKind.NpcMerchant]: { label: "[E] Trade with Merchant", kind: "merchant" },
  [PropKind.NpcBlacksmith]: { label: "[E] Blacksmith (Forge)", kind: "blacksmith" },
  [PropKind.BountyBoard]: { label: "[E] Check Bounty Board", kind: "bounty-board" },
  [PropKind.NpcGuide]: { label: "[E] Speak to Guide", kind: "guide" },
  [PropKind.StashChest]: { label: "[E] Open Personal Stash", kind: "stash" },
  [PropKind.CottageForSaleSign]: { label: "[E] Cottage Estate & Deeds", kind: "housing" },
  [PropKind.SealPedestal]: { label: "[E] Insert Floor Seal Keystone", kind: "seal-pedestal" },
  [PropKind.StairwellOpen]: { label: "[E] Descend Floor Stairwell", kind: "descend-stairwell" },
  [PropKind.StairwellSealed]: { label: "Sealed — Slay Warden or 3 Keystones", kind: "stairwell-sealed" },
};

function chestLabel(chest: WorldChestSnapshot): string {
  const name = chest.poiKind === "player-chest" ? "Storage Chest" : getPoiCatalogEntry(chest.poiKind as PoiKind).displayName;
  if (chest.sealed) return `Sealed Vault (${chest.braziersLit ?? 0}/${chest.braziersTotal ?? 3} Braziers)`;
  return `[E] Open ${name}`;
}

function poiInteractLabel(cache: WorldChunkCache, poi: ChunkPoi, local: PlayerSnapshot): string | null {
  const unlit = (poi.brazierPositions ?? []).find((b) => !cache.isBrazierLit(b.id) && Math.hypot(b.x - local.x, b.y - local.y) <= 2.4);
  if (unlit) return "[E] Light Brazier (Torch / Fire)";
  if (Math.hypot(poi.centerX - local.x, poi.centerY - local.y) > 3.1) return null;
  if (poi.shrineKind && SHRINE_PROMPT[poi.shrineKind]) return SHRINE_PROMPT[poi.shrineKind]!;
  return poi.loreText ? `[E] Read ${getPoiCatalogEntry(poi.kind).displayName}` : null;
}

function nearestPoiPrompt(cache: WorldChunkCache, local: PlayerSnapshot): WorldPromptResult | null {
  for (const poi of cache.poisNear(local.x, local.y)) {
    const label = poiInteractLabel(cache, poi, local);
    if (label) return { label, locked: false, kind: "poi" };
  }
  return null;
}

function lootPromptLabel(loot: GroundLootSnapshot | undefined, local: PlayerSnapshot | undefined): WorldPromptResult | null {
  if (!loot || !local) return null;
  if (Math.hypot(loot.x - local.x, loot.y - local.y) > AI_TUNING.chestInteractRadiusTiles) return null;
  return { label: `[E] Pick up ${getItemDef(loot.itemId)?.name ?? loot.itemId}`, locked: false, kind: "loot" };
}

function findSecretPrompt(cache: WorldChunkCache, local: PlayerSnapshot, progress?: CityProgressSnapshot | undefined): WorldPromptResult | null {
  const sid = findCitySecretNear(cache.zoneId, local.x, local.y);
  if (!sid || progress?.discoveredSecrets.includes(sid)) return null;
  return { label: "[E] Inspect Relic", locked: false, kind: "secret", secretId: sid };
}

function findDoorPrompt(cache: WorldChunkCache, local: PlayerSnapshot): WorldPromptResult | null {
  if (cache.zoneId === OVERWORLD_ZONE_ID) {
    const door = CITY_HERO_DOORS.find((d) => Math.hypot(d.doorX - local.x, d.doorY - local.y) <= 2.2);
    return door ? { label: `[E] Enter ${door.name}`, locked: false, kind: "enter-door", doorId: door.interiorId } : null;
  }
  const spec = INTERIOR_SPECS[cache.zoneId as InteriorId];
  if (spec && Math.hypot(spec.exitX - local.x, spec.exitY - local.y) <= 2.2) {
    return { label: "[E] Exit to Havenhold", locked: false, kind: "exit-interior" };
  }
  return null;
}

interface DistPrompt {
  readonly prompt: WorldPromptResult;
  readonly dist: number;
}

function findCityNpcPrompt(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined; readonly touch?: boolean | undefined;
}): DistPrompt | null {
  if (!opts.cityNpcs?.length) return null;
  let best: CityNpcSnapshot | undefined;
  let bestD = 2.41;
  for (const n of opts.cityNpcs) {
    if (n.zoneId !== opts.cache.zoneId) continue;
    const d = Math.hypot(n.x - opts.local.x, n.y - opts.local.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best ? { prompt: { label: opts.touch ? "TALK" : `[E] Talk to ${best.name}`, locked: false, kind: "city-npc", cityNpc: best }, dist: bestD } : null;
}

function candidatePromptForProp(prop: ChunkProp, dist: number, touch: boolean): { readonly hit: WorldPromptResult; readonly priority: boolean } | null {
  const st = STATION_PROMPT[prop.kind];
  if (st) return { hit: { ...st, locked: false, prop }, priority: true };
  if (FORAGE_KINDS.has(prop.kind) && !prop.depleted && dist <= 2.2) {
    return { hit: { label: touch ? "FORAGE" : "[E] Forage", locked: false, kind: "forage", prop }, priority: false };
  }
  return null;
}

function findNearestPropByPriority(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot; readonly wantPriority: boolean; readonly touch: boolean;
}): DistPrompt | null {
  let best: DistPrompt | null = null;
  for (const prop of opts.cache.propsNear(opts.local.x, opts.local.y)) {
    const dist = prop.elevation === opts.local.elevation ? Math.hypot(prop.x - opts.local.x, prop.y - opts.local.y) : 99;
    if (dist >= (best?.dist ?? 2.41)) continue;
    const res = candidatePromptForProp(prop, dist, opts.touch);
    if (res && res.priority === opts.wantPriority) best = { prompt: res.hit, dist };
  }
  return best;
}

function findNearestInteractProp(cache: WorldChunkCache, local: PlayerSnapshot, touch = false): DistPrompt | null {
  return findNearestPropByPriority({ cache, local, wantPriority: true, touch })
    ?? findNearestPropByPriority({ cache, local, wantPriority: false, touch });
}

export function findNearestDismantleableProp(cache: WorldChunkCache | undefined, local: PlayerSnapshot | undefined): ChunkProp | null {
  if (!cache || !local) return null;
  let best: ChunkProp | null = null;
  let bestDist = 2.4;
  for (const prop of cache.propsNear(local.x, local.y)) {
    if (!prop.id.startsWith("struct-") || !DISMANTLE_KINDS.has(prop.kind) || prop.elevation !== local.elevation) continue;
    const d = Math.hypot(prop.x - local.x, prop.y - local.y);
    if (d <= bestDist) { bestDist = d; best = prop; }
  }
  return best;
}

function pickClosestCityOrPropPrompt(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined; readonly touch?: boolean | undefined;
}): WorldPromptResult | null {
  const npcHit = findCityNpcPrompt(opts);
  const propHit = findNearestInteractProp(opts.cache, opts.local, opts.touch);
  if (npcHit && propHit) return npcHit.dist <= propHit.dist ? npcHit.prompt : propHit.prompt;
  return (npcHit ?? propHit)?.prompt ?? null;
}

function findCityWorldPrompt(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
  readonly cityProgress?: CityProgressSnapshot | undefined; readonly touch?: boolean | undefined;
}): WorldPromptResult | null {
  return findSecretPrompt(opts.cache, opts.local, opts.cityProgress)
    ?? findDoorPrompt(opts.cache, opts.local)
    ?? pickClosestCityOrPropPrompt(opts);
}

export function resolveWorldInteractPrompt(opts: {
  readonly nearestChest: WorldChestSnapshot | undefined;
  readonly nearestLoot: GroundLootSnapshot | undefined;
  readonly local: PlayerSnapshot | undefined;
  readonly cache?: WorldChunkCache | undefined;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
  readonly cityProgress?: CityProgressSnapshot | undefined;
  readonly touch?: boolean | undefined;
}): WorldPromptResult | null {
  const { nearestChest, nearestLoot, local, cache, touch } = opts;
  if (nearestChest) return { label: chestLabel(nearestChest), locked: Boolean(nearestChest.sealed), kind: "chest" };
  const lootRes = lootPromptLabel(nearestLoot, local);
  if (lootRes || !cache || !local) return lootRes;
  return findCityWorldPrompt({ cache, local, cityNpcs: opts.cityNpcs, cityProgress: opts.cityProgress, touch })
    ?? nearestPoiPrompt(cache, local);
}

export function sealedVaultHint(chest: Pick<WorldChestSnapshot, "braziersLit" | "braziersTotal">): string {
  return `Light all braziers (${chest.braziersLit ?? 0}/${chest.braziersTotal ?? 3}) with a Torch or fire weapon`;
}
