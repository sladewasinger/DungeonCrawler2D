/** Pure TownMapDocument & BuildingAssetCatalog editing, placement, and grid-brush sync helpers. */
import {
  paintTownMapGridTiles, pointInPolygon, resolvePlacedBuildingPolygon,
  type BuildingAssetCatalog, type CuratedDressingFile, type LayoutBuilding, type LayoutDoor,
  type LayoutPoint, type PlacedTownBuilding, type TownDistrictRegion, type TownLayoutSource,
  type TownMapDocument, type TownRaster,
} from "@dc2d/content";
import { buildingBBox, detectDistrictAt } from "./buildingOps.js";
import type { EditorDraftShape, TerrainToolOptions } from "./editorTypes.js";

function polygonsEqual(a: readonly LayoutPoint[], b: readonly LayoutPoint[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((pt, i) => Math.abs(pt[0] - b[i]![0]) < 0.01 && Math.abs(pt[1] - b[i]![1]) < 0.01);
}

function toPlacedBuilding(
  b: LayoutBuilding,
  prev: PlacedTownBuilding | undefined,
  catalog: BuildingAssetCatalog,
): PlacedTownBuilding {
  const box = buildingBBox(b.polygon);
  const x = Number(((box.minX + box.maxX) * 0.5).toFixed(2));
  const y = Number(box.maxY.toFixed(2));
  const assetId = prev?.assetId ?? (catalog.assets[b.id] ? b.id : "guild-hall");
  const candidate: PlacedTownBuilding = {
    id: b.id,
    assetId,
    name: b.name,
    district: b.district,
    use: b.use,
    x,
    y,
    ...(prev?.flipX ? { flipX: true } : {}),
    enterable: b.enterable,
    ...(b.residentNpc ? { residentNpc: b.residentNpc } : {}),
    floors: b.floors,
    roofColor: b.roofColor,
    doors: b.doors,
  };
  const defaultPoly = resolvePlacedBuildingPolygon(candidate, catalog.assets[assetId]);
  return polygonsEqual(defaultPoly, b.polygon) ? candidate : { ...candidate, polygonOverride: b.polygon };
}

function syncZoneList(layout: TownLayoutSource, prev: readonly TownDistrictRegion[]): readonly TownDistrictRegion[] {
  const prevById = new Map(prev.map((d) => [d.id, d]));
  return layout.zones.map((z) => ({
    id: z.id,
    name: z.name ?? prevById.get(z.id)?.name ?? z.id,
    district: z.district ?? prevById.get(z.id)?.district ?? "lantern-market",
    kind: z.kind,
    polygon: z.polygon,
    ...(z.surface ? { surface: z.surface } : {}),
  }));
}

/** Projects mutated compat layout edits back onto TownMapDocument while preserving grid, props, decals, and assetIds. */
export function syncLayoutToTownMap(
  doc: TownMapDocument,
  catalog: BuildingAssetCatalog,
  nextLayout: TownLayoutSource,
): TownMapDocument {
  const byId = new Map(doc.buildings.map((b) => [b.id, b]));
  return {
    ...doc,
    name: nextLayout.name,
    outline: nextLayout.outline,
    districts: syncZoneList(nextLayout, doc.districts),
    buildings: nextLayout.buildings.map((b) => toPlacedBuilding(b, byId.get(b.id), catalog)),
    anchors: nextLayout.anchors,
  };
}

export function dressingFromTownMap(doc: TownMapDocument, fallback: CuratedDressingFile): CuratedDressingFile {
  const golden = doc.props.filter((p) => p.x >= -24 && p.x <= 46 && p.y >= -28 && p.y <= 16);
  const outer = doc.props.filter((p) => !(p.x >= -24 && p.x <= 46 && p.y >= -28 && p.y <= 16));
  return { ...fallback, golden, outer };
}

export function syncDressingToTownMap(doc: TownMapDocument, dressing: CuratedDressingFile): TownMapDocument {
  return { ...doc, props: [...dressing.golden, ...dressing.outer] };
}

function nextPlacedId(doc: TownMapDocument, baseAssetId: string): string {
  const used = new Set(doc.buildings.map((b) => b.id));
  if (!used.has(baseAssetId)) return baseAssetId;
  let n = 2;
  while (used.has(`${baseAssetId}-${n}`)) n++;
  return `${baseAssetId}-${n}`;
}

function buildDoorsFromAsset(opts: {
  readonly x: number;
  readonly y: number;
  readonly flipX: boolean;
  readonly asset: BuildingAssetCatalog["assets"][string] | undefined;
  readonly lock?: LayoutDoor["lock"] | undefined;
}): readonly LayoutDoor[] {
  const lock = opts.lock ?? "open";
  const doors = opts.asset?.doors ?? [];
  if (doors.length === 0) return [{ x: Math.floor(opts.x), y: Math.round(opts.y), facing: "south", lock }];
  return doors.map((s) => ({
    x: Math.floor(opts.x + (opts.flipX ? -s.dx : s.dx)),
    y: Math.round(opts.y + s.dy),
    facing: s.facing,
    lock,
  }));
}

function assetDefaultsFor(asset: BuildingAssetCatalog["assets"][string] | undefined, assetId: string) {
  if (!asset) return { depth: 4, label: assetId, floors: 1 as const, roofColor: "#b54931" };
  return { depth: asset.depthTiles, label: asset.label, floors: asset.floors, roofColor: asset.roofColor };
}

/** Places a new catalog building instance into TownMapDocument centered near `center`. */
export function placeCatalogBuilding(opts: {
  readonly doc: TownMapDocument;
  readonly catalog: BuildingAssetCatalog;
  readonly layout: TownLayoutSource;
  readonly assetId: string;
  readonly center: LayoutPoint;
}): { readonly doc: TownMapDocument; readonly placed: PlacedTownBuilding } {
  const asset = opts.catalog.assets[opts.assetId];
  const defs = assetDefaultsFor(asset, opts.assetId);
  const x = Math.round(opts.center[0]);
  const y = Math.round(opts.center[1] + defs.depth * 0.5);
  const placed: PlacedTownBuilding = {
    id: nextPlacedId(opts.doc, opts.assetId),
    assetId: opts.assetId,
    name: defs.label,
    district: detectDistrictAt(opts.layout, opts.center[0], opts.center[1]),
    use: "residence",
    x,
    y,
    enterable: false,
    floors: defs.floors,
    roofColor: defs.roofColor,
    doors: buildDoorsFromAsset({ x, y, flipX: false, asset, lock: "private-residence" }),
  };
  return { doc: { ...opts.doc, buildings: [...opts.doc.buildings, placed] }, placed };
}

/** Flips a placed building horizontally (`flipX`), mirroring custom overrides if present. */
export function setPlacedBuildingFlipX(
  doc: TownMapDocument,
  opts: { readonly id: string; readonly flipX: boolean },
): TownMapDocument {
  return {
    ...doc,
    buildings: doc.buildings.map((b) => {
      if (b.id !== opts.id) return b;
      const shouldMirrorPoly = b.polygonOverride && Boolean(b.flipX) !== opts.flipX;
      const polygonOverride = shouldMirrorPoly
        ? [...b.polygonOverride!].map(([px, py]) => [Number((2 * b.x - px).toFixed(2)), py] as const).reverse()
        : b.polygonOverride;
      return {
        ...b,
        ...(opts.flipX ? { flipX: true } : { flipX: false }),
        ...(polygonOverride ? { polygonOverride } : {}),
      };
    }),
  };
}

/** Swaps the reusable `.blend` asset backing a placed building instance. */
export function setPlacedBuildingAsset(
  doc: TownMapDocument,
  opts: { readonly id: string; readonly assetId: string; readonly catalog: BuildingAssetCatalog },
): TownMapDocument {
  const asset = opts.catalog.assets[opts.assetId];
  if (!asset) return doc;
  return {
    ...doc,
    buildings: doc.buildings.map((b) => {
      if (b.id !== opts.id) return b;
      return {
        id: b.id,
        assetId: opts.assetId,
        name: b.name,
        district: b.district,
        use: b.use,
        x: b.x,
        y: b.y,
        ...(b.flipX ? { flipX: true } : {}),
        enterable: b.enterable,
        ...(b.residentNpc ? { residentNpc: b.residentNpc } : {}),
        floors: asset.floors,
        roofColor: asset.roofColor,
        doors: buildDoorsFromAsset({ x: b.x, y: b.y, flipX: Boolean(b.flipX), asset, lock: b.doors[0]?.lock }),
      };
    }),
  };
}

export function paintTownMapBrush(
  doc: TownMapDocument,
  opts: { readonly tiles: readonly LayoutPoint[]; readonly terrain: TerrainToolOptions; readonly raster: TownRaster },
): ReturnType<typeof paintTownMapGridTiles> {
  return paintTownMapGridTiles(doc, {
    tiles: opts.tiles,
    brushSize: opts.terrain.brushSize,
    surface: opts.terrain.surface,
    elevation: opts.terrain.elevation === "keep" ? undefined : opts.terrain.elevation,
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

/** Stamps a drafted terrain shape directly into `TownMapDocument.grid` tiles or `districts`. */
export function stampDraftIntoTownMap(
  doc: TownMapDocument,
  opts: { readonly draft: EditorDraftShape; readonly terrain: TerrainToolOptions },
): TownMapDocument {
  const { draft, terrain } = opts;
  if (draft.kind === "zone") {
    const nextDist: TownDistrictRegion = {
      id: `zone-${doc.districts.length + 1}`, name: "New Zone", district: "lantern-market",
      kind: "plaza", polygon: draft.points, surface: terrain.surface,
    };
    return { ...doc, districts: [...doc.districts, nextDist] };
  }
  const tiles = draft.kind === "region"
    ? collectPolygonTiles(draft.points)
    : sampleSegmentTiles(draft.points, draft.kind === "wall" ? 0 : Math.max(0, Math.floor((terrain.streetWidth - 1) * 0.5)));
  const surface = draft.kind === "water" ? "canal-water" : draft.kind === "wall" ? "town-wall" : terrain.surface;
  const elev = terrain.elevation === "keep" ? undefined : terrain.elevation;
  return paintTownMapGridTiles(doc, { tiles, brushSize: 1, surface, elevation: elev }).doc;
}
