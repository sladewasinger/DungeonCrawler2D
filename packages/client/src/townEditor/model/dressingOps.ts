/** Pure curated dressing placement, snapping, suppression, and serialization helpers. */
import {
  rasterIndexOf,
  type CuratedDressingFile, type KitPlacement, type ProceduralSuppressZone, type TownRaster,
} from "@dc2d/content";
import type { DressingSnapMode } from "./editorTypes.js";

export function snapCoord(value: number, snap: DressingSnapMode): number {
  if (snap <= 0) return Number(value.toFixed(2));
  return Number((Math.round(value / snap) * snap).toFixed(2));
}

export function allCuratedPlacements(file: CuratedDressingFile): readonly KitPlacement[] {
  return [...file.golden, ...file.outer];
}

function inGoldenBounds(x: number, y: number): boolean {
  return x >= -24 && x <= 46 && y >= -28 && y <= 16;
}

function nextPropId(file: CuratedDressingFile, kitPath: string): string {
  const base = kitPath.split("/").pop() ?? "prop";
  const used = new Set(allCuratedPlacements(file).map((p) => p.id));
  let n = 1;
  while (used.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export function addCuratedProp(
  file: CuratedDressingFile,
  opts: { readonly kitPath: string; readonly x: number; readonly y: number; readonly layer: KitPlacement["layer"]; readonly raster: TownRaster },
): { readonly file: CuratedDressingFile; readonly placement: KitPlacement } {
  const ri = rasterIndexOf(opts.raster, Math.floor(opts.x), Math.floor(opts.y));
  const elevation = ri >= 0 && opts.raster.inside[ri] === 1 ? (opts.raster.elevation[ri] ?? 1) : 1;
  const placement: KitPlacement = {
    id: nextPropId(file, opts.kitPath),
    kitPath: opts.kitPath,
    x: opts.x,
    y: opts.y,
    elevation,
    layer: opts.layer,
  };
  const isGolden = inGoldenBounds(opts.x, opts.y);
  return {
    placement,
    file: isGolden
      ? { ...file, golden: [...file.golden, placement] }
      : { ...file, outer: [...file.outer, placement] },
  };
}

export function moveCuratedProp(
  file: CuratedDressingFile,
  opts: { readonly id: string; readonly x: number; readonly y: number; readonly elevation?: number },
): CuratedDressingFile {
  const mapper = (p: KitPlacement): KitPlacement => {
    if (p.id !== opts.id) return p;
    return opts.elevation !== undefined ? { ...p, x: opts.x, y: opts.y, elevation: opts.elevation } : { ...p, x: opts.x, y: opts.y };
  };
  return { ...file, golden: file.golden.map(mapper), outer: file.outer.map(mapper) };
}

function isInsideBox(p: KitPlacement, b: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }): boolean {
  return p.x >= b.minX && p.x < b.maxX && p.y >= b.minY && p.y < b.maxY;
}

function syncPropElevationInBox(
  p: KitPlacement,
  opts: { readonly raster: TownRaster; readonly box: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number } },
): KitPlacement {
  if (p.kitPath.includes("prop-boat-") || !isInsideBox(p, opts.box)) return p;
  const ri = rasterIndexOf(opts.raster, Math.floor(p.x), Math.floor(p.y));
  const elev = ri >= 0 && opts.raster.inside[ri] === 1 ? (opts.raster.elevation[ri] ?? 0) : 0;
  return elev === p.elevation ? p : { ...p, elevation: elev };
}

export function syncCuratedPropsElevationInBox(
  file: CuratedDressingFile,
  opts: { readonly raster: TownRaster; readonly dirtyBox: { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number } },
): { readonly file: CuratedDressingFile; readonly changed: boolean } {
  let changed = false;
  const syncList = (items: readonly KitPlacement[]): readonly KitPlacement[] =>
    items.map((p) => {
      const next = syncPropElevationInBox(p, { raster: opts.raster, box: opts.dirtyBox });
      if (next !== p) changed = true;
      return next;
    });
  const golden = syncList(file.golden);
  const outer = syncList(file.outer);
  return { file: changed ? { ...file, golden, outer } : file, changed };
}

export function patchCuratedProp(file: CuratedDressingFile, id: string, patch: Partial<KitPlacement>): CuratedDressingFile {
  const mapper = (p: KitPlacement): KitPlacement => (p.id === id ? { ...p, ...patch } : p);
  return { ...file, golden: file.golden.map(mapper), outer: file.outer.map(mapper) };
}

export function deleteCuratedProp(file: CuratedDressingFile, id: string): CuratedDressingFile {
  return {
    ...file,
    golden: file.golden.filter((p) => p.id !== id),
    outer: file.outer.filter((p) => p.id !== id),
  };
}

export function toggleNorthRoofSuppression(file: CuratedDressingFile, enabled: boolean): CuratedDressingFile {
  return { ...file, suppressProcedural: { ...file.suppressProcedural, northRoofOverhangs: enabled } };
}

export function addSuppressZone(file: CuratedDressingFile, zone: ProceduralSuppressZone): CuratedDressingFile {
  return {
    ...file,
    suppressProcedural: { ...file.suppressProcedural, zones: [...file.suppressProcedural.zones, zone] },
  };
}

export function removeSuppressZone(file: CuratedDressingFile, zoneId: string): CuratedDressingFile {
  return {
    ...file,
    suppressProcedural: {
      ...file.suppressProcedural,
      zones: file.suppressProcedural.zones.filter((z) => z.id !== zoneId),
    },
  };
}

export function serializeCuratedDressing(file: CuratedDressingFile): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}
