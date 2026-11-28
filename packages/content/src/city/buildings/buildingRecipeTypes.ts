/** Typed architectural recipe contracts for Havenhold Kit-of-Parts buildings [REQ-P14-10]. */
import type { CardinalFacing, DoorLockReason, TownDistrictId } from "../layout/layoutTypes.js";

export type WallMaterialId =
  | "wall-plaster-timber"
  | "wall-red-brick"
  | "wall-dressed-limestone"
  | "wall-soot-brick"
  | "wall-weathered-boards"
  | "wall-copper-clad";

export type RoofStyleId =
  | "gable"
  | "hip"
  | "mansard"
  | "cone-turret"
  | "sawtooth-skylight"
  | "flat-parapet"
  | "lean-to";

export type RoofMaterialId =
  | "terracotta"
  | "blue-slate"
  | "copper-verdigris"
  | "wood-shingle"
  | "patched-tin";

export type WindowKitId =
  | "window-shuttered"
  | "window-leaded"
  | "window-stained-round"
  | "window-bay"
  | "window-dormer"
  | "window-oriel"
  | "window-arched"
  | "window-shop-display"
  | "window-barred"
  | "window-porthole"
  | "window-skylight"
  | "window-boarded"
  | "window-attic"
  | "window-tall-civic";

export type DoorKitId =
  | "door-plain-oak"
  | "door-studded"
  | "door-double-civic"
  | "door-shop-glass"
  | "door-arched"
  | "door-stable-split"
  | "door-iron-vault"
  | "door-boarded"
  | "door-sump-metal"
  | "door-cellar-hatch"
  | "door-tavern-double"
  | "door-garden-gate";

export type LightScheduleId =
  | "shop-evening"
  | "tavern-dusk"
  | "residence-evening"
  | "civic-late"
  | "sump-allnight";

export interface RecipeDoorPlacement {
  readonly kitId: DoorKitId;
  readonly x: number;
  readonly y: number;
  readonly facing: CardinalFacing;
  readonly lock: DoorLockReason;
  readonly interiorId?: string | undefined;
}

export interface RecipeWindowSpec {
  readonly kitId: WindowKitId;
  readonly face: CardinalFacing;
  readonly floor: number;
  readonly offsetTiles: number;
}

export interface RecipeAttachmentSpec {
  readonly kitId: string;
  readonly face: CardinalFacing | "roof";
  readonly floor: number;
  readonly offsetTiles: number;
}

export interface RecipeEmissiveWindow {
  readonly windowIndex: number;
  readonly scheduleId: LightScheduleId;
}

export interface BuildingRecipe {
  readonly id: string;
  readonly name: string;
  readonly district: TownDistrictId;
  readonly footprint: readonly (readonly [number, number])[];
  readonly floors: 1 | 2 | 3;
  readonly wallMaterial: WallMaterialId;
  readonly upperWallMaterial: WallMaterialId;
  readonly roofStyle: RoofStyleId;
  readonly roofMaterial: RoofMaterialId;
  readonly palette: readonly string[];
  readonly doors: readonly RecipeDoorPlacement[];
  readonly windows: readonly RecipeWindowSpec[];
  readonly attachments: readonly RecipeAttachmentSpec[];
  readonly chimneys: readonly string[];
  readonly signage?: string | undefined;
  readonly emissiveWindows: readonly RecipeEmissiveWindow[];
  readonly occlusionLayers: readonly ("base" | "upper" | "roof" | "overhang")[];
  readonly interior?: string | undefined;
}
