/** Pure building geometry, resizing, vertex snapping, overhang, and clear-gap helpers. */
import {
  TOWN_SURFACES, pointInPolygon, rasterIndexOf,
  type BuildingStyleOverride, type LayoutBuilding, type LayoutDoor,
  type LayoutPoint, type TownDistrictId, type TownLayoutSource, type TownRaster,
} from "@dc2d/content";
import type { BuildingSnapMode, ManifestDimLookup } from "./editorTypes.js";

export interface BuildingBBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
}

export function buildingBBox(poly: readonly LayoutPoint[]): BuildingBBox {
  const xs = poly.map((p) => p[0]);
  const ys = poly.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

function updateBuilding(
  layout: TownLayoutSource,
  id: string,
  mapFn: (b: LayoutBuilding) => LayoutBuilding,
): TownLayoutSource {
  return {
    ...layout,
    buildings: layout.buildings.map((b) => (b.id === id ? mapFn(b) : b)),
  };
}

export function moveBuilding(
  layout: TownLayoutSource,
  opts: { readonly id: string; readonly dx: number; readonly dy: number },
): TownLayoutSource {
  const ix = Math.round(opts.dx);
  const iy = Math.round(opts.dy);
  if (ix === 0 && iy === 0) return layout;
  return updateBuilding(layout, opts.id, (b) => ({
    ...b,
    polygon: b.polygon.map(([x, y]) => [x + ix, y + iy] as const),
    doors: b.doors.map((d) => ({ ...d, x: d.x + ix, y: d.y + iy })),
  }));
}

export type BoxEdge = "north" | "south" | "east" | "west";

function clampEdgeTarget(box: BuildingBBox, edge: BoxEdge, target: number): number {
  const t = Math.round(target);
  if (edge === "west") return Math.min(t, box.maxX - 2);
  if (edge === "east") return Math.max(t, box.minX + 2);
  if (edge === "north") return Math.min(t, box.maxY - 2);
  return Math.max(t, box.minY + 2);
}

function mapEdgeCoord(opts: {
  readonly v: number;
  readonly oldMin: number;
  readonly oldMax: number;
  readonly newMin: number;
  readonly newMax: number;
}): number {
  const span = opts.oldMax - opts.oldMin;
  if (span <= 0) return opts.newMin;
  const frac = (opts.v - opts.oldMin) / span;
  return Math.round(opts.newMin + frac * (opts.newMax - opts.newMin));
}

function resizeDoorsForBox(doors: readonly LayoutDoor[], oldB: BuildingBBox, newB: BuildingBBox): readonly LayoutDoor[] {
  return doors.map((d) => {
    const nx = Math.max(newB.minX, Math.min(newB.maxX - 1, mapEdgeCoord({ v: d.x, oldMin: oldB.minX, oldMax: oldB.maxX, newMin: newB.minX, newMax: newB.maxX })));
    const ny = d.facing === "south" ? newB.maxY : d.facing === "north" ? newB.minY - 1 : d.y;
    return { ...d, x: nx, y: ny };
  });
}

export function resizeBuildingEdge(
  layout: TownLayoutSource,
  opts: { readonly id: string; readonly edge: BoxEdge; readonly targetCoord: number },
): TownLayoutSource {
  return updateBuilding(layout, opts.id, (b) => {
    const oldB = buildingBBox(b.polygon);
    const val = clampEdgeTarget(oldB, opts.edge, opts.targetCoord);
    const newB: BuildingBBox = {
      minX: opts.edge === "west" ? val : oldB.minX,
      maxX: opts.edge === "east" ? val : oldB.maxX,
      minY: opts.edge === "north" ? val : oldB.minY,
      maxY: opts.edge === "south" ? val : oldB.maxY,
      width: 0,
      height: 0,
    };
    const polygon = b.polygon.map(([x, y]) => [
      mapEdgeCoord({ v: x, oldMin: oldB.minX, oldMax: oldB.maxX, newMin: newB.minX, newMax: newB.maxX }),
      mapEdgeCoord({ v: y, oldMin: oldB.minY, oldMax: oldB.maxY, newMin: newB.minY, newMax: newB.maxY }),
    ] as const);
    return { ...b, polygon, doors: resizeDoorsForBox(b.doors, oldB, newB) };
  });
}

function snapChamfer45(anchor: LayoutPoint, raw: LayoutPoint): LayoutPoint {
  const dx = raw[0] - anchor[0];
  const dy = raw[1] - anchor[1];
  const step = Math.round((Math.abs(dx) + Math.abs(dy)) * 0.5);
  return [anchor[0] + (dx >= 0 ? step : -step), anchor[1] + (dy >= 0 ? step : -step)];
}

export function snapPolygonVertex(opts: {
  readonly poly: readonly LayoutPoint[];
  readonly index: number;
  readonly point: LayoutPoint;
  readonly snapMode: BuildingSnapMode;
}): LayoutPoint {
  const { poly, index: idx, point: rawPt, snapMode } = opts;
  const rx = Math.round(rawPt[0]);
  const ry = Math.round(rawPt[1]);
  if (snapMode === "int" || poly.length < 3) return [rx, ry];
  const prev = poly[(idx - 1 + poly.length) % poly.length]!;
  const next = poly[(idx + 1) % poly.length]!;
  if (snapMode === "ortho") {
    const dxPrev = Math.abs(rx - prev[0]);
    const dyPrev = Math.abs(ry - prev[1]);
    return dxPrev < dyPrev ? [prev[0], next[1]] : [next[0], prev[1]];
  }
  return snapChamfer45(prev, [rx, ry]);
}

export function moveBuildingVertex(
  layout: TownLayoutSource,
  opts: { readonly id: string; readonly vertexIndex: number; readonly point: LayoutPoint; readonly snapMode: BuildingSnapMode },
): TownLayoutSource {
  return updateBuilding(layout, opts.id, (b) => {
    const snapped = snapPolygonVertex({ poly: b.polygon, index: opts.vertexIndex, point: opts.point, snapMode: opts.snapMode });
    return { ...b, polygon: b.polygon.map((p, i) => (i === opts.vertexIndex ? snapped : p)) };
  });
}

export function insertBuildingVertex(
  layout: TownLayoutSource,
  opts: { readonly id: string; readonly edgeIndex: number; readonly point: LayoutPoint },
): TownLayoutSource {
  const snapped: LayoutPoint = [Math.round(opts.point[0]), Math.round(opts.point[1])];
  return updateBuilding(layout, opts.id, (b) => {
    const polygon = [...b.polygon];
    polygon.splice(opts.edgeIndex + 1, 0, snapped);
    return { ...b, polygon };
  });
}

export function deleteBuildingVertex(layout: TownLayoutSource, id: string, vertexIndex: number): TownLayoutSource {
  return updateBuilding(layout, id, (b) => {
    if (b.polygon.length <= 3) return b;
    return { ...b, polygon: b.polygon.filter((_, i) => i !== vertexIndex) };
  });
}

export function detectDistrictAt(layout: TownLayoutSource, x: number, y: number): TownDistrictId {
  for (const z of layout.zones) {
    if (z.kind === "district" && z.district && pointInPolygon(x, y, z.polygon)) return z.district;
  }
  return "lantern-market";
}

function nextBuildingId(layout: TownLayoutSource): string {
  const used = new Set(layout.buildings.map((b) => b.id));
  let idx = 1;
  while (used.has(`custom-building-${idx}`)) idx++;
  return `custom-building-${idx}`;
}

export function createNewBuilding(layout: TownLayoutSource, centerTile: LayoutPoint): { readonly layout: TownLayoutSource; readonly building: LayoutBuilding } {
  const cx = Math.round(centerTile[0]);
  const cy = Math.round(centerTile[1]);
  const minX = cx - 3;
  const minY = cy - 2;
  const maxX = minX + 6;
  const maxY = minY + 5;
  const id = nextBuildingId(layout);
  const building: LayoutBuilding = {
    id,
    name: `Building ${layout.buildings.length + 1}`,
    district: detectDistrictAt(layout, cx, cy),
    use: "residence",
    floors: 1,
    roofColor: "#b85c38",
    enterable: false,
    polygon: [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]],
    doors: [{ x: minX + 2, y: maxY, facing: "south", lock: "private-residence" }],
  };
  return { layout: { ...layout, buildings: [...layout.buildings, building] }, building };
}

