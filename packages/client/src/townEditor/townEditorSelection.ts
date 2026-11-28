/** Elevation-aware entity hit-testing across props, world points, buildings, polylines, and zones. */
import {
  CITY_NPC_ROSTER, CITY_SECRETS, STATIC_TOWN_READABLES, applyNpcWaypointOverrides,
  applyZonePointOverrides, distToPolyline, pointInPolygon, rasterIndexOf,
  type LayoutBuilding, type TownLayoutSource, type TownPointOverridesFile, type TownRaster,
} from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { ELEVATION_LIFT_PX } from "../render/world/cliffStrips.js";
import { buildingBBox, computeNorthRoofOverhang } from "./model/buildingOps.js";
import { allCuratedPlacements } from "./model/dressingOps.js";
import type {
  EditorSnapshot, EditorToolId, HoverHitTarget, ManifestDimLookup, OverlayFlags, SelectionRef, WaypointToolOptions,
} from "./model/editorTypes.js";
import { hitTestActiveHandle, type HitHandleResult } from "./townEditorHandleHit.js";

export { hitTestActiveHandle, type HitHandleResult };
export const ELEV_LIFT_TILES = ELEVATION_LIFT_PX / TILE_PX;
export const MAX_VISUAL_ELEVATION = 9;

export function rasterElevationAt(raster: TownRaster, x: number, y: number): number {
  const ri = rasterIndexOf(raster, Math.floor(x), Math.floor(y));
  return ri >= 0 && raster.inside[ri] === 1 ? (raster.elevation[ri] ?? 0) : 0;
}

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
  for (let elev = MAX_VISUAL_ELEVATION; elev >= 1; elev--) {
    const cy = pt.visualY + elev * ELEV_LIFT_TILES;
    const ri = rasterIndexOf(raster, Math.floor(pt.x), Math.floor(cy));
    if (ri >= 0 && raster.inside[ri] === 1 && (raster.elevation[ri] ?? 0) >= elev) return cy;
  }
  return pt.visualY;
}

const hitDist = (zoom: number): number => Math.max(0.55, 16 / (Math.max(0.25, zoom) * TILE_PX));

function pickClosest<T>(items: readonly T[], tol: number, distFn: (item: T) => number): T | null {
  let best: T | null = null;
  let bestD = tol;
  for (const item of items) {
    const d = distFn(item);
    if (d <= bestD) { bestD = d; best = item; }
  }
  return best;
}

function pickClosestStopOnList(opts: {
  readonly raster: TownRaster; readonly npcId: string; readonly route: "day" | "night";
  readonly list: readonly { readonly zoneId: string; readonly x: number; readonly y: number }[];
  readonly wx: number; readonly wy: number; readonly tol: number;
}): { readonly ref: SelectionRef; readonly dist: number } | null {
  let best: { readonly ref: SelectionRef; readonly dist: number } | null = null;
  opts.list.forEach((wp, idx) => {
    if (wp.zoneId !== "overworld") return;
    const d = Math.hypot(opts.wx - wp.x, opts.wy - (wp.y - visualLiftAt(opts.raster, wp)));
    if (d <= opts.tol && (!best || d < best.dist)) best = { ref: { kind: "npcWaypoint", npcId: opts.npcId, route: opts.route, index: idx }, dist: d };
  });
  return best;
}

function hitTestActiveNpcStop(opts: {
  readonly raster: TownRaster; readonly roster: typeof CITY_NPC_ROSTER; readonly route: "day" | "night";
  readonly npcId: string; readonly wx: number; readonly wy: number; readonly tol: number;
}): SelectionRef | null {
  const active = opts.roster.find((n) => n.id === opts.npcId);
  if (!active) return null;
  const list = opts.route === "day" ? active.dayRoute : active.nightRoute;
  return pickClosestStopOnList({ raster: opts.raster, npcId: active.id, route: opts.route, list, wx: opts.wx, wy: opts.wy, tol: opts.tol })?.ref ?? null;
}

