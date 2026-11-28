/** Elevation-aware hit-testing across handles, props, world points, buildings, polylines, and zones. */
import {
  CITY_NPC_ROSTER, CITY_SECRETS, STATIC_TOWN_READABLES, applyNpcWaypointOverrides,
  applyZonePointOverrides, distToPolyline, pointInPolygon, rasterIndexOf,
  type LayoutBuilding, type LayoutPoint, type TownLayoutSource, type TownPointOverridesFile, type TownRaster,
} from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { ELEVATION_LIFT_PX } from "../render/world/cliffStrips.js";
import { buildingBBox, computeNorthRoofOverhang, type BoxEdge } from "./model/buildingOps.js";
import { allCuratedPlacements } from "./model/dressingOps.js";
import type { EditorSnapshot, EditorToolId, HoverHitTarget, ManifestDimLookup, OverlayFlags, SelectionRef } from "./model/editorTypes.js";
import type { ShapeKind } from "./model/geometryOps.js";

export const ELEV_LIFT_TILES = ELEVATION_LIFT_PX / TILE_PX;

export type HitHandleResult =
  | { readonly kind: "buildingEdge"; readonly id: string; readonly edge: BoxEdge }
  | { readonly kind: "buildingVertex"; readonly id: string; readonly index: number }
  | { readonly kind: "buildingMidpoint"; readonly id: string; readonly edgeIndex: number }
  | { readonly kind: "shapeVertex"; readonly shapeKind: ShapeKind; readonly id: string; readonly index: number }
  | { readonly kind: "shapeMidpoint"; readonly shapeKind: ShapeKind; readonly id: string; readonly edgeIndex: number };

export function visualLiftAt(raster: TownRaster, pt: { readonly x: number; readonly y: number }): number {
  const ri = rasterIndexOf(raster, Math.floor(pt.x), Math.floor(pt.y));
  const elev = ri >= 0 && raster.inside[ri] === 1 ? (raster.elevation[ri] ?? 1) : 1;
  return elev * ELEV_LIFT_TILES;
}

export function buildingLiftAt(b: LayoutBuilding, raster: TownRaster): number {
  const box = buildingBBox(b.polygon);
  return visualLiftAt(raster, { x: (box.minX + box.maxX) * 0.5, y: box.maxY - 0.5 });
}

export function unliftWorldY(raster: TownRaster, pt: { readonly x: number; readonly visualY: number }): number {
  for (let elev = 3; elev >= 1; elev--) {
    const cy = pt.visualY + elev * ELEV_LIFT_TILES;
    const ri = rasterIndexOf(raster, Math.floor(pt.x), Math.floor(cy));
    if (ri >= 0 && raster.inside[ri] === 1 && (raster.elevation[ri] ?? 0) >= elev) return cy;
  }
  return pt.visualY;
}

function hitDist(zoom: number): number {
  return Math.max(0.55, 16 / (Math.max(0.25, zoom) * TILE_PX));
}

