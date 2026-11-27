/** Renders building footprints, 0.22-tile collision envelopes, chamfer edges, north roof overhangs, and door stoops. */
import {
  rasterIndexOf,
  type CardinalFacing, type KitPlacement, type LayoutBuilding,
  type LayoutPoint, type TownLayoutSource, type TownRaster,
} from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { Graphics } from "pixi.js";
import { ELEVATION_LIFT_PX } from "../../render/world/cliffStrips.js";
import { buildingBBox, computeNorthRoofOverhang } from "../model/buildingOps.js";
import type { ManifestDimLookup, OverlayFlags, SelectionRef, ValidationReport } from "../model/editorTypes.js";

const COLLISION_PAD = 0.22;

function buildingLiftPx(b: LayoutBuilding, raster: TownRaster): number {
  const box = buildingBBox(b.polygon);
  const ri = rasterIndexOf(raster, Math.floor((box.minX + box.maxX) * 0.5), Math.floor(box.maxY - 0.5));
  const elev = ri >= 0 && raster.inside[ri] === 1 ? (raster.elevation[ri] ?? 1) : 1;
  return elev * ELEVATION_LIFT_PX;
}

function drawChamferEdges(g: Graphics, poly: readonly LayoutPoint[], liftPx: number): void {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    if (Math.abs(a[0] - b[0]) > 1e-4 && Math.abs(a[1] - b[1]) > 1e-4) {
      g.moveTo(a[0] * TILE_PX, a[1] * TILE_PX - liftPx)
        .lineTo(b[0] * TILE_PX, b[1] * TILE_PX - liftPx)
        .stroke({ color: 0x22d3ee, width: 2.2, alpha: 0.95 });
    }
  }
}

function drawFootprintEdges(opts: {
  readonly g: Graphics;
  readonly poly: readonly LayoutPoint[];
  readonly liftPx: number;
  readonly selected: boolean;
  readonly dirty: boolean;
}): void {
  const { g, poly, liftPx, selected, dirty } = opts;
  const pts: number[] = [];
  for (const [x, y] of poly) pts.push(x * TILE_PX, y * TILE_PX - liftPx);
  const strokeColor = selected ? 0x38bdf8 : (dirty ? 0xf97316 : 0xe2e8f0);
  g.poly(pts).fill({ color: selected ? 0x38bdf8 : 0x0f172a, alpha: selected ? 0.14 : 0.05 });
  g.poly(pts).stroke({ color: strokeColor, width: selected ? 2.2 : 1.3, alpha: 0.9 });
  drawChamferEdges(g, poly, liftPx);
}

function drawCollisionEnvelope(g: Graphics, poly: readonly LayoutPoint[], liftPx: number): void {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const expanded: number[] = [];
  for (const [vx, vy] of poly) {
    const dx = vx - cx;
    const dy = vy - cy;
    const mag = Math.hypot(dx, dy) || 1;
    expanded.push((vx + (dx / mag) * COLLISION_PAD) * TILE_PX, (vy + (dy / mag) * COLLISION_PAD) * TILE_PX - liftPx);
  }
  g.poly(expanded).stroke({ color: 0xfacc15, width: 1, alpha: 0.55 });
}

function drawSelectionHandles(opts: {
  readonly g: Graphics;
  readonly b: LayoutBuilding;
  readonly liftPx: number;
  readonly editVertices: boolean;
  readonly selectedVertexIdx: number | null;
}): void {
  const { g, b, liftPx, editVertices, selectedVertexIdx } = opts;
  const box = buildingBBox(b.polygon);
  const midX = ((box.minX + box.maxX) * 0.5) * TILE_PX;
  const midY = ((box.minY + box.maxY) * 0.5) * TILE_PX - liftPx;
  const edges: readonly [number, number][] = [
    [midX, box.minY * TILE_PX - liftPx], [midX, box.maxY * TILE_PX - liftPx],
    [box.minX * TILE_PX, midY], [box.maxX * TILE_PX, midY],
  ];
  for (const [hx, hy] of edges) {
    g.rect(hx - 4, hy - 4, 8, 8).fill(0x38bdf8).stroke({ color: 0x0b1118, width: 1.5 });
  }
  if (!editVertices) return;
  b.polygon.forEach(([vx, vy], idx) => {
    const active = idx === selectedVertexIdx;
    g.circle(vx * TILE_PX, vy * TILE_PX - liftPx, active ? 5 : 3.5)
      .fill(active ? 0xfbbf24 : 0x22d3ee)
      .stroke({ color: 0x0b1118, width: 1.2 });
  });
}

function highlightOverhangConflicts(opts: {
  readonly g: Graphics;
  readonly selfId: string;
  readonly liftPx: number;
  readonly inRect: (px: number, py: number) => boolean;
  readonly allBuildings: readonly LayoutBuilding[];
  readonly props: readonly KitPlacement[];
}): void {
  const doors = opts.allBuildings
    .filter((other) => other.id !== opts.selfId)
    .flatMap((other) => other.doors)
    .filter((d) => opts.inRect(d.x + 0.5, d.y + 0.5));
  for (const d of doors) {
    opts.g.rect(d.x * TILE_PX, d.y * TILE_PX - opts.liftPx, TILE_PX, TILE_PX)
      .fill({ color: 0xef4444, alpha: 0.35 }).stroke({ color: 0xef4444, width: 2 });
  }
  for (const p of opts.props) {
    if (opts.inRect(p.x, p.y)) {
      opts.g.circle(p.x * TILE_PX, p.y * TILE_PX - p.elevation * ELEVATION_LIFT_PX, 5).stroke({ color: 0xef4444, width: 2 });
    }
  }
}

