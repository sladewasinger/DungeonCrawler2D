/** Typed schema for the hand-authored Havenhold town layout source and its rasterized tile grids. */

export const TOWN_SURFACES = [
  "high-street-cobble", "lane-cobble", "plaza-flagstone", "herringbone-brick",
  "garden-gravel", "packed-dirt", "boardwalk", "iron-grate",
  "garden-lawn", "flower-bed", "stair-stone", "embankment",
  "river-water", "canal-water", "building", "town-wall",
] as const;
export type TownSurface = (typeof TOWN_SURFACES)[number];

/** Raster surface index meaning "outside the town outline: generate wilderness here". */
export const WILDERNESS_SURFACE = 255;
/** Raster surface index meaning "inside the outline but never painted" (always a layout error). */
export const UNASSIGNED_SURFACE = 254;

export type LayoutPoint = readonly [number, number];
export type CardinalFacing = "north" | "south" | "east" | "west";

export type DoorLockReason =
  | "open" | "closed-hours" | "private-residence" | "key-locked"
  | "quest-locked" | "condemned" | "members-only" | "renovation";

export type TownDistrictId =
  | "lantern-market" | "anvil-row" | "canalside" | "civic-heights"
  | "hearthstone-row" | "the-sump" | "gate-quarters";

export interface LayoutRegion {
  readonly id: string;
  readonly polygon: readonly LayoutPoint[];
  readonly elevation?: number;
  readonly surface?: TownSurface;
  readonly layer?: "base" | "overlay" | undefined;
}

export interface BuildingStyleOverride {
  readonly roofStyle?: string | undefined;
  readonly roofMaterial?: string | undefined;
  readonly wallMaterial?: string | undefined;
  readonly upperWallMaterial?: string | undefined;
  readonly signage?: string | undefined;
}

export type StreetKind = "high-street" | "lane" | "alley" | "stair" | "ramp" | "funicular" | "bridge" | "pier";

export interface LayoutStreet {
  readonly id: string;
  readonly name?: string;
  readonly kind: StreetKind;
  readonly width: number;
  readonly surface: TownSurface;
  readonly points: readonly LayoutPoint[];
  readonly underArch?: boolean;
  readonly deadEnd?: boolean;
}

export interface LayoutWater {
  readonly id: string;
  readonly kind: "river" | "canal" | "basin";
  readonly width?: number;
  readonly points?: readonly LayoutPoint[];
  readonly polygon?: readonly LayoutPoint[];
  readonly elevation?: number;
}

export interface LayoutWall {
  readonly id: string;
  readonly width: number;
  readonly points: readonly LayoutPoint[];
}

export interface LayoutDoor {
  /** Stoop tile (walkable, just outside the footprint). */
  readonly x: number;
  readonly y: number;
  /** Direction from the building toward the stoop. */
  readonly facing: CardinalFacing;
  readonly lock: DoorLockReason;
  readonly interiorId?: string | undefined;
}

export type BuildingUse = "service" | "shop" | "home" | "residence" | "civic" | "utility" | "gatehouse";

export interface LayoutBuilding {
  readonly id: string;
  readonly name: string;
  readonly district: TownDistrictId;
  readonly use: BuildingUse;
  readonly floors: 1 | 2 | 3;
  readonly roofColor: string;
  readonly enterable: boolean;
  readonly polygon: readonly LayoutPoint[];
  readonly doors: readonly LayoutDoor[];
  readonly residentNpc?: string | undefined;
  readonly styleOverride?: BuildingStyleOverride | undefined;
}

export type ZoneKind = "district" | "plaza" | "garden" | "yard" | "courtyard" | "quay" | "docks" | "stall-row" | "overlook";

export interface LayoutZone {
  readonly id: string;
  readonly kind: ZoneKind;
  readonly name: string;
  readonly polygon: readonly LayoutPoint[];
  readonly district?: TownDistrictId;
  readonly surface?: TownSurface;
}

export interface LayoutBounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface TownLayoutSource {
  readonly version: number;
  readonly name: string;
  readonly bounds: LayoutBounds;
  readonly outline: readonly LayoutPoint[];
  readonly regions: readonly LayoutRegion[];
  readonly zones: readonly LayoutZone[];
  readonly streets: readonly LayoutStreet[];
  readonly water: readonly LayoutWater[];
  readonly walls: readonly LayoutWall[];
  readonly buildings: readonly LayoutBuilding[];
  readonly anchors: Readonly<Record<string, LayoutPoint>>;
}

/** Rasterized tile grids, row-major from (minX, minY). */
export interface TownRaster {
  readonly minX: number;
  readonly minY: number;
  readonly width: number;
  readonly height: number;
  /** Index into TOWN_SURFACES, or WILDERNESS_SURFACE / UNASSIGNED_SURFACE. */
  readonly surface: Uint8Array;
  readonly elevation: Uint8Array;
  readonly stairs: Uint8Array;
  /** Index into source.buildings, or -1. */
  readonly building: Int16Array;
  /** Index into source.streets, or -1. */
  readonly street: Int16Array;
  /** 1 when the tile center lies inside the town outline (rivers may extend past it). */
  readonly inside: Uint8Array;
}
