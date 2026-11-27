/** Pure palette-char encode/decode, polygon placement, direct grid painting, and validation for *.dcmap.json. */
import {
  TOWN_SURFACES, WILDERNESS_SURFACE,
  type LayoutDoor, type LayoutPoint, type TownLayoutSource, type TownRaster, type TownSurface,
} from "../city/layout/layoutTypes.js";
import type { BuildingAssetCatalog, BuildingAssetEntry } from "./buildingCatalogTypes.js";
import {
  TOWN_MAP_FORMAT, type PlacedTownBuilding, type TownMapDocument, type TownMapGrid,
} from "./townMapTypes.js";

const WILDERNESS_KEY = "wilderness" as const;
const MAX_PALETTE_CODE = 36;

export const DEFAULT_SURFACE_PALETTE: readonly string[] = [WILDERNESS_KEY, ...TOWN_SURFACES];

function encodeSurfaceChar(surfaceIdx: number, surfaceToChar: ReadonlyMap<string, string>): string {
  if (surfaceIdx === WILDERNESS_SURFACE) return "0";
  const name = TOWN_SURFACES[surfaceIdx];
  return (name && surfaceToChar.get(name)) ?? "0";
}

/** Encodes a rasterized TownRaster into explicit row-major palette/elevation/stair/inside strings. */
export function encodeTownRasterToGrid(raster: TownRaster): TownMapGrid {
  const palette = DEFAULT_SURFACE_PALETTE;
  const toChar = new Map<string, string>(palette.map((name, idx) => [name, idx.toString(MAX_PALETTE_CODE)]));
  const surfaces: string[] = [];
  const elevations: string[] = [];
  const stairs: string[] = [];
  const inside: string[] = [];
  for (let y = 0; y < raster.height; y++) {
    let sRow = ""; let eRow = ""; let stRow = ""; let inRow = "";
    for (let x = 0; x < raster.width; x++) {
      const idx = y * raster.width + x;
      sRow += encodeSurfaceChar(raster.surface[idx] ?? WILDERNESS_SURFACE, toChar);
      eRow += String(Math.max(0, Math.min(9, raster.elevation[idx] ?? 0)));
      stRow += raster.stairs[idx] === 1 ? "1" : "0";
      inRow += raster.inside[idx] === 1 ? "1" : "0";
    }
    surfaces.push(sRow); elevations.push(eRow); stairs.push(stRow); inside.push(inRow);
  }
  return { width: raster.width, height: raster.height, surfacePalette: palette, surfaces, elevations, stairs, inside };
}

/** Computes world footprint vertices from a placed building's `(x, y, flipX)` and asset local polygon. */
export function resolvePlacedBuildingPolygon(
  placed: PlacedTownBuilding,
  asset: BuildingAssetEntry | undefined,
): readonly LayoutPoint[] {
  if (placed.polygonOverride && placed.polygonOverride.length >= 3) return placed.polygonOverride;
  if (!asset || asset.localPolygon.length < 3) {
    return [[placed.x - 2, placed.y - 2], [placed.x + 2, placed.y - 2], [placed.x + 2, placed.y], [placed.x - 2, placed.y]];
  }
  const pts = asset.localPolygon.map(([dx, dy]) => [
    Math.round((placed.x + (placed.flipX ? -dx : dx)) * 100) / 100,
    Math.round((placed.y + dy) * 100) / 100,
  ] as const);
  return placed.flipX ? [...pts].reverse() : pts;
}

/** Resolves world door entries from `placed.doors` or derives them from asset sockets. */
export function resolvePlacedBuildingDoors(
  placed: PlacedTownBuilding,
  asset: BuildingAssetEntry | undefined,
): readonly LayoutDoor[] {
  if (placed.doors.length > 0) return placed.doors;
  if (!asset) return [];
  return asset.doors.map((sock) => ({
    x: Math.floor(placed.x + (placed.flipX ? -sock.dx : sock.dx)),
    y: Math.round(placed.y + sock.dy),
    facing: sock.facing,
    lock: placed.enterable ? "open" : "private-residence",
  }));
}

function pointInPoly(px: number, py: number, poly: readonly LayoutPoint[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!; const b = poly[j]!;
    if (((a[1] > py) !== (b[1] > py)) && (px < ((b[0] - a[0]) * (py - a[1])) / ((b[1] - a[1]) || 1e-12) + a[0])) hit = !hit;
  }
  return hit;
}

