/** Deterministic rasterizer: hand-authored vector town layout -> per-tile surface/elevation/stairs/building grids. */
import { distToPolyline, pointInPolygon, tileBoxOf, type TileBox } from "./layoutGeometry.js";
import {
  TOWN_SURFACES, UNASSIGNED_SURFACE, WILDERNESS_SURFACE,
  type LayoutPoint, type LayoutStreet, type LayoutWater, type TownLayoutSource, type TownRaster, type TownSurface,
} from "./layoutTypes.js";

type TilePainter = (idx: number) => void;

interface PaintShape {
  readonly polygon?: readonly LayoutPoint[] | undefined;
  readonly points?: readonly LayoutPoint[] | undefined;
  readonly width?: number | undefined;
  /** Rivers continue past the town outline to the bounds edge (edge contract). */
  readonly allowOutside?: boolean | undefined;
}

const CONNECTOR_KINDS = new Set(["stair", "ramp", "funicular"]);
const CROSSING_KINDS = new Set(["bridge", "pier"]);

export function surfaceIndex(surface: TownSurface): number {
  return TOWN_SURFACES.indexOf(surface);
}

function createRaster(src: TownLayoutSource): TownRaster {
  const width = src.bounds.maxX - src.bounds.minX + 1;
  const height = src.bounds.maxY - src.bounds.minY + 1;
  const size = width * height;
  return {
    minX: src.bounds.minX, minY: src.bounds.minY, width, height,
    surface: new Uint8Array(size).fill(WILDERNESS_SURFACE),
    elevation: new Uint8Array(size),
    stairs: new Uint8Array(size),
    building: new Int16Array(size).fill(-1),
    street: new Int16Array(size).fill(-1),
    inside: new Uint8Array(size),
  };
}

function clampBox(r: TownRaster, box: TileBox): TileBox {
  return {
    x0: Math.max(box.x0, r.minX), y0: Math.max(box.y0, r.minY),
    x1: Math.min(box.x1, r.minX + r.width - 1), y1: Math.min(box.y1, r.minY + r.height - 1),
  };
}

function shapeContains(shape: PaintShape, cx: number, cy: number): boolean {
  if (shape.polygon) return pointInPolygon(cx, cy, shape.polygon);
  if (!shape.points) return false;
  return distToPolyline(cx, cy, shape.points) <= (shape.width ?? 1) / 2 + 1e-6;
}

interface PaintRowOpts {
  readonly r: TownRaster;
  readonly shape: PaintShape;
  readonly y: number;
  readonly x0: number;
  readonly x1: number;
  readonly paint: TilePainter;
}

function paintRow(opts: PaintRowOpts): void {
  const { r, shape, y, x0, x1, paint } = opts;
  const allowOutside = shape.allowOutside === true;
  for (let x = x0; x <= x1; x++) {
    const idx = (y - r.minY) * r.width + (x - r.minX);
    if ((allowOutside || r.inside[idx] === 1) && shapeContains(shape, x + 0.5, y + 0.5)) paint(idx);
  }
}

/** Calls `paint` for every in-outline tile whose center lies inside the shape. */
function paintShape(r: TownRaster, shape: PaintShape, paint: TilePainter): void {
  const pts = shape.polygon ?? shape.points ?? [];
  if (pts.length === 0) return;
  const box = clampBox(r, tileBoxOf(pts, (shape.width ?? 0) / 2 + 1));
  for (let y = box.y0; y <= box.y1; y++) paintRow({ r, shape, y, x0: box.x0, x1: box.x1, paint });
}

function paintOutline(r: TownRaster, outline: readonly LayoutPoint[]): void {
  for (let y = 0; y < r.height; y++) {
    for (let x = 0; x < r.width; x++) {
      if (!pointInPolygon(r.minX + x + 0.5, r.minY + y + 0.5, outline)) continue;
      r.surface[y * r.width + x] = UNASSIGNED_SURFACE;
      r.inside[y * r.width + x] = 1;
    }
  }
}

function paintStreet(r: TownRaster, street: LayoutStreet, streetIdx: number): void {
  const s = surfaceIndex(street.surface);
  paintShape(r, { points: street.points, width: street.width }, (idx) => {
    r.surface[idx] = s;
    r.street[idx] = streetIdx;
  });
}

