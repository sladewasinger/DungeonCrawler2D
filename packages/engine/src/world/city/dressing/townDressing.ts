/** Deterministic rule-based dressing & wear decals for Havenhold Golden Block [REQ-P14-08][REQ-P14-14]. */
import { HAVENHOLD_LAYOUT, TOWN_SURFACES, WILDERNESS_SURFACE, getHavenholdRaster, rasterIndexOf, type TownRaster } from "@dc2d/content";
import { hashUnit2d } from "../../../math/noise.js";
import { CHUNK_SIZE } from "../../types.js";
import { isInGoldenBlock } from "./goldenBlock.js";
import { OUTER_DISTRICTS_DRESSING } from "./townDressingDistricts.js";
import { CURATED_GOLDEN_DRESSING } from "./townDressingRules.js";
import type { DecalKind, GroundDecalSpec, KitPlacement } from "./townDressingTypes.js";

const SF_GARDEN_LAWN = "garden-lawn";
const SF_FLOWER_BED = "flower-bed";
const WALKABLE_SURFACES = new Set([
  "high-street-cobble", "lane-cobble", "plaza-flagstone", "herringbone-brick",
  "garden-gravel", "packed-dirt", "boardwalk", "iron-grate", SF_GARDEN_LAWN,
]);

const WATER_SURFACES = new Set(["river-water", "canal-water"]);

const FLOWER_POTS = [
  "kit/foliage/foliage-planter-flowers", "kit/foliage/foliage-pot-terracotta-fern",
  "kit/foliage/foliage-planter-herbs", "kit/foliage/foliage-pot-olive-urn",
] as const;

const LAWN_FOLIAGE = [
  "kit/foliage/foliage-flower-rose", "kit/foliage/foliage-flower-daisy",
  "kit/foliage/foliage-flower-lavender", "kit/foliage/foliage-flower-marigold",
  "kit/foliage/foliage-fern-cluster", "kit/foliage/foliage-flowering-shrub",
] as const;

const SHORELINE_REEDS = ["kit/props/prop-reeds-tall", "kit/props/prop-reeds-flowering", "kit/props/prop-lilypad-cluster"] as const;
const WALL_VINES = ["kit/foliage/foliage-ivy-wall-drip", "kit/foliage/foliage-wisteria-vine"] as const;

function buildStoopSet(): readonly { readonly x: number; readonly y: number }[] {
  return HAVENHOLD_LAYOUT.buildings.flatMap((b) => b.doors.map((d) => ({ x: d.x + 0.5, y: d.y + 0.5 })));
}

const DOOR_STOOPS = buildStoopSet();

function nearDoorStoop(x: number, y: number): boolean {
  return DOOR_STOOPS.some((s) => Math.hypot(s.x - x, s.y - y) < 1.35);
}

function surfaceAt(r: TownRaster, wx: number, wy: number): string | null {
  const ri = rasterIndexOf(r, wx, wy);
  if (ri < 0 || r.inside[ri] !== 1) return null;
  const si = r.surface[ri] ?? WILDERNESS_SURFACE;
  return si === WILDERNESS_SURFACE ? null : (TOWN_SURFACES[si] ?? null);
}

function hasNeighborSurface(opts: { readonly r: TownRaster; readonly wx: number; readonly wy: number; readonly match: ReadonlySet<string> }): boolean {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const s = surfaceAt(opts.r, opts.wx + dx, opts.wy + dy);
    if (s && opts.match.has(s)) return true;
  }
  return false;
}

function tryShorelineProp(opts: { readonly r: TownRaster; readonly wx: number; readonly wy: number; readonly roll: number }): KitPlacement | null {
  if (!hasNeighborSurface({ r: opts.r, wx: opts.wx, wy: opts.wy, match: WALKABLE_SURFACES }) || opts.roll >= 0.16) return null;
  const kitPath = SHORELINE_REEDS[Math.floor(opts.roll * 61) % SHORELINE_REEDS.length] ?? SHORELINE_REEDS[0];
  return { id: `reed:${opts.wx},${opts.wy}`, kitPath, x: opts.wx + 0.5, y: opts.wy + 0.5, elevation: 0, layer: "ysort", anim: "sway" };
}

function isLawnLike(sf: string): boolean {
  return sf === SF_GARDEN_LAWN || sf === SF_FLOWER_BED;
}

