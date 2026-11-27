/** Pointer, pan/zoom, keyboard shortcut, and per-tool click controller for the Town Editor. */
import type { LayoutPoint } from "@dc2d/content";
import { buildingBBox, patchBuilding } from "./model/buildingOps.js";
import { addCuratedProp, snapCoord } from "./model/dressingOps.js";
import { TownEditorStore, withDressingEdit, withLayoutEdit, withTownMapEdit } from "./model/editorStore.js";
import type {
  BuildingToolOptions, DressingToolOptions, EditorDraftShape, EditorToolId, SelectionRef, TerrainToolOptions,
} from "./model/editorTypes.js";
import { computeAffectedChunks } from "./model/terrainOps.js";
import { paintTownMapBrush, stampDraftIntoTownMap } from "./model/townMapOps.js";
import { applyEntityDragStep, beginHandleDrag, deleteSelectedEntity, type DragState } from "./townEditorDrag.js";
import { hitTestActiveHandle, hitTestEntity } from "./townEditorSelection.js";
import type { TownViewport } from "./viewport/townViewport.js";

function isEditableTarget(target: EventTarget | null): boolean {
  const tag = (target as HTMLElement | null)?.tagName;
  return tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
}

export interface ControllerState {
  tool: EditorToolId;
  selection: SelectionRef | null;
  terrain: TerrainToolOptions;
  building: BuildingToolOptions;
  dressing: DressingToolOptions;
  draft: EditorDraftShape | null;
  hoverTile: LayoutPoint | null;
}

export interface ControllerHooks {
  readonly onStateChange: () => void;
  readonly onHoverChange: (tile: LayoutPoint | null) => void;
  readonly onToolShortcut: (tool: EditorToolId) => void;
  readonly onSaveShortcut: () => void;
}

const TOOL_HOTKEYS: Readonly<Record<string, EditorToolId>> = {
  "1": "select", "2": "terrain", "3": "building", "4": "dressing", "5": "geometry",
};

export class TownEditorController {
  private spaceHeld = false;
  private drag: DragState | null = null;
  private readonly store: TownEditorStore;
  private readonly viewport: TownViewport;
  private readonly state: ControllerState;
  private readonly hooks: ControllerHooks;

  constructor(opts: {
    readonly store: TownEditorStore;
    readonly viewport: TownViewport;
    readonly state: ControllerState;
    readonly hooks: ControllerHooks;
  }) {
    this.store = opts.store;
    this.viewport = opts.viewport;
    this.state = opts.state;
    this.hooks = opts.hooks;
    this.bindInputEvents(opts.viewport.canvas());
  }