function hitTestOtherNpcRoutes(opts: {
  readonly raster: TownRaster; readonly roster: typeof CITY_NPC_ROSTER; readonly route: "day" | "night";
  readonly skipNpcId: string | undefined; readonly wx: number; readonly wy: number; readonly tol: number;
}): SelectionRef | null {
  let best: { readonly ref: SelectionRef; readonly dist: number } | null = null;
  for (const npc of opts.roster) {
    if (npc.id === opts.skipNpcId) continue;
    const list = opts.route === "day" ? npc.dayRoute : npc.nightRoute;
    const hit = pickClosestStopOnList({ raster: opts.raster, npcId: npc.id, route: opts.route, list, wx: opts.wx, wy: opts.wy, tol: opts.tol });
    if (hit && (!best || hit.dist < best.dist)) best = hit;
  }
  return best ? best.ref : null;
}

function hitTestNpcRoutes(opts: {
  readonly raster: TownRaster; readonly overrides: TownPointOverridesFile;
  readonly wx: number; readonly wy: number; readonly tol: number; readonly filter?: WaypointToolOptions | undefined;
}): SelectionRef | null {
  const roster = applyNpcWaypointOverrides(CITY_NPC_ROSTER, opts.overrides.npcWaypoints, opts.overrides.npcRoutes);
  const route = opts.filter?.route ?? "day";
  const npcId = opts.filter?.npcId;
  if (npcId) {
    const active = hitTestActiveNpcStop({ raster: opts.raster, roster, route, npcId, wx: opts.wx, wy: opts.wy, tol: opts.tol });
    if (active) return active;
    if (opts.filter?.isolateSelected) return null;
  }
  return hitTestOtherNpcRoutes({ raster: opts.raster, roster, route, skipNpcId: npcId, wx: opts.wx, wy: opts.wy, tol: opts.tol });
}

function hitTestAnchorsAndPins(opts: {
  readonly layout: TownLayoutSource; readonly raster: TownRaster; readonly overrides: TownPointOverridesFile;
  readonly includeCameraViews: boolean; readonly wx: number; readonly wy: number; readonly tol: number;
}): SelectionRef | null {
  const { layout, raster, overrides, includeCameraViews, wx, wy, tol } = opts;
  const anchors = Object.entries(layout.anchors).filter(([k]) => includeCameraViews || !k.startsWith("view."));
  const anchorHit = pickClosest(anchors, tol, ([, [ax, ay]]) => Math.hypot(wx - ax, wy - (ay - visualLiftAt(raster, { x: ax, y: ay }))));
  if (anchorHit) return { kind: "anchor", key: anchorHit[0] };
  const rd = pickClosest(applyZonePointOverrides(STATIC_TOWN_READABLES, overrides.readables).filter((item) => item.zoneId === "overworld"), tol, (item) => Math.hypot(wx - item.x, wy - (item.y - visualLiftAt(raster, item))));
  if (rd) return { kind: "readable", id: rd.id };
  const sec = pickClosest(applyZonePointOverrides(CITY_SECRETS, overrides.secrets).filter((item) => item.zoneId === "overworld"), tol, (item) => Math.hypot(wx - item.x, wy - (item.y - visualLiftAt(raster, item))));
  return sec ? { kind: "secret", id: sec.id } : null;
}

