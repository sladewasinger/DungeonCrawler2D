/** Golden Block geographic slice and lookup helpers for Havenhold Gate G3 [REQ-P14-08][REQ-P14-14]. */
import { getActiveTownLayout, getHavenholdRaster, rasterIndexOf, type TownLayoutSource } from "@dc2d/content";

export const GOLDEN_BLOCK_BOUNDS = {
  minX: -64,
  maxX: 63,
  minY: -64,
  maxY: 63,
} as const;

export interface GoldenBuildingBounds {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly floors: 1 | 2 | 3;
}

function buildingBox(polygon: readonly (readonly [number, number])[]) {
  const xs = polygon.map((p) => p[0]);
  const ys = polygon.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

export function isInGoldenBlock(wx: number, wy: number): boolean {
  return wx >= GOLDEN_BLOCK_BOUNDS.minX && wx <= GOLDEN_BLOCK_BOUNDS.maxX
    && wy >= GOLDEN_BLOCK_BOUNDS.minY && wy <= GOLDEN_BLOCK_BOUNDS.maxY;
}

interface GoldenCache {
  readonly layout: TownLayoutSource;
  readonly buildings: readonly GoldenBuildingBounds[];
  readonly ids: ReadonlySet<string>;
  readonly map: ReadonlyMap<string, GoldenBuildingBounds>;
}

let goldenCache: GoldenCache | null = null;

function getGoldenCache(): GoldenCache {
  const layout = getActiveTownLayout();
  if (goldenCache && goldenCache.layout === layout) return goldenCache;
  const buildings = layout.buildings
    .map((b) => ({ id: b.id, ...buildingBox(b.polygon), floors: b.floors }))
    .filter((b) => isInGoldenBlock((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5));
  goldenCache = {
    layout,
    buildings,
    ids: new Set<string>(buildings.map((b) => b.id)),
    map: new Map<string, GoldenBuildingBounds>(buildings.map((b) => [b.id, b])),
  };
  return goldenCache;
}

export function isGoldenBlockBuildingId(buildingId: string | null | undefined): boolean {
  return Boolean(buildingId && getGoldenCache().ids.has(buildingId));
}

export function getGoldenBlockBuildings(): readonly GoldenBuildingBounds[] {
  return getGoldenCache().buildings;
}

export function getBuildingAtTile(wx: number, wy: number): string | null {
  const r = getHavenholdRaster();
  const ri = rasterIndexOf(r, wx, wy);
  if (ri < 0) return null;
  const bi = r.building[ri] ?? -1;
  return bi >= 0 ? (getActiveTownLayout().buildings[bi]?.id ?? null) : null;
}