function hitPolyHandles(opts: {
  readonly poly: readonly LayoutPoint[];
  readonly lift: number;
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
  readonly closed: boolean;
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
  readonly b: LayoutBuilding;
  readonly lift: number;
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
  readonly editVertices: boolean;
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

function isShapeSelection(sel: SelectionRef): sel is Extract<SelectionRef, { readonly kind: ShapeKind }> {
  return sel.kind === "street" || sel.kind === "water" || sel.kind === "wall" || sel.kind === "region" || sel.kind === "zone";
}

function hitTestShapeHandle(layout: TownLayoutSource, sel: SelectionRef, pos: { readonly wx: number; readonly wy: number; readonly tol: number }): HitHandleResult | null {
  if (!isShapeSelection(sel)) return null;
  const pts = shapePointsOf(layout, sel.kind, sel.id);
  if (!pts) return null;
  const sh = hitPolyHandles({ poly: pts, lift: 0, ...pos, closed: sel.kind === "region" || sel.kind === "zone" });
  if (!sh) return null;
  return sh.kind === "vertex"
    ? { kind: "shapeVertex", shapeKind: sel.kind, id: sel.id, index: sh.idx }
    : { kind: "shapeMidpoint", shapeKind: sel.kind, id: sel.id, edgeIndex: sh.idx };
}

export function hitTestActiveHandle(opts: {
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly selection: SelectionRef | null;
  readonly wx: number;
  readonly wy: number;
  readonly zoom: number;
  readonly editVertices: boolean;
}): HitHandleResult | null {
  const sel = opts.selection;
  if (!sel) return null;
  const tol = hitDist(opts.zoom);
  if (sel.kind === "building" || sel.kind === "buildingVertex") {
    const b = opts.layout.buildings.find((item) => item.id === sel.id);
    return b ? hitBuildingHandles({ b, lift: buildingLiftAt(b, opts.raster), wx: opts.wx, wy: opts.wy, tol, editVertices: opts.editVertices }) : null;
  }
  return hitTestShapeHandle(opts.layout, sel, { wx: opts.wx, wy: opts.wy, tol });
}

function pickClosest<T>(items: readonly T[], tol: number, distFn: (item: T) => number): T | null {
  let best: T | null = null;
  let bestD = tol;
  for (const item of items) {
    const d = distFn(item);
    if (d <= bestD) { bestD = d; best = item; }
  }
  return best;
}

function hitTestNpcRoutes(opts: { readonly raster: TownRaster; readonly overrides: TownPointOverridesFile["npcWaypoints"]; readonly wx: number; readonly wy: number; readonly tol: number }): SelectionRef | null {
  let best: { readonly ref: SelectionRef; readonly dist: number } | null = null;
  for (const npc of applyNpcWaypointOverrides(CITY_NPC_ROSTER, opts.overrides)) {
    for (const r of [{ route: "day" as const, list: npc.dayRoute }, { route: "night" as const, list: npc.nightRoute }]) {
      r.list.forEach((wp, idx) => {
        if (wp.zoneId !== "overworld") return;
        const d = Math.hypot(opts.wx - wp.x, opts.wy - (wp.y - visualLiftAt(opts.raster, wp)));
        if (d <= opts.tol && (!best || d < best.dist)) best = { ref: { kind: "npcWaypoint", npcId: npc.id, route: r.route, index: idx }, dist: d };
      });
    }
  }
  return best ? (best as { readonly ref: SelectionRef }).ref : null;
}

function hitTestPoints(opts: { readonly layout: TownLayoutSource; readonly raster: TownRaster; readonly overrides: TownPointOverridesFile; readonly wx: number; readonly wy: number; readonly tol: number }): SelectionRef | null {
  const { layout, raster, overrides, wx, wy, tol } = opts;
  const anchorHit = pickClosest(Object.entries(layout.anchors), tol, ([, [ax, ay]]) => Math.hypot(wx - ax, wy - (ay - visualLiftAt(raster, { x: ax, y: ay }))));
  if (anchorHit) return { kind: "anchor", key: anchorHit[0] };
  const rd = pickClosest(applyZonePointOverrides(STATIC_TOWN_READABLES, overrides.readables).filter((item) => item.zoneId === "overworld"), tol, (item) => Math.hypot(wx - item.x, wy - (item.y - visualLiftAt(raster, item))));
  if (rd) return { kind: "readable", id: rd.id };
  const sec = pickClosest(applyZonePointOverrides(CITY_SECRETS, overrides.secrets).filter((item) => item.zoneId === "overworld"), tol, (item) => Math.hypot(wx - item.x, wy - (item.y - visualLiftAt(raster, item))));
  if (sec) return { kind: "secret", id: sec.id };
  return hitTestNpcRoutes({ raster, overrides: overrides.npcWaypoints, wx, wy, tol });
}

function hitTestBuildings(opts: { readonly snapshot: EditorSnapshot; readonly raster: TownRaster; readonly lookup: ManifestDimLookup; readonly wx: number; readonly wy: number }): SelectionRef | null {
  const { snapshot, raster, lookup, wx, wy } = opts;
  const placedMap = new Map(snapshot.townMap.buildings.map((b) => [b.id, b.assetId]));
  for (let i = snapshot.layout.buildings.length - 1; i >= 0; i--) {
    const b = snapshot.layout.buildings[i]!;
    const lift = buildingLiftAt(b, raster);
    const unliftY = wy + lift;
    if (pointInPolygon(wx, unliftY, b.polygon)) return { kind: "building", id: b.id };
    const box = buildingBBox(b.polygon);
    const ov = computeNorthRoofOverhang(b, lookup, placedMap.get(b.id));
    if (wx >= box.minX && wx <= box.maxX && unliftY >= ov.roofTopY && unliftY <= box.maxY) return { kind: "building", id: b.id };
  }
  return null;
}

function hitTestProps(snapshot: EditorSnapshot, coords: { readonly wx: number; readonly wy: number; readonly tol: number }): SelectionRef | null {
  const props = allCuratedPlacements(snapshot.dressing);
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i]!;
    if (Math.hypot(coords.wx - p.x, coords.wy - (p.y - p.elevation * ELEV_LIFT_TILES)) <= Math.max(0.6, coords.tol)) return { kind: "prop", id: p.id };
  }
  return null;
}

