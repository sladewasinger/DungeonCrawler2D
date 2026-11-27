/** Zoom-aware hit-testing across handles, props, world points, buildings, polylines, and zones. */
import {
  CITY_NPC_ROSTER, CITY_SECRETS, STATIC_TOWN_READABLES, applyNpcWaypointOverrides,
  applyZonePointOverrides, distToPolyline, pointInPolygon,
  type LayoutBuilding, type LayoutPoint, type TownLayoutSource, type TownPointOverridesFile,
} from "@dc2d/content";
import { buildingBBox, type BoxEdge } from "./model/buildingOps.js";
import { allCuratedPlacements } from "./model/dressingOps.js";
import type { EditorSnapshot, SelectionRef } from "./model/editorTypes.js";
import type { ShapeKind } from "./model/geometryOps.js";

export type HitHandleResult =
  | { readonly kind: "buildingEdge"; readonly id: string; readonly edge: BoxEdge }
  | { readonly kind: "buildingVertex"; readonly id: string; readonly index: number }
  | { readonly kind: "buildingMidpoint"; readonly id: string; readonly edgeIndex: number }
  | { readonly kind: "shapeVertex"; readonly shapeKind: ShapeKind; readonly id: string; readonly index: number }
  | { readonly kind: "shapeMidpoint"; readonly shapeKind: ShapeKind; readonly id: string; readonly edgeIndex: number };

function hitDist(zoom: number): number {
  return Math.max(0.32, 0.75 / Math.max(0.4, zoom));
}

function hitPolygonVertexOrMid(opts: {
  readonly poly: readonly LayoutPoint[];
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
  readonly closed: boolean;
}): { readonly kind: "vertex"; readonly idx: number } | { readonly kind: "mid"; readonly idx: number } | null {
  for (let i = 0; i < opts.poly.length; i++) {
    const p = opts.poly[i]!;
    if (Math.hypot(opts.wx - p[0], opts.wy - p[1]) <= opts.tol) return { kind: "vertex", idx: i };
  }
  const edgeCount = opts.closed ? opts.poly.length : opts.poly.length - 1;
  for (let i = 0; i < edgeCount; i++) {
    const a = opts.poly[i]!;
    const b = opts.poly[(i + 1) % opts.poly.length]!;
    if (Math.hypot(opts.wx - (a[0] + b[0]) * 0.5, opts.wy - (a[1] + b[1]) * 0.5) <= opts.tol) {
      return { kind: "mid", idx: i };
    }
  }
  return null;
}

function hitBuildingHandles(opts: {
  readonly b: LayoutBuilding;
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
  readonly editVertices: boolean;
}): HitHandleResult | null {
  if (opts.editVertices) {
    const vh = hitPolygonVertexOrMid({ poly: opts.b.polygon, wx: opts.wx, wy: opts.wy, tol: opts.tol, closed: true });
    if (vh?.kind === "vertex") return { kind: "buildingVertex", id: opts.b.id, index: vh.idx };
    if (vh?.kind === "mid") return { kind: "buildingMidpoint", id: opts.b.id, edgeIndex: vh.idx };
  }
  const box = buildingBBox(opts.b.polygon);
  const mx = (box.minX + box.maxX) * 0.5;
  const my = (box.minY + box.maxY) * 0.5;
  const edges: readonly { readonly edge: BoxEdge; readonly x: number; readonly y: number }[] = [
    { edge: "north", x: mx, y: box.minY }, { edge: "south", x: mx, y: box.maxY },
    { edge: "west", x: box.minX, y: my }, { edge: "east", x: box.maxX, y: my },
  ];
  const hit = edges.find((e) => Math.hypot(opts.wx - e.x, opts.wy - e.y) <= opts.tol);
  return hit ? { kind: "buildingEdge", id: opts.b.id, edge: hit.edge } : null;
}

function shapePointsOf(layout: TownLayoutSource, kind: ShapeKind, id: string): readonly LayoutPoint[] | null {
  const byKind: Record<ShapeKind, () => readonly LayoutPoint[] | null> = {
    street: () => layout.streets.find((s) => s.id === id)?.points ?? null,
    wall: () => layout.walls.find((w) => w.id === id)?.points ?? null,
    water: () => {
      const w = layout.water.find((item) => item.id === id);
      return w?.polygon ?? w?.points ?? null;
    },
    region: () => layout.regions.find((r) => r.id === id)?.polygon ?? null,
    zone: () => layout.zones.find((z) => z.id === id)?.polygon ?? null,
  };
  return byKind[kind]();
}

function isShapeSelection(sel: SelectionRef): sel is Extract<SelectionRef, { readonly kind: ShapeKind }> {
  return sel.kind === "street" || sel.kind === "water" || sel.kind === "wall" || sel.kind === "region" || sel.kind === "zone";
}

function hitTestShapeHandle(layout: TownLayoutSource, sel: SelectionRef, tolAndPos: { readonly wx: number; readonly wy: number; readonly tol: number }): HitHandleResult | null {
  if (!isShapeSelection(sel)) return null;
  const pts = shapePointsOf(layout, sel.kind, sel.id);
  if (!pts) return null;
  const sh = hitPolygonVertexOrMid({ poly: pts, ...tolAndPos, closed: sel.kind === "region" || sel.kind === "zone" });
  if (!sh) return null;
  return sh.kind === "vertex"
    ? { kind: "shapeVertex", shapeKind: sel.kind, id: sel.id, index: sh.idx }
    : { kind: "shapeMidpoint", shapeKind: sel.kind, id: sel.id, edgeIndex: sh.idx };
}

