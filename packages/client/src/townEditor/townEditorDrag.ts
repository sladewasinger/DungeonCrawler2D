/** Pointer drag execution and Delete/Backspace entity removal helpers for TownEditorController. */
import type { LayoutPoint } from "@dc2d/content";
import {
  buildingBBox, deleteBuilding, deleteBuildingVertex, insertBuildingVertex,
  moveBuilding, moveBuildingVertex, resizeBuildingEdge, type BoxEdge,
} from "./model/buildingOps.js";
import { addCuratedProp, allCuratedPlacements, deleteCuratedProp, moveCuratedProp, snapCoord } from "./model/dressingOps.js";
import { TownEditorStore, withDressingEdit, withLayoutEdit, withPointOverridesEdit } from "./model/editorStore.js";
import type { BuildingToolOptions, DressingToolOptions, EditorSnapshot, SelectionRef } from "./model/editorTypes.js";
import {
  deleteNpcWaypoint, deleteShape, insertShapeVertex, moveAnchor, moveNpcWaypoint, moveShapeVertex,
  setReadableOverride, setSecretOverride, type ShapeKind,
} from "./model/geometryOps.js";
import { computeAffectedChunks } from "./model/terrainOps.js";
import { buildingLiftAt, rasterElevationAt, unliftWorldY, visualLiftAt, type HitHandleResult } from "./townEditorSelection.js";
import type { TownViewport } from "./viewport/townViewport.js";

export type DragState =
  | { readonly mode: "pan"; readonly lastX: number; readonly lastY: number }
  | { readonly mode: "brush"; readonly lastTile: readonly [number, number] }
  | { readonly mode: "moveBuilding"; readonly id: string; readonly startTile: LayoutPoint; readonly appliedDx: number; readonly appliedDy: number }
  | { readonly mode: "resizeEdge"; readonly id: string; readonly edge: BoxEdge; readonly liftTiles: number }
  | { readonly mode: "moveBuildingVertex"; readonly id: string; readonly index: number; readonly liftTiles: number }
  | { readonly mode: "moveShapeVertex"; readonly shapeKind: ShapeKind; readonly id: string; readonly index: number }
  | { readonly mode: "moveProp"; readonly id: string; readonly liftTiles: number }
  | { readonly mode: "movePoint"; readonly sel: SelectionRef; readonly liftTiles: number };

export function beginHandleDrag(opts: {
  readonly store: TownEditorStore;
  readonly handle: HitHandleResult;
  readonly wx: number;
  readonly wy: number;
  readonly onSelect: (sel: SelectionRef) => void;
}): DragState | null {
  const { store, handle, wx, wy, onSelect } = opts;
  const snap = store.getSnapshot();
  const b = "id" in handle ? snap.layout.buildings.find((item) => item.id === handle.id) : undefined;
  const liftTiles = b ? buildingLiftAt(b, store.getRaster()) : 0;
  if (handle.kind === "buildingMidpoint") {
    store.applyEdit(withLayoutEdit(snap, insertBuildingVertex(snap.layout, { id: handle.id, edgeIndex: handle.edgeIndex, point: [wx, wy + liftTiles] }), handle.id));
    onSelect({ kind: "buildingVertex", id: handle.id, vertexIndex: handle.edgeIndex + 1 });
    store.beginTransaction();
    return { mode: "moveBuildingVertex", id: handle.id, index: handle.edgeIndex + 1, liftTiles };
  }
  if (handle.kind === "shapeMidpoint") {
    store.applyEdit(withLayoutEdit(snap, insertShapeVertex(snap.layout, { kind: handle.shapeKind, id: handle.id, edgeIndex: handle.edgeIndex, point: [wx, wy] })));
    store.beginTransaction();
    return { mode: "moveShapeVertex", shapeKind: handle.shapeKind, id: handle.id, index: handle.edgeIndex + 1 };
  }
  store.beginTransaction();
  if (handle.kind === "buildingEdge") return { mode: "resizeEdge", id: handle.id, edge: handle.edge, liftTiles };
  if (handle.kind === "buildingVertex") {
    onSelect({ kind: "buildingVertex", id: handle.id, vertexIndex: handle.index });
    return { mode: "moveBuildingVertex", id: handle.id, index: handle.index, liftTiles };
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
  const worldY = unliftWorldY(opts.store.getRaster(), { x: opts.wx, visualY: opts.wy });
  const dx = Math.round(opts.wx) - opts.drag.startTile[0] - opts.drag.appliedDx;
  const dy = Math.round(worldY) - opts.drag.startTile[1] - opts.drag.appliedDy;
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
  readonly worldY: number;
}): void {
  const { store, viewport, sel, wx, worldY } = opts;
  const snap = store.getSnapshot();
  if (sel.kind === "anchor") {
    store.applyEdit(withLayoutEdit(snap, moveAnchor(snap.layout, sel.key, [wx, worldY])));
    viewport.invalidateChunks(computeAffectedChunks({ minX: wx, maxX: wx, minY: worldY, maxY: worldY }));
    return;
  }
  if (sel.kind === "readable") store.applyEdit(withPointOverridesEdit(snap, setReadableOverride(snap.pointOverrides, sel.id, [wx, worldY])));
  else if (sel.kind === "secret") store.applyEdit(withPointOverridesEdit(snap, setSecretOverride(snap.pointOverrides, sel.id, [wx, worldY])));
  else if (sel.kind === "npcWaypoint") {
    store.applyEdit(withPointOverridesEdit(snap, moveNpcWaypoint(snap.pointOverrides, { npcId: sel.npcId, route: sel.route, index: sel.index, pt: [wx, worldY] })));
  }
}

