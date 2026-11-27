/** Havenhold town layout: the authored source, its memoized raster, and named anchors for gameplay and tests. */
import layoutJson from "./havenholdLayout.json" with { type: "json" };
import { rasterizeTownLayout } from "./layoutRaster.js";
import type { LayoutPoint, TownLayoutSource, TownRaster } from "./layoutTypes.js";

export const HAVENHOLD_LAYOUT = layoutJson as unknown as TownLayoutSource;

let cachedRaster: TownRaster | null = null;

/** Rasterized Havenhold tile grids (computed once, deterministic). */
export function getHavenholdRaster(): TownRaster {
  cachedRaster ??= rasterizeTownLayout(HAVENHOLD_LAYOUT);
  return cachedRaster;
}

/** Named anchor lookup; throws for unknown names so stale references fail loudly in tests. */
export function cityAnchor(name: string): LayoutPoint {
  const pt = HAVENHOLD_LAYOUT.anchors[name];
  if (!pt) throw new Error(`Unknown Havenhold anchor '${name}'`);
  return pt;
}

export const CITY_VIEWPOINT_IDS = [
  "view.marketPlaza", "view.stallStreet", "view.anvilRow", "view.canalTerrace",
  "view.civicFront", "view.gardens", "view.hearthLane", "view.sumpAlley",
  "view.sumpDocks", "view.millGate", "view.bridgeGate", "view.garrisonYard",
] as const;