function hitTestBuildings(opts: { readonly snapshot: EditorSnapshot; readonly raster: TownRaster; readonly lookup: ManifestDimLookup; readonly wx: number; readonly wy: number }): SelectionRef | null {
  const { snapshot, raster, lookup, wx, wy } = opts;
  const placedMap = new Map(snapshot.townMap.buildings.map((b) => [b.id, b.assetId]));
  for (let i = snapshot.layout.buildings.length - 1; i >= 0; i--) {
    const b = snapshot.layout.buildings[i]!;
    const unliftY = wy + buildingLiftAt(b, raster);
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

export function hitTestEntity(opts: {
  readonly snapshot: EditorSnapshot; readonly raster: TownRaster; readonly flags: OverlayFlags; readonly tool: EditorToolId;
  readonly lookup: ManifestDimLookup; readonly wx: number; readonly wy: number; readonly zoom: number;
  readonly selection?: SelectionRef | null | undefined; readonly waypointOpts?: WaypointToolOptions | undefined;
}): SelectionRef | null {
  const { snapshot, raster, flags, lookup, wx, wy, zoom, selection, waypointOpts } = opts;
  const tol = hitDist(zoom);
  const isolatingNpc = flags.npcRoutes && Boolean(waypointOpts?.isolateSelected);
  if (flags.npcRoutes && waypointOpts?.addStopMode) return hitTestNpcRoutes({ raster, overrides: snapshot.pointOverrides, wx, wy, tol: tol * 1.25, filter: waypointOpts });
  const checks: readonly (() => SelectionRef | null)[] = [
    () => (flags.npcRoutes || selection?.kind === "npcWaypoint" ? hitTestNpcRoutes({ raster, overrides: snapshot.pointOverrides, wx, wy, tol: tol * 1.15, filter: flags.npcRoutes ? waypointOpts : undefined }) : null),
    () => (flags.anchors && !isolatingNpc ? hitTestAnchorsAndPins({ layout: snapshot.layout, raster, overrides: snapshot.pointOverrides, includeCameraViews: flags.cameraViews, wx, wy, tol }) : null),
    () => (flags.props && !isolatingNpc ? hitTestProps(snapshot, { wx, wy, tol }) : null),
    () => (flags.buildings && !isolatingNpc ? hitTestBuildings({ snapshot, raster, lookup, wx, wy }) : null),
    () => (flags.terrainGrid && !isolatingNpc ? hitTestPolylines({ layout: snapshot.layout, wx, wy, tol }) : null),
    () => (flags.terrainGrid && !isolatingNpc ? hitTestZonesOrRegions(snapshot.layout, wx, wy) : null),
  ];
  for (const fn of checks) { const res = fn(); if (res) return res; }
  return null;
}

function describeEntityHit(opts: {
  readonly snapshot: EditorSnapshot; readonly raster: TownRaster; readonly hit: SelectionRef; readonly wx: number; readonly wy: number;
}): HoverHitTarget {
  const { snapshot, raster, hit, wx, wy } = opts;
  if (hit.kind === "anchor") {
    const pt = snapshot.layout.anchors[hit.key];
    if (pt) return { label: `anchor:${hit.key}`, x: pt[0], y: pt[1] - visualLiftAt(raster, { x: pt[0], y: pt[1] }), cursor: "grab" };
  }
  if (hit.kind === "prop") {
    const p = allCuratedPlacements(snapshot.dressing).find((item) => item.id === hit.id);
    if (p) return { label: p.id, x: p.x, y: p.y - p.elevation * ELEV_LIFT_TILES, cursor: "grab" };
  }
  return { label: "id" in hit ? hit.id : hit.kind, x: wx, y: wy, cursor: "pointer" };
}

export function describeHoverTarget(opts: {
  readonly snapshot: EditorSnapshot; readonly raster: TownRaster; readonly flags: OverlayFlags; readonly tool: EditorToolId;
  readonly selection: SelectionRef | null; readonly editVertices: boolean; readonly lookup: ManifestDimLookup;
  readonly wx: number; readonly wy: number; readonly zoom: number; readonly waypointOpts?: WaypointToolOptions | undefined;
}): HoverHitTarget | null {
  const handle = hitTestActiveHandle({ layout: opts.snapshot.layout, raster: opts.raster, selection: opts.selection, wx: opts.wx, wy: opts.wy, zoom: opts.zoom, editVertices: opts.editVertices });
  if (handle) {
    const isVertEdge = handle.kind === "buildingEdge" && (handle.edge === "north" || handle.edge === "south");
    return { label: handle.kind, x: opts.wx, y: opts.wy, cursor: handle.kind === "buildingEdge" ? (isVertEdge ? "ns-resize" : "ew-resize") : "grab" };
  }
  const hit = hitTestEntity(opts);
  return hit ? describeEntityHit({ snapshot: opts.snapshot, raster: opts.raster, hit, wx: opts.wx, wy: opts.wy }) : null;
}