function applyBuildingGeoDrag(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly snap: EditorSnapshot;
  readonly drag: Extract<DragState, { mode: "resizeEdge" | "moveBuildingVertex" }>;
  readonly wx: number;
  readonly worldY: number;
  readonly snapMode: BuildingToolOptions["snapMode"];
}): void {
  const { store, viewport, snap, drag, wx, worldY } = opts;
  const next = drag.mode === "resizeEdge"
    ? resizeBuildingEdge(snap.layout, { id: drag.id, edge: drag.edge, targetCoord: drag.edge === "west" || drag.edge === "east" ? wx : worldY })
    : moveBuildingVertex(snap.layout, { id: drag.id, vertexIndex: drag.index, point: [wx, worldY], snapMode: opts.snapMode });
  store.applyEdit(withLayoutEdit(snap, next, drag.id));
  const b = next.buildings.find((item) => item.id === drag.id);
  if (b) viewport.invalidateChunks(computeAffectedChunks(buildingBBox(b.polygon)));
}

function applyPropMoveDrag(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly snap: EditorSnapshot;
  readonly id: string;
  readonly wx: number;
  readonly worldY: number;
  readonly snapMode: DressingToolOptions["snap"];
}): void {
  const { store, viewport, snap, id, wx, worldY, snapMode } = opts;
  const raster = store.getRaster();
  const nx = snapCoord(wx, snapMode);
  const ny = snapCoord(worldY, snapMode);
  const prev = allCuratedPlacements(snap.dressing).find((item) => item.id === id);
  const elevation = prev?.kitPath.includes("prop-boat-") ? prev.elevation : rasterElevationAt(raster, nx, ny);
  store.applyEdit(withDressingEdit(snap, moveCuratedProp(snap.dressing, { id, x: nx, y: ny, elevation })));
  if (prev) viewport.invalidateChunks(computeAffectedChunks({ minX: prev.x, maxX: prev.x, minY: prev.y, maxY: prev.y }));
  viewport.invalidateChunks(computeAffectedChunks({ minX: nx, maxX: nx, minY: ny, maxY: ny }));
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
    applyBuildingGeoDrag({ store, viewport, snap, drag, wx, worldY: wy + drag.liftTiles, snapMode: opts.buildingOpts.snapMode });
    return drag;
  }
  const raster = store.getRaster();
  if (drag.mode === "moveShapeVertex") {
    store.applyEdit(withLayoutEdit(snap, moveShapeVertex(snap.layout, { kind: drag.shapeKind, id: drag.id, index: drag.index, point: [wx, wy] })));
    viewport.invalidateAllTownChunks();
  } else if (drag.mode === "moveProp") {
    applyPropMoveDrag({ store, viewport, snap, id: drag.id, wx, worldY: unliftWorldY(raster, { x: wx, visualY: wy }), snapMode: opts.dressingOpts.snap });
  } else if (drag.mode === "movePoint") {
    applyPointDrag({ store, viewport, sel: drag.sel, wx, worldY: unliftWorldY(raster, { x: wx, visualY: wy }) });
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
  if (sel.kind === "npcWaypoint") {
    const res = deleteNpcWaypoint(snap.pointOverrides, { npcId: sel.npcId, route: sel.route, index: sel.index });
    store.applyEdit(withPointOverridesEdit(snap, res.overrides));
    return { kind: "npcWaypoint", npcId: sel.npcId, route: sel.route, index: res.nextIndex };
  }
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

export function dropCuratedPropAt(opts: {
  readonly store: TownEditorStore;
  readonly viewport: TownViewport;
  readonly kitPath: string;
  readonly dressing: DressingToolOptions;
  readonly wx: number;
  readonly visualY: number;
}): SelectionRef | null {
  const raster = opts.store.getRaster();
  const snap = opts.store.getSnapshot();
  const x = snapCoord(opts.wx, opts.dressing.snap);
  const y = snapCoord(unliftWorldY(raster, { x: opts.wx, visualY: opts.visualY }), opts.dressing.snap);
  const res = addCuratedProp(snap.dressing, { kitPath: opts.kitPath, x, y, layer: opts.dressing.defaultLayer, raster });
  opts.store.applyEdit(withDressingEdit(snap, res.file));
  opts.viewport.invalidateChunks(computeAffectedChunks({ minX: x, maxX: x, minY: y, maxY: y }));
  return { kind: "prop", id: res.placement.id };
}

export function computeEntityHitDrag(opts: {
  readonly store: TownEditorStore;
  readonly hit: SelectionRef;
  readonly wx: number;
  readonly wy: number;
}): DragState | null {
  const { store, hit, wx, wy } = opts;
  const raster = store.getRaster();
  const worldY = unliftWorldY(raster, { x: wx, visualY: wy });
  if (hit.kind === "building") return { mode: "moveBuilding", id: hit.id, startTile: [Math.round(wx), Math.round(worldY)], appliedDx: 0, appliedDy: 0 };
  if (hit.kind === "prop") {
    const p = allCuratedPlacements(store.getSnapshot().dressing).find((item) => item.id === hit.id);
    const liftTiles = p ? p.elevation * 0.625 : visualLiftAt(raster, { x: wx, y: worldY });
    return { mode: "moveProp", id: hit.id, liftTiles };
  }
  if (hit.kind === "anchor" || hit.kind === "readable" || hit.kind === "secret" || hit.kind === "npcWaypoint") {
    return { mode: "movePoint", sel: hit, liftTiles: visualLiftAt(raster, { x: wx, y: worldY }) };
  }
  return null;
}
