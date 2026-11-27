/** Procedural foliage suppression helpers for north building roof shadows and custom boxes. */
import type { TownLayoutSource } from "@dc2d/content";
import type { ProceduralSuppressConfig } from "./townDressingTypes.js";

export interface SuppressBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

function buildingNorthShadowBox(b: TownLayoutSource["buildings"][number]): SuppressBox {
  const xs = b.polygon.map((p) => p[0]);
  const ys = b.polygon.map((p) => p[1]);
  const minY = Math.min(...ys);
  const roofReach = Math.min(5.2, 1.45 + b.floors * 1.15);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: minY - roofReach,
    maxY: minY,
  };
}

let cachedOverhangs: { readonly layout: TownLayoutSource; readonly boxes: readonly SuppressBox[] } | null = null;

function getNorthOverhangBoxes(layout: TownLayoutSource): readonly SuppressBox[] {
  if (cachedOverhangs && cachedOverhangs.layout === layout) return cachedOverhangs.boxes;
  const boxes = layout.buildings.map(buildingNorthShadowBox);
  cachedOverhangs = { layout, boxes };
  return boxes;
}

function inSuppressBox(x: number, y: number, b: SuppressBox): boolean {
  return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
}

export function isProceduralPropSuppressed(opts: {
  readonly x: number;
  readonly y: number;
  readonly suppress: ProceduralSuppressConfig;
  readonly layout: TownLayoutSource;
}): boolean {
  for (const z of opts.suppress.zones) {
    if (inSuppressBox(opts.x, opts.y, z)) return true;
  }
  if (!opts.suppress.northRoofOverhangs) return false;
  return getNorthOverhangBoxes(opts.layout).some((b) => inSuppressBox(opts.x, opts.y, b));
}
