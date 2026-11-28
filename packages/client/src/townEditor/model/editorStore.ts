/** Immutable Town Editor state store with Undo/Redo transactions and live TownMapDocument + catalog syncing. */
import {
  BUILDING_CATALOG, CURATED_DRESSING_DATA, NEWBURY_MAP, TOWN_POINT_OVERRIDES,
  TOWN_SURFACES, WILDERNESS_SURFACE, buildHavenholdRecipes, decodeTownMapToRaster,
  setActiveBuildingCatalogOverride, setActiveBuildingRecipesOverride, setActiveCuratedDressingOverride,
  setActivePointOverrides, setActiveTownLayoutOverride, setActiveTownMapOverride, townMapToCompatLayout,
  type BuildingAssetCatalog, type BuildingRecipe, type CuratedDressingFile,
  type TownLayoutSource, type TownMapDocument, type TownPointOverridesFile, type TownRaster,
} from "@dc2d/content";
import type { EditorSnapshot } from "./editorTypes.js";
import { syncCuratedPropsElevationInBox } from "./dressingOps.js";
import { dressingFromTownMap, syncDressingToTownMap, syncLayoutToTownMap } from "./townMapOps.js";

const MAX_HISTORY = 80;

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createInitialSnapshot(): EditorSnapshot {
  const townMap = cloneJson(NEWBURY_MAP);
  const catalog = cloneJson(BUILDING_CATALOG);
  const layout = townMapToCompatLayout(townMap, catalog);
  const dressing = dressingFromTownMap(townMap, cloneJson(CURATED_DRESSING_DATA));
  const pointOverrides = cloneJson(townMap.pointOverrides ?? TOWN_POINT_OVERRIDES);
  return { townMap, catalog, layout, dressing, pointOverrides, dirtyBuildingIds: [] };
}

interface PatchCellRows {
  readonly raster: TownRaster; readonly pal: readonly string[]; readonly gx: number; readonly gy: number;
  readonly sRow: string; readonly eRow: string; readonly stRow: string; readonly inRow: string;
}

function decodeSurfaceCode(ch: string | undefined, pal: readonly string[]): number {
  const sName = pal[Number.parseInt(ch ?? "0", 36)] ?? "wilderness";
  const sIdx = sName === "wilderness" ? WILDERNESS_SURFACE : TOWN_SURFACES.indexOf(sName as never);
  return sIdx >= 0 ? sIdx : WILDERNESS_SURFACE;
}

function patchRasterCell(c: PatchCellRows): void {
  const idx = c.gy * c.raster.width + c.gx;
  if ((c.raster.building[idx] ?? -1) < 0) c.raster.surface[idx] = decodeSurfaceCode(c.sRow[c.gx], c.pal);
  const elev = Number.parseInt(c.eRow[c.gx] ?? "0", 10);
  c.raster.elevation[idx] = Number.isNaN(elev) ? 0 : Math.max(0, Math.min(9, elev));
  c.raster.stairs[idx] = c.stRow[c.gx] === "1" ? 1 : 0;
  c.raster.inside[idx] = c.inRow[c.gx] === "1" ? 1 : 0;
}

function patchRasterBox(
  raster: TownRaster,
  doc: TownMapDocument,
  box: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number },
): void {
  const pal = doc.grid.surfacePalette;
  const x0 = Math.max(raster.minX, Math.floor(box.minX));
  const x1 = Math.min(raster.minX + raster.width - 1, Math.ceil(box.maxX) - 1);
  const y0 = Math.max(raster.minY, Math.floor(box.minY));
  const y1 = Math.min(raster.minY + raster.height - 1, Math.ceil(box.maxY) - 1);
  for (let wy = y0; wy <= y1; wy++) {
    const gy = wy - raster.minY;
    const sRow = doc.grid.surfaces[gy] ?? ""; const eRow = doc.grid.elevations[gy] ?? "";
    const stRow = doc.grid.stairs[gy] ?? ""; const inRow = doc.grid.inside[gy] ?? "";
    for (let wx = x0; wx <= x1; wx++) {
      patchRasterCell({ raster, pal, gx: wx - raster.minX, gy, sRow, eRow, stRow, inRow });
    }
  }
}

