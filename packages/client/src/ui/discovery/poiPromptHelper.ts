/** Resolves contextual [E] prompts for chests, pickups, City NPCs, Hero Doors, secrets, craft stations, and shrines. */
import { getItemDef } from "@dc2d/content";
import {
  AI_TUNING, INTERIOR_SPECS, PropKind, getActiveCityHeroDoors, getPoiCatalogEntry,
  type ChunkPoi, type ChunkProp, type CityNpcSnapshot, type CityProgressSnapshot,
  type GroundLootSnapshot, type InteriorId, type PlayerSnapshot, type PoiKind,
  type WorldChestSnapshot, type WorldChunkCache,
} from "@dc2d/engine";

const OVERWORLD_ZONE_ID = "overworld";
import { findCitySecretNear } from "../../net/offline/offlineCity.js";
import {
  findNearbyLockedDoor, findNearbyPettableCritter, findNearbyTownReadable,
  type TownLockedDoorMatch,
} from "./townInteractHelpers.js";
import type { TownReadableDef } from "@dc2d/content";
import type { AmbientCritterSpec } from "../../render/world/city/ambientTownsfolk.js";

export type WorldPromptKind =
  | "chest" | "loot" | "workbench" | "campfire" | "bed" | "forage" | "poi"
  | "merchant" | "blacksmith" | "bounty-board" | "guide" | "stash"
  | "city-npc" | "enter-door" | "exit-interior" | "housing" | "secret"
  | "readable" | "knock-door" | "critter"
  | "seal-pedestal" | "descend-stairwell" | "stairwell-sealed";

export interface PromptWorldPos {
  readonly x: number;
  readonly y: number;
  readonly elevation?: number | undefined;
}

export interface WorldPromptResult {
  readonly label: string;
  readonly locked: boolean;
  readonly kind: WorldPromptKind;
  readonly worldPos?: PromptWorldPos | undefined;
  readonly prop?: ChunkProp | undefined;
  readonly cityNpc?: CityNpcSnapshot | undefined;
  readonly doorId?: InteriorId | undefined;
  readonly secretId?: string | undefined;
  readonly readable?: TownReadableDef | undefined;
  readonly lockedDoor?: TownLockedDoorMatch | undefined;
  readonly critter?: AmbientCritterSpec | undefined;
}

interface ScoredPrompt {
  readonly prompt: WorldPromptResult;
  readonly dist: number;
  readonly score: number;
}

