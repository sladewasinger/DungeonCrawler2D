/** Havenhold town layout: the authored source, its memoized raster, and named anchors for gameplay and tests. */
import { getActiveBuildingCatalog } from "../../maps/buildingCatalog.js";
import { getActiveTownMap, getActiveTownMapRaster } from "../../maps/townMap.js";
import { townMapToCompatLayout } from "../../maps/townMapCompat.js";
import layoutJson from "./havenholdLayout.json" with { type: "json" };
import type { LayoutPoint, TownLayoutSource, TownRaster } from "./layoutTypes.js";

export const HAVENHOLD_LAYOUT = layoutJson as unknown as TownLayoutSource;

let activeOverride: { readonly layout: TownLayoutSource; readonly raster: TownRaster } | null = null;
let cachedCompatMap: ReturnType<typeof getActiveTownMap> | null = null;
let cachedCompatCat: ReturnType<typeof getActiveBuildingCatalog> | null = null;
let cachedCompatLayout: TownLayoutSource | null = null;

/** Active town layout source (returns editor override when mounted, otherwise authored TownMapDocument projection). */
export function getActiveTownLayout(): TownLayoutSource {
  if (activeOverride) return activeOverride.layout;
  const doc = getActiveTownMap();
  const cat = getActiveBuildingCatalog();
  if (!cachedCompatLayout || cachedCompatMap !== doc || cachedCompatCat !== cat) {
    cachedCompatMap = doc;
    cachedCompatCat = cat;
    cachedCompatLayout = townMapToCompatLayout(doc, cat, HAVENHOLD_LAYOUT);
  }
  return cachedCompatLayout;
}

/** Sets or clears a live layout + raster override (used by the Town Editor for 1:1 instant preview). */
export function setActiveTownLayoutOverride(
  override: { readonly layout: TownLayoutSource; readonly raster: TownRaster } | null,
): void {
  activeOverride = override;
}

/** Rasterized Havenhold tile grids (decoded directly from authored newbury.dcmap.json). */
export function getHavenholdRaster(): TownRaster {
  return activeOverride?.raster ?? getActiveTownMapRaster();
}

/** Named anchor lookup; throws for unknown names so stale references fail loudly in tests. */
export function cityAnchor(name: string): LayoutPoint {
  const pt = getActiveTownLayout().anchors[name];
  if (!pt) throw new Error(`Unknown Havenhold anchor '${name}'`);
  return pt;
}

export const CITY_VIEWPOINT_IDS = [
  "view.marketPlaza", "view.stallStreet", "view.anvilRow", "view.canalTerrace",
  "view.civicFront", "view.gardens", "view.hearthLane", "view.sumpAlley",
  "view.sumpDocks", "view.millGate", "view.bridgeGate", "view.garrisonYard",
] as const;