export function patchBuilding(layout: TownLayoutSource, id: string, patch: Partial<LayoutBuilding>): TownLayoutSource {
  return updateBuilding(layout, id, (b) => ({ ...b, ...patch }));
}

export function patchBuildingStyle(layout: TownLayoutSource, id: string, style: BuildingStyleOverride): TownLayoutSource {
  return updateBuilding(layout, id, (b) => ({
    ...b,
    styleOverride: { ...b.styleOverride, ...style },
  }));
}

export function deleteBuilding(layout: TownLayoutSource, id: string): TownLayoutSource {
  return { ...layout, buildings: layout.buildings.filter((b) => b.id !== id) };
}

export interface RoofOverhangInfo {
  readonly roofTopY: number;
  readonly overhangTiles: number;
  readonly estimated: boolean;
}

export function computeNorthRoofOverhang(
  b: LayoutBuilding,
  manifestLookup: ManifestDimLookup,
  assetId?: string,
): RoofOverhangInfo {
  const box = buildingBBox(b.polygon);
  const asset = manifestLookup(`kit/buildings/${assetId ?? b.id}`);
  if (!asset) {
    const reach = Math.min(5.2, 1.45 + b.floors * 1.15);
    return { roofTopY: box.minY - reach, overhangTiles: Number(reach.toFixed(2)), estimated: true };
  }
  const northReachTiles = (asset.height * asset.scale * asset.anchorY) / 16;
  const roofTopY = box.maxY - northReachTiles;
  const overhangTiles = Math.max(0, Number((box.minY - roofTopY).toFixed(2)));
  return { roofTopY, overhangTiles, estimated: false };
}

const CLEAR_GRASS = new Set(["garden-lawn", "flower-bed"]);

export function computeNorthClearGrassGap(b: LayoutBuilding, raster: TownRaster): number {
  const box = buildingBBox(b.polygon);
  let minGap = 16;
  for (let x = box.minX; x < box.maxX; x++) {
    let colGap = 0;
    for (let step = 1; step <= 16; step++) {
      const ri = rasterIndexOf(raster, x, box.minY - step);
      const sf = ri >= 0 ? TOWN_SURFACES[raster.surface[ri] ?? 255] : undefined;
      if (!sf || !CLEAR_GRASS.has(sf)) break;
      colGap = step;
    }
    minGap = Math.min(minGap, colGap);
  }
  return minGap;
}