function facingScoreForTarget(opts: { readonly local: PlayerSnapshot; readonly tx: number; readonly ty: number; readonly dist: number }): number {
  const { local, tx, ty, dist } = opts;
  if (dist <= 0.05) return -1;
  const fMag = Math.hypot(local.facingX, local.facingY);
  const fx = fMag > 0.05 ? local.facingX / fMag : 0;
  const fy = fMag > 0.05 ? local.facingY / fMag : 1;
  const dot = Math.max(-1, Math.min(1, ((tx - local.x) * fx + (ty - local.y) * fy) / dist));
  return dist - dot * 0.78;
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

function poiInteractPrompt(cache: WorldChunkCache, poi: ChunkPoi, local: PlayerSnapshot): WorldPromptResult | null {
  const unlit = (poi.brazierPositions ?? []).find((b) => !cache.isBrazierLit(b.id) && Math.hypot(b.x - local.x, b.y - local.y) <= 2.4);
  if (unlit) return { label: "[E] Light Brazier (Torch / Fire)", locked: false, kind: "poi", worldPos: { x: unlit.x, y: unlit.y, elevation: poi.elevation } };
  if (Math.hypot(poi.centerX - local.x, poi.centerY - local.y) > 3.1) return null;
  const wp = { x: poi.centerX, y: poi.centerY, elevation: poi.elevation };
  if (poi.shrineKind && SHRINE_PROMPT[poi.shrineKind]) return { label: SHRINE_PROMPT[poi.shrineKind]!, locked: false, kind: "poi", worldPos: wp };
  return poi.loreText ? { label: `[E] Read ${getPoiCatalogEntry(poi.kind).displayName}`, locked: false, kind: "poi", worldPos: wp } : null;
}

function nearestPoiPrompt(cache: WorldChunkCache, local: PlayerSnapshot): WorldPromptResult | null {
  for (const poi of cache.poisNear(local.x, local.y)) {
    const hit = poiInteractPrompt(cache, poi, local);
    if (hit) return hit;
  }
  return null;
}

function lootPromptLabel(loot: GroundLootSnapshot | undefined, local: PlayerSnapshot | undefined): WorldPromptResult | null {
  if (!loot || !local) return null;
  if (Math.hypot(loot.x - local.x, loot.y - local.y) > AI_TUNING.chestInteractRadiusTiles) return null;
  return { label: `[E] Pick up ${getItemDef(loot.itemId)?.name ?? loot.itemId}`, locked: false, kind: "loot", worldPos: { x: loot.x, y: loot.y, elevation: loot.elevation } };
}

function findSecretPrompt(cache: WorldChunkCache, local: PlayerSnapshot, progress?: CityProgressSnapshot | undefined): WorldPromptResult | null {
  const sid = findCitySecretNear(cache.zoneId, local.x, local.y);
  if (!sid || progress?.discoveredSecrets.includes(sid)) return null;
  return { label: "[E] Inspect Relic", locked: false, kind: "secret", secretId: sid, worldPos: { x: local.x, y: local.y, elevation: local.elevation } };
}

function findOverworldDoorPrompt(cache: WorldChunkCache, local: PlayerSnapshot): ScoredPrompt | null {
  let best: ScoredPrompt | null = null;
  for (const d of getActiveCityHeroDoors()) {
    const dist = Math.hypot(d.doorX - local.x, d.doorY - local.y);
    if (dist > 2.2) continue;
    const score = facingScoreForTarget({ local, tx: d.doorX, ty: d.doorY, dist });
    if (best && score >= best.score) continue;
    const elevation = cache.tileAt(Math.floor(d.doorX), Math.floor(d.doorY)).elevation;
    best = { prompt: { label: `[E] Enter ${d.name}`, locked: false, kind: "enter-door", doorId: d.interiorId, worldPos: { x: d.doorX, y: d.doorY, elevation } }, dist, score };
  }
  return best;
}

function findDoorPrompt(cache: WorldChunkCache, local: PlayerSnapshot): ScoredPrompt | null {
  if (cache.zoneId === OVERWORLD_ZONE_ID) return findOverworldDoorPrompt(cache, local);
  const spec = INTERIOR_SPECS[cache.zoneId as InteriorId];
  const dist = spec ? Math.hypot(spec.exitX - local.x, spec.exitY - local.y) : 99;
  if (!spec || dist > 2.2) return null;
  return { prompt: { label: "[E] Exit to Newbury", locked: false, kind: "exit-interior", worldPos: { x: spec.exitX, y: spec.exitY, elevation: 0 } }, dist, score: facingScoreForTarget({ local, tx: spec.exitX, ty: spec.exitY, dist }) };
}

function buildNpcCandidate(n: CityNpcSnapshot, opts: { readonly cache: WorldChunkCache; readonly local: PlayerSnapshot; readonly touch?: boolean | undefined }): ScoredPrompt | null {
  if (n.zoneId !== opts.cache.zoneId) return null;
  const dist = Math.hypot(n.x - opts.local.x, n.y - opts.local.y);
  if (dist >= 2.41) return null;
  const elevation = opts.cache.tileAt(Math.floor(n.x), Math.floor(n.y)).elevation;
  return {
    prompt: { label: opts.touch ? "TALK" : `Press [E] to talk with ${n.name}`, locked: false, kind: "city-npc", cityNpc: n, worldPos: { x: n.x, y: n.y, elevation } },
    dist, score: facingScoreForTarget({ local: opts.local, tx: n.x, ty: n.y, dist }),
  };
}

function findCityNpcPrompt(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined; readonly touch?: boolean | undefined;
}): ScoredPrompt | null {
  let best: ScoredPrompt | null = null;
  for (const n of opts.cityNpcs ?? []) {
    const hit = buildNpcCandidate(n, opts);
    if (hit && (!best || hit.score < best.score)) best = hit;
  }
  return best;
}

function candidatePromptForProp(prop: ChunkProp, dist: number, touch: boolean): { readonly hit: WorldPromptResult; readonly priority: boolean } | null {
  const st = STATION_PROMPT[prop.kind];
  const worldPos = { x: prop.x, y: prop.y, elevation: prop.elevation };
  if (st) return { hit: { ...st, locked: false, prop, worldPos }, priority: true };
  if (FORAGE_KINDS.has(prop.kind) && !prop.depleted && dist <= 2.2) {
    return { hit: { label: touch ? "FORAGE" : "[E] Forage", locked: false, kind: "forage", prop, worldPos }, priority: false };
  }
  return null;
}

function findNearestPropByPriority(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot; readonly wantPriority: boolean; readonly touch: boolean;
}): ScoredPrompt | null {
  let best: ScoredPrompt | null = null;
  for (const prop of opts.cache.propsNear(opts.local.x, opts.local.y)) {
    const dist = prop.elevation === opts.local.elevation ? Math.hypot(prop.x - opts.local.x, prop.y - opts.local.y) : 99;
    if (dist >= 2.41) continue;
    const res = candidatePromptForProp(prop, dist, opts.touch);
    if (!res || res.priority !== opts.wantPriority) continue;
    const score = facingScoreForTarget({ local: opts.local, tx: prop.x, ty: prop.y, dist });
    if (!best || score < best.score) best = { prompt: res.hit, dist, score };
  }
  return best;
}

