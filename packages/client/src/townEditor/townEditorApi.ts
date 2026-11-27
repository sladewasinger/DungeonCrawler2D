/** Loopback API client for saving town maps, building catalog, and Blender .blend sync/import. */
import type {
  BuildingAssetCatalog, BuildingAssetEntry, CuratedDressingFile,
  TownLayoutSource, TownMapDocument, TownPointOverridesFile,
} from "@dc2d/content";

export interface SaveLayoutResponse {
  readonly ok: boolean;
  readonly buildingCount?: number;
  readonly recipeCount?: number;
  readonly error?: string;
}

export interface SaveDressingResponse {
  readonly ok: boolean;
  readonly propCount?: number;
  readonly error?: string;
}

export interface SaveTownMapResponse {
  readonly ok: boolean;
  readonly mapPath?: string;
  readonly buildingCount?: number;
  readonly propCount?: number;
  readonly decalCount?: number;
  readonly error?: string;
}

export interface SaveCatalogResponse {
  readonly ok: boolean;
  readonly catalogPath?: string;
  readonly assetCount?: number;
  readonly error?: string;
}

export interface BakeBuildingsResponse {
  readonly ok: boolean;
  readonly exitCode?: number;
  readonly ids?: readonly string[];
  readonly catalog?: BuildingAssetCatalog;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly error?: string;
}

export interface ScanBlendsResponse {
  readonly ok: boolean;
  readonly catalog?: BuildingAssetCatalog;
  readonly blends: readonly string[];
  readonly newBlends: readonly string[];
  readonly modifiedBlends: readonly string[];
  readonly error?: string;
}

export interface ImportBlendResponse {
  readonly ok: boolean;
  readonly assetId?: string;
  readonly asset?: BuildingAssetEntry;
  readonly catalog?: BuildingAssetCatalog;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly error?: string;
}

async function postDevJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-dc2d-dev-save": "1" },
    body: JSON.stringify(body),
  });
  return (await res.json()) as T;
}

export function saveTownLayout(layout: TownLayoutSource): Promise<SaveLayoutResponse> {
  return postDevJson<SaveLayoutResponse>("/__dev/save-town-layout", layout);
}

export function saveTownDressing(
  dressing: CuratedDressingFile,
  pointOverrides: TownPointOverridesFile,
): Promise<SaveDressingResponse> {
  return postDevJson<SaveDressingResponse>("/__dev/save-town-dressing", { dressing, pointOverrides });
}

export function saveTownMap(doc: TownMapDocument): Promise<SaveTownMapResponse> {
  return postDevJson<SaveTownMapResponse>("/__dev/save-town-map", doc);
}

export function saveBuildingCatalog(catalog: BuildingAssetCatalog): Promise<SaveCatalogResponse> {
  return postDevJson<SaveCatalogResponse>("/__dev/save-building-catalog", catalog);
}

export function rebakeBuildings(opts: {
  readonly ids: readonly string[];
  readonly layout?: TownLayoutSource | undefined;
  readonly forceProcedural?: boolean;
  readonly saveBlend?: boolean;
}): Promise<BakeBuildingsResponse> {
  return postDevJson<BakeBuildingsResponse>("/__dev/bake-buildings", opts);
}

export async function scanBuildingBlends(): Promise<ScanBlendsResponse> {
  const res = await fetch("/__dev/scan-building-blends", { cache: "no-store" });
  return (await res.json()) as ScanBlendsResponse;
}

export function importBuildingBlend(opts: {
  readonly assetId: string;
  readonly blendBase64: string;
}): Promise<ImportBlendResponse> {
  return postDevJson<ImportBlendResponse>("/__dev/import-building-blend", opts);
}