function paintWater(r: TownRaster, water: LayoutWater): void {
  const s = surfaceIndex(water.kind === "river" ? "river-water" : "canal-water");
  const shape = { polygon: water.polygon, points: water.points, width: water.width, allowOutside: water.kind === "river" };
  paintShape(r, shape, (idx) => {
    r.surface[idx] = s;
    r.street[idx] = -1;
    if (water.elevation !== undefined) r.elevation[idx] = water.elevation;
  });
}

function paintRegionEntry(r: TownRaster, region: TownLayoutSource["regions"][number]): void {
  const s = region.surface ? surfaceIndex(region.surface) : -1;
  paintShape(r, { polygon: region.polygon }, (idx) => {
    if (region.elevation !== undefined) r.elevation[idx] = region.elevation;
    if (s >= 0) r.surface[idx] = s;
  });
}

function paintAreas(r: TownRaster, src: TownLayoutSource): void {
  for (const region of src.regions) {
    if (region.layer === "overlay") continue;
    paintRegionEntry(r, region);
  }
  for (const zone of src.zones) {
    if (!zone.surface) continue;
    const s = surfaceIndex(zone.surface);
    paintShape(r, { polygon: zone.polygon }, (idx) => { r.surface[idx] = s; });
  }
}

function paintOverlayRegions(r: TownRaster, src: TownLayoutSource): void {
  for (const region of src.regions) {
    if (region.layer === "overlay") paintRegionEntry(r, region);
  }
}

function paintStructures(r: TownRaster, src: TownLayoutSource): void {
  const wallSurface = surfaceIndex("town-wall");
  for (const wall of src.walls) paintShape(r, { points: wall.points, width: wall.width }, (idx) => { r.surface[idx] = wallSurface; });
  const buildingSurface = surfaceIndex("building");
  src.buildings.forEach((b, bi) => {
    paintShape(r, { polygon: b.polygon }, (idx) => {
      r.surface[idx] = buildingSurface;
      r.building[idx] = bi;
      r.street[idx] = -1;
    });
  });
}

function isConnectorAt(r: TownRaster, src: TownLayoutSource, idx: number): boolean {
  const si = r.street[idx] ?? -1;
  return si >= 0 && CONNECTOR_KINDS.has(src.streets[si]?.kind ?? "");
}

function hasHigherConnectorNeighbor(r: TownRaster, src: TownLayoutSource, idx: number): boolean {
  const x = idx % r.width;
  const elev = r.elevation[idx] ?? 0;
  const neighbors = [x > 0 ? idx - 1 : -1, x < r.width - 1 ? idx + 1 : -1, idx - r.width, idx + r.width];
  return neighbors.some((n) => n >= 0 && n < r.surface.length && isConnectorAt(r, src, n) && (r.elevation[n] ?? 0) === elev + 1);
}

/** Lower tile of every connector elevation step becomes a stairs tile (bridges a 1-level step). */
function markStairs(r: TownRaster, src: TownLayoutSource): void {
  for (let idx = 0; idx < r.surface.length; idx++) {
    if (isConnectorAt(r, src, idx) && hasHigherConnectorNeighbor(r, src, idx)) r.stairs[idx] = 1;
  }
}

export function rasterizeTownLayout(src: TownLayoutSource): TownRaster {
  const r = createRaster(src);
  paintOutline(r, src.outline);
  paintAreas(r, src);
  src.streets.forEach((st, si) => { if (!CROSSING_KINDS.has(st.kind)) paintStreet(r, st, si); });
  const preWaterElev = new Uint8Array(r.elevation);
  for (const water of src.water) paintWater(r, water);
  src.streets.forEach((st, si) => {
    if (!CROSSING_KINDS.has(st.kind)) return;
    paintStreet(r, st, si);
    // Bridges span across water above water level using the dry pre-water terrace elevation.
    if (st.kind === "bridge") {
      paintShape(r, { points: st.points, width: st.width }, (idx) => {
        r.elevation[idx] = Math.max(r.elevation[idx] ?? 0, preWaterElev[idx] ?? 1);
      });
    }
  });
  paintStructures(r, src);
  paintOverlayRegions(r, src);
  markStairs(r, src);
  return r;
}

export function rasterIndexOf(r: TownRaster, wx: number, wy: number): number {
  const x = Math.floor(wx) - r.minX;
  const y = Math.floor(wy) - r.minY;
  if (x < 0 || y < 0 || x >= r.width || y >= r.height) return -1;
  return y * r.width + x;
}
