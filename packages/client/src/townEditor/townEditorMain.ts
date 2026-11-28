/** Entry point for standalone full-screen Newbury Town Map Editor (/town-editor.html). */
import { BUILDING_CATALOG, listBuildingAssets, rasterIndexOf, type BuildingAssetCatalog } from "@dc2d/content";
import { reloadSpriteAssets } from "../render/textures/spriteManifest.js";
import { TownEditorStore, withCatalogEdit, withTownMapEdit } from "./model/editorStore.js";
import { DEFAULT_OVERLAY_FLAGS, type HoverHitTarget, type OverlayFlags, type ValidationReport } from "./model/editorTypes.js";
import { validateTownLayout } from "./model/layoutValidation.js";
import { placeCatalogBuilding } from "./model/townMapOps.js";
import { el } from "./panels/domHelpers.js";
import { InspectorPanel } from "./panels/inspectorPanel.js";
import { SpritePalettePanel } from "./panels/spritePalette.js";
import { ToolOptionsBar } from "./panels/toolOptionsBar.js";
import { TopToolbar } from "./panels/topToolbar.js";
import { ValidationBar } from "./panels/validationBar.js";
import {
  buildInspectorCallbacks, exportTownMapFile, promptImportBlendFile,
  promptImportTownMapFile, saveEditorStateToRepo, syncModifiedBlends,
} from "./townEditorActions.js";
import { rebakeBuildings } from "./townEditorApi.js";
import { TownEditorController, type ControllerState } from "./townEditorController.js";
import { describeHoverTarget, unliftWorldY } from "./townEditorSelection.js";
import { ensureTownEditorStyles } from "./townEditorStyles.js";
import { TownViewport } from "./viewport/townViewport.js";

const EMPTY_VALIDATION: ValidationReport = { overlaps: 0, blockedDoors: 0, hiddenDoors: 0, unreachable: 0, issues: [] };

class TownEditorApp {
  private readonly store = new TownEditorStore();
  private overlays: OverlayFlags = { ...DEFAULT_OVERLAY_FLAGS };
  private baking = false;
  private cachedValidation: ValidationReport = EMPTY_VALIDATION;
  private hoverTarget: HoverHitTarget | null = null;
  private readonly uiState: ControllerState = {
    tool: "select",
    selection: null,
    terrain: { mode: "brush", brushSize: 1, surface: "garden-lawn", elevation: "keep", streetKind: "lane", streetWidth: 3 },
    building: { snapMode: "int", editVertices: false, pickDoorMode: false, selectedAssetId: Object.keys(BUILDING_CATALOG.assets)[0] ?? "guild-hall" },
    dressing: { snap: 0.5, defaultLayer: "ysort", activeKitPath: null },
    draft: null,
    hoverTile: null,
  };
  private readonly topBar = this.createTopBar();
  private readonly subBar = this.createSubBar();
  private readonly palette = new SpritePalettePanel((kitPath) => { this.uiState.dressing = { ...this.uiState.dressing, activeKitPath: kitPath }; this.syncAllUi(); });
  private readonly inspector = this.createInspector();
  private readonly validationBar = new ValidationBar((issue) => {
    this.viewport.focusWorld(issue.x, issue.y, Math.max(2.0, this.viewport.currentZoom()));
    if (issue.buildingId) this.uiState.selection = { kind: "building", id: issue.buildingId };
    this.syncAllUi();
  });
  private readonly viewportHost = el("div", "te-viewport");
  private viewport!: TownViewport;
  private controller!: TownEditorController;

  constructor(private readonly root: HTMLElement) {
    ensureTownEditorStyles();
    this.store.syncLiveOverrides();
    this.palette.el.hidden = true;
    const workspace = el("div", "te-workspace");
    workspace.append(this.palette.el, this.viewportHost, this.inspector.el);
    const shell = el("div", "te-shell");
    shell.append(this.topBar.el, this.subBar.el, workspace, this.validationBar.el);
    this.root.append(shell);
  }

  async init(): Promise<void> {
    this.viewport = await TownViewport.mount(this.viewportHost);
    this.palette.refresh();
    this.controller = new TownEditorController({
      store: this.store, viewport: this.viewport, state: this.uiState,
      hooks: {
        getOverlays: () => this.overlays,
        onStateChange: () => this.syncAllUi(),
        onHoverChange: (tile) => this.updateHoverBar(tile),
        onToolShortcut: (tool) => { this.uiState.tool = tool; this.uiState.draft = null; this.syncAllUi(); },
        onSaveShortcut: () => void this.handleSaveMap(),
      },
    });
    this.store.subscribe(() => this.syncAllUi());
    this.syncAllUi();
    this.viewport.startLoop(() => ({
      snapshot: this.store.getSnapshot(), raster: this.store.getRaster(), flags: this.overlays,
      selection: this.uiState.selection, tool: this.uiState.tool, terrainOpts: this.uiState.terrain,
      editVertices: this.uiState.building.editVertices, hoverTile: this.uiState.hoverTile,
      hoverTarget: this.hoverTarget, draft: this.uiState.draft, validation: this.cachedValidation,
      zoom: this.viewport.currentZoom(), lookup: this.viewport.manifestLookup,
    }));
  }