export class TownEditorStore {
  private current: EditorSnapshot;
  private undoStack: EditorSnapshot[] = [];
  private redoStack: EditorSnapshot[] = [];
  private txBase: EditorSnapshot | null = null;
  private txDeferredNotify = false;
  private savedTownMap: TownMapDocument;
  private savedCatalog: BuildingAssetCatalog;
  private raster: TownRaster;
  private recipes: readonly BuildingRecipe[];
  private readonly listeners = new Set<() => void>();

  constructor(initial: EditorSnapshot = createInitialSnapshot()) {
    this.current = initial;
    this.savedTownMap = initial.townMap;
    this.savedCatalog = initial.catalog;
    this.raster = decodeTownMapToRaster(initial.townMap, initial.catalog);
    this.recipes = buildHavenholdRecipes(initial.layout);
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): EditorSnapshot { return this.current; }
  getRaster(): TownRaster { return this.raster; }
  getRecipes(): readonly BuildingRecipe[] { return this.recipes; }
  canUndo(): boolean { return this.undoStack.length > 0; }
  canRedo(): boolean { return this.redoStack.length > 0; }
  isTownMapDirty(): boolean { return this.current.townMap !== this.savedTownMap; }
  isCatalogDirty(): boolean { return this.current.catalog !== this.savedCatalog; }
  isLayoutDirty(): boolean { return this.isTownMapDirty(); }
  isDressingDirty(): boolean { return this.isTownMapDirty(); }

  beginTransaction(): void {
    this.txBase ??= this.current;
    this.txDeferredNotify = false;
  }

  commitTransaction(): void {
    if (!this.txBase) return;
    if (this.txBase !== this.current) this.pushUndo(this.txBase);
    this.txBase = null;
    if (this.txDeferredNotify) {
      this.txDeferredNotify = false;
      this.notify();
    }
  }

  applyEdit(next: EditorSnapshot, opts: { readonly recordUndo?: boolean } = {}): void {
    const mapChanged = next.townMap !== this.current.townMap || next.catalog !== this.current.catalog;
    if (opts.recordUndo !== false && !this.txBase && next !== this.current) {
      this.pushUndo(this.current);
    }
    this.current = next;
    if (mapChanged) this.recomputeDerived(next);
    this.syncLiveOverrides();
    this.notify();
  }

