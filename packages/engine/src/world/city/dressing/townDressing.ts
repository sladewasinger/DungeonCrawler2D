/** Deterministic authored dressing & wear decals for Newbury Golden Block (zero runtime procedural scatter) [REQ-P14-08][REQ-P14-14]. */
import {
  TOWN_SURFACES, WILDERNESS_SURFACE, getActiveCuratedDressing, getActiveTownMap,
  getHavenholdRaster, rasterIndexOf, type TownRaster,
} from "@dc2d/content";
import { CHUNK_SIZE } from "../../types.js";
import { isInGoldenBlock } from "./goldenBlock.js";
import type { GroundDecalSpec, KitPlacement } from "./townDressingTypes.js";

const SF_GARDEN_LAWN = "garden-lawn";
const SF_FLOWER_BED = "flower-bed";
const EARTH_TREE_SURFACES = new Set([SF_GARDEN_LAWN, SF_FLOWER_BED, "garden-gravel", "packed-dirt"]);

const WATER_PROP_KITS = new Set([
  "kit/props/prop-boat-skiff", "kit/props/prop-boat-launch", "kit/props/prop-boat-barge",
  "kit/props/prop-boat-drifting", "kit/props/prop-buoy-brass",
]);

function surfaceAt(r: TownRaster, wx: number, wy: number): string | null {
  const ri = rasterIndexOf(r, wx, wy);
  if (ri < 0 || r.inside[ri] !== 1) return null;
  const si = r.surface[ri] ?? WILDERNESS_SURFACE;
  return si === WILDERNESS_SURFACE ? null : (TOWN_SURFACES[si] ?? null);
}

function isCityTreeAsset(kitPath: string): boolean {
  if (!kitPath.startsWith("kit/foliage/")) return false;
  return kitPath.includes("-tree") || kitPath.includes("willow") || kitPath.includes("linden")
    || kitPath.includes("cypress") || kitPath.includes("olive") || kitPath.includes("wisteria-plane");
}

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

function activePropList(): readonly KitPlacement[] {
  const mapProps = getActiveTownMap().props;
  if (mapProps.length > 0) return mapProps;
  const d = getActiveCuratedDressing();
  return [...d.golden, ...d.outer];
}

function matchesChunkAndGolden(
  pt: { readonly x: number; readonly y: number },
  box: { readonly minX: number; readonly minY: number; readonly onlyGolden: boolean },
): boolean {
  if (pt.x < box.minX || pt.x >= box.minX + CHUNK_SIZE || pt.y < box.minY || pt.y >= box.minY + CHUNK_SIZE) return false;
  return !box.onlyGolden || isInGoldenBlock(pt.x, pt.y);
}

export function generateChunkKitDressing(
  cx: number, cy: number, opts: { readonly goldenBlockOnly?: boolean } = {},
): readonly KitPlacement[] {
  const box = { minX: cx * CHUNK_SIZE, minY: cy * CHUNK_SIZE, onlyGolden: opts.goldenBlockOnly !== false };
  const r = getHavenholdRaster();
  return activePropList().filter((c) => matchesChunkAndGolden(c, box)).map((c) => withPlanterIfPaved(c, r));
}

export function generateChunkGroundDecals(
  cx: number, cy: number, opts: { readonly goldenBlockOnly?: boolean } = {},
): readonly GroundDecalSpec[] {
  const box = { minX: cx * CHUNK_SIZE, minY: cy * CHUNK_SIZE, onlyGolden: opts.goldenBlockOnly !== false };
  return getActiveTownMap().decals.filter((d) => matchesChunkAndGolden(d, box));
}
