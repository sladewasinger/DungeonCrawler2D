/** Pure grid traversal and keyboard shortcut helpers for TownEditorController. */
import { TOWN_SURFACES, WILDERNESS_SURFACE, rasterIndexOf, type LayoutPoint, type TownRaster, type TownSurface } from "@dc2d/content";
import type { TownEditorStore } from "./model/editorStore.js";
import type { EditorDraftShape, EditorToolId, LeftDrawerId, SelectionRef, TerrainToolOptions } from "./model/editorTypes.js";
import { isPaintableTownSurface, terrainSurfaceLabel } from "./panels/terrainMaterialCatalog.js";
import { deleteSelectedEntity } from "./townEditorDrag.js";
import { rasterElevationAt, unliftWorldY } from "./townEditorSelection.js";
import type { TownViewport } from "./viewport/townViewport.js";

export const TOOL_HOTKEYS: Readonly<Record<string, EditorToolId>> = {
  "1": "select", v: "select", "2": "brush", b: "brush", "3": "eyedropper", i: "eyedropper",
  "4": "raise", r: "raise", "5": "lower", l: "lower", "6": "stairs", s: "stairs", "7": "shape", p: "shape",
};

export const BRUSH_TOOL_SET = new Set<EditorToolId>(["brush", "raise", "lower", "stairs"]);

export function bresenhamLine(opts: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number }): LayoutPoint[] {
  const { x0, y0, x1, y1 } = opts;
  const pts: LayoutPoint[] = [];
  let cx = x0; let cy = y0;
  const dx = Math.abs(x1 - x0); const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1; const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  for (;;) {
    pts.push([cx, cy]);
    if (cx === x1 && cy === y1) break;
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; cx += sx; }
    if (e2 < dx) { err += dx; cy += sy; }
  }
  return pts;
}

function collectSquarePoints(opts: { readonly cx: number; readonly cy: number; readonly half: number; readonly visited: Set<string>; readonly out: LayoutPoint[] }): void {
  const { cx, cy, half, visited, out } = opts;
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const x = cx + dx; const y = cy + dy; const k = `${x},${y}`;
      if (visited.has(k)) continue;
      visited.add(k);
      out.push([x, y]);
    }
  }
}

export function expandUniqueStrokeTiles(opts: { readonly centers: readonly LayoutPoint[]; readonly brushSize: 1 | 3 | 5; readonly visited: Set<string> }): LayoutPoint[] {
  const out: LayoutPoint[] = [];
  const half = Math.floor(opts.brushSize / 2);
  for (const [cx, cy] of opts.centers) collectSquarePoints({ cx, cy, half, visited: opts.visited, out });
  return out;
}

export function stepBrushSizeValue(cur: 1 | 3 | 5, dir: 1 | -1): 1 | 3 | 5 {
  const sizes: readonly (1 | 3 | 5)[] = [1, 3, 5];
  return sizes[Math.max(0, Math.min(2, sizes.indexOf(cur) + dir))]!;
}

function applyHistoryKey(redo: boolean, opts: { readonly store: TownEditorStore; readonly viewport: TownViewport; readonly onChange: () => void }): boolean {
  const changed = redo ? opts.store.redo() : opts.store.undo();
  if (changed) { opts.viewport.invalidateAllTownChunks(); opts.onChange(); }
  return true;
}

export function runModifierShortcut(e: KeyboardEvent, opts: {
  readonly store: TownEditorStore; readonly viewport: TownViewport; readonly onSave: () => void; readonly onChange: () => void;
}): boolean {
  if (!e.ctrlKey && !e.metaKey) return false;
  const k = e.key.toLowerCase();
  if (k === "s") { e.preventDefault(); opts.onSave(); return true; }
  if (k === "z" || k === "y") { e.preventDefault(); return applyHistoryKey(k === "y" || e.shiftKey, opts); }
  return false;
}

export function runActionShortcut(key: string, opts: {
  readonly draft: EditorDraftShape | null; readonly selection: SelectionRef | null;
  readonly store: TownEditorStore; readonly viewport: TownViewport;
  readonly onCommitDraft: () => void; readonly onEscape: () => void; readonly onDeleted: (next: SelectionRef | null) => void;
}): boolean {
  if (key === "Enter" && opts.draft) { opts.onCommitDraft(); return true; }
  if (key === "Escape") { opts.onEscape(); return true; }
  if (key === "Delete" || key === "Backspace") {
    opts.onDeleted(deleteSelectedEntity({ store: opts.store, viewport: opts.viewport, sel: opts.selection }));
    return true;
  }
  return false;
}

export function runToolKeyShortcut(k: string, cb: {
  readonly onStepSize: (dir: 1 | -1) => void;
  readonly onDrawer: (d: Exclude<LeftDrawerId, null>) => void;
  readonly onGrid: () => void;
  readonly onTool: (t: EditorToolId) => void;
}): void {
  const drawerMap: Readonly<Record<string, Exclude<LeftDrawerId, null>>> = { m: "materials", a: "assets" };
  const drawer = drawerMap[k];
  if (drawer) { cb.onDrawer(drawer); return; }
  if (k === "[" || k === "]") { cb.onStepSize(k === "]" ? 1 : -1); return; }
  if (k === "g") { cb.onGrid(); return; }
  const nextTool = TOOL_HOTKEYS[k];
  if (nextTool) cb.onTool(nextTool);
}

export function sampleEyedropperAt(opts: {
  readonly raster: TownRaster;
  readonly terrain: TerrainToolOptions;
  readonly wx: number;
  readonly wy: number;
}): { readonly terrain: TerrainToolOptions; readonly label: string } | null {
  const tx = Math.floor(opts.wx);
  const ty = Math.floor(unliftWorldY(opts.raster, { x: opts.wx, visualY: opts.wy }));
  const ri = rasterIndexOf(opts.raster, tx, ty);
  if (ri < 0) return null;
  const si = opts.raster.surface[ri] ?? WILDERNESS_SURFACE;
  const raw = si === WILDERNESS_SURFACE ? "" : (TOWN_SURFACES[si] ?? "");
  const surface: TownSurface | "keep" = isPaintableTownSurface(raw) ? raw : opts.terrain.surface;
  const elevation = opts.terrain.eyedropElevation ? rasterElevationAt(opts.raster, tx, ty) : opts.terrain.elevation;
  return { terrain: { ...opts.terrain, surface, elevation }, label: terrainSurfaceLabel(surface) };
}