function makePropEntry(opts: { readonly id: string; readonly pool: readonly string[]; readonly roll: number; readonly mul: number; readonly x: number; readonly y: number; readonly elev: number }): KitPlacement {
  const kitPath = opts.pool[Math.floor(opts.roll * opts.mul) % opts.pool.length] ?? opts.pool[0] ?? "";
  return { id: opts.id, kitPath, x: opts.x, y: opts.y, elevation: opts.elev, layer: "ysort" };
}

function tryWalkableWallOrStoop(opts: { readonly r: TownRaster; readonly wx: number; readonly wy: number; readonly roll: number; readonly elev: number }): KitPlacement | null {
  const northElev = opts.r.elevation[rasterIndexOf(opts.r, opts.wx, opts.wy - 1)] ?? opts.elev;
  if (northElev > opts.elev && opts.roll < 0.22) {
    return makePropEntry({ id: `vine:${opts.wx},${opts.wy}`, pool: WALL_VINES, roll: opts.roll, mul: 43, x: opts.wx + 0.5, y: opts.wy + 0.18, elev: opts.elev });
  }
  const byBuilding = surfaceAt(opts.r, opts.wx, opts.wy - 1) === "building";
  if (byBuilding && opts.roll < 0.14) {
    return makePropEntry({ id: `pot:${opts.wx},${opts.wy}`, pool: FLOWER_POTS, roll: opts.roll, mul: 53, x: opts.wx + 0.5, y: opts.wy + 0.42, elev: opts.elev });
  }
  return null;
}

function tryLandProp(opts: { readonly r: TownRaster; readonly wx: number; readonly wy: number; readonly sf: string; readonly roll: number }): KitPlacement | null {
  const elev = opts.r.elevation[rasterIndexOf(opts.r, opts.wx, opts.wy)] ?? 1;
  if (isLawnLike(opts.sf) && opts.roll < 0.24) {
    return makePropEntry({ id: `flora:${opts.wx},${opts.wy}`, pool: LAWN_FOLIAGE, roll: opts.roll, mul: 97, x: opts.wx + 0.5, y: opts.wy + 0.5, elev });
  }
  return WALKABLE_SURFACES.has(opts.sf) ? tryWalkableWallOrStoop({ r: opts.r, wx: opts.wx, wy: opts.wy, roll: opts.roll, elev }) : null;
}

function tryProceduralTileProp(r: TownRaster, wx: number, wy: number): KitPlacement | null {
  const sf = surfaceAt(r, wx, wy);
  if (!sf) return null;
  const roll = hashUnit2d(4127, wx, wy);
  if (WATER_SURFACES.has(sf)) return tryShorelineProp({ r, wx, wy, roll });
  return tryLandProp({ r, wx, wy, sf, roll });
}

const ALL_CURATED_DRESSING: readonly KitPlacement[] = [...CURATED_GOLDEN_DRESSING, ...OUTER_DISTRICTS_DRESSING];
const EARTH_TREE_SURFACES = new Set([SF_GARDEN_LAWN, SF_FLOWER_BED, "garden-gravel", "packed-dirt"]);

function isCityTreeAsset(kitPath: string): boolean {
  if (!kitPath.startsWith("kit/foliage/")) return false;
  return kitPath.includes("-tree") || kitPath.includes("willow") || kitPath.includes("linden")
    || kitPath.includes("cypress") || kitPath.includes("olive") || kitPath.includes("wisteria-plane");
}

const WATER_PROP_KITS = new Set([
  "kit/props/prop-boat-skiff", "kit/props/prop-boat-launch", "kit/props/prop-boat-barge",
  "kit/props/prop-boat-drifting", "kit/props/prop-buoy-brass",
]);

function resolveKitElevation(c: KitPlacement, r: TownRaster): number {
  if (WATER_PROP_KITS.has(c.kitPath)) return 0;
  const ri = rasterIndexOf(r, Math.floor(c.x), Math.floor(c.y));
  return ri >= 0 && r.inside[ri] === 1 ? (r.elevation[ri] ?? c.elevation) : c.elevation;
}