  private createTopBar(): TopToolbar {
    return new TopToolbar({
      onSelectTown: () => {},
      onSelectTool: (t) => { this.uiState.tool = t; this.uiState.draft = null; this.syncAllUi(); },
      onToggleOverlay: (k, v) => { this.overlays = { ...this.overlays, [k]: v }; this.syncAllUi(); },
      onChangeDayPhase: (p) => { this.viewport.setDayPhase(p); this.syncAllUi(); },
      onUndo: () => { if (this.store.undo()) { this.viewport.invalidateAllTownChunks(); this.syncAllUi(); } },
      onRedo: () => { if (this.store.redo()) { this.viewport.invalidateAllTownChunks(); this.syncAllUi(); } },
      onSaveMap: () => void this.handleSaveMap(),
      onExportDcMap: () => { exportTownMapFile(this.store.getSnapshot().townMap); this.topBar.setStatus("Exported .dcmap.json."); },
      onImportDcMap: () => void this.handleImportDcMap(),
      onSyncBlends: () => void this.handleSyncBlends(),
      onImportBlend: () => void this.handleImportBlend(),
      onReloadSprites: () => void this.handleReloadSprites(),
      onRebakeDirty: () => void this.handleRebakeIds(this.store.getSnapshot().dirtyBuildingIds, { forceProcedural: true, saveBlend: true }),
    }, this.overlays);
  }

  private createSubBar(): ToolOptionsBar {
    return new ToolOptionsBar({
      onTerrainOpts: (p) => { this.uiState.terrain = { ...this.uiState.terrain, ...p }; this.syncAllUi(); },
      onBuildingOpts: (p) => { this.uiState.building = { ...this.uiState.building, ...p }; this.syncAllUi(); },
      onDressingOpts: (p) => { this.uiState.dressing = { ...this.uiState.dressing, ...p }; this.palette.setActiveKit(this.uiState.dressing.activeKitPath); this.syncAllUi(); },
      onPlaceCatalogBuilding: () => this.placeSelectedCatalogBuilding(),
      onStartDraft: (kind) => { this.uiState.draft = { kind, points: [] }; this.syncAllUi(); },
      onCommitDraft: () => this.controller.commitDraft(),
      onCancelDraft: () => { this.uiState.draft = null; this.syncAllUi(); },
    });
  }

  private placeSelectedCatalogBuilding(): void {
    const center = this.viewport.screenToWorld(window.innerWidth * 0.5, window.innerHeight * 0.5);
    const snap = this.store.getSnapshot();
    const res = placeCatalogBuilding({ doc: snap.townMap, catalog: snap.catalog, layout: snap.layout, assetId: this.uiState.building.selectedAssetId, center });
    this.store.applyEdit(withTownMapEdit(snap, res.doc));
    this.uiState.selection = { kind: "building", id: res.placed.id };
    this.viewport.invalidateAllTownChunks();
    this.syncAllUi();
  }

  private createInspector(): InspectorPanel {
    return new InspectorPanel(buildInspectorCallbacks({
      store: this.store,
      getViewport: () => this.viewport,
      clearSelection: () => { this.uiState.selection = null; },
      onSelectEntity: (sel, pt) => {
        this.uiState.selection = sel;
        this.viewport.focusWorld(pt[0], pt[1], Math.max(1.6, this.viewport.currentZoom()));
        this.syncAllUi();
      },
      onRebake: (assetId, opts) => void this.handleRebakeIds([assetId], opts),
    }));
  }

  private resolveHoverLabel(worldTile: readonly [number, number] | null): string | null {
    if (this.hoverTarget) return this.hoverTarget.label;
    if (!worldTile) return null;
    const r = this.store.getRaster();
    const bi = r.building[rasterIndexOf(r, Math.floor(worldTile[0]), Math.floor(worldTile[1]))] ?? -1;
    return bi >= 0 ? (this.store.getSnapshot().layout.buildings[bi]?.id ?? null) : null;
  }

  private updateHoverBar(tile: readonly [number, number] | null): void {
    if (!this.viewport) return;
    const r = this.store.getRaster();
    const zoom = this.viewport.currentZoom();
    const worldTile: readonly [number, number] | null = tile ? [tile[0], unliftWorldY(r, { x: tile[0], visualY: tile[1] })] : null;
    this.hoverTarget = tile ? describeHoverTarget({
      snapshot: this.store.getSnapshot(), raster: r, flags: this.overlays, tool: this.uiState.tool,
      selection: this.uiState.selection, editVertices: this.uiState.building.editVertices,
      lookup: this.viewport.manifestLookup, wx: tile[0], wy: tile[1], zoom,
    }) : null;
    const defaultCur = this.uiState.tool === "terrain" ? "crosshair" : "default";
    this.viewport.canvas().style.cursor = this.hoverTarget?.cursor ?? defaultCur;
    this.validationBar.updateHover({ tile: worldTile, raster: r, buildingId: this.resolveHoverLabel(worldTile), zoom });
    this.viewport.overlays.markHoverDirty();
  }