  private bindInputEvents(canvas: HTMLCanvasElement): void {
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
      const nextMap = stampDraftIntoTownMap(snap.townMap, { draft, terrain: this.state.terrain });
      this.store.applyEdit(withTownMapEdit(snap, nextMap));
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
      this.drag = { mode: "pan", lastX: e.clientX, lastY: e.clientY };
      return;
    }
    if (e.button === 0) {
      const [wx, wy] = this.viewport.screenToWorld(e.clientX, e.clientY);
      this.dispatchPrimaryPointerDown(wx, wy);
    }
  };

  private dispatchPrimaryPointerDown(wx: number, wy: number): void {
    if (this.state.draft) { this.appendDraftPoint(wx, wy); return; }
    if (this.state.tool === "terrain") { this.handleTerrainDown(wx, wy); return; }
    if (this.state.tool === "dressing" && this.state.dressing.activeKitPath) { this.placeCuratedProp(wx, wy); return; }
    if (this.state.tool === "building" && this.state.building.pickDoorMode) { this.pickDoorTile(wx, wy); return; }
    this.handleEntityPointerDown(wx, wy);
  }

  private appendDraftPoint(wx: number, wy: number): void {
    if (!this.state.draft) return;
    const pt: LayoutPoint = [Math.round(wx * 2) / 2, Math.round(wy * 2) / 2];
    this.state.draft = { ...this.state.draft, points: [...this.state.draft.points, pt] };
    this.hooks.onStateChange();
  }

  private handleTerrainDown(wx: number, wy: number): void {
    const mode = this.state.terrain.mode;
    if (mode !== "brush") {
      this.state.draft = { kind: mode, points: [[Math.round(wx * 2) / 2, Math.round(wy * 2) / 2]] };
      this.hooks.onStateChange();
      return;
    }
    this.store.beginTransaction();
    this.paintBrushAt(wx, wy);
    this.drag = { mode: "brush", lastKey: `${Math.floor(wx)},${Math.floor(wy)}` };
  }

  private paintBrushAt(wx: number, wy: number): void {
    const snap = this.store.getSnapshot();
    const res = paintTownMapBrush(snap.townMap, { tiles: [[Math.floor(wx), Math.floor(wy)]], terrain: this.state.terrain, raster: this.store.getRaster() });
    this.store.applyEdit(withTownMapEdit(snap, res.doc));
    this.viewport.invalidateChunks(computeAffectedChunks(res.dirtyBox));
    this.hooks.onStateChange();
  }

  private placeCuratedProp(wx: number, wy: number): void {
    const kitPath = this.state.dressing.activeKitPath;
    if (!kitPath) return;
    const snap = this.store.getSnapshot();
    const x = snapCoord(wx, this.state.dressing.snap);
    const y = snapCoord(wy, this.state.dressing.snap);
    const res = addCuratedProp(snap.dressing, { kitPath, x, y, layer: this.state.dressing.defaultLayer, raster: this.store.getRaster() });
    this.store.applyEdit(withDressingEdit(snap, res.file));
    this.state.selection = { kind: "prop", id: res.placement.id };
    this.viewport.invalidateChunks(computeAffectedChunks({ minX: x, maxX: x, minY: y, maxY: y }));
    this.hooks.onStateChange();
  }

  private pickDoorTile(wx: number, wy: number): void {
    const sel = this.state.selection;
    if (sel?.kind !== "building" && sel?.kind !== "buildingVertex") return;
    const snap = this.store.getSnapshot();
    const b = snap.layout.buildings.find((item) => item.id === sel.id);
    if (!b) return;
    const next = patchBuilding(snap.layout, b.id, { doors: [{ ...b.doors[0]!, x: Math.floor(wx), y: Math.floor(wy) }, ...b.doors.slice(1)] });
    this.store.applyEdit(withLayoutEdit(snap, next, b.id));
    this.state.building = { ...this.state.building, pickDoorMode: false };
    this.viewport.invalidateChunks(computeAffectedChunks(buildingBBox(b.polygon)));
    this.hooks.onStateChange();
  }

  private handleEntityPointerDown(wx: number, wy: number): void {
    const snap = this.store.getSnapshot();
    const handle = hitTestActiveHandle({
      layout: snap.layout, selection: this.state.selection, wx, wy,
      zoom: this.viewport.currentZoom(), editVertices: this.state.building.editVertices,
    });
    if (handle) {
      this.drag = beginHandleDrag({ store: this.store, handle, wx, wy, onSelect: (s) => { this.state.selection = s; } });
      this.hooks.onStateChange();
      return;
    }
    const hit = hitTestEntity({
      snapshot: snap, wx, wy, zoom: this.viewport.currentZoom(),
      includePoints: this.state.tool === "select" || this.state.tool === "geometry",
    });
    this.state.selection = hit;
    this.hooks.onStateChange();
    if (hit) this.startEntityHitDrag(hit, wx, wy);
  }

  private startEntityHitDrag(hit: SelectionRef, wx: number, wy: number): void {
    this.store.beginTransaction();
    if (hit.kind === "building") this.drag = { mode: "moveBuilding", id: hit.id, startTile: [Math.round(wx), Math.round(wy)], appliedDx: 0, appliedDy: 0 };
    else if (hit.kind === "prop") this.drag = { mode: "moveProp", id: hit.id };
    else if (hit.kind === "anchor" || hit.kind === "readable" || hit.kind === "secret" || hit.kind === "npcWaypoint") {
      this.drag = { mode: "movePoint", sel: hit };
    }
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
    if (this.drag.mode === "brush") {
      const key = `${Math.floor(wx)},${Math.floor(wy)}`;
      if (key !== this.drag.lastKey) { this.drag = { mode: "brush", lastKey: key }; this.paintBrushAt(wx, wy); }
      return;
    }
    this.drag = applyEntityDragStep({
      store: this.store, viewport: this.viewport, drag: this.drag, wx, wy,
      buildingOpts: this.state.building, dressingOpts: this.state.dressing,
    });
  };

  private onPointerUp = (): void => {
    if (!this.drag) return;
    this.drag = null;
    this.store.commitTransaction();
    this.hooks.onStateChange();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isEditableTarget(e.target)) return;
    if (e.code === "Space") { this.spaceHeld = true; e.preventDefault(); return; }
    if (this.handleModifierKey(e) || this.handleActionKey(e.key)) return;
    const nextTool = TOOL_HOTKEYS[e.key];
    if (nextTool) this.hooks.onToolShortcut(nextTool);
  };

  private handleActionKey(key: string): boolean {
    if (key === "Enter" && this.state.draft) { this.commitDraft(); return true; }
    if (key === "Escape") {
      this.state.draft = null;
      this.state.selection = null;
      this.hooks.onStateChange();
      return true;
    }
    if (key === "Delete" || key === "Backspace") {
      this.state.selection = deleteSelectedEntity({ store: this.store, viewport: this.viewport, sel: this.state.selection });
      this.hooks.onStateChange();
      return true;
    }
    return false;
  }

  private applyHistoryKey(redo: boolean): boolean {
    if (!(redo ? this.store.redo() : this.store.undo())) return true;
    this.viewport.invalidateAllTownChunks();
    this.hooks.onStateChange();
    return true;
  }

  private handleModifierKey(e: KeyboardEvent): boolean {
    if (!e.ctrlKey && !e.metaKey) return false;
    const k = e.key.toLowerCase();
    if (k === "s") { e.preventDefault(); this.hooks.onSaveShortcut(); return true; }
    if (k === "z" || k === "y") { e.preventDefault(); return this.applyHistoryKey(k === "y" || e.shiftKey); }
    return false;
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    if (e.code === "Space") this.spaceHeld = false;
  };
}
