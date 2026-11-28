/** Pure polyline/polygon editing and anchor/readable/secret/NPC point override helpers. */
import {
  CITY_NPC_ROSTER, applyNpcWaypointOverrides,
  type LayoutPoint, type LayoutWater, type TownLayoutSource, type TownPointOverridesFile,
} from "@dc2d/content";

export type ShapeKind = "street" | "water" | "wall" | "region" | "zone";

function mapPoints(pts: readonly LayoutPoint[], idx: number, nextPt: LayoutPoint): readonly LayoutPoint[] {
  return pts.map((p, i) => (i === idx ? nextPt : p));
}

function insertPoint(pts: readonly LayoutPoint[], edgeIdx: number, nextPt: LayoutPoint): readonly LayoutPoint[] {
  const out = [...pts];
  out.splice(edgeIdx + 1, 0, nextPt);
  return out;
}

function updateWaterPoints(w: LayoutWater, fn: (pts: readonly LayoutPoint[]) => readonly LayoutPoint[]): LayoutWater {
  if (w.polygon) return { ...w, polygon: fn(w.polygon) };
  return w.points ? { ...w, points: fn(w.points) } : w;
}

function editShapeList<T extends { readonly id: string }>(
  list: readonly T[],
  id: string,
  fn: (item: T) => T,
): readonly T[] {
  return list.map((item) => (item.id === id ? fn(item) : item));
}

export function moveShapeVertex(
  layout: TownLayoutSource,
  opts: { readonly kind: ShapeKind; readonly id: string; readonly index: number; readonly point: LayoutPoint },
): TownLayoutSource {
  const pt: LayoutPoint = [Math.round(opts.point[0] * 2) / 2, Math.round(opts.point[1] * 2) / 2];
  if (opts.kind === "street") return { ...layout, streets: editShapeList(layout.streets, opts.id, (s) => ({ ...s, points: mapPoints(s.points, opts.index, pt) })) };
  if (opts.kind === "wall") return { ...layout, walls: editShapeList(layout.walls, opts.id, (w) => ({ ...w, points: mapPoints(w.points, opts.index, pt) })) };
  if (opts.kind === "water") return { ...layout, water: editShapeList(layout.water, opts.id, (w) => updateWaterPoints(w, (p) => mapPoints(p, opts.index, pt))) };
  if (opts.kind === "region") return { ...layout, regions: editShapeList(layout.regions, opts.id, (r) => ({ ...r, polygon: mapPoints(r.polygon, opts.index, pt) })) };
  return { ...layout, zones: editShapeList(layout.zones, opts.id, (z) => ({ ...z, polygon: mapPoints(z.polygon, opts.index, pt) })) };
}

export function insertShapeVertex(
  layout: TownLayoutSource,
  opts: { readonly kind: ShapeKind; readonly id: string; readonly edgeIndex: number; readonly point: LayoutPoint },
): TownLayoutSource {
  const pt: LayoutPoint = [Math.round(opts.point[0] * 2) / 2, Math.round(opts.point[1] * 2) / 2];
  if (opts.kind === "street") return { ...layout, streets: editShapeList(layout.streets, opts.id, (s) => ({ ...s, points: insertPoint(s.points, opts.edgeIndex, pt) })) };
  if (opts.kind === "wall") return { ...layout, walls: editShapeList(layout.walls, opts.id, (w) => ({ ...w, points: insertPoint(w.points, opts.edgeIndex, pt) })) };
  if (opts.kind === "water") return { ...layout, water: editShapeList(layout.water, opts.id, (w) => updateWaterPoints(w, (p) => insertPoint(p, opts.edgeIndex, pt))) };
  if (opts.kind === "region") return { ...layout, regions: editShapeList(layout.regions, opts.id, (r) => ({ ...r, polygon: insertPoint(r.polygon, opts.edgeIndex, pt) })) };
  return { ...layout, zones: editShapeList(layout.zones, opts.id, (z) => ({ ...z, polygon: insertPoint(z.polygon, opts.edgeIndex, pt) })) };
}

