/** Pointer, pan/zoom, drag-deadzone, keyboard shortcut, eyedropper & tool controller for the Town Editor. */
import type { LayoutPoint } from "@dc2d/content";
import { buildingBBox, patchBuilding } from "./model/buildingOps.js";
import { TownEditorStore, withLayoutEdit, withPointOverridesEdit, withTownMapEdit } from "./model/editorStore.js";
import type {
  BuildingToolOptions, DressingToolOptions, EditorDraftShape, EditorToolId, LeftDrawerId,
  OverlayFlags, SelectionRef, TerrainToolOptions, WaypointToolOptions,
} from "./model/editorTypes.js";
import { addNpcWaypoint } from "./model/geometryOps.js";
import { computeAffectedChunks } from "./model/terrainOps.js";
import { paintTownMapBrush, stampDraftIntoTownMap, type TerrainBrushActionTool } from "./model/townMapOps.js";
import { applyEntityDragStep, beginHandleDrag, computeEntityHitDrag, type DragState } from "./townEditorDrag.js";
import {
  BRUSH_TOOL_SET, bresenhamLine, expandUniqueStrokeTiles, runActionShortcut,
  runModifierShortcut, runToolKeyShortcut, sampleEyedropperAt, stepBrushSizeValue,
} from "./townEditorInputHelpers.js";
import { hitTestActiveHandle, hitTestEntity, unliftWorldY } from "./townEditorSelection.js";
import type { TownViewport } from "./viewport/townViewport.js";

const DRAG_THRESHOLD_PX = 4;
const isEditableTarget = (target: EventTarget | null): boolean =>
  ["INPUT", "SELECT", "TEXTAREA"].includes((target as HTMLElement | null)?.tagName ?? "");

export interface ControllerState {
  tool: EditorToolId;
  activeDrawer: LeftDrawerId;
  selection: SelectionRef | null;
  terrain: TerrainToolOptions;
  building: BuildingToolOptions;
  dressing: DressingToolOptions;
  waypoint: WaypointToolOptions;
  draft: EditorDraftShape | null;
  hoverTile: LayoutPoint | null;
}

export interface ControllerHooks {
  readonly getOverlays: () => OverlayFlags;
  readonly onStateChange: () => void;
  readonly onHoverChange: (tile: LayoutPoint | null) => void;
  readonly onToolShortcut: (tool: EditorToolId) => void;
  readonly onToggleDrawerShortcut: (drawer: Exclude<LeftDrawerId, null>) => void;
  readonly onToggleGridShortcut: () => void;
  readonly onEyedropperSampled: (label: string) => void;
  readonly onSaveShortcut: () => void;
}

export class TownEditorController {
  private spaceHeld = false;
  private drag: DragState | null = null;
  private dragOriginPx: readonly [number, number] | null = null;
  private dragThresholdMet = false;
  private readonly brushStrokeVisited = new Set<string>();
  private readonly store: TownEditorStore;
  private readonly viewport: TownViewport;
  private readonly state: ControllerState;
  private readonly hooks: ControllerHooks;

