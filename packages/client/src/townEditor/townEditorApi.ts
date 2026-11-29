/** Loopback API client for saving town maps, building catalog, and Blender .blend sync/import. */
import type { BuildingAssetCatalog, BuildingAssetEntry, TownLayoutSource, TownMapDocument } from "@dc2d/content";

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

/** Lists every audio file in the repo `assets/music/` library (empty when the dev endpoint is unavailable). */
export async function listAudioTracks(): Promise<readonly string[]> {
  try {
    const res = await fetch("/__dev/list-audio-tracks", { cache: "no-store" });
    const body = (await res.json()) as { readonly ok?: boolean; readonly files?: readonly string[] };
    return body.ok && Array.isArray(body.files) ? body.files : [];
  } catch {
    return [];
  }
}

export function importBuildingBlend(opts: {
  readonly assetId: string;
  readonly blendBase64: string;
}): Promise<ImportBlendResponse> {
  return postDevJson<ImportBlendResponse>("/__dev/import-building-blend", opts);
}