export function hitTestActiveHandle(opts: {
  readonly layout: TownLayoutSource;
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
    return b ? hitBuildingHandles({ b, wx: opts.wx, wy: opts.wy, tol, editVertices: opts.editVertices }) : null;
  }
  return hitTestShapeHandle(opts.layout, sel, { wx: opts.wx, wy: opts.wy, tol });
}

function hitTestNpcRoutes(opts: {
  readonly overrides: TownPointOverridesFile["npcWaypoints"];
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
}): SelectionRef | null {
  for (const npc of applyNpcWaypointOverrides(CITY_NPC_ROSTER, opts.overrides)) {
    const routes = [{ route: "day" as const, list: npc.dayRoute }, { route: "night" as const, list: npc.nightRoute }];
    for (const r of routes) {
      const idx = r.list.findIndex((wp) => wp.zoneId === "overworld" && Math.hypot(opts.wx - wp.x, opts.wy - wp.y) <= opts.tol);
      if (idx >= 0) return { kind: "npcWaypoint", npcId: npc.id, route: r.route, index: idx };
    }
  }
  return null;
}

function hitTestPoints(opts: {
  readonly layout: TownLayoutSource;
  readonly overrides: TownPointOverridesFile;
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
}): SelectionRef | null {
  const { layout, overrides, wx, wy, tol } = opts;
  const anchorHit = Object.entries(layout.anchors).find(([, [ax, ay]]) => Math.hypot(wx - ax, wy - ay) <= tol);
  if (anchorHit) return { kind: "anchor", key: anchorHit[0] };
  const rd = applyZonePointOverrides(STATIC_TOWN_READABLES, overrides.readables)
    .find((item) => item.zoneId === "overworld" && Math.hypot(wx - item.x, wy - item.y) <= tol);
  if (rd) return { kind: "readable", id: rd.id };
  const sec = applyZonePointOverrides(CITY_SECRETS, overrides.secrets)
    .find((item) => item.zoneId === "overworld" && Math.hypot(wx - item.x, wy - item.y) <= tol);
  if (sec) return { kind: "secret", id: sec.id };
  return hitTestNpcRoutes({ overrides: overrides.npcWaypoints, wx, wy, tol });
}

function hitTestPolylines(opts: {
  readonly layout: TownLayoutSource;
  readonly wx: number;
  readonly wy: number;
  readonly tol: number;
}): SelectionRef | null {
  const { layout, wx, wy, tol } = opts;
  const street = layout.streets.find((s) => distToPolyline(wx, wy, s.points) <= Math.max(tol, s.width * 0.5));
  if (street) return { kind: "street", id: street.id };
  const wall = layout.walls.find((w) => distToPolyline(wx, wy, w.points) <= Math.max(tol, w.width * 0.5));
  if (wall) return { kind: "wall", id: wall.id };
  const water = layout.water.find((w) => (
    (w.polygon && pointInPolygon(wx, wy, w.polygon))
    || (w.points && distToPolyline(wx, wy, w.points) <= Math.max(tol, (w.width ?? 2) * 0.5))
  ));
  return water ? { kind: "water", id: water.id } : null;
}

function hitTestZonesOrRegions(layout: TownLayoutSource, wx: number, wy: number): SelectionRef | null {
  for (let i = layout.regions.length - 1; i >= 0; i--) {
    const r = layout.regions[i]!;
    if (pointInPolygon(wx, wy, r.polygon)) return { kind: "region", id: r.id };
  }
  const zone = layout.zones.find((z) => pointInPolygon(wx, wy, z.polygon));
  return zone ? { kind: "zone", id: zone.id } : null;
}

export function hitTestEntity(opts: {
  readonly snapshot: EditorSnapshot;
  readonly wx: number;
  readonly wy: number;
  readonly zoom: number;
  readonly includePoints: boolean;
}): SelectionRef | null {
  const tol = hitDist(opts.zoom);
  const props = allCuratedPlacements(opts.snapshot.dressing);
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i]!;
    if (Math.hypot(opts.wx - p.x, opts.wy - p.y) <= Math.max(0.55, tol)) return { kind: "prop", id: p.id };
  }
  if (opts.includePoints) {
    const ptHit = hitTestPoints({ layout: opts.snapshot.layout, overrides: opts.snapshot.pointOverrides, wx: opts.wx, wy: opts.wy, tol });
    if (ptHit) return ptHit;
  }
  for (let i = opts.snapshot.layout.buildings.length - 1; i >= 0; i--) {
    const b = opts.snapshot.layout.buildings[i]!;
    if (pointInPolygon(opts.wx, opts.wy, b.polygon)) return { kind: "building", id: b.id };
  }
  return hitTestPolylines({ layout: opts.snapshot.layout, wx: opts.wx, wy: opts.wy, tol })
    ?? hitTestZonesOrRegions(opts.snapshot.layout, opts.wx, opts.wy);
}