function removePoint(pts: readonly LayoutPoint[], idx: number, minLen: number): readonly LayoutPoint[] {
  return pts.length <= minLen ? pts : pts.filter((_, i) => i !== idx);
}

export function deleteShapeVertex(
  layout: TownLayoutSource,
  opts: { readonly kind: ShapeKind; readonly id: string; readonly index: number },
): TownLayoutSource {
  if (opts.kind === "street") return { ...layout, streets: editShapeList(layout.streets, opts.id, (s) => ({ ...s, points: removePoint(s.points, opts.index, 2) })) };
  if (opts.kind === "wall") return { ...layout, walls: editShapeList(layout.walls, opts.id, (w) => ({ ...w, points: removePoint(w.points, opts.index, 2) })) };
  if (opts.kind === "water") return { ...layout, water: editShapeList(layout.water, opts.id, (w) => updateWaterPoints(w, (p) => removePoint(p, opts.index, w.polygon ? 3 : 2))) };
  if (opts.kind === "region") return { ...layout, regions: editShapeList(layout.regions, opts.id, (r) => ({ ...r, polygon: removePoint(r.polygon, opts.index, 3) })) };
  return { ...layout, zones: editShapeList(layout.zones, opts.id, (z) => ({ ...z, polygon: removePoint(z.polygon, opts.index, 3) })) };
}

export function patchShape(
  layout: TownLayoutSource,
  opts: { readonly kind: ShapeKind; readonly id: string; readonly patch: Record<string, unknown> },
): TownLayoutSource {
  const merge = <T extends object>(item: T): T => ({ ...item, ...opts.patch }) as T;
  if (opts.kind === "street") return { ...layout, streets: editShapeList(layout.streets, opts.id, merge) };
  if (opts.kind === "wall") return { ...layout, walls: editShapeList(layout.walls, opts.id, merge) };
  if (opts.kind === "water") return { ...layout, water: editShapeList(layout.water, opts.id, merge) };
  if (opts.kind === "region") return { ...layout, regions: editShapeList(layout.regions, opts.id, merge) };
  return { ...layout, zones: editShapeList(layout.zones, opts.id, merge) };
}

export function deleteShape(layout: TownLayoutSource, kind: ShapeKind, id: string): TownLayoutSource {
  if (kind === "street") return { ...layout, streets: layout.streets.filter((s) => s.id !== id) };
  if (kind === "wall") return { ...layout, walls: layout.walls.filter((w) => w.id !== id) };
  if (kind === "water") return { ...layout, water: layout.water.filter((w) => w.id !== id) };
  if (kind === "region") return { ...layout, regions: layout.regions.filter((r) => r.id !== id) };
  return { ...layout, zones: layout.zones.filter((z) => z.id !== id) };
}

export function moveAnchor(layout: TownLayoutSource, key: string, point: LayoutPoint): TownLayoutSource {
  const snapped: LayoutPoint = [Math.round(point[0] * 2) / 2, Math.round(point[1] * 2) / 2];
  return { ...layout, anchors: { ...layout.anchors, [key]: snapped } };
}

export function setReadableOverride(overrides: TownPointOverridesFile, id: string, pt: LayoutPoint): TownPointOverridesFile {
  const snapped: LayoutPoint = [Math.round(pt[0] * 2) / 2, Math.round(pt[1] * 2) / 2];
  return { ...overrides, readables: { ...overrides.readables, [id]: snapped } };
}

export function setSecretOverride(overrides: TownPointOverridesFile, id: string, pt: LayoutPoint): TownPointOverridesFile {
  const snapped: LayoutPoint = [Math.round(pt[0] * 2) / 2, Math.round(pt[1] * 2) / 2];
  return { ...overrides, secrets: { ...overrides.secrets, [id]: snapped } };
}

export function setNpcWaypointOverride(
  overrides: TownPointOverridesFile,
  key: string,
  pt: LayoutPoint,
): TownPointOverridesFile {
  const snapped: LayoutPoint = [Math.round(pt[0] * 2) / 2, Math.round(pt[1] * 2) / 2];
  return { ...overrides, npcWaypoints: { ...overrides.npcWaypoints, [key]: snapped } };
}

