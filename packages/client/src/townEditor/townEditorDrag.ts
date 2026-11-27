/** Pointer drag execution and Delete/Backspace entity removal helpers for TownEditorController. */
import type { LayoutPoint } from "@dc2d/content";
import {
  buildingBBox, deleteBuilding, deleteBuildingVertex, insertBuildingVertex,
  moveBuilding, moveBuildingVertex, resizeBuildingEdge, type BoxEdge,
} from "./model/buildingOps.js";
import { deleteCuratedProp, moveCuratedProp, snapCoord } from "./model/dressingOps.js";
import { TownEditorStore, withDressingEdit, withLayoutEdit, withPointOverridesEdit } from "./model/editorStore.js";
import type { BuildingToolOptions, DressingToolOptions, EditorSnapshot, SelectionRef } from "./model/editorTypes.js";
import {
  deleteShape, insertShapeVertex, moveAnchor, moveShapeVertex,
  setNpcWaypointOverride, setReadableOverride, setSecretOverride, type ShapeKind,
} from "./model/geometryOps.js";
import { computeAffectedChunks } from "./model/terrainOps.js";
import type { HitHandleResult } from "./townEditorSelection.js";
import type { TownViewport } from "./viewport/townViewport.js";

export type DragState =
  | { readonly mode: "pan"; readonly lastX: number; readonly lastY: number }
  | { readonly mode: "brush"; readonly lastKey: string }
  | { readonly mode: "moveBuilding"; readonly id: string; readonly startTile: LayoutPoint; readonly appliedDx: number; readonly appliedDy: number }
  | { readonly mode: "resizeEdge"; readonly id: string; readonly edge: BoxEdge }
  | { readonly mode: "moveBuildingVertex"; readonly id: string; readonly index: number }
  | { readonly mode: "moveShapeVertex"; readonly shapeKind: ShapeKind; readonly id: string; readonly index: number }
  | { readonly mode: "moveProp"; readonly id: string }
  | { readonly mode: "movePoint"; readonly sel: SelectionRef };

export function beginHandleDrag(opts: {
  readonly store: TownEditorStore;
  readonly handle: HitHandleResult;
  readonly wx: number;
  readonly wy: number;
  readonly onSelect: (sel: SelectionRef) => void;
}): DragState | null {
  const { store, handle, wx, wy, onSelect } = opts;
  const snap = store.getSnapshot();
  if (handle.kind === "buildingMidpoint") {
    store.applyEdit(withLayoutEdit(snap, insertBuildingVertex(snap.layout, { id: handle.id, edgeIndex: handle.edgeIndex, point: [wx, wy] }), handle.id));
    onSelect({ kind: "buildingVertex", id: handle.id, vertexIndex: handle.edgeIndex + 1 });
    store.beginTransaction();
    return { mode: "moveBuildingVertex", id: handle.id, index: handle.edgeIndex + 1 };
  }
  if (handle.kind === "shapeMidpoint") {
    store.applyEdit(withLayoutEdit(snap, insertShapeVertex(snap.layout, { kind: handle.shapeKind, id: handle.id, edgeIndex: handle.edgeIndex, point: [wx, wy] })));
    store.beginTransaction();
    return { mode: "moveShapeVertex", shapeKind: handle.shapeKind, id: handle.id, index: handle.edgeIndex + 1 };
  }
  store.beginTransaction();
  if (handle.kind === "buildingEdge") return { mode: "resizeEdge", id: handle.id, edge: handle.edge };
  if (handle.kind === "buildingVertex") {
    onSelect({ kind: "buildingVertex", id: handle.id, vertexIndex: handle.index });
    return { mode: "moveBuildingVertex", id: handle.id, index: handle.index };
  }
  return { mode: "moveShapeVertex", shapeKind: handle.shapeKind, id: handle.id, index: handle.index };
}

function applyBuildingMoveDrag(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly drag: Extract<DragState, { mode: "moveBuilding" }>;
  readonly wx: number;
  readonly wy: number;
}): DragState {
  const dx = Math.round(opts.wx) - opts.drag.startTile[0] - opts.drag.appliedDx;
  const dy = Math.round(opts.wy) - opts.drag.startTile[1] - opts.drag.appliedDy;
  if (dx === 0 && dy === 0) return opts.drag;
  const snap = opts.store.getSnapshot();
  const prevB = snap.layout.buildings.find((b) => b.id === opts.drag.id);
  const next = moveBuilding(snap.layout, { id: opts.drag.id, dx, dy });
  opts.store.applyEdit(withLayoutEdit(snap, next, opts.drag.id));
  if (prevB) opts.viewport.invalidateChunks(computeAffectedChunks(buildingBBox(prevB.polygon)));
  const nextB = next.buildings.find((b) => b.id === opts.drag.id);
  if (nextB) opts.viewport.invalidateChunks(computeAffectedChunks(buildingBBox(nextB.polygon)));
  return { ...opts.drag, appliedDx: opts.drag.appliedDx + dx, appliedDy: opts.drag.appliedDy + dy };
}

