/** Authored Blender building asset catalog with optional live Town Editor override. */
import catalogJson from "./buildingCatalog.json" with { type: "json" };
import type { BuildingAssetCatalog, BuildingAssetEntry } from "./buildingCatalogTypes.js";

export const BUILDING_CATALOG = catalogJson as unknown as BuildingAssetCatalog;

let activeCatalogOverride: BuildingAssetCatalog | null = null;

export function getActiveBuildingCatalog(): BuildingAssetCatalog {
  return activeCatalogOverride ?? BUILDING_CATALOG;
}

export function setActiveBuildingCatalogOverride(catalog: BuildingAssetCatalog | null): void {
  activeCatalogOverride = catalog;
}

export function getBuildingAsset(assetId: string): BuildingAssetEntry | undefined {
  return getActiveBuildingCatalog().assets[assetId];
}

export function listBuildingAssets(): readonly BuildingAssetEntry[] {
  return Object.values(getActiveBuildingCatalog().assets);
}
