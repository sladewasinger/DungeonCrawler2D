/** Selection handle hit-testing (building edges/vertices & shape polylines) for Town Editor. */
import { rasterIndexOf, type LayoutBuilding, type LayoutPoint, type TownLayoutSource, type TownRaster } from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { ELEVATION_LIFT_PX } from "../render/world/cliffStrips.js";
import { buildingBBox, type BoxEdge } from "./model/buildingOps.js";
import type { SelectionRef } from "./model/editorTypes.js";
import type { ShapeKind } from "./model/geometryOps.js";

export type HitHandleResult =
  | { readonly kind: "buildingEdge"; readonly id: string; readonly edge: BoxEdge }
  | { readonly kind: "buildingVertex"; readonly id: string; readonly index: number }
  | { readonly kind: "buildingMidpoint"; readonly id: string; readonly edgeIndex: number }
  | { readonly kind: "shapeVertex"; readonly shapeKind: ShapeKind; readonly id: string; readonly index: number }
  | { readonly kind: "shapeMidpoint"; readonly shapeKind: ShapeKind; readonly id: string; readonly edgeIndex: number };

const SHAPE_KINDS = new Set<string>(["street", "water", "wall", "region", "zone"]);

function hitPolyHandles(opts: {
  readonly poly: readonly LayoutPoint[]; readonly lift: number;
  readonly wx: number; readonly wy: number; readonly tol: number; readonly closed: boolean;
}): { readonly kind: "vertex" | "mid"; readonly idx: number } | null {
  for (let i = 0; i < opts.poly.length; i++) {
    const p = opts.poly[i]!;
    if (Math.hypot(opts.wx - p[0], opts.wy - (p[1] - opts.lift)) <= opts.tol) return { kind: "vertex", idx: i };
  }
  const edgeCount = opts.closed ? opts.poly.length : opts.poly.length - 1;
  for (let i = 0; i < edgeCount; i++) {
    const a = opts.poly[i]!; const c = opts.poly[(i + 1) % opts.poly.length]!;
    if (Math.hypot(opts.wx - (a[0] + c[0]) * 0.5, opts.wy - ((a[1] + c[1]) * 0.5 - opts.lift)) <= opts.tol) return { kind: "mid", idx: i };
  }
  return null;
}

function hitBuildingHandles(opts: {
  readonly b: LayoutBuilding; readonly lift: number; readonly wx: number; readonly wy: number; readonly tol: number; readonly editVertices: boolean;
}): HitHandleResult | null {
  if (opts.editVertices) {
    const vh = hitPolyHandles({ poly: opts.b.polygon, lift: opts.lift, wx: opts.wx, wy: opts.wy, tol: opts.tol, closed: true });
    if (vh?.kind === "vertex") return { kind: "buildingVertex", id: opts.b.id, index: vh.idx };
    if (vh?.kind === "mid") return { kind: "buildingMidpoint", id: opts.b.id, edgeIndex: vh.idx };
  }
  const box = buildingBBox(opts.b.polygon);
  const mx = (box.minX + box.maxX) * 0.5;
  const my = (box.minY + box.maxY) * 0.5 - opts.lift;
  const edges: readonly { readonly edge: BoxEdge; readonly x: number; readonly y: number }[] = [
    { edge: "north", x: mx, y: box.minY - opts.lift }, { edge: "south", x: mx, y: box.maxY - opts.lift },
    { edge: "west", x: box.minX, y: my }, { edge: "east", x: box.maxX, y: my },
  ];
  const hit = edges.find((e) => Math.hypot(opts.wx - e.x, opts.wy - e.y) <= opts.tol);
  return hit ? { kind: "buildingEdge", id: opts.b.id, edge: hit.edge } : null;
}

function shapePointsOf(layout: TownLayoutSource, kind: ShapeKind, id: string): readonly LayoutPoint[] | null {
  const byKind: Record<ShapeKind, () => readonly LayoutPoint[] | null> = {
    street: () => layout.streets.find((s) => s.id === id)?.points ?? null,
    wall: () => layout.walls.find((w) => w.id === id)?.points ?? null,
    water: () => { const w = layout.water.find((item) => item.id === id); return w?.polygon ?? w?.points ?? null; },
    region: () => layout.regions.find((r) => r.id === id)?.polygon ?? null,
    zone: () => layout.zones.find((z) => z.id === id)?.polygon ?? null,
  };
  return byKind[kind]();
}

function hitTestShapeHandle(layout: TownLayoutSource, sel: SelectionRef, pos: { readonly wx: number; readonly wy: number; readonly tol: number }): HitHandleResult | null {
  if (!SHAPE_KINDS.has(sel.kind)) return null;
  const s = sel as Extract<SelectionRef, { readonly kind: ShapeKind }>;
  const pts = shapePointsOf(layout, s.kind, s.id);
  if (!pts) return null;
  const sh = hitPolyHandles({ poly: pts, lift: 0, ...pos, closed: s.kind === "region" || s.kind === "zone" });
  if (!sh) return null;
  return sh.kind === "vertex"
    ? { kind: "shapeVertex", shapeKind: s.kind, id: s.id, index: sh.idx }
    : { kind: "shapeMidpoint", shapeKind: s.kind, id: s.id, edgeIndex: sh.idx };
}

export function hitTestActiveHandle(opts: {
  readonly layout: TownLayoutSource; readonly raster: TownRaster; readonly selection: SelectionRef | null;
  readonly wx: number; readonly wy: number; readonly zoom: number; readonly editVertices: boolean;
}): HitHandleResult | null {
  const sel = opts.selection;
  if (!sel) return null;
  const tol = Math.max(0.55, 16 / (Math.max(0.25, opts.zoom) * TILE_PX));
  if (sel.kind === "building" || sel.kind === "buildingVertex") {
    const b = opts.layout.buildings.find((item) => item.id === sel.id);
    if (!b) return null;
    const box = buildingBBox(b.polygon);
    const ri = rasterIndexOf(opts.raster, Math.floor((box.minX + box.maxX) * 0.5), Math.floor(box.maxY - 0.5));
    const lift = (ri >= 0 && opts.raster.inside[ri] === 1 ? (opts.raster.elevation[ri] ?? 1) : 1) * (ELEVATION_LIFT_PX / TILE_PX);
    return hitBuildingHandles({ b, lift, wx: opts.wx, wy: opts.wy, tol, editVertices: opts.editVertices });
  }
  return hitTestShapeHandle(opts.layout, sel, { wx: opts.wx, wy: opts.wy, tol });
}
