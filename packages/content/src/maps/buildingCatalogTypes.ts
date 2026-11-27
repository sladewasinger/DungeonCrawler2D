/** Typed asset catalog contracts mapping Blender building `.blend` files & sprites to local footprints/doors. */
import type { LightScheduleId } from "../city/buildings/buildingRecipeTypes.js";
import type { CardinalFacing, LayoutPoint } from "../city/layout/layoutTypes.js";

export interface BuildingAssetDoorSocket {
  /** Local horizontal center offset from south-center `x`, in tiles (`doorTileX + 0.5 - cx`). */
  readonly dx: number;
  /** Local vertical tile offset from south baseline `y` (`doorTileY - maxY`, `0` = south stoop). */
  readonly dy: number;
  readonly facing: CardinalFacing;
}

export interface BuildingAssetEntry {
  readonly assetId: string;
  readonly label: string;
  readonly blendFile?: string | undefined;
  readonly spriteKey: string;
  readonly emissiveKey?: string | undefined;
  readonly widthTiles: number;
  readonly depthTiles: number;
  readonly floors: 1 | 2 | 3;
  /** Vertices in local tiles relative to south-center `(0, 0)` where `dy = 0` is the south base edge. */
  readonly localPolygon: readonly LayoutPoint[];
  readonly doors: readonly BuildingAssetDoorSocket[];
  readonly chimneys?: readonly LayoutPoint[] | undefined;
  readonly lightSchedule: LightScheduleId;
  readonly roofColor: string;
  readonly northOverhangTiles: number;
}

export interface BuildingAssetCatalog {
  readonly version: 1;
  readonly assets: Readonly<Record<string, BuildingAssetEntry>>;
}