  private syncAllUi(): void {
    if (!this.viewport) return;
    const snap = this.store.getSnapshot();
    this.cachedValidation = validateTownLayout({ layout: snap.layout, raster: this.store.getRaster(), manifestLookup: this.viewport.manifestLookup });
    this.palette.setVisible(this.uiState.tool === "dressing");
    this.topBar.sync({
      activeTool: this.uiState.tool, dayPhase: this.viewport.currentDayPhase(), canUndo: this.store.canUndo(),
      canRedo: this.store.canRedo(), mapDirty: this.store.isTownMapDirty() || this.store.isCatalogDirty(),
      dirtyBuildingCount: snap.dirtyBuildingIds.length, baking: this.baking,
    });
    this.subBar.render({
      tool: this.uiState.tool, terrain: this.uiState.terrain, building: this.uiState.building,
      dressing: this.uiState.dressing, catalogAssets: listBuildingAssets(), draft: this.uiState.draft,
    });
    this.inspector.render({
      snapshot: snap, raster: this.store.getRaster(), recipes: this.store.getRecipes(),
      selection: this.uiState.selection, lookup: this.viewport.manifestLookup,
    });
    this.validationBar.updateValidation(this.cachedValidation);
    this.updateHoverBar(this.uiState.hoverTile);
    this.viewport.overlays.markDirty();
  }

  private applyUpdatedCatalog(catalog: BuildingAssetCatalog | undefined): void {
    if (!catalog) return;
    this.store.applyEdit(withCatalogEdit(this.store.getSnapshot(), catalog), { recordUndo: false });
    this.store.markCatalogSaved();
  }

  private async handleSaveMap(): Promise<void> {
    const res = await saveEditorStateToRepo(this.store);
    this.topBar.setStatus(res.message, !res.ok);
  }

  private async handleImportDcMap(): Promise<void> {
    try {
      const imported = await promptImportTownMapFile();
      if (!imported) return;
      this.store.applyEdit(withTownMapEdit(this.store.getSnapshot(), imported));
      this.uiState.selection = null;
      this.viewport.invalidateAllTownChunks();
      this.topBar.setStatus(`Imported ${imported.id}.dcmap.json (${imported.buildings.length} buildings).`);
    } catch (err) {
      this.topBar.setStatus(err instanceof Error ? err.message : "Import .dcmap failed.", true);
    }
  }

  private async handleSyncBlends(): Promise<void> {
    if (this.baking) return;
    this.baking = true; this.topBar.setStatus("Scanning tools/sprite-studio/buildings/*.blend..."); this.syncAllUi();
    try {
      const res = await syncModifiedBlends();
      if (res.error) { this.topBar.setStatus(res.error, true); return; }
      this.applyUpdatedCatalog(res.catalog);
      this.viewport.invalidateAllTownChunks();
      this.topBar.setStatus(res.syncedIds.length > 0 ? `Synced & baked ${res.syncedIds.length} .blend(s).` : "All .blend sprites up to date.");
    } finally {
      this.baking = false; this.syncAllUi();
    }
  }

  private async handleImportBlend(): Promise<void> {
    if (this.baking) return;
    this.baking = true; this.syncAllUi();
    try {
      const res = await promptImportBlendFile();
      if (!res) return;
      this.applyUpdatedCatalog(res.catalog);
      this.uiState.tool = "building"; this.uiState.building = { ...this.uiState.building, selectedAssetId: res.assetId };
      this.viewport.invalidateAllTownChunks();
      this.topBar.setStatus(`Imported & baked ${res.assetId}.blend — ready to place.`);
    } catch (err) {
      this.topBar.setStatus(err instanceof Error ? err.message : "Import .blend failed.", true);
    } finally {
      this.baking = false; this.syncAllUi();
    }
  }

  private async handleReloadSprites(): Promise<void> {
    const reloaded = await reloadSpriteAssets();
    this.viewport.invalidateAllTownChunks(); this.viewport.overlays.markDirty();
    this.topBar.setStatus(`Reloaded ${reloaded.length} building sprite assets.`);
  }

  private async handleRebakeIds(ids: readonly string[], opts: { readonly forceProcedural: boolean; readonly saveBlend: boolean }): Promise<void> {
    if (ids.length === 0 || this.baking) return;
    this.baking = true; this.topBar.setStatus(`Baking ${ids.length} building(s)...`); this.syncAllUi();
    try {
      const res = await rebakeBuildings({ ids, layout: this.store.getSnapshot().layout, ...opts });
      if (!res.ok) { this.topBar.setStatus(res.stderr || res.error || "Bake failed", true); return; }
      await reloadSpriteAssets(ids); this.applyUpdatedCatalog(res.catalog);
      this.store.clearDirtyBuildings(ids); this.viewport.invalidateAllTownChunks();
      this.topBar.setStatus(`Rebaked & hot-reloaded ${ids.length} building(s).`);
    } finally {
      this.baking = false; this.syncAllUi();
    }
  }
}

const root = document.getElementById("town-editor-app");
if (root) {
  const app = new TownEditorApp(root);
  void app.init();
}
