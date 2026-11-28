/** Typed placements and override schemas for Havenhold curated dressing & world points. */

export type DressingAnimKind = "sway" | "bob" | "drift" | "smoke" | "sparkle";
export type DecalKind = "moss" | "petal" | "leaf" | "puddle" | "crack" | "rut";

export interface KitLightSpec {
  readonly color: number;
  readonly radiusPx: number;
  readonly intensity: number;
  readonly nightOnly?: boolean;
}

export interface BuntingSpanSpec {
  readonly x1: number;
  readonly y1: number;
  readonly needsPosts: boolean;
  readonly palette: "festive" | "lantern" | "market";
}

export interface KitPlacement {
  readonly id: string;
  readonly kitPath: string;
  readonly x: number;
  readonly y: number;
  readonly elevation: number;
  readonly layer: "ground" | "ysort" | "canopy";
  readonly anim?: DressingAnimKind | undefined;
  readonly light?: KitLightSpec | undefined;
  readonly needsPlanter?: boolean;
  readonly span?: BuntingSpanSpec;
}

export interface GroundDecalSpec {
  readonly id: string;
  readonly kind: DecalKind;
  readonly x: number;
  readonly y: number;
  readonly elevation: number;
  readonly variant: number;
}

export interface ProceduralSuppressZone {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

export interface ProceduralSuppressConfig {
  readonly northRoofOverhangs: boolean;
  readonly zones: readonly ProceduralSuppressZone[];
}

export interface CuratedDressingFile {
  readonly version: 1;
  readonly townId: string;
  readonly suppressProcedural: ProceduralSuppressConfig;
  readonly golden: readonly KitPlacement[];
  readonly outer: readonly KitPlacement[];
}

export interface TownPointOverridesFile {
  readonly version: 1;
  readonly readables: Readonly<Record<string, readonly [number, number]>>;
  readonly secrets: Readonly<Record<string, readonly [number, number]>>;
  readonly npcWaypoints: Readonly<Record<string, readonly [number, number]>>;
  readonly npcRoutes?: Readonly<Record<string, readonly (readonly [number, number])[]>> | undefined;
}