  /** Fast path for interactive terrain brush strokes: mutates only `dirtyBox` in raster and skips DOM rebuilds mid-drag. */
  applyBrushGridEdit(opts: {
    readonly doc: TownMapDocument;
    readonly dirtyBox: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number };
  }): void {
    patchRasterBox(this.raster, opts.doc, opts.dirtyBox);
    const synced = syncCuratedPropsElevationInBox(this.current.dressing, { raster: this.raster, dirtyBox: opts.dirtyBox });
    const nextDoc = synced.changed ? syncDressingToTownMap(opts.doc, synced.file) : opts.doc;
    this.current = synced.changed ? { ...this.current, townMap: nextDoc, dressing: synced.file } : { ...this.current, townMap: nextDoc };
    if (synced.changed) setActiveCuratedDressingOverride(synced.file);
    setActiveTownMapOverride({ doc: nextDoc, raster: this.raster });
    setActiveTownLayoutOverride({ layout: this.current.layout, raster: this.raster });
    if (this.txBase) this.txDeferredNotify = true;
    else this.notify();
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.redoStack.push(this.current);
    this.restoreSnapshot(prev);
    return true;
  }

  redo(): boolean {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push(this.current);
    this.restoreSnapshot(next);
    return true;
  }

  markTownMapSaved(): void {
    this.savedTownMap = this.current.townMap;
    this.notify();
  }

  markCatalogSaved(): void {
    this.savedCatalog = this.current.catalog;
    this.notify();
  }

  markLayoutSaved(): void { this.markTownMapSaved(); }
  markDressingSaved(): void { this.markTownMapSaved(); }

  clearDirtyBuildings(ids: readonly string[]): void {
    const clearSet = new Set(ids);
    const remaining = this.current.dirtyBuildingIds.filter((id) => !clearSet.has(id));
    this.current = { ...this.current, dirtyBuildingIds: remaining };
    this.notify();
  }

  syncLiveOverrides(): void {
    setActiveBuildingCatalogOverride(this.current.catalog);
    setActiveTownMapOverride({ doc: this.current.townMap, raster: this.raster });
    setActiveTownLayoutOverride({ layout: this.current.layout, raster: this.raster });
    setActiveBuildingRecipesOverride(this.recipes);
    setActiveCuratedDressingOverride(this.current.dressing);
    setActivePointOverrides(this.current.pointOverrides);
  }

  clearLiveOverrides(): void {
    setActiveBuildingCatalogOverride(null);
    setActiveTownMapOverride(null);
    setActiveTownLayoutOverride(null);
    setActiveBuildingRecipesOverride(null);
    setActiveCuratedDressingOverride(null);
    setActivePointOverrides(null);
  }

  private recomputeDerived(snap: EditorSnapshot): void {
    this.raster = decodeTownMapToRaster(snap.townMap, snap.catalog);
    this.recipes = buildHavenholdRecipes(snap.layout);
  }

  private pushUndo(entry: EditorSnapshot): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift();
    this.redoStack = [];
  }

  private restoreSnapshot(snap: EditorSnapshot): void {
    const mapChanged = snap.townMap !== this.current.townMap || snap.catalog !== this.current.catalog;
    this.current = snap;
    if (mapChanged) this.recomputeDerived(snap);
    this.syncLiveOverrides();
    this.notify();
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }
}

export function withTownMapEdit(snap: EditorSnapshot, townMap: TownMapDocument, dirtyId?: string): EditorSnapshot {
  const layout = townMapToCompatLayout(townMap, snap.catalog, snap.layout);
  const dressing = dressingFromTownMap(townMap, snap.dressing);
  const pointOverrides = townMap.pointOverrides ?? snap.pointOverrides;
  const dirtyBuildingIds = !dirtyId || snap.dirtyBuildingIds.includes(dirtyId)
    ? snap.dirtyBuildingIds
    : [...snap.dirtyBuildingIds, dirtyId];
  return { ...snap, townMap, layout, dressing, pointOverrides, dirtyBuildingIds };
}

export function withCatalogEdit(snap: EditorSnapshot, catalog: BuildingAssetCatalog): EditorSnapshot {
  const layout = townMapToCompatLayout(snap.townMap, catalog, snap.layout);
  return { ...snap, catalog, layout };
}

export function withLayoutEdit(snap: EditorSnapshot, layout: TownLayoutSource, dirtyId?: string): EditorSnapshot {
  const townMap = syncLayoutToTownMap(snap.townMap, snap.catalog, layout);
  const dirtyBuildingIds = !dirtyId || snap.dirtyBuildingIds.includes(dirtyId)
    ? snap.dirtyBuildingIds
    : [...snap.dirtyBuildingIds, dirtyId];
  return { ...snap, townMap, layout, dirtyBuildingIds };
}

export function withDressingEdit(snap: EditorSnapshot, dressing: CuratedDressingFile): EditorSnapshot {
  const townMap = syncDressingToTownMap(snap.townMap, dressing);
  return { ...snap, townMap, dressing };
}

export function withPointOverridesEdit(snap: EditorSnapshot, pointOverrides: TownPointOverridesFile): EditorSnapshot {
  const townMap: TownMapDocument = { ...snap.townMap, pointOverrides };
  return { ...snap, townMap, pointOverrides };
}
