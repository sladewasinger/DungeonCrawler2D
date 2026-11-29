/** File I/O, .dcmap.json import/export, .blend import/sync, and repo save actions for TownEditorApp. */
import { isValidTownMapDocument, type BuildingAssetCatalog, type TownMapDocument } from "@dc2d/content";
import { reloadSpriteAssets } from "../render/textures/spriteManifest.js";
import { patchBuilding, patchBuildingStyle } from "./model/buildingOps.js";
import { deleteCuratedProp, patchCuratedProp } from "./model/dressingOps.js";
import {
  TownEditorStore, withDressingEdit, withLayoutEdit, withPointOverridesEdit, withTownMapEdit,
} from "./model/editorStore.js";
import type { SelectionRef } from "./model/editorTypes.js";
import {
  addNpcWaypoint, deleteNpcWaypoint, deleteShape, moveAnchor, moveNpcWaypoint, patchShape,
  resetNpcRoute, resolveEffectiveNpcRoute, setReadableOverride, setSecretOverride,
} from "./model/geometryOps.js";
import { withTownAudioEdit } from "./model/townAudioOps.js";
import { setPlacedBuildingAsset, setPlacedBuildingFlipX } from "./model/townMapOps.js";
import type { InspectorCallbacks } from "./panels/inspector/inspectorPanel.js";
import {
  importBuildingBlend, rebakeBuildings, saveBuildingCatalog, saveTownMap, scanBuildingBlends,
} from "./townEditorApi.js";
import type { TownViewport } from "./viewport/townViewport.js";

const VALID_SLUG = /^[a-z0-9-]+$/;

function pickDiskFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.click();
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed reading file"));
    reader.readAsDataURL(file);
  });
}

