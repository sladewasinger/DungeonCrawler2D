/** Renders terrain tile grid, surface borders, street/water/wall polylines, coarse elevation badges & hover FX. */
import {
  rasterIndexOf, type LayoutPoint, type TownLayoutSource, type TownRaster,
} from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { Container, Graphics, Text } from "pixi.js";
import { ELEVATION_LIFT_PX } from "../../render/world/cliffStrips.js";
import { rasterElevationAt, unliftWorldY } from "../townEditorSelection.js";
import type {
  AssetDropPreview, EditorDraftShape, EditorToolId, HoverHitTarget, OverlayFlags, SelectionRef, TerrainToolOptions,
} from "../model/editorTypes.js";

function drawLiftedTileGridCell(opts: {
  readonly g: Graphics; readonly raster: TownRaster; readonly x: number; readonly y: number;
}): void {
  const lift = rasterElevationAt(opts.raster, opts.x, opts.y) * ELEVATION_LIFT_PX;
  const px = opts.x * TILE_PX;
  const py = opts.y * TILE_PX - lift;
  opts.g.moveTo(px, py).lineTo(px + TILE_PX, py);
  opts.g.moveTo(px, py).lineTo(px, py + TILE_PX);
}

export function drawTileGridOverlay(g: Graphics, layout: TownLayoutSource, raster: TownRaster): void {
  g.clear();
  const { minX, minY, maxX, maxY } = layout.bounds;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) drawLiftedTileGridCell({ g, raster, x, y });
  }
  g.stroke({ color: 0x94a3b8, width: 1, alpha: 1 });
}

function drawTileSurfaceEdge(opts: { readonly g: Graphics; readonly r: TownRaster; readonly x: number; readonly y: number }): void {
  const idx = rasterIndexOf(opts.r, opts.x, opts.y);
  if (opts.r.inside[idx] !== 1) return;
  const sf = opts.r.surface[idx];
  const lift = (opts.r.elevation[idx] ?? 0) * ELEVATION_LIFT_PX;
  const right = rasterIndexOf(opts.r, opts.x + 1, opts.y);
  const down = rasterIndexOf(opts.r, opts.x, opts.y + 1);
  if (right >= 0 && opts.r.surface[right] !== sf) {
    opts.g.moveTo((opts.x + 1) * TILE_PX, opts.y * TILE_PX - lift).lineTo((opts.x + 1) * TILE_PX, (opts.y + 1) * TILE_PX - lift);
  }
  if (down >= 0 && opts.r.surface[down] !== sf) {
    opts.g.moveTo(opts.x * TILE_PX, (opts.y + 1) * TILE_PX - lift).lineTo((opts.x + 1) * TILE_PX, (opts.y + 1) * TILE_PX - lift);
  }
}

function drawSurfaceBorders(g: Graphics, r: TownRaster): void {
  for (let y = r.minY; y < r.minY + r.height - 1; y++) {
    for (let x = r.minX; x < r.minX + r.width - 1; x++) drawTileSurfaceEdge({ g, r, x, y });
  }
  g.stroke({ color: 0x64748b, width: 1, alpha: 0.35 });
}

function drawPolylineVertices(g: Graphics, pts: readonly LayoutPoint[]): void {
  for (const [vx, vy] of pts) {
    g.circle(vx * TILE_PX, vy * TILE_PX, 4).fill(0x38bdf8).stroke({ color: 0x0b1118, width: 1.2 });
  }
}

function drawPolylineShape(opts: {
  readonly g: Graphics;
  readonly pts: readonly LayoutPoint[];
  readonly color: number;
  readonly width: number;
  readonly selected: boolean;
  readonly closed?: boolean;
}): void {
  if (opts.pts.length < 2) return;
  const first = opts.pts[0]!;
  opts.g.moveTo(first[0] * TILE_PX, first[1] * TILE_PX);
  for (let i = 1; i < opts.pts.length; i++) opts.g.lineTo(opts.pts[i]![0] * TILE_PX, opts.pts[i]![1] * TILE_PX);
  if (opts.closed) opts.g.lineTo(first[0] * TILE_PX, first[1] * TILE_PX);
  const strokeOpts = opts.selected ? { color: 0x38bdf8, width: opts.width + 1.5, alpha: 0.95 } : { color: opts.color, width: opts.width, alpha: 0.72 };
  opts.g.stroke(strokeOpts);
  if (opts.selected) drawPolylineVertices(opts.g, opts.pts);
}

function drawSelectedZoneOrRegion(g: Graphics, layout: TownLayoutSource, selection: SelectionRef | null): void {
  if (selection?.kind === "region") {
    const reg = layout.regions.find((r) => r.id === selection.id);
    if (reg) drawPolylineShape({ g, pts: reg.polygon, color: 0xa78bfa, width: 2, selected: true, closed: true });
  }
  if (selection?.kind === "zone") {
    const zone = layout.zones.find((z) => z.id === selection.id);
    if (zone) drawPolylineShape({ g, pts: zone.polygon, color: 0x34d399, width: 2, selected: true, closed: true });
  }
}

function maybeAddElevLabel(layer: Container, r: TownRaster, coords: readonly [number, number]): void {
  const [x, y] = coords;
  const idx = rasterIndexOf(r, x, y);
  if (idx < 0 || r.inside[idx] !== 1) return;
  const elev = r.elevation[idx] ?? 0;
  const txt = new Text({
    text: String(elev),
    style: { fontFamily: "monospace", fontSize: 9, fill: elev > 0 ? 0xfef08a : 0x94a3b8, stroke: { color: 0x090f17, width: 2 } },
  });
  txt.position.set((x + 0.15) * TILE_PX, (y + 0.15) * TILE_PX - elev * ELEVATION_LIFT_PX);
  layer.addChild(txt);
}