function applyPointDrag(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly sel: SelectionRef;
  readonly wx: number;
  readonly wy: number;
}): void {
  const { store, viewport, sel, wx, wy } = opts;
  const snap = store.getSnapshot();
  if (sel.kind === "anchor") {
    store.applyEdit(withLayoutEdit(snap, moveAnchor(snap.layout, sel.key, [wx, wy])));
    viewport.invalidateChunks(computeAffectedChunks({ minX: wx, maxX: wx, minY: wy, maxY: wy }));
    return;
  }
  if (sel.kind === "readable") store.applyEdit(withPointOverridesEdit(snap, setReadableOverride(snap.pointOverrides, sel.id, [wx, wy])));
  else if (sel.kind === "secret") store.applyEdit(withPointOverridesEdit(snap, setSecretOverride(snap.pointOverrides, sel.id, [wx, wy])));
  else if (sel.kind === "npcWaypoint") {
    store.applyEdit(withPointOverridesEdit(snap, setNpcWaypointOverride(snap.pointOverrides, `${sel.npcId}:${sel.route}:${sel.index}`, [wx, wy])));
  }
}

function applyBuildingGeoDrag(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly snap: EditorSnapshot;
  readonly drag: Extract<DragState, { mode: "resizeEdge" | "moveBuildingVertex" }>;
  readonly wx: number;
  readonly wy: number;
  readonly snapMode: BuildingToolOptions["snapMode"];
}): void {
  const { store, viewport, snap, drag, wx, wy } = opts;
  const next = drag.mode === "resizeEdge"
    ? resizeBuildingEdge(snap.layout, { id: drag.id, edge: drag.edge, targetCoord: drag.edge === "west" || drag.edge === "east" ? wx : wy })
    : moveBuildingVertex(snap.layout, { id: drag.id, vertexIndex: drag.index, point: [wx, wy], snapMode: opts.snapMode });
  store.applyEdit(withLayoutEdit(snap, next, drag.id));
  const b = next.buildings.find((item) => item.id === drag.id);
  if (b) viewport.invalidateChunks(computeAffectedChunks(buildingBBox(b.polygon)));
}

export function applyEntityDragStep(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly drag: DragState;
  readonly wx: number;
  readonly wy: number;
  readonly buildingOpts: BuildingToolOptions;
  readonly dressingOpts: DressingToolOptions;
}): DragState {
  const { store, viewport, drag, wx, wy } = opts;
  const snap = store.getSnapshot();
  if (drag.mode === "moveBuilding") return applyBuildingMoveDrag({ store, viewport, drag, wx, wy });
  if (drag.mode === "resizeEdge" || drag.mode === "moveBuildingVertex") {
    applyBuildingGeoDrag({ store, viewport, snap, drag, wx, wy, snapMode: opts.buildingOpts.snapMode });
    return drag;
  }
  if (drag.mode === "moveShapeVertex") {
    store.applyEdit(withLayoutEdit(snap, moveShapeVertex(snap.layout, { kind: drag.shapeKind, id: drag.id, index: drag.index, point: [wx, wy] })));
    viewport.invalidateAllTownChunks();
  } else if (drag.mode === "moveProp") {
    const nx = snapCoord(wx, opts.dressingOpts.snap);
    const ny = snapCoord(wy, opts.dressingOpts.snap);
    store.applyEdit(withDressingEdit(snap, moveCuratedProp(snap.dressing, { id: drag.id, x: nx, y: ny })));
    viewport.invalidateChunks(computeAffectedChunks({ minX: nx, maxX: nx, minY: ny, maxY: ny }));
  } else if (drag.mode === "movePoint") {
    applyPointDrag({ store, viewport, sel: drag.sel, wx, wy });
  }
  return drag;
}

const SHAPE_KINDS = new Set<string>(["street", "water", "wall", "region", "zone"]);

function isShapeSel(sel: SelectionRef): sel is Extract<SelectionRef, { readonly kind: ShapeKind; readonly id: string }> {
  return SHAPE_KINDS.has(sel.kind);
}

export function deleteSelectedEntity(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly sel: SelectionRef | null;
}): SelectionRef | null {
  const { store, viewport, sel } = opts;
  if (!sel || sel.kind === "anchor") return sel;
  const snap = store.getSnapshot();
  if (sel.kind === "prop") store.applyEdit(withDressingEdit(snap, deleteCuratedProp(snap.dressing, sel.id)));
  else if (sel.kind === "buildingVertex") {
    store.applyEdit(withLayoutEdit(snap, deleteBuildingVertex(snap.layout, sel.id, sel.vertexIndex), sel.id));
    viewport.invalidateAllTownChunks();
    return { kind: "building", id: sel.id };
  } else if (sel.kind === "building") store.applyEdit(withLayoutEdit(snap, deleteBuilding(snap.layout, sel.id)));
  else if (isShapeSel(sel)) store.applyEdit(withLayoutEdit(snap, deleteShape(snap.layout, sel.kind, sel.id)));
  else return sel;
  viewport.invalidateAllTownChunks();
  return null;
}
