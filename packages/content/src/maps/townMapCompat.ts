/** Projects a hand-authored TownMapDocument + BuildingAssetCatalog into the TownLayoutSource compatibility view. */
import type { LayoutBuilding, LayoutZone, TownLayoutSource } from "../city/layout/layoutTypes.js";
import type { BuildingAssetCatalog } from "./buildingCatalogTypes.js";
import { resolvePlacedBuildingDoors, resolvePlacedBuildingPolygon } from "./townMapCodec.js";
import type { TownMapDocument } from "./townMapTypes.js";

function toLayoutBuilding(
  placed: TownMapDocument["buildings"][number],
  catalog: BuildingAssetCatalog,
): LayoutBuilding {
  const asset = catalog.assets[placed.assetId];
  return {
    id: placed.id,
    name: placed.name,
    district: placed.district,
    use: placed.use,
    floors: placed.floors ?? asset?.floors ?? 1,
    roofColor: placed.roofColor ?? asset?.roofColor ?? "#b54931",
    enterable: placed.enterable,
    polygon: resolvePlacedBuildingPolygon(placed, asset),
    doors: resolvePlacedBuildingDoors(placed, asset),
    ...(placed.residentNpc ? { residentNpc: placed.residentNpc } : {}),
  };
}

function toDistrictZone(d: TownMapDocument["districts"][number]): LayoutZone {
  return {
    id: d.id,
    name: d.name,
    kind: d.kind,
    district: d.district,
    polygon: d.polygon,
    ...(d.surface ? { surface: d.surface } : {}),
  };
}

function compatCollections(fallback?: TownLayoutSource) {
  if (!fallback) return { regions: [], streets: [], water: [], walls: [] };
  return { regions: fallback.regions, streets: fallback.streets, water: fallback.water, walls: fallback.walls };
}

/** Adapts an authored TownMapDocument into TownLayoutSource so gameplay/collision/doors read live map state. */
export function townMapToCompatLayout(
  doc: TownMapDocument,
  catalog: BuildingAssetCatalog,
  fallback?: TownLayoutSource,
): TownLayoutSource {
  return {
    version: 1,
    name: doc.name,
    bounds: doc.bounds,
    outline: doc.outline,
    ...compatCollections(fallback),
    zones: doc.districts.map(toDistrictZone),
    buildings: doc.buildings.map((b) => toLayoutBuilding(b, catalog)),
    anchors: doc.anchors,
  };
}