function findNearestInteractProp(cache: WorldChunkCache, local: PlayerSnapshot, touch = false): ScoredPrompt | null {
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

function findTownFlavorPrompt(cache: WorldChunkCache, local: PlayerSnapshot, timeSec = 0): ScoredPrompt | null {
  const elevAt = (x: number, y: number) => cache.tileAt(Math.floor(x), Math.floor(y)).elevation;
  const readable = findNearbyTownReadable(cache.zoneId, local);
  if (readable) {
    const dist = Math.hypot(readable.x - local.x, readable.y - local.y);
    return { prompt: { label: `[E] Read ${readable.title}`, locked: false, kind: "readable", readable, worldPos: { x: readable.x, y: readable.y, elevation: elevAt(readable.x, readable.y) } }, dist, score: facingScoreForTarget({ local, tx: readable.x, ty: readable.y, dist }) };
  }
  const hit = findNearbyPettableCritter(cache.zoneId, local, timeSec);
  if (hit) {
    const verb = hit.critter.species === "cat" ? "Pet Cat" : hit.critter.species === "duck" ? "Feed Ducks" : `Greet ${hit.critter.species}`;
    const dist = Math.hypot(hit.x - local.x, hit.y - local.y);
    return { prompt: { label: `[E] ${verb}`, locked: false, kind: "critter", critter: hit.critter, worldPos: { x: hit.x, y: hit.y, elevation: elevAt(hit.x, hit.y) } }, dist, score: facingScoreForTarget({ local, tx: hit.x, ty: hit.y, dist }) };
  }
  const locked = findNearbyLockedDoor(cache.zoneId, local);
  if (locked) {
    const dist = Math.hypot(locked.x - local.x, locked.y - local.y);
    return { prompt: { label: `[E] Knock — ${locked.name}`, locked: true, kind: "knock-door", lockedDoor: locked, worldPos: { x: locked.x, y: locked.y, elevation: elevAt(locked.x, locked.y) } }, dist, score: facingScoreForTarget({ local, tx: locked.x, ty: locked.y, dist }) };
  }
  return null;
}

function pickBestScoredPrompt(candidates: readonly (ScoredPrompt | null)[]): WorldPromptResult | null {
  let best: ScoredPrompt | null = null;
  for (const c of candidates) {
    if (c && (!best || c.score < best.score)) best = c;
  }
  return best?.prompt ?? null;
}

function findCityWorldPrompt(opts: {
  readonly cache: WorldChunkCache; readonly local: PlayerSnapshot;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
  readonly cityProgress?: CityProgressSnapshot | undefined; readonly touch?: boolean | undefined;
  readonly timeSec?: number | undefined;
}): WorldPromptResult | null {
  const secret = findSecretPrompt(opts.cache, opts.local, opts.cityProgress);
  if (secret) return secret;
  return pickBestScoredPrompt([
    findCityNpcPrompt(opts),
    findDoorPrompt(opts.cache, opts.local),
    findNearestInteractProp(opts.cache, opts.local, opts.touch),
    findTownFlavorPrompt(opts.cache, opts.local, opts.timeSec),
  ]);
}

export function resolveWorldInteractPrompt(opts: {
  readonly nearestChest: WorldChestSnapshot | undefined;
  readonly nearestLoot: GroundLootSnapshot | undefined;
  readonly local: PlayerSnapshot | undefined;
  readonly cache?: WorldChunkCache | undefined;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
  readonly cityProgress?: CityProgressSnapshot | undefined;
  readonly touch?: boolean | undefined;
  readonly timeSec?: number | undefined;
}): WorldPromptResult | null {
  const { nearestChest, nearestLoot, local, cache, touch, timeSec } = opts;
  if (nearestChest) return { label: chestLabel(nearestChest), locked: Boolean(nearestChest.sealed), kind: "chest", worldPos: { x: nearestChest.x, y: nearestChest.y, elevation: nearestChest.elevation } };
  const lootRes = lootPromptLabel(nearestLoot, local);
  if (lootRes || !cache || !local) return lootRes;
  return findCityWorldPrompt({ cache, local, cityNpcs: opts.cityNpcs, cityProgress: opts.cityProgress, touch, timeSec })
    ?? nearestPoiPrompt(cache, local);
}

export function sealedVaultHint(chest: Pick<WorldChestSnapshot, "braziersLit" | "braziersTotal">): string {
  return `Light all braziers (${chest.braziersLit ?? 0}/${chest.braziersTotal ?? 3}) with a Torch or fire weapon`;
}