function withPlanterIfPaved(c: KitPlacement, r: TownRaster): KitPlacement {
  const placed: KitPlacement = { ...c, elevation: resolveKitElevation(c, r) };
  if (!isCityTreeAsset(placed.kitPath)) return placed;
  const sf = surfaceAt(r, Math.floor(placed.x), Math.floor(placed.y));
  return sf && !EARTH_TREE_SURFACES.has(sf) ? { ...placed, needsPlanter: true } : placed;
}

function pushCuratedInChunk(opts: {
  readonly out: KitPlacement[]; readonly r: TownRaster;
  readonly box: { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number };
  readonly onlyGolden: boolean;
}): void {
  for (const c of ALL_CURATED_DRESSING) {
    if (c.x < opts.box.minX || c.x >= opts.box.maxX || c.y < opts.box.minY || c.y >= opts.box.maxY) continue;
    if (opts.onlyGolden && !isInGoldenBlock(c.x, c.y)) continue;
    opts.out.push(withPlanterIfPaved(c, opts.r));
  }
}

export function generateChunkKitDressing(
  cx: number, cy: number, opts: { readonly goldenBlockOnly?: boolean } = {},
): readonly KitPlacement[] {
  const minX = cx * CHUNK_SIZE;
  const minY = cy * CHUNK_SIZE;
  const onlyGolden = opts.goldenBlockOnly !== false;
  const out: KitPlacement[] = [];
  const r = getHavenholdRaster();
  pushCuratedInChunk({ out, r, box: { minX, minY, maxX: minX + CHUNK_SIZE, maxY: minY + CHUNK_SIZE }, onlyGolden });
  for (let wy = minY; wy < minY + CHUNK_SIZE; wy++) {
    for (let wx = minX; wx < minX + CHUNK_SIZE; wx++) {
      const p = !onlyGolden || isInGoldenBlock(wx, wy) ? tryProceduralTileProp(r, wx, wy) : null;
      if (p && !nearDoorStoop(p.x, p.y)) out.push(p);
    }
  }
  return out;
}

const DECAL_BY_SURFACE: Readonly<Partial<Record<string, readonly DecalKind[]>>> = {
  "high-street-cobble": ["rut", "leaf", "moss", "crack"],
  "lane-cobble": ["moss", "leaf", "puddle", "crack"],
  "plaza-flagstone": ["petal", "leaf", "crack", "moss"],
  "herringbone-brick": ["petal", "crack", "moss", "leaf"],
  "garden-gravel": ["leaf", "petal", "moss"],
  "packed-dirt": ["rut", "puddle", "moss", "leaf"],
  boardwalk: ["moss", "puddle", "leaf"],
  "garden-lawn": ["petal", "leaf", "moss"],
};

function decalForTile(r: TownRaster, wx: number, wy: number): GroundDecalSpec | null {
  const sf = surfaceAt(r, wx, wy);
  if (!sf) return null;
  const pool = DECAL_BY_SURFACE[sf];
  if (!pool) return null;
  const h = hashUnit2d(8191, wx, wy);
  if (h >= 0.26) return null;
  // Bijective cell index per 6x6 aligned tile window guarantees zero duplicate (kind, variant) repeats.
  const lx = (((wx + 64) % 6) + 6) % 6;
  const ly = (((wy + 64) % 6) + 6) % 6;
  const cellIdx = lx + ly * 6;
  const kind = pool[cellIdx % pool.length] ?? pool[0] ?? "moss";
  const variant = Math.floor(cellIdx / pool.length);
  const elev = r.elevation[rasterIndexOf(r, wx, wy)] ?? 1;
  return { id: `dec:${wx},${wy}`, kind, x: wx + 0.5, y: wy + 0.5, elevation: elev, variant };
}

export function generateChunkGroundDecals(
  cx: number, cy: number, opts: { readonly goldenBlockOnly?: boolean } = {},
): readonly GroundDecalSpec[] {
  const minX = cx * CHUNK_SIZE;
  const minY = cy * CHUNK_SIZE;
  const onlyGolden = opts.goldenBlockOnly !== false;
  const r = getHavenholdRaster();
  const out: GroundDecalSpec[] = [];
  for (let wy = minY; wy < minY + CHUNK_SIZE; wy++) {
    for (let wx = minX; wx < minX + CHUNK_SIZE; wx++) {
      if (onlyGolden && !isInGoldenBlock(wx, wy)) continue;
      const d = decalForTile(r, wx, wy);
      if (d) out.push(d);
    }
  }
  return out;
}