  constructor(opts: { readonly store: TownEditorStore; readonly viewport: TownViewport; readonly state: ControllerState; readonly hooks: ControllerHooks }) {
    this.store = opts.store; this.viewport = opts.viewport; this.state = opts.state; this.hooks = opts.hooks;
    const canvas = opts.viewport.canvas();
    canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  commitDraft(): void {
    const draft = this.state.draft;
    if (!draft) return;
    const minPts = draft.kind === "region" || draft.kind === "zone" ? 3 : 2;
    if (draft.points.length >= minPts) {
      const snap = this.store.getSnapshot();
      this.store.applyEdit(withTownMapEdit(snap, stampDraftIntoTownMap(snap.townMap, { draft, terrain: this.state.terrain })));
      this.viewport.invalidateAllTownChunks();
    }
    this.state.draft = null;
    this.hooks.onStateChange();
  }

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.viewport.zoomAtClientPoint(e.clientX, e.clientY, e.deltaY < 0 ? 1.15 : 1 / 1.15);
    this.hooks.onHoverChange(this.viewport.screenToWorld(e.clientX, e.clientY));
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button === 1 || e.button === 2 || (e.button === 0 && this.spaceHeld)) {
      this.drag = { mode: "pan", lastX: e.clientX, lastY: e.clientY }; this.dragThresholdMet = true; return;
    }
    if (e.button !== 0) return;
    this.dragOriginPx = [e.clientX, e.clientY]; this.dragThresholdMet = false;
    const [wx, wy] = this.viewport.screenToWorld(e.clientX, e.clientY);
    this.dispatchPrimaryPointerDown({ wx, wy, altKey: e.altKey });
  };

  private dispatchPrimaryPointerDown(opts: { readonly wx: number; readonly wy: number; readonly altKey: boolean }): void {
    const { wx, wy, altKey } = opts;
    if (this.state.draft) { this.appendDraftPoint(wx, wy); return; }
    if (this.state.tool === "eyedropper" || (this.state.tool === "brush" && altKey)) { this.sampleTileEyedropper(wx, wy); return; }
    if (BRUSH_TOOL_SET.has(this.state.tool)) { this.beginBrushStroke(wx, wy); return; }
    if (this.state.tool === "shape") { this.beginShapeDraft(wx, wy); return; }
    this.dispatchSelectModeDown(wx, wy);
  }

  private dispatchSelectModeDown(wx: number, wy: number): void {
    if (this.state.building.pickDoorMode) { this.pickDoorTile(wx, wy); return; }
    if (this.hooks.getOverlays().npcRoutes && this.state.waypoint.addStopMode) { this.handleWaypointDown(wx, wy); return; }
    this.handleEntityPointerDown(wx, wy);
  }

  private sampleTileEyedropper(wx: number, wy: number): void {
    const res = sampleEyedropperAt({ raster: this.store.getRaster(), terrain: this.state.terrain, wx, wy });
    if (!res) return;
    this.state.terrain = res.terrain;
    this.state.tool = "brush";
    this.hooks.onEyedropperSampled(res.label);
    this.hooks.onStateChange();
  }

  private beginBrushStroke(wx: number, wy: number): void {
    const tx = Math.floor(wx); const ty = Math.floor(unliftWorldY(this.store.getRaster(), { x: wx, visualY: wy }));
    this.brushStrokeVisited.clear(); this.store.beginTransaction(); this.dragThresholdMet = true;
    this.paintBrushTiles([[tx, ty]]);
    this.drag = { mode: "brush", lastTile: [tx, ty] };
  }

  private beginShapeDraft(wx: number, wy: number): void {
    const worldY = unliftWorldY(this.store.getRaster(), { x: wx, visualY: wy });
    this.state.draft = { kind: this.state.terrain.shapeMode, points: [[Math.round(wx * 2) / 2, Math.round(worldY * 2) / 2]] };
    this.hooks.onStateChange();
  }

  private handleWaypointDown(wx: number, wy: number): void {
    const snap = this.store.getSnapshot(); const raster = this.store.getRaster();
    const hit = hitTestEntity({
      snapshot: snap, raster, flags: this.hooks.getOverlays(), tool: this.state.tool,
      lookup: this.viewport.manifestLookup, wx, wy, zoom: this.viewport.currentZoom(),
      selection: this.state.selection, waypointOpts: this.state.waypoint,
    });
    if (hit?.kind === "npcWaypoint") {
      this.state.selection = hit; this.state.waypoint = { ...this.state.waypoint, npcId: hit.npcId, route: hit.route };
      this.hooks.onStateChange(); this.store.beginTransaction();
      this.drag = computeEntityHitDrag({ store: this.store, hit, wx, wy });
      return;
    }
    const worldY = unliftWorldY(raster, { x: wx, visualY: wy });
    const { npcId, route } = this.state.waypoint;
    const res = addNpcWaypoint(snap.pointOverrides, { npcId, route, pt: [wx, worldY] });
    this.state.selection = { kind: "npcWaypoint", npcId, route, index: res.index };
    this.store.applyEdit(withPointOverridesEdit(snap, res.overrides));
  }

  private appendDraftPoint(wx: number, wy: number): void {
    if (!this.state.draft) return;
    const pt: LayoutPoint = [Math.round(wx * 2) / 2, Math.round(unliftWorldY(this.store.getRaster(), { x: wx, visualY: wy }) * 2) / 2];
    this.state.draft = { ...this.state.draft, points: [...this.state.draft.points, pt] };
    this.hooks.onStateChange();
  }

  private paintBrushTiles(tiles: readonly LayoutPoint[]): void {
    const snap = this.store.getSnapshot();
    const tool = this.state.tool as TerrainBrushActionTool;
    const isStep = tool === "raise" || tool === "lower";
    const batch = isStep ? expandUniqueStrokeTiles({ centers: tiles, brushSize: this.state.terrain.brushSize, visited: this.brushStrokeVisited }) : tiles;
    if (batch.length === 0) return;
    const terrain = isStep ? { ...this.state.terrain, brushSize: 1 as const } : this.state.terrain;
    const res = paintTownMapBrush(snap.townMap, { tool, tiles: batch, terrain, raster: this.store.getRaster() });
    this.store.applyBrushGridEdit({ doc: res.doc, dirtyBox: res.dirtyBox });
    this.viewport.invalidateChunks(computeAffectedChunks(res.dirtyBox));
    this.viewport.overlays.markHoverDirty();
    this.hooks.onHoverChange(this.state.hoverTile);
    this.viewport.requestRender(2);
  }

  private pickDoorTile(wx: number, visualY: number): void {
    const sel = this.state.selection;
    if (sel?.kind !== "building" && sel?.kind !== "buildingVertex") return;
    const worldY = unliftWorldY(this.store.getRaster(), { x: wx, visualY });
    const snap = this.store.getSnapshot();
    const b = snap.layout.buildings.find((item) => item.id === sel.id);
    if (!b) return;
    const next = patchBuilding(snap.layout, b.id, { doors: [{ ...b.doors[0]!, x: Math.floor(wx), y: Math.floor(worldY) }, ...b.doors.slice(1)] });
    this.store.applyEdit(withLayoutEdit(snap, next, b.id));
    this.state.building = { ...this.state.building, pickDoorMode: false };
    this.viewport.invalidateChunks(computeAffectedChunks(buildingBBox(b.polygon)));
    this.hooks.onStateChange();
  }

  private handleEntityPointerDown(wx: number, wy: number): void {
    const snap = this.store.getSnapshot(); const raster = this.store.getRaster();
    const handle = hitTestActiveHandle({ layout: snap.layout, raster, selection: this.state.selection, wx, wy, zoom: this.viewport.currentZoom(), editVertices: this.state.building.editVertices });
    if (handle) {
      this.drag = beginHandleDrag({ store: this.store, handle, wx, wy, onSelect: (s) => { this.state.selection = s; } });
      this.hooks.onStateChange();
      return;
    }
    const hit = hitTestEntity({
      snapshot: snap, raster, flags: this.hooks.getOverlays(), tool: this.state.tool,
      lookup: this.viewport.manifestLookup, wx, wy, zoom: this.viewport.currentZoom(),
      selection: this.state.selection, waypointOpts: this.state.waypoint,
    });
    if (hit?.kind === "npcWaypoint") this.state.waypoint = { ...this.state.waypoint, npcId: hit.npcId, route: hit.route };
    this.state.selection = hit;
    this.hooks.onStateChange();
    if (hit) { this.store.beginTransaction(); this.drag = computeEntityHitDrag({ store: this.store, hit, wx, wy }); }
  }

  private stepBrushMove(wx: number, wy: number): void {
    if (this.drag?.mode !== "brush") return;
    const nx = Math.floor(wx); const ny = Math.floor(unliftWorldY(this.store.getRaster(), { x: wx, visualY: wy }));
    const [lx, ly] = this.drag.lastTile;
    if (nx === lx && ny === ly) return;
    this.drag = { mode: "brush", lastTile: [nx, ny] };
    this.paintBrushTiles(bresenhamLine({ x0: lx, y0: ly, x1: nx, y1: ny }));
  }

  private onPointerMove = (e: PointerEvent): void => {
    const [wx, wy] = this.viewport.screenToWorld(e.clientX, e.clientY);
    this.state.hoverTile = [wx, wy];
    this.hooks.onHoverChange(this.state.hoverTile);
    if (!this.drag) return;
    if (this.drag.mode === "pan") {
      this.viewport.panByScreenDelta(e.clientX - this.drag.lastX, e.clientY - this.drag.lastY);
      this.drag = { mode: "pan", lastX: e.clientX, lastY: e.clientY };
      return;
    }
    if (this.drag.mode === "brush") { this.stepBrushMove(wx, wy); return; }
    if (!this.dragThresholdMet && this.dragOriginPx && Math.hypot(e.clientX - this.dragOriginPx[0], e.clientY - this.dragOriginPx[1]) < DRAG_THRESHOLD_PX) return;
    this.dragThresholdMet = true;
    this.drag = applyEntityDragStep({ store: this.store, viewport: this.viewport, drag: this.drag, wx, wy, buildingOpts: this.state.building, dressingOpts: this.state.dressing });
    this.viewport.requestRender(2);
  };

  private onPointerUp = (): void => {
    this.brushStrokeVisited.clear();
    if (!this.drag) return;
    this.drag = null; this.dragOriginPx = null; this.dragThresholdMet = false;
    this.store.commitTransaction(); this.hooks.onStateChange();
  };

  private resetToSelectMode(): void {
    this.state.draft = null;
    this.state.selection = null;
    this.state.tool = "select";
    this.state.building = { ...this.state.building, pickDoorMode: false };
    this.state.waypoint = { ...this.state.waypoint, addStopMode: false };
    this.hooks.onStateChange();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isEditableTarget(e.target)) return;
    if (e.code === "Space") { this.spaceHeld = true; e.preventDefault(); return; }
    if (runModifierShortcut(e, { store: this.store, viewport: this.viewport, onSave: this.hooks.onSaveShortcut, onChange: this.hooks.onStateChange })) return;
    const acted = runActionShortcut(e.key, {
      draft: this.state.draft, selection: this.state.selection, store: this.store, viewport: this.viewport,
      onCommitDraft: () => this.commitDraft(),
      onEscape: () => this.resetToSelectMode(),
      onDeleted: (next) => { this.state.selection = next; this.hooks.onStateChange(); },
    });
    if (acted) return;
    runToolKeyShortcut(e.key.toLowerCase(), {
      onStepSize: (dir) => { this.state.terrain = { ...this.state.terrain, brushSize: stepBrushSizeValue(this.state.terrain.brushSize, dir) }; this.hooks.onStateChange(); },
      onDrawer: this.hooks.onToggleDrawerShortcut, onGrid: this.hooks.onToggleGridShortcut, onTool: this.hooks.onToolShortcut,
    });
  };

  private onKeyUp = (e: KeyboardEvent): void => { if (e.code === "Space") this.spaceHeld = false; };
}
