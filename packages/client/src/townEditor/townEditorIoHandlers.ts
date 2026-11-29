/** Async map/blend I/O actions and canvas asset drag-drop placement helpers for TownEditorApp. */
import { isValidTownMapDocument } from "@dc2d/content";
import { reloadSpriteAssets } from "../render/textures/spriteManifest.js";
import { snapCoord } from "./model/dressingOps.js";
import { TownEditorStore, withCatalogEdit, withTownMapEdit } from "./model/editorStore.js";
import type {
  AssetDragPayload, AssetDropPreview, BuildingToolOptions, DressingToolOptions,
  EditorToolId, OverlayFlags, SelectionRef,
} from "./model/editorTypes.js";
import { placeCatalogBuilding } from "./model/townMapOps.js";
import {
  promptImportBlendFile, promptImportTownMapFile, saveEditorStateToRepo, syncModifiedBlends,
} from "./townEditorActions.js";
import { listAudioTracks, rebakeBuildings } from "./townEditorApi.js";
import { dropCuratedPropAt } from "./townEditorDrag.js";
import { rasterElevationAt, unliftWorldY } from "./townEditorSelection.js";
import { setAudioTrackLibrary } from "./panels/inspector/townAudioInspector.js";
import type { TownViewport } from "./viewport/townViewport.js";

/** Browser "leave page?" prompt (also covers Vite full reloads) while map or catalog edits are unsaved. */
export function installUnsavedChangesGuard(store: TownEditorStore): void {
  window.addEventListener("beforeunload", (e) => {
    if (!store.isTownMapDirty() && !store.isCatalogDirty()) return;
    e.preventDefault();
  });
}

/** Scans the repo `assets/music/` library via the dev endpoint so newly dropped audio files appear in playlist pickers. */
export function loadAudioTrackLibrary(onLoaded: () => void): void {
  void listAudioTracks().then((files) => { setAudioTrackLibrary(files); onLoaded(); });
}

export interface EditorIoContext {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly setStatus: (msg: string, isError?: boolean) => void;
  readonly setBaking: (baking: boolean) => void;
  readonly onResetSelection: () => void;
  readonly onApplyImportedAsset: (assetId: string) => void;
  readonly onSpritesReloaded: () => void;
  readonly syncAll: () => void;
}

export async function runSaveMapAction(ctx: EditorIoContext): Promise<void> {
  const res = await saveEditorStateToRepo(ctx.store);
  ctx.setStatus(res.message, !res.ok);
}

export async function runImportDcMapAction(ctx: EditorIoContext): Promise<void> {
  try {
    const imported = await promptImportTownMapFile();
    if (!imported || !isValidTownMapDocument(imported)) return;
    ctx.store.applyEdit(withTownMapEdit(ctx.store.getSnapshot(), imported));
    ctx.onResetSelection();
    ctx.viewport.invalidateAllTownChunks();
    ctx.setStatus(`Imported ${imported.id}.dcmap.json (${imported.buildings.length} buildings).`);
  } catch (err) {
    ctx.setStatus(err instanceof Error ? err.message : "Import .dcmap failed.", true);
  }
}

export async function runSyncBlendsAction(ctx: EditorIoContext): Promise<void> {
  ctx.setBaking(true); ctx.setStatus("Scanning tools/sprite-studio/buildings/*.blend..."); ctx.syncAll();
  try {
    const res = await syncModifiedBlends();
    if (res.error) { ctx.setStatus(res.error, true); return; }
    if (res.catalog) { ctx.store.applyEdit(withCatalogEdit(ctx.store.getSnapshot(), res.catalog), { recordUndo: false }); ctx.store.markCatalogSaved(); }
    ctx.viewport.invalidateAllTownChunks();
    ctx.setStatus(res.syncedIds.length > 0 ? `Synced & baked ${res.syncedIds.length} .blend(s).` : "All .blend sprites up to date.");
  } finally {
    ctx.setBaking(false); ctx.syncAll();
  }
}

export async function runImportBlendAction(ctx: EditorIoContext): Promise<void> {
  ctx.setBaking(true); ctx.syncAll();
  try {
    const res = await promptImportBlendFile();
    if (!res) return;
    if (res.catalog) { ctx.store.applyEdit(withCatalogEdit(ctx.store.getSnapshot(), res.catalog), { recordUndo: false }); ctx.store.markCatalogSaved(); }
    ctx.onApplyImportedAsset(res.assetId);
    ctx.viewport.invalidateAllTownChunks();
    ctx.setStatus(`Imported & baked ${res.assetId}.blend.`);
  } catch (err) {
    ctx.setStatus(err instanceof Error ? err.message : "Import .blend failed.", true);
  } finally {
    ctx.setBaking(false); ctx.syncAll();
  }
}