function stampBuildingPolygon(opts: {
  readonly r: TownRaster; readonly poly: readonly LayoutPoint[]; readonly buildingIdx: number; readonly bldSurface: number;
}): void {
  const { r, poly, buildingIdx, bldSurface } = opts;
  if (poly.length < 3) return;
  const xs = poly.map((p) => p[0]); const ys = poly.map((p) => p[1]);
  const x0 = Math.max(r.minX, Math.floor(Math.min(...xs)) - 1);
  const x1 = Math.min(r.minX + r.width - 1, Math.ceil(Math.max(...xs)) + 1);
  const y0 = Math.max(r.minY, Math.floor(Math.min(...ys)) - 1);
  const y1 = Math.min(r.minY + r.height - 1, Math.ceil(Math.max(...ys)) + 1);
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (!pointInPoly(wx + 0.5, wy + 0.5, poly)) continue;
      const idx = (wy - r.minY) * r.width + (wx - r.minX);
      r.building[idx] = buildingIdx;
      r.surface[idx] = bldSurface;
    }
  }
}

function buildPaletteLookup(palette: readonly string[]): readonly number[] {
  return palette.map((name) => {
    if (name === WILDERNESS_KEY) return WILDERNESS_SURFACE;
    const idx = TOWN_SURFACES.indexOf(name as TownSurface);
    return idx >= 0 ? idx : WILDERNESS_SURFACE;
  });
}

function decodePaletteChar(ch: string | undefined, palMap: readonly number[]): number {
  const code = Number.parseInt(ch ?? "0", MAX_PALETTE_CODE);
  return Number.isNaN(code) ? WILDERNESS_SURFACE : (palMap[code] ?? WILDERNESS_SURFACE);
}

function decodeElevChar(ch: string | undefined): number {
  const n = Number.parseInt(ch ?? "0", 10);
  return Number.isNaN(n) ? 0 : Math.max(0, Math.min(9, n));
}

function decodeGridRow(opts: {
  readonly y: number;
  readonly width: number;
  readonly grid: TownMapDocument["grid"];
  readonly palMap: readonly number[];
  readonly surface: Uint8Array;
  readonly elevation: Uint8Array;
  readonly stairs: Uint8Array;
  readonly inside: Uint8Array;
}): void {
  const sRow = opts.grid.surfaces[opts.y] ?? "";
  const eRow = opts.grid.elevations[opts.y] ?? "";
  const stRow = opts.grid.stairs[opts.y] ?? "";
  const inRow = opts.grid.inside[opts.y] ?? "";
  const rowBase = opts.y * opts.width;
  for (let x = 0; x < opts.width; x++) {
    const idx = rowBase + x;
    opts.surface[idx] = decodePaletteChar(sRow[x], opts.palMap);
    opts.elevation[idx] = decodeElevChar(eRow[x]);
    opts.stairs[idx] = stRow[x] === "1" ? 1 : 0;
    opts.inside[idx] = inRow[x] === "1" ? 1 : 0;
  }
}

/** Decodes an authored TownMapDocument + catalog directly into a TownRaster with zero vector generation. */
export function decodeTownMapToRaster(doc: TownMapDocument, catalog: BuildingAssetCatalog): TownRaster {
  const { width, height, surfacePalette } = doc.grid;
  const size = width * height;
  const surface = new Uint8Array(size).fill(WILDERNESS_SURFACE);
  const elevation = new Uint8Array(size);
  const stairs = new Uint8Array(size);
  const inside = new Uint8Array(size);
  const palMap = buildPaletteLookup(surfacePalette);
  for (let y = 0; y < height; y++) decodeGridRow({ y, width, grid: doc.grid, palMap, surface, elevation, stairs, inside });
  const bldSurface = TOWN_SURFACES.indexOf("building");
  const r: TownRaster = {
    minX: doc.bounds.minX, minY: doc.bounds.minY, width, height,
    surface, elevation, stairs, building: new Int16Array(size).fill(-1), street: new Int16Array(size).fill(-1), inside,
  };
  doc.buildings.forEach((b, bi) => {
    stampBuildingPolygon({ r, poly: resolvePlacedBuildingPolygon(b, catalog.assets[b.assetId]), buildingIdx: bi, bldSurface });
  });
  return r;
}

function replaceCharAt(row: string, col: number, ch: string): string {
  return row.slice(0, col) + ch + row.slice(col + 1);
}

interface MutableGridBuffers {
  readonly surfaces: string[];
  readonly elevations: string[];
  readonly stairs: string[];
  readonly inside: string[];
  readonly width: number;
  readonly height: number;
  readonly surfChar: string | null;
  readonly markInside: boolean;
  readonly elevChar: string | null;
  readonly stairChar: string | null;
}