function syncElevationLabels(opts: { readonly labelLayer: Container; readonly r: TownRaster; readonly show: boolean }): void {
  opts.labelLayer.removeChildren().forEach((c) => c.destroy());
  if (!opts.show) return;
  for (let y = opts.r.minY; y < opts.r.minY + opts.r.height; y += 4) {
    for (let x = opts.r.minX; x < opts.r.minX + opts.r.width; x += 4) maybeAddElevLabel(opts.labelLayer, opts.r, [x, y]);
  }
}

function isKindSelected(selection: SelectionRef | null, kind: SelectionRef["kind"], id: string): boolean {
  return selection !== null && selection.kind === kind && "id" in selection && selection.id === id;
}

export function drawTerrainOverlays(opts: {
  readonly g: Graphics;
  readonly labelLayer: Container;
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null;
}): void {
  const { g, layout, raster, flags, selection } = opts;
  g.clear();
  if (flags.terrainGrid) {
    drawSurfaceBorders(g, raster);
    for (const s of layout.streets) drawPolylineShape({ g, pts: s.points, color: 0xfbbf24, width: 1.4, selected: isKindSelected(selection, "street", s.id) });
    for (const w of layout.water) drawPolylineShape({ g, pts: w.polygon ?? w.points ?? [], color: 0x06b6d4, width: 1.6, selected: isKindSelected(selection, "water", w.id), closed: Boolean(w.polygon) });
    for (const wall of layout.walls) drawPolylineShape({ g, pts: wall.points, color: 0xf87171, width: 1.8, selected: isKindSelected(selection, "wall", wall.id) });
  }
  drawSelectedZoneOrRegion(g, layout, selection);
  syncElevationLabels({ labelLayer: opts.labelLayer, r: raster, show: flags.terrainGrid });
}

const BRUSH_TOOL_COLORS: Readonly<Partial<Record<EditorToolId, number>>> = {
  brush: 0x38bdf8,
  eyedropper: 0x22d3ee,
  raise: 0x34d399,
  lower: 0xfb923c,
  stairs: 0xfacc15,
};

function drawBrushPreview(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly hoverTile: LayoutPoint;
  readonly brushSize: 1 | 3 | 5;
  readonly color: number;
}): void {
  const worldY = unliftWorldY(opts.raster, { x: opts.hoverTile[0], visualY: opts.hoverTile[1] });
  const tx = Math.floor(opts.hoverTile[0]);
  const ty = Math.floor(worldY);
  const half = Math.floor(opts.brushSize / 2);
  const strokeW = opts.brushSize === 1 ? 2 : 1.4;
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const cx = tx + dx;
      const cy = ty + dy;
      const liftPx = rasterElevationAt(opts.raster, cx, cy) * ELEVATION_LIFT_PX;
      opts.g.rect(cx * TILE_PX, cy * TILE_PX - liftPx, TILE_PX, TILE_PX)
        .fill({ color: opts.color, alpha: 0.2 }).stroke({ color: opts.color, width: strokeW });
    }
  }
}

function drawAssetDropMarker(g: Graphics, preview: AssetDropPreview): void {
  const px = preview.x * TILE_PX;
  const py = preview.y * TILE_PX - preview.elev * ELEVATION_LIFT_PX;
  if (preview.kind === "building") {
    g.rect(px - 24, py - 24, 48, 32).fill({ color: 0x34d399, alpha: 0.22 }).stroke({ color: 0x34d399, width: 2 });
    return;
  }
  g.circle(px, py, 9).fill({ color: 0x34d399, alpha: 0.25 }).stroke({ color: 0x34d399, width: 2 });
  g.moveTo(px - 6, py).lineTo(px + 6, py).moveTo(px, py - 6).lineTo(px, py + 6).stroke({ color: 0xffffff, width: 1.5 });
}

export function drawHoverOverlay(opts: {
  readonly g: Graphics;
  readonly raster: TownRaster;
  readonly tool: EditorToolId;
  readonly hoverTile: LayoutPoint | null;
  readonly terrainOpts: TerrainToolOptions;
  readonly draft: EditorDraftShape | null;
  readonly hoverTarget: HoverHitTarget | null;
  readonly assetDropPreview?: AssetDropPreview | null | undefined;
}): void {
  opts.g.clear();
  const color = BRUSH_TOOL_COLORS[opts.tool];
  if (opts.hoverTile && color !== undefined) {
    const size = opts.tool === "eyedropper" ? 1 : opts.terrainOpts.brushSize;
    drawBrushPreview({ g: opts.g, raster: opts.raster, hoverTile: opts.hoverTile, brushSize: size, color });
  }
  if (opts.assetDropPreview) drawAssetDropMarker(opts.g, opts.assetDropPreview);
  if (opts.hoverTarget) {
    opts.g.circle(opts.hoverTarget.x * TILE_PX, opts.hoverTarget.y * TILE_PX, 7).stroke({ color: 0x22d3ee, width: 2, alpha: 0.95 });
  }
  if (opts.draft && opts.draft.points.length > 0) drawPolylineShape({ g: opts.g, pts: opts.draft.points, color: 0x34d399, width: 2, selected: true });
}