function drawOverhangRect(opts: {
  readonly g: Graphics;
  readonly b: LayoutBuilding;
  readonly assetId?: string | undefined;
  readonly liftPx: number;
  readonly lookup: ManifestDimLookup;
  readonly props: readonly KitPlacement[];
  readonly allBuildings: readonly LayoutBuilding[];
}): void {
  const { g, b, assetId, liftPx, lookup, props, allBuildings } = opts;
  const box = buildingBBox(b.polygon);
  const ov = computeNorthRoofOverhang(b, lookup, assetId);
  if (ov.overhangTiles <= 0.05) return;
  const x = box.minX * TILE_PX;
  const y = ov.roofTopY * TILE_PX - liftPx;
  const color = ov.estimated ? 0xf97316 : 0xfbbf24;
  g.rect(x, y, box.width * TILE_PX, (box.minY - ov.roofTopY) * TILE_PX)
    .fill({ color, alpha: 0.14 }).stroke({ color, width: 1.3, alpha: 0.8 });
  const inRect = (px: number, py: number) => px >= box.minX && px <= box.maxX && py >= ov.roofTopY && py <= box.minY;
  highlightOverhangConflicts({ g, selfId: b.id, liftPx, inRect, allBuildings, props });
}

const ARROW_VEC: Readonly<Record<CardinalFacing, readonly [number, number]>> = {
  north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0],
};

function drawSingleDoorBadge(opts: {
  readonly g: Graphics;
  readonly building: LayoutBuilding;
  readonly door: LayoutBuilding["doors"][number];
  readonly raster: TownRaster;
  readonly hiddenKeys: ReadonlySet<string>;
}): void {
  const { g, building: b, door: d, raster, hiddenKeys } = opts;
  const ri = rasterIndexOf(raster, d.x, d.y);
  const elev = ri >= 0 && raster.inside[ri] === 1 ? (raster.elevation[ri] ?? 1) : 1;
  const liftPx = elev * ELEVATION_LIFT_PX;
  const isHidden = hiddenKeys.has(`${b.id}@${d.x},${d.y}`);
  const col = isHidden ? 0xef4444 : (b.enterable ? 0x22c55e : 0xf59e0b);
  g.rect(d.x * TILE_PX + 2, d.y * TILE_PX + 2 - liftPx, TILE_PX - 4, TILE_PX - 4)
    .fill({ color: col, alpha: 0.28 }).stroke({ color: col, width: 1.5 });
  const cx = (d.x + 0.5) * TILE_PX;
  const cy = (d.y + 0.5) * TILE_PX - liftPx;
  const [ax, ay] = ARROW_VEC[d.facing];
  g.moveTo(cx, cy).lineTo(cx + ax * 6, cy + ay * 6).stroke({ color: 0xffffff, width: 1.6 });
  if (isHidden) g.circle(cx + 5, cy - 5, 3.5).fill(0xef4444).stroke({ color: 0xffffff, width: 1 });
}

function drawDoorBadges(opts: {
  readonly g: Graphics;
  readonly b: LayoutBuilding;
  readonly raster: TownRaster;
  readonly hiddenKeys: ReadonlySet<string>;
}): void {
  for (const door of opts.b.doors) drawSingleDoorBadge({ ...opts, building: opts.b, door });
}

function drawSingleBuildingOverlay(opts: {
  readonly b: LayoutBuilding;
  readonly selectedId: string | null;
  readonly selectedVertexIdx: number | null;
  readonly hiddenKeys: ReadonlySet<string>;
  readonly state: Parameters<typeof drawBuildingOverlays>[0];
}): void {
  const { b, selectedId, selectedVertexIdx, hiddenKeys, state } = opts;
  const { g, layout, raster, props, flags, editVertices, dirtyIds, lookup } = state;
  const liftPx = buildingLiftPx(b, raster);
  const isSel = b.id === selectedId;
  if (flags.footprints || isSel) {
    drawFootprintEdges({ g, poly: b.polygon, liftPx, selected: isSel, dirty: dirtyIds.has(b.id) });
    drawCollisionEnvelope(g, b.polygon, liftPx);
  }
  if (flags.overhangs) drawOverhangRect({ g, b, assetId: state.assetIds?.get(b.id), liftPx, lookup, props, allBuildings: layout.buildings });
  if (flags.doors) drawDoorBadges({ g, b, raster, hiddenKeys });
  if (isSel) drawSelectionHandles({ g, b, liftPx, editVertices, selectedVertexIdx });
}

export function drawBuildingOverlays(opts: {
  readonly g: Graphics;
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly props: readonly KitPlacement[];
  readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null;
  readonly editVertices: boolean;
  readonly dirtyIds: ReadonlySet<string>;
  readonly validation: ValidationReport;
  readonly lookup: ManifestDimLookup;
  readonly assetIds?: ReadonlyMap<string, string>;
}): void {
  opts.g.clear();
  const hiddenKeys = new Set(
    opts.validation.issues.filter((i) => i.kind === "hidden-door" && i.buildingId)
      .map((i) => `${i.buildingId}@${Math.floor(i.x)},${Math.floor(i.y)}`),
  );
  const sel = opts.selection;
  const selectedId = sel?.kind === "building" || sel?.kind === "buildingVertex" ? sel.id : null;
  const selectedVertexIdx = sel?.kind === "buildingVertex" ? sel.vertexIndex : null;
  for (const b of opts.layout.buildings) {
    drawSingleBuildingOverlay({ b, selectedId, selectedVertexIdx, hiddenKeys, state: opts });
  }
}
