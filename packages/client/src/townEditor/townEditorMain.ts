/** Entry point for standalone full-screen Newbury Town Map Editor (/town-editor.html). */
import { BUILDING_CATALOG, rasterIndexOf } from "@dc2d/content";
import { TownEditorStore, withPointOverridesEdit } from "./model/editorStore.js";
import {
  DEFAULT_OVERLAY_FLAGS, type AssetDragPayload, type AssetDropPreview, type EditorToolId,
  type HoverHitTarget, type LeftDrawerId, type OverlayFlags, type ValidationReport,
} from "./model/editorTypes.js";
import { resetNpcRoute } from "./model/geometryOps.js";
import { validateTownLayout } from "./model/layoutValidation.js";
import { el } from "./panels/domHelpers.js";
import { InspectorPanel } from "./panels/inspector/inspectorPanel.js";
import { MaterialsPanel } from "./panels/materialsPanel.js";
import { SpritePalettePanel } from "./panels/spritePalette.js";
import { ToolOptionsBar } from "./panels/toolOptionsBar.js";
import { ToolRail } from "./panels/toolRail.js";
import { TopToolbar } from "./panels/topToolbar.js";
import { ValidationBar } from "./panels/validationBar.js";
import { buildInspectorCallbacks } from "./townEditorActions.js";
import { TownEditorController, type ControllerState } from "./townEditorController.js";
import {
  applyAssetDropOnCanvas, computeAssetDropPreview, installUnsavedChangesGuard, loadAudioTrackLibrary, runImportBlendAction, runImportDcMapAction,
  runRebakeIdsAction, runReloadSpritesAction, runSaveMapAction, runSyncBlendsAction, type EditorIoContext,
} from "./townEditorIoHandlers.js";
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
  private assetDropPreview: AssetDropPreview | null = null;
  private materialsAutoOpened = false;
  private readonly uiState: ControllerState = {
    tool: "select", activeDrawer: null, selection: null,
    terrain: { brushSize: 1, surface: "garden-lawn", elevation: "keep", eyedropElevation: false, shapeMode: "region", streetKind: "lane", streetWidth: 3 },
    building: { snapMode: "int", editVertices: false, pickDoorMode: false, selectedAssetId: Object.keys(BUILDING_CATALOG.assets)[0] ?? "guild-hall" },
    dressing: { snap: 0.5, defaultLayer: "ysort" },
    waypoint: { npcId: "npc-finn", route: "day", isolateSelected: false, addStopMode: false, ghostPlaying: false, ghostSpeed: 2.5 },
    draft: null, hoverTile: null,
  };
  private readonly topBar = this.createTopBar();
  private readonly subBar = this.createSubBar();
  private readonly toolRail = new ToolRail({ onSelectTool: (t) => this.selectTool(t), onToggleDrawer: (d) => this.toggleDrawer(d) });
  private readonly materialsPanel = new MaterialsPanel({
    onPickSurface: (surface) => { this.uiState.terrain = { ...this.uiState.terrain, surface }; if (this.uiState.tool !== "shape") this.uiState.tool = "brush"; this.syncAllUi(); },
    onClose: () => { this.uiState.activeDrawer = null; this.syncAllUi(); },
  });
  private readonly assetsDrawer = new SpritePalettePanel({
    onClose: () => { this.uiState.activeDrawer = null; this.syncAllUi(); },
    onDragMove: (payload, cx, cy) => this.handleAssetDragMove(payload, cx, cy),
    onDragEnd: (payload, cx, cy) => this.handleAssetDragEnd(payload, cx, cy),
  });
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
    const workspace = el("div", "te-workspace");
    workspace.append(this.toolRail.el, this.materialsPanel.el, this.assetsDrawer.el, this.viewportHost, this.inspector.el);
    const shell = el("div", "te-shell");
    shell.append(this.topBar.el, this.subBar.el, workspace, this.validationBar.el);
    this.root.append(shell);
  }

  async init(): Promise<void> {
    this.viewport = await TownViewport.mount(this.viewportHost);
    const atlas = this.viewport.terrainAtlas();
    this.materialsPanel.setAtlas(atlas);
    this.subBar.setAtlas(atlas);
    this.assetsDrawer.refresh();
    this.controller = new TownEditorController({
      store: this.store, viewport: this.viewport, state: this.uiState,
      hooks: {
        getOverlays: () => this.overlays, onStateChange: () => this.syncAllUi(), onHoverChange: (tile) => this.updateHoverBar(tile),
        onToolShortcut: (tool) => this.selectTool(tool), onToggleDrawerShortcut: (drawer) => this.toggleDrawer(drawer),
        onToggleGridShortcut: () => { this.overlays = { ...this.overlays, terrainGrid: !this.overlays.terrainGrid }; this.syncAllUi(); },
        onEyedropperSampled: (label) => this.topBar.setStatus(`Sampled material: ${label}`),
        onSaveShortcut: () => void runSaveMapAction(this.ioContext()),
      },
    });
    this.store.subscribe(() => this.syncAllUi());
    this.syncAllUi();
    installUnsavedChangesGuard(this.store);
    loadAudioTrackLibrary(() => this.inspector.refresh());
    this.viewport.startLoop(() => ({
      snapshot: this.store.getSnapshot(), raster: this.store.getRaster(), flags: this.overlays,
      selection: this.uiState.selection, tool: this.uiState.tool, terrainOpts: this.uiState.terrain,
      waypointOpts: this.uiState.waypoint, editVertices: this.uiState.building.editVertices,
      hoverTile: this.uiState.hoverTile, hoverTarget: this.hoverTarget, assetDropPreview: this.assetDropPreview,
      draft: this.uiState.draft, validation: this.cachedValidation, zoom: this.viewport.currentZoom(),
      lookup: this.viewport.manifestLookup,
    }), () => Boolean(this.uiState.waypoint.ghostPlaying));
  }

  private ioContext(): EditorIoContext {
    return {
      store: this.store, viewport: this.viewport,
      setStatus: (m, err) => this.topBar.setStatus(m, err),
      setBaking: (b) => { this.baking = b; },
      onResetSelection: () => { this.uiState.selection = null; },
      onApplyImportedAsset: (assetId) => { this.uiState.tool = "select"; this.uiState.building = { ...this.uiState.building, selectedAssetId: assetId }; },
      onSpritesReloaded: () => this.assetsDrawer.refresh(),
      syncAll: () => this.syncAllUi(),
    };
  }

  private selectTool(tool: EditorToolId): void {
    this.uiState.tool = tool; this.uiState.draft = null;
    if (tool === "brush" && !this.materialsAutoOpened) { this.materialsAutoOpened = true; this.uiState.activeDrawer ??= "materials"; }
    this.syncAllUi();
  }

  private toggleDrawer(drawer: Exclude<LeftDrawerId, null>): void {
    this.uiState.activeDrawer = this.uiState.activeDrawer === drawer ? null : drawer;
    if (drawer === "materials") this.materialsAutoOpened = true;
    this.syncAllUi();
  }

  private handleAssetDragMove(payload: AssetDragPayload, clientX: number, clientY: number): void {
    const next = computeAssetDropPreview({ viewport: this.viewport, store: this.store, payload, dressing: this.uiState.dressing, clientX, clientY });
    if (!next && !this.assetDropPreview) return;
    this.assetDropPreview = next;
    this.viewport.overlays.markHoverDirty();
    this.viewport.requestRender();
  }

  private handleAssetDragEnd(payload: AssetDragPayload, clientX: number, clientY: number): void {
    this.assetDropPreview = null;
    this.viewport.overlays.markHoverDirty();
    const res = applyAssetDropOnCanvas({ viewport: this.viewport, store: this.store, payload, dressing: this.uiState.dressing, building: this.uiState.building, clientX, clientY });
    if (!res) { this.viewport.requestRender(); return; }
    this.uiState.selection = res.selection;
    this.uiState.tool = res.tool;
    this.overlays = { ...this.overlays, [res.overlayKey]: true };
    this.syncAllUi();
  }

  private createTopBar(): TopToolbar {
    return new TopToolbar({
      onSelectTown: () => {},
      onToggleOverlay: (k, v) => {
        this.overlays = { ...this.overlays, [k]: v };
        if (k === "npcRoutes" && v) { this.uiState.tool = "select"; this.uiState.selection = { kind: "npcWaypoint", npcId: this.uiState.waypoint.npcId, route: this.uiState.waypoint.route, index: 0 }; }
        if (k === "npcRoutes" && !v) { this.uiState.waypoint = { ...this.uiState.waypoint, ghostPlaying: false, addStopMode: false }; if (this.uiState.selection?.kind === "npcWaypoint") this.uiState.selection = null; }
        this.syncAllUi();
      },
      onChangeDayPhase: (p) => { this.viewport.setDayPhase(p); this.syncAllUi(); },
      onUndo: () => { if (this.store.undo()) { this.viewport.invalidateAllTownChunks(); this.syncAllUi(); } },
      onRedo: () => { if (this.store.redo()) { this.viewport.invalidateAllTownChunks(); this.syncAllUi(); } },
      onSaveMap: () => void runSaveMapAction(this.ioContext()),
      onExportDcMap: () => { void import("./townEditorActions.js").then((m) => m.exportTownMapFile(this.store.getSnapshot().townMap)); this.topBar.setStatus("Exported .dcmap.json."); },
      onImportDcMap: () => void runImportDcMapAction(this.ioContext()),
      onSyncBlends: () => void (!this.baking && runSyncBlendsAction(this.ioContext())),
      onImportBlend: () => void (!this.baking && runImportBlendAction(this.ioContext())),
      onReloadSprites: () => void runReloadSpritesAction(this.ioContext()),
      onRebakeDirty: () => void (!this.baking && runRebakeIdsAction(this.ioContext(), { ids: this.store.getSnapshot().dirtyBuildingIds, forceProcedural: true, saveBlend: true })),
    }, this.overlays);
  }

  private createSubBar(): ToolOptionsBar {
    return new ToolOptionsBar({
      onTerrainOpts: (p) => { this.uiState.terrain = { ...this.uiState.terrain, ...p }; this.syncAllUi(); },
      onBuildingOpts: (p) => { this.uiState.building = { ...this.uiState.building, ...p }; this.syncAllUi(); },
      onDressingOpts: (p) => { this.uiState.dressing = { ...this.uiState.dressing, ...p }; this.syncAllUi(); },
      onWaypointOpts: (p) => {
        this.uiState.waypoint = { ...this.uiState.waypoint, ...p };
        if (p.npcId || p.route) this.uiState.selection = { kind: "npcWaypoint", npcId: this.uiState.waypoint.npcId, route: this.uiState.waypoint.route, index: 0 };
        this.syncAllUi();
      },
      onToggleOverlay: (k, v) => { this.overlays = { ...this.overlays, [k]: v }; this.syncAllUi(); },
      onToggleMaterialsDrawer: () => this.toggleDrawer("materials"),
      onToggleAssetsDrawer: () => this.toggleDrawer("assets"),
      onResetNpcRoute: () => {
        const snap = this.store.getSnapshot(); const { npcId, route } = this.uiState.waypoint;
        this.uiState.selection = { kind: "npcWaypoint", npcId, route, index: 0 };
        this.store.applyEdit(withPointOverridesEdit(snap, resetNpcRoute(snap.pointOverrides, { npcId, route })));
      },
      onCommitDraft: () => this.controller.commitDraft(),
      onCancelDraft: () => { this.uiState.draft = null; this.syncAllUi(); },
    });
  }

  private createInspector(): InspectorPanel {
    return new InspectorPanel(buildInspectorCallbacks({
      store: this.store, getViewport: () => this.viewport, clearSelection: () => { this.uiState.selection = null; },
      onSelectRef: (sel) => { this.uiState.selection = sel; this.syncAllUi(); },
      onToggleGhost: (npcId, route) => {
        const same = this.uiState.waypoint.npcId === npcId && this.uiState.waypoint.route === route;
        this.uiState.waypoint = { ...this.uiState.waypoint, npcId, route, ghostPlaying: same ? !this.uiState.waypoint.ghostPlaying : true };
        this.syncAllUi();
      },
      isGhostPlaying: () => Boolean(this.uiState.waypoint.ghostPlaying),
      onSelectEntity: (sel, pt) => {
        if (sel.kind === "anchor") this.overlays = { ...this.overlays, anchors: true, npcRoutes: false };
        else if (sel.kind === "building") this.overlays = { ...this.overlays, buildings: true };
        this.uiState.selection = sel; this.viewport.focusWorld(pt[0], pt[1], Math.max(1.6, this.viewport.currentZoom())); this.syncAllUi();
      },
      onRebake: (assetId, opts) => void (!this.baking && runRebakeIdsAction(this.ioContext(), { ids: [assetId], ...opts })),
    }));
  }

  private resolveHoverLabel(worldTile: readonly [number, number] | null): string | null {
    if (this.hoverTarget) return this.hoverTarget.label;
    if (!worldTile) return null;
    const r = this.store.getRaster();
    const bi = r.building[rasterIndexOf(r, Math.floor(worldTile[0]), Math.floor(worldTile[1]))] ?? -1;
    return bi >= 0 ? (this.store.getSnapshot().layout.buildings[bi]?.id ?? null) : null;
  }

  private resolveCanvasCursor(): string {
    if (this.hoverTarget) return this.hoverTarget.cursor;
    const addingStop = this.overlays.npcRoutes && Boolean(this.uiState.waypoint.addStopMode);
    return this.uiState.tool !== "select" || addingStop ? "crosshair" : "default";
  }

  private updateHoverBar(tile: readonly [number, number] | null): void {
    if (!this.viewport) return;
    const r = this.store.getRaster();
    const zoom = this.viewport.currentZoom();
    const worldTile: readonly [number, number] | null = tile ? [tile[0], unliftWorldY(r, { x: tile[0], visualY: tile[1] })] : null;
    this.hoverTarget = tile && this.uiState.tool === "select" ? describeHoverTarget({
      snapshot: this.store.getSnapshot(), raster: r, flags: this.overlays, tool: this.uiState.tool,
      selection: this.uiState.selection, editVertices: this.uiState.building.editVertices,
      lookup: this.viewport.manifestLookup, wx: tile[0], wy: tile[1], zoom, waypointOpts: this.uiState.waypoint,
    }) : null;
    this.viewport.canvas().style.cursor = this.resolveCanvasCursor();
    this.validationBar.updateHover({ tile: worldTile, raster: r, buildingId: this.resolveHoverLabel(worldTile), zoom });
    this.viewport.overlays.markHoverDirty();
    this.viewport.requestRender();
  }

  private syncAllUi(): void {
    if (!this.viewport) return;
    const snap = this.store.getSnapshot();
    this.toolRail.sync(this.uiState.tool, this.uiState.activeDrawer);
    this.materialsPanel.setActiveSurface(this.uiState.terrain.surface);
    this.materialsPanel.setVisible(this.uiState.activeDrawer === "materials");
    this.assetsDrawer.setVisible(this.uiState.activeDrawer === "assets");
    this.cachedValidation = validateTownLayout({ layout: snap.layout, raster: this.store.getRaster(), manifestLookup: this.viewport.manifestLookup });
    this.topBar.sync({ overlays: this.overlays, dayPhase: this.viewport.currentDayPhase(), canUndo: this.store.canUndo(), canRedo: this.store.canRedo(), mapDirty: this.store.isTownMapDirty() || this.store.isCatalogDirty(), dirtyBuildingCount: snap.dirtyBuildingIds.length, baking: this.baking });
    this.subBar.render({ tool: this.uiState.tool, overlays: this.overlays, selection: this.uiState.selection, terrain: this.uiState.terrain, building: this.uiState.building, dressing: this.uiState.dressing, waypoint: this.uiState.waypoint, draft: this.uiState.draft });
    this.inspector.render({ snapshot: snap, raster: this.store.getRaster(), recipes: this.store.getRecipes(), selection: this.uiState.selection, lookup: this.viewport.manifestLookup });
    this.validationBar.updateValidation(this.cachedValidation);
    this.updateHoverBar(this.uiState.hoverTile);
    this.viewport.overlays.markDirty();
    this.viewport.requestRender(2);
  }
}

const root = document.getElementById("town-editor-app");
if (root) void new TownEditorApp(root).init();