export async function runReloadSpritesAction(ctx: EditorIoContext): Promise<void> {
  const reloaded = await reloadSpriteAssets();
  ctx.onSpritesReloaded();
  ctx.viewport.invalidateAllTownChunks(); ctx.viewport.overlays.markDirty();
  ctx.setStatus(`Reloaded ${reloaded.length} building sprite assets.`);
}

export async function runRebakeIdsAction(
  ctx: EditorIoContext,
  opts: { readonly ids: readonly string[]; readonly forceProcedural: boolean; readonly saveBlend: boolean },
): Promise<void> {
  if (opts.ids.length === 0) return;
  ctx.setBaking(true); ctx.setStatus(`Baking ${opts.ids.length} building(s)...`); ctx.syncAll();
  try {
    const res = await rebakeBuildings({ ids: opts.ids, layout: ctx.store.getSnapshot().layout, forceProcedural: opts.forceProcedural, saveBlend: opts.saveBlend });
    if (!res.ok) { ctx.setStatus(res.stderr || res.error || "Bake failed", true); return; }
    await reloadSpriteAssets(opts.ids);
    if (res.catalog) { ctx.store.applyEdit(withCatalogEdit(ctx.store.getSnapshot(), res.catalog), { recordUndo: false }); ctx.store.markCatalogSaved(); }
    ctx.onSpritesReloaded();
    ctx.store.clearDirtyBuildings(opts.ids);
    ctx.viewport.invalidateAllTownChunks();
    ctx.setStatus(`Rebaked & hot-reloaded ${opts.ids.length} building(s).`);
  } finally {
    ctx.setBaking(false); ctx.syncAll();
  }
}

export function computeAssetDropPreview(opts: {
  readonly viewport: TownViewport; readonly store: TownEditorStore; readonly payload: AssetDragPayload;
  readonly dressing: DressingToolOptions; readonly clientX: number; readonly clientY: number;
}): AssetDropPreview | null {
  if (!opts.viewport.isClientPointInCanvas(opts.clientX, opts.clientY)) return null;
  const [wx, wy] = opts.viewport.screenToWorld(opts.clientX, opts.clientY);
  const raster = opts.store.getRaster();
  const worldY = unliftWorldY(raster, { x: wx, visualY: wy });
  const x = opts.payload.kind === "prop" ? snapCoord(wx, opts.dressing.snap) : Math.round(wx);
  const y = opts.payload.kind === "prop" ? snapCoord(worldY, opts.dressing.snap) : Math.round(worldY);
  return { x, y, elev: rasterElevationAt(raster, x, y), kind: opts.payload.kind };
}

export function applyAssetDropOnCanvas(opts: {
  readonly viewport: TownViewport; readonly store: TownEditorStore; readonly payload: AssetDragPayload;
  readonly dressing: DressingToolOptions; readonly building: BuildingToolOptions;
  readonly clientX: number; readonly clientY: number;
}): { readonly selection: SelectionRef; readonly tool: EditorToolId; readonly overlayKey: keyof OverlayFlags } | null {
  if (!opts.viewport.isClientPointInCanvas(opts.clientX, opts.clientY)) return null;
  const [wx, wy] = opts.viewport.screenToWorld(opts.clientX, opts.clientY);
  if (opts.payload.kind === "prop") {
    const sel = dropCuratedPropAt({ store: opts.store, viewport: opts.viewport, kitPath: opts.payload.kitPath, dressing: opts.dressing, wx, visualY: wy });
    return sel ? { selection: sel, tool: "select", overlayKey: "props" } : null;
  }
  const worldY = unliftWorldY(opts.store.getRaster(), { x: wx, visualY: wy });
  const snap = opts.store.getSnapshot();
  const res = placeCatalogBuilding({ doc: snap.townMap, catalog: snap.catalog, layout: snap.layout, assetId: opts.payload.assetId, center: [wx, worldY] });
  opts.store.applyEdit(withTownMapEdit(snap, res.doc));
  opts.viewport.invalidateAllTownChunks();
  return { selection: { kind: "building", id: res.placed.id }, tool: "select", overlayKey: "buildings" };
}
