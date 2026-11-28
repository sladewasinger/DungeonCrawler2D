/** Pure grid-brush and drafted terrain shape stamping helpers for TownMapDocument. */
import {
  paintTownMapGridTiles, pointInPolygon,
  type LayoutPoint, type TownDistrictRegion, type TownMapDocument, type TownRaster, type TownSurface,
} from "@dc2d/content";
import { buildingBBox } from "./buildingOps.js";
import type { EditorDraftShape, TerrainToolOptions } from "./editorTypes.js";

export type TerrainBrushActionTool = "brush" | "raise" | "lower" | "stairs";

const resolveOptSurface = (s: TownSurface | "keep"): TownSurface | undefined => (s === "keep" ? undefined : s);
const resolveOptElev = (e: number | "keep"): number | undefined => (e === "keep" ? undefined : e);
const resolveBrushStairs = (s: TownSurface | "keep"): boolean | undefined => (s === "stair-stone" ? true : (s === "keep" ? undefined : false));

export function paintTownMapBrush(
  doc: TownMapDocument,
  opts: {
    readonly tool: TerrainBrushActionTool;
    readonly tiles: readonly LayoutPoint[];
    readonly terrain: TerrainToolOptions;
    readonly raster: TownRaster;
  },
): ReturnType<typeof paintTownMapGridTiles> {
  const { tool, terrain, tiles } = opts;
  if (tool === "raise" || tool === "lower") {
    return paintTownMapGridTiles(doc, { tiles, brushSize: terrain.brushSize, elevationDelta: tool === "raise" ? 1 : -1 });
  }
  const elevation = resolveOptElev(terrain.elevation);
  if (tool === "stairs") {
    return paintTownMapGridTiles(doc, { tiles, brushSize: terrain.brushSize, surface: "stair-stone", elevation, stairs: true });
  }
  return paintTownMapGridTiles(doc, {
    tiles, brushSize: terrain.brushSize, surface: resolveOptSurface(terrain.surface),
    elevation, stairs: resolveBrushStairs(terrain.surface),
  });
}

function pushBrushSquare(tiles: LayoutPoint[], stamp: { readonly cx: number; readonly cy: number; readonly halfW: number }): void {
  for (let dy = -stamp.halfW; dy <= stamp.halfW; dy++) {
    for (let dx = -stamp.halfW; dx <= stamp.halfW; dx++) tiles.push([Math.floor(stamp.cx + dx), Math.floor(stamp.cy + dy)]);
  }
}

function sampleSegmentTiles(points: readonly LayoutPoint[], halfW: number): LayoutPoint[] {
  const tiles: LayoutPoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i]!; const [x2, y2] = points[i + 1]!;
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let s = 0; s <= steps; s++) {
      pushBrushSquare(tiles, { cx: x1 + ((x2 - x1) * s) / steps, cy: y1 + ((y2 - y1) * s) / steps, halfW });
    }
  }
  return tiles;
}

function collectPolygonTiles(polygon: readonly LayoutPoint[]): LayoutPoint[] {
  const box = buildingBBox(polygon);
  const tiles: LayoutPoint[] = [];
  for (let y = Math.floor(box.minY); y <= Math.ceil(box.maxY); y++) {
    for (let x = Math.floor(box.minX); x <= Math.ceil(box.maxX); x++) {
      if (pointInPolygon(x + 0.5, y + 0.5, polygon)) tiles.push([x, y]);
    }
  }
  return tiles;
}

function resolveDraftSurface(kind: EditorDraftShape["kind"], surface: TownSurface | "keep"): TownSurface | undefined {
  if (kind === "water") return "canal-water";
  if (kind === "wall") return "town-wall";
  return resolveOptSurface(surface);
}

/** Stamps a drafted terrain shape directly into `TownMapDocument.grid` tiles or `districts`. */
export function stampDraftIntoTownMap(
  doc: TownMapDocument,
  opts: { readonly draft: EditorDraftShape; readonly terrain: TerrainToolOptions },
): TownMapDocument {
  const { draft, terrain } = opts;
  if (draft.kind === "zone") {
    const nextDist: TownDistrictRegion = {
      id: `zone-${doc.districts.length + 1}`, name: "New Zone", district: "lantern-market",
      kind: "plaza", polygon: draft.points, surface: resolveOptSurface(terrain.surface) ?? "garden-lawn",
    };
    return { ...doc, districts: [...doc.districts, nextDist] };
  }
  const halfW = draft.kind === "wall" ? 0 : Math.max(0, Math.floor((terrain.streetWidth - 1) * 0.5));
  const tiles = draft.kind === "region" ? collectPolygonTiles(draft.points) : sampleSegmentTiles(draft.points, halfW);
  return paintTownMapGridTiles(doc, {
    tiles, brushSize: 1, surface: resolveDraftSurface(draft.kind, terrain.surface), elevation: resolveOptElev(terrain.elevation),
  }).doc;
}
