/** Typed schemas for hand-authored town maps (`*.dcmap.json`) with zero runtime procedural generation. */
import type { GroundDecalSpec, KitPlacement, TownPointOverridesFile } from "../city/dressing/dressingTypes.js";
import type {
  BuildingUse, LayoutDoor, LayoutPoint, TownDistrictId, TownSurface, ZoneKind,
} from "../city/layout/layoutTypes.js";
import type { TownAudioConfig } from "./townAudioTypes.js";

export const TOWN_MAP_FORMAT = "dc2d-town-map" as const;

export interface TownMapBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface TownMapGrid {
  readonly width: number;
  readonly height: number;
  /** Ordered palette lookup (`0` = `"wilderness"`, `1..N` = `TownSurface` names). */
  readonly surfacePalette: readonly string[];
  /** `height` strings of `width` base-36 palette indices (`0..9a..z`). */
  readonly surfaces: readonly string[];
  /** `height` strings of `width` digit elevations (`0..9`). */
  readonly elevations: readonly string[];
  /** `height` strings of `width` stair flags (`0` or `1`). */
  readonly stairs: readonly string[];
  /** `height` strings of `width` inside-outline flags (`0` or `1`). */
  readonly inside: readonly string[];
}

export interface TownDistrictRegion {
  readonly id: string;
  readonly name: string;
  readonly district: TownDistrictId;
  readonly kind: ZoneKind;
  readonly polygon: readonly LayoutPoint[];
  readonly surface?: TownSurface | undefined;
}

export interface PlacedTownBuilding {
  readonly id: string;
  readonly assetId: string;
  readonly name: string;
  readonly district: TownDistrictId;
  readonly use: BuildingUse;
  /** World south-center X coordinate where local `dx = 0` anchors. */
  readonly x: number;
  /** World south-baseline Y coordinate where local `dy = 0` anchors. */
  readonly y: number;
  readonly flipX?: boolean | undefined;
  readonly enterable: boolean;
  readonly residentNpc?: string | undefined;
  readonly floors?: (1 | 2 | 3) | undefined;
  readonly roofColor?: string | undefined;
  readonly polygonOverride?: readonly LayoutPoint[] | undefined;
  readonly doors: readonly LayoutDoor[];
}

export interface TownMapDocument {
  readonly format: typeof TOWN_MAP_FORMAT;
  readonly version: 1;
  readonly id: string;
  readonly name: string;
  readonly bounds: TownMapBounds;
  readonly outline: readonly LayoutPoint[];
  readonly grid: TownMapGrid;
  readonly districts: readonly TownDistrictRegion[];
  readonly buildings: readonly PlacedTownBuilding[];
  readonly props: readonly KitPlacement[];
  readonly decals: readonly GroundDecalSpec[];
  readonly anchors: Readonly<Record<string, LayoutPoint>>;
  readonly pointOverrides?: TownPointOverridesFile | undefined;
  /** Authored music & ambient sound playlists (falls back to `DEFAULT_TOWN_AUDIO` when absent). */
  readonly audio?: TownAudioConfig | undefined;
}