export function exportTownMapFile(doc: TownMapDocument): void {
  const blob = new Blob([`${JSON.stringify(doc, null, 2)}\n`], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${doc.id || "newbury"}.dcmap.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function promptImportTownMapFile(): Promise<TownMapDocument | null> {
  const file = await pickDiskFile(".json,.dcmap.json");
  if (!file) return null;
  const parsed = JSON.parse(await file.text()) as unknown;
  if (!isValidTownMapDocument(parsed)) throw new Error("Selected JSON is not a valid dc2d-town-map document.");
  return parsed;
}

export async function saveEditorStateToRepo(store: TownEditorStore): Promise<{ readonly ok: boolean; readonly message: string }> {
  const snap = store.getSnapshot();
  const mapRes = await saveTownMap(snap.townMap);
  if (!mapRes.ok) return { ok: false, message: mapRes.error ?? "Save map failed." };
  store.markTownMapSaved();
  if (store.isCatalogDirty()) {
    const catRes = await saveBuildingCatalog(snap.catalog);
    if (!catRes.ok) return { ok: false, message: catRes.error ?? "Save catalog failed." };
    store.markCatalogSaved();
  }
  return { ok: true, message: `Saved ${mapRes.buildingCount ?? snap.townMap.buildings.length} buildings & ${mapRes.propCount ?? snap.townMap.props.length} props.` };
}

export async function syncModifiedBlends(): Promise<{
  readonly syncedIds: readonly string[];
  readonly catalog?: BuildingAssetCatalog | undefined;
  readonly error?: string | undefined;
}> {
  const scan = await scanBuildingBlends();
  if (!scan.ok) return { syncedIds: [], error: scan.error ?? "Blend scan failed." };
  const ids = [...new Set([...scan.newBlends, ...scan.modifiedBlends])];
  if (ids.length === 0) return { syncedIds: [], catalog: scan.catalog };
  const bake = await rebakeBuildings({ ids });
  if (!bake.ok) return { syncedIds: [], error: bake.stderr || bake.error || "Sync bake failed." };
  await reloadSpriteAssets(ids);
  return { syncedIds: ids, catalog: bake.catalog ?? scan.catalog };
}

export async function promptImportBlendFile(): Promise<{
  readonly assetId: string;
  readonly catalog?: BuildingAssetCatalog | undefined;
} | null> {
  const file = await pickDiskFile(".blend");
  if (!file) return null;
  const suggested = file.name.replace(/\.blend$/i, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
  const chosen = window.prompt("Asset ID (lowercase slug for buildingCatalog.json):", suggested || "custom-building");
  if (!chosen) return null;
  const assetId = chosen.trim().toLowerCase();
  if (!VALID_SLUG.test(assetId)) throw new Error("Asset ID must match lowercase [a-z0-9-]+.");
  const blendBase64 = await readFileAsBase64(file);
  const res = await importBuildingBlend({ assetId, blendBase64 });
  if (!res.ok) throw new Error(res.stderr || res.error || "Import .blend bake failed.");
  await reloadSpriteAssets([assetId]);
  return { assetId, catalog: res.catalog };
}

function parseNpcWaypointKey(key: string): { readonly npcId: string; readonly route: "day" | "night"; readonly index: number } | null {
  const parts = key.split(":");
  if (parts.length !== 3) return null;
  const route = parts[1] === "night" ? "night" : "day";
  const index = Number(parts[2]);
  return Number.isInteger(index) ? { npcId: parts[0]!, route, index } : null;
}

function applyPointOverride(
  store: TownEditorStore,
  opts: { readonly kind: "readable" | "secret" | "npcWaypoint"; readonly key: string; readonly pt: readonly [number, number] },
): void {
  const s = store.getSnapshot();
  if (opts.kind === "npcWaypoint") {
    const parsed = parseNpcWaypointKey(opts.key);
    if (!parsed) return;
    store.applyEdit(withPointOverridesEdit(s, moveNpcWaypoint(s.pointOverrides, { ...parsed, pt: opts.pt })));
    return;
  }
  const next = opts.kind === "readable"
    ? setReadableOverride(s.pointOverrides, opts.key, opts.pt)
    : setSecretOverride(s.pointOverrides, opts.key, opts.pt);
  store.applyEdit(withPointOverridesEdit(s, next));
}

interface CallbackCtx {
  readonly store: TownEditorStore;
  readonly refresh: () => void;
  readonly clearSelection: () => void;
  readonly onSelectRef?: ((sel: SelectionRef) => void) | undefined;
  readonly onToggleGhost?: ((npcId: string, route: "day" | "night") => void) | undefined;
  readonly isGhostPlaying?: (() => boolean) | undefined;
  readonly onRebake: (assetId: string, bakeOpts: { readonly forceProcedural: boolean; readonly saveBlend: boolean }) => void;
}

function buildBuildingCallbacks(c: CallbackCtx): InspectorCallbacks["building"] {
  const { store, refresh, clearSelection, onRebake } = c;
  return {
    onPatch: (id, patch) => { store.applyEdit(withLayoutEdit(store.getSnapshot(), patchBuilding(store.getSnapshot().layout, id, patch), id)); refresh(); },
    onPatchStyle: (id, style) => { store.applyEdit(withLayoutEdit(store.getSnapshot(), patchBuildingStyle(store.getSnapshot().layout, id, style), id)); refresh(); },
    onChangeAsset: (id, assetId) => { const s = store.getSnapshot(); store.applyEdit(withTownMapEdit(s, setPlacedBuildingAsset(s.townMap, { id, assetId, catalog: s.catalog }))); refresh(); },
    onToggleFlipX: (id, flipX) => { const s = store.getSnapshot(); store.applyEdit(withTownMapEdit(s, setPlacedBuildingFlipX(s.townMap, { id, flipX }))); refresh(); },
    onRebake,
    onDelete: (id) => { const s = store.getSnapshot(); store.applyEdit(withLayoutEdit(s, { ...s.layout, buildings: s.layout.buildings.filter((b) => b.id !== id) })); clearSelection(); refresh(); },
  };
}

function buildGeometryCallbacks(c: CallbackCtx): InspectorCallbacks["geometry"] {
  const { store, refresh, onSelectRef, onToggleGhost, isGhostPlaying } = c;
  return {
    onPatchShape: (kind, id, patch) => { const s = store.getSnapshot(); store.applyEdit(withLayoutEdit(s, patchShape(s.layout, { kind, id, patch }))); refresh(); },
    onDeleteShape: (kind, id) => { const s = store.getSnapshot(); store.applyEdit(withLayoutEdit(s, deleteShape(s.layout, kind, id))); refresh(); },
    onMoveAnchor: (key, pt) => { const s = store.getSnapshot(); store.applyEdit(withLayoutEdit(s, moveAnchor(s.layout, key, pt))); refresh(); },
    onMovePointOverride: (kind, key, pt) => applyPointOverride(store, { kind, key, pt }),
    onSelectWaypoint: (sel) => onSelectRef?.(sel),
    onToggleGhost,
    isGhostPlaying,
    onInsertNpcWaypoint: (npcId, route, afterIndex) => {
      const s = store.getSnapshot();
      const base = resolveEffectiveNpcRoute(npcId, route, s.pointOverrides)[afterIndex] ?? [0, 0];
      const res = addNpcWaypoint(s.pointOverrides, { npcId, route, pt: [base[0] + 2, base[1]], afterIndex });
      onSelectRef?.({ kind: "npcWaypoint", npcId, route, index: res.index });
      store.applyEdit(withPointOverridesEdit(s, res.overrides));
    },
    onDeleteNpcWaypoint: (npcId, route, index) => {
      const s = store.getSnapshot();
      const res = deleteNpcWaypoint(s.pointOverrides, { npcId, route, index });
      onSelectRef?.({ kind: "npcWaypoint", npcId, route, index: res.nextIndex });
      store.applyEdit(withPointOverridesEdit(s, res.overrides));
    },
    onResetNpcRoute: (npcId, route) => {
      const s = store.getSnapshot();
      onSelectRef?.({ kind: "npcWaypoint", npcId, route, index: 0 });
      store.applyEdit(withPointOverridesEdit(s, resetNpcRoute(s.pointOverrides, { npcId, route })));
    },
  };
}

export function buildInspectorCallbacks(opts: {
  readonly store: TownEditorStore;
  readonly getViewport: () => TownViewport;
  readonly clearSelection: () => void;
  readonly onSelectRef?: (sel: SelectionRef) => void;
  readonly onToggleGhost?: (npcId: string, route: "day" | "night") => void;
  readonly isGhostPlaying?: () => boolean;
  readonly onSelectEntity: InspectorCallbacks["onSelectEntity"];
  readonly onRebake: (assetId: string, bakeOpts: { readonly forceProcedural: boolean; readonly saveBlend: boolean }) => void;
}): InspectorCallbacks {
  const ctx: CallbackCtx = { ...opts, refresh: () => opts.getViewport().invalidateAllTownChunks() };
  return {
    onSelectEntity: opts.onSelectEntity,
    building: buildBuildingCallbacks(ctx),
    dressing: {
      onPatch: (id, patch) => { const s = ctx.store.getSnapshot(); ctx.store.applyEdit(withDressingEdit(s, patchCuratedProp(s.dressing, id, patch))); ctx.refresh(); },
      onDelete: (id) => { const s = ctx.store.getSnapshot(); ctx.store.applyEdit(withDressingEdit(s, deleteCuratedProp(s.dressing, id))); ctx.clearSelection(); ctx.refresh(); },
    },
    geometry: buildGeometryCallbacks(ctx),
    audio: { onChange: (next) => ctx.store.applyEdit(withTownAudioEdit(ctx.store.getSnapshot(), next)) },
  };
}
export type { SelectionRef };
