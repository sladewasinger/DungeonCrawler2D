/** Pure terrain brush, region/street/water/wall creation, and affected chunk calculation. */
import type {
  LayoutPoint, LayoutRegion, LayoutStreet, LayoutWall, LayoutWater,
  StreetKind, TownLayoutSource, TownSurface,
} from "@dc2d/content";

const TOWN_MIN_CHUNK = -2;
const TOWN_MAX_CHUNK = 1;
const CHUNK_SIZE = 32;

function nextId(prefix: string, existing: readonly { readonly id: string }[]): string {
  const used = new Set(existing.map((e) => e.id));
  let n = 1;
  while (used.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

function buildBrushStampRegion(opts: {
  readonly id: string;
  readonly x0: number;
  readonly y0: number;
  readonly size: number;
  readonly surface?: TownSurface | undefined;
  readonly elevation?: number | undefined;
}): LayoutRegion {
  const x1 = opts.x0 + opts.size;
  const y1 = opts.y0 + opts.size;
  return {
    id: opts.id,
    polygon: [[opts.x0, opts.y0], [x1, opts.y0], [x1, y1], [opts.x0, y1]],
    layer: "overlay",
    ...(opts.surface ? { surface: opts.surface } : {}),
    ...(opts.elevation !== undefined ? { elevation: opts.elevation } : {}),
  };
}

export function paintTileBrush(
  layout: TownLayoutSource,
  opts: {
    readonly tiles: readonly LayoutPoint[];
    readonly brushSize: 1 | 3 | 5;
    readonly surface?: TownSurface | undefined;
    readonly elevation?: number | undefined;
  },
): { readonly layout: TownLayoutSource; readonly dirtyBox: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number } } {
  const half = Math.floor(opts.brushSize / 2);
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  const newRegions: LayoutRegion[] = [];
  let seq = layout.regions.length + 1;
  for (const [tx, ty] of opts.tiles) {
    const x0 = Math.floor(tx) - half;
    const y0 = Math.floor(ty) - half;
    minX = Math.min(minX, x0); maxX = Math.max(maxX, x0 + opts.brushSize);
    minY = Math.min(minY, y0); maxY = Math.max(maxY, y0 + opts.brushSize);
    newRegions.push(buildBrushStampRegion({ id: `brush-${seq++}-${x0}_${y0}`, x0, y0, size: opts.brushSize, surface: opts.surface, elevation: opts.elevation }));
  }
  return { layout: { ...layout, regions: [...layout.regions, ...newRegions] }, dirtyBox: { minX, maxX, minY, maxY } };
}

export function addRegionPolygon(
  layout: TownLayoutSource,
  opts: { readonly polygon: readonly LayoutPoint[]; readonly surface?: TownSurface | undefined; readonly elevation?: number | undefined; readonly layer?: "base" | "overlay" | undefined },
): TownLayoutSource {
  const region: LayoutRegion = {
    id: nextId("region", layout.regions),
    polygon: opts.polygon,
    layer: opts.layer ?? "overlay",
    ...(opts.surface ? { surface: opts.surface } : {}),
    ...(opts.elevation !== undefined ? { elevation: opts.elevation } : {}),
  };
  return { ...layout, regions: [...layout.regions, region] };
}

export function addStreetStroke(
  layout: TownLayoutSource,
  opts: { readonly points: readonly LayoutPoint[]; readonly kind: StreetKind; readonly width: number; readonly surface: TownSurface },
): TownLayoutSource {
  const street: LayoutStreet = {
    id: nextId("street", layout.streets),
    kind: opts.kind,
    width: opts.width,
    surface: opts.surface,
    points: opts.points,
  };
  return { ...layout, streets: [...layout.streets, street] };
}

export function addWaterShape(
  layout: TownLayoutSource,
  opts: { readonly points: readonly LayoutPoint[]; readonly kind: LayoutWater["kind"]; readonly width: number },
): TownLayoutSource {
  const water: LayoutWater = {
    id: nextId("water", layout.water),
    kind: opts.kind,
    width: opts.width,
    points: opts.points,
    elevation: 0,
  };
  return { ...layout, water: [...layout.water, water] };
}

export function addWallShape(
  layout: TownLayoutSource,
  opts: { readonly points: readonly LayoutPoint[]; readonly width: number },
): TownLayoutSource {
  const wall: LayoutWall = {
    id: nextId("wall", layout.walls),
    width: opts.width,
    points: opts.points,
  };
  return { ...layout, walls: [...layout.walls, wall] };
}

export function computeAffectedChunks(box: {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}): readonly (readonly [number, number])[] {
  const cx0 = Math.max(TOWN_MIN_CHUNK, Math.floor((box.minX - 1) / CHUNK_SIZE));
  const cx1 = Math.min(TOWN_MAX_CHUNK, Math.floor((box.maxX + 1) / CHUNK_SIZE));
  const cy0 = Math.max(TOWN_MIN_CHUNK, Math.floor((box.minY - 1) / CHUNK_SIZE));
  const cy1 = Math.min(TOWN_MAX_CHUNK, Math.floor((box.maxY + 1) / CHUNK_SIZE));
  const out: (readonly [number, number])[] = [];
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) out.push([cx, cy]);
  }
  return out;
}
