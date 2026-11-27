/** Authored Newbury town map loader, live editor override state, and direct raster decoder. */
import type { TownRaster } from "../city/layout/layoutTypes.js";
import { getActiveBuildingCatalog } from "./buildingCatalog.js";
import type { BuildingAssetCatalog } from "./buildingCatalogTypes.js";
import { decodeTownMapToRaster } from "./townMapCodec.js";
import type { TownMapDocument } from "./townMapTypes.js";
import newburyJson from "./newbury.dcmap.json" with { type: "json" };

export const NEWBURY_MAP = newburyJson as unknown as TownMapDocument;

let cachedDefaultRaster: TownRaster | null = null;
let cachedCatalogRef: BuildingAssetCatalog | null = null;
let activeMapOverride: { readonly doc: TownMapDocument; readonly raster: TownRaster } | null = null;

export function getActiveTownMap(): TownMapDocument {
  return activeMapOverride?.doc ?? NEWBURY_MAP;
}

export function setActiveTownMapOverride(
  override: { readonly doc: TownMapDocument; readonly raster: TownRaster } | null,
): void {
  activeMapOverride = override;
}

export function getActiveTownMapRaster(): TownRaster {
  if (activeMapOverride) return activeMapOverride.raster;
  const catalog = getActiveBuildingCatalog();
  if (!cachedDefaultRaster || cachedCatalogRef !== catalog) {
    cachedCatalogRef = catalog;
    cachedDefaultRaster = decodeTownMapToRaster(NEWBURY_MAP, catalog);
  }
  return cachedDefaultRaster;
}
