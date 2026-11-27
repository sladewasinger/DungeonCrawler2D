/** Typed placements for Havenhold Golden Block kit props, foliage, lamps, and wear decals [REQ-P14-08][REQ-P14-14]. */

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
  readonly anim?: DressingAnimKind;
  readonly light?: KitLightSpec;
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