function snapHalf(pt: LayoutPoint): LayoutPoint {
  return [Math.round(pt[0] * 2) / 2, Math.round(pt[1] * 2) / 2];
}

export function resolveEffectiveNpcRoute(
  npcId: string,
  route: "day" | "night",
  overrides: TownPointOverridesFile,
): readonly LayoutPoint[] {
  const npc = applyNpcWaypointOverrides(CITY_NPC_ROSTER, overrides.npcWaypoints, overrides.npcRoutes).find((n) => n.id === npcId);
  if (!npc) return [];
  const list = route === "day" ? npc.dayRoute : npc.nightRoute;
  return list.filter((w) => w.zoneId === "overworld").map((w) => [w.x, w.y] as const);
}

export function moveNpcWaypoint(
  overrides: TownPointOverridesFile,
  opts: { readonly npcId: string; readonly route: "day" | "night"; readonly index: number; readonly pt: LayoutPoint },
): TownPointOverridesFile {
  const pts = [...resolveEffectiveNpcRoute(opts.npcId, opts.route, overrides)];
  if (opts.index < 0 || opts.index >= pts.length) {
    return setNpcWaypointOverride(overrides, `${opts.npcId}:${opts.route}:${opts.index}`, opts.pt);
  }
  pts[opts.index] = snapHalf(opts.pt);
  const key = `${opts.npcId}:${opts.route}`;
  return { ...overrides, npcRoutes: { ...(overrides.npcRoutes ?? {}), [key]: pts } };
}

export function addNpcWaypoint(
  overrides: TownPointOverridesFile,
  opts: { readonly npcId: string; readonly route: "day" | "night"; readonly pt: LayoutPoint; readonly afterIndex?: number | undefined },
): { readonly overrides: TownPointOverridesFile; readonly index: number } {
  const pts = [...resolveEffectiveNpcRoute(opts.npcId, opts.route, overrides)];
  const nextPt = snapHalf(opts.pt);
  const insertAt = opts.afterIndex !== undefined && opts.afterIndex >= 0 && opts.afterIndex < pts.length
    ? opts.afterIndex + 1
    : pts.length;
  pts.splice(insertAt, 0, nextPt);
  const key = `${opts.npcId}:${opts.route}`;
  return { overrides: { ...overrides, npcRoutes: { ...(overrides.npcRoutes ?? {}), [key]: pts } }, index: insertAt };
}

export function deleteNpcWaypoint(
  overrides: TownPointOverridesFile,
  opts: { readonly npcId: string; readonly route: "day" | "night"; readonly index: number },
): { readonly overrides: TownPointOverridesFile; readonly nextIndex: number } {
  const pts = [...resolveEffectiveNpcRoute(opts.npcId, opts.route, overrides)];
  if (pts.length <= 1 || opts.index < 0 || opts.index >= pts.length) return { overrides, nextIndex: Math.max(0, Math.min(pts.length - 1, opts.index)) };
  pts.splice(opts.index, 1);
  const key = `${opts.npcId}:${opts.route}`;
  return {
    overrides: { ...overrides, npcRoutes: { ...(overrides.npcRoutes ?? {}), [key]: pts } },
    nextIndex: Math.max(0, Math.min(pts.length - 1, opts.index)),
  };
}

export function resetNpcRoute(
  overrides: TownPointOverridesFile,
  opts: { readonly npcId: string; readonly route: "day" | "night" },
): TownPointOverridesFile {
  const prefix = `${opts.npcId}:${opts.route}:`;
  const nextWps: Record<string, readonly [number, number]> = {};
  for (const [k, v] of Object.entries(overrides.npcWaypoints)) if (!k.startsWith(prefix)) nextWps[k] = v;
  const nextRoutes: Record<string, readonly (readonly [number, number])[]> = { ...(overrides.npcRoutes ?? {}) };
  delete nextRoutes[`${opts.npcId}:${opts.route}`];
  return { ...overrides, npcWaypoints: nextWps, npcRoutes: nextRoutes };
}