function buildPaintBuffers(
  grid: TownMapDocument["grid"],
  opts: { readonly surface?: TownSurface | "wilderness" | undefined; readonly elevation?: number | undefined; readonly stairs?: boolean | undefined },
): MutableGridBuffers {
  const surfIdx = opts.surface ? grid.surfacePalette.indexOf(opts.surface) : -1;
  return {
    surfaces: [...grid.surfaces], elevations: [...grid.elevations], stairs: [...grid.stairs], inside: [...grid.inside],
    width: grid.width, height: grid.height,
    surfChar: surfIdx >= 0 ? surfIdx.toString(MAX_PALETTE_CODE) : null,
    markInside: opts.surface !== undefined && opts.surface !== WILDERNESS_KEY,
    elevChar: opts.elevation === undefined ? null : String(Math.max(0, Math.min(9, opts.elevation))),
    stairChar: opts.stairs === undefined ? null : (opts.stairs ? "1" : "0"),
  };
}

function paintCellSurface(buf: MutableGridBuffers, gx: number, gy: number): void {
  if (!buf.surfChar) return;
  buf.surfaces[gy] = replaceCharAt(buf.surfaces[gy]!, gx, buf.surfChar);
  if (buf.markInside) buf.inside[gy] = replaceCharAt(buf.inside[gy]!, gx, "1");
}

function applyPaintCell(buf: MutableGridBuffers, gx: number, gy: number): boolean {
  if (gx < 0 || gy < 0 || gx >= buf.width || gy >= buf.height) return false;
  paintCellSurface(buf, gx, gy);
  if (buf.elevChar) buf.elevations[gy] = replaceCharAt(buf.elevations[gy]!, gx, buf.elevChar);
  if (buf.stairChar) buf.stairs[gy] = replaceCharAt(buf.stairs[gy]!, gx, buf.stairChar);
  return true;
}

interface MutableDirtyBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function stampSingleBrushTile(opts: {
  readonly buf: MutableGridBuffers;
  readonly bounds: TownMapDocument["bounds"];
  readonly half: number;
  readonly tile: LayoutPoint;
  readonly dirty: MutableDirtyBox;
}): void {
  const cx = Math.floor(opts.tile[0]);
  const cy = Math.floor(opts.tile[1]);
  for (let dy = -opts.half; dy <= opts.half; dy++) {
    for (let dx = -opts.half; dx <= opts.half; dx++) {
      const wx = cx + dx;
      const wy = cy + dy;
      if (!applyPaintCell(opts.buf, wx - opts.bounds.minX, wy - opts.bounds.minY)) continue;
      opts.dirty.minX = Math.min(opts.dirty.minX, wx); opts.dirty.maxX = Math.max(opts.dirty.maxX, wx + 1);
      opts.dirty.minY = Math.min(opts.dirty.minY, wy); opts.dirty.maxY = Math.max(opts.dirty.maxY, wy + 1);
    }
  }
}

/** Paints direct tile surface/elevation/stairs cells onto `TownMapDocument.grid`. */
export function paintTownMapGridTiles(
  doc: TownMapDocument,
  opts: {
    readonly tiles: readonly LayoutPoint[];
    readonly brushSize: 1 | 3 | 5;
    readonly surface?: TownSurface | "wilderness" | undefined;
    readonly elevation?: number | undefined;
    readonly stairs?: boolean | undefined;
  },
): { readonly doc: TownMapDocument; readonly dirtyBox: MutableDirtyBox } {
  const half = Math.floor(opts.brushSize / 2);
  const buf = buildPaintBuffers(doc.grid, opts);
  const dirty: MutableDirtyBox = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const tile of opts.tiles) stampSingleBrushTile({ buf, bounds: doc.bounds, half, tile, dirty });
  const nextGrid = { ...doc.grid, surfaces: buf.surfaces, elevations: buf.elevations, stairs: buf.stairs, inside: buf.inside };
  return { doc: { ...doc, grid: nextGrid }, dirtyBox: dirty };
}

function hasValidGridArrays(grid: unknown): boolean {
  if (!grid || typeof grid !== "object") return false;
  const g = grid as Record<string, unknown>;
  return Array.isArray(g.surfaces) && Array.isArray(g.elevations) && Array.isArray(g.stairs) && Array.isArray(g.inside);
}

function hasValidMapHeader(v: Record<string, unknown>): boolean {
  return v.format === TOWN_MAP_FORMAT && v.version === 1
    && typeof v.id === "string" && typeof v.name === "string" && Boolean(v.bounds && v.anchors);
}

function hasValidMapCollections(v: Record<string, unknown>): boolean {
  return Array.isArray(v.buildings) && Array.isArray(v.props) && Array.isArray(v.decals);
}

/** Runtime schema validator for `.dcmap.json` files loaded via dev server or disk import. */
export function isValidTownMapDocument(value: unknown): value is TownMapDocument {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return hasValidMapHeader(v) && hasValidGridArrays(v.grid) && hasValidMapCollections(v);
}
export type { TownLayoutSource };