function hitTestPolylines(opts: { readonly layout: TownLayoutSource; readonly wx: number; readonly wy: number; readonly tol: number }): SelectionRef | null {
  const { layout, wx, wy, tol } = opts;
  const s = layout.streets.find((item) => distToPolyline(wx, wy, item.points) <= Math.max(tol, item.width * 0.5));
  if (s) return { kind: "street", id: s.id };
  const wall = layout.walls.find((item) => distToPolyline(wx, wy, item.points) <= Math.max(tol, item.width * 0.5));
  if (wall) return { kind: "wall", id: wall.id };
  const water = layout.water.find((w) => (w.polygon && pointInPolygon(wx, wy, w.polygon)) || (w.points && distToPolyline(wx, wy, w.points) <= Math.max(tol, (w.width ?? 2) * 0.5)));
  return water ? { kind: "water", id: water.id } : null;
}

function hitTestZonesOrRegions(layout: TownLayoutSource, wx: number, wy: number): SelectionRef | null {
  for (let i = layout.regions.length - 1; i >= 0; i--) if (pointInPolygon(wx, wy, layout.regions[i]!.polygon)) return { kind: "region", id: layout.regions[i]!.id };
  const zone = layout.zones.find((z) => pointInPolygon(wx, wy, z.polygon));
  return zone ? { kind: "zone", id: zone.id } : null;
}

function pickFirstHit(checks: readonly (() => SelectionRef | null)[]): SelectionRef | null {
  for (const fn of checks) {
    const res = fn();
    if (res) return res;
  }
  return null;
}

export function hitTestEntity(opts: {
  readonly snapshot: EditorSnapshot;
  readonly raster: TownRaster;
  readonly flags: OverlayFlags;
  readonly tool: EditorToolId;
  readonly lookup: ManifestDimLookup;
  readonly wx: number;
  readonly wy: number;
  readonly zoom: number;
}): SelectionRef | null {
  const { snapshot, raster, flags, tool, lookup, wx, wy, zoom } = opts;
  const tol = hitDist(zoom);
  const hitPts = () => (flags.worldPoints ? hitTestPoints({ layout: snapshot.layout, raster, overrides: snapshot.pointOverrides, wx, wy, tol }) : null);
  const hitProp = () => hitTestProps(snapshot, { wx, wy, tol });
  const hitBldg = () => hitTestBuildings({ snapshot, raster, lookup, wx, wy });
  if (tool === "building") return pickFirstHit([hitBldg, hitProp, hitPts]);
  if (tool === "dressing") return pickFirstHit([hitProp, hitPts, hitBldg]);
  return pickFirstHit([hitPts, hitProp, hitBldg, () => hitTestPolylines({ layout: snapshot.layout, wx, wy, tol }), () => hitTestZonesOrRegions(snapshot.layout, wx, wy)]);
}

function hoverAnchorOrProp(snapshot: EditorSnapshot, raster: TownRaster, hit: SelectionRef): HoverHitTarget | null {
  if (hit.kind === "anchor") {
    const pt = snapshot.layout.anchors[hit.key];
    return pt ? { label: `anchor:${hit.key}`, x: pt[0], y: pt[1] - visualLiftAt(raster, { x: pt[0], y: pt[1] }), cursor: "grab" } : null;
  }
  if (hit.kind === "prop") {
    const p = allCuratedPlacements(snapshot.dressing).find((item) => item.id === hit.id);
    return p ? { label: p.id, x: p.x, y: p.y - p.elevation * ELEV_LIFT_TILES, cursor: "grab" } : null;
  }
  return null;
}

function hoverForHandle(handle: HitHandleResult, wx: number, wy: number): HoverHitTarget {
  const isVertEdge = handle.kind === "buildingEdge" && (handle.edge === "north" || handle.edge === "south");
  return { label: handle.kind, x: wx, y: wy, cursor: handle.kind === "buildingEdge" ? (isVertEdge ? "ns-resize" : "ew-resize") : "grab" };
}

export function describeHoverTarget(opts: {
  readonly snapshot: EditorSnapshot;
  readonly raster: TownRaster;
  readonly flags: OverlayFlags;
  readonly tool: EditorToolId;
  readonly selection: SelectionRef | null;
  readonly editVertices: boolean;
  readonly lookup: ManifestDimLookup;
  readonly wx: number;
  readonly wy: number;
  readonly zoom: number;
}): HoverHitTarget | null {
  const handle = hitTestActiveHandle({ layout: opts.snapshot.layout, raster: opts.raster, selection: opts.selection, wx: opts.wx, wy: opts.wy, zoom: opts.zoom, editVertices: opts.editVertices });
  if (handle) return hoverForHandle(handle, opts.wx, opts.wy);
  const hit = hitTestEntity(opts);
  if (!hit) return null;
  return hoverAnchorOrProp(opts.snapshot, opts.raster, hit) ?? { label: "id" in hit ? hit.id : hit.kind, x: opts.wx, y: opts.wy, cursor: "pointer" };
}
