/** Core domain types for the standalone Town Map & Dressing Editor. */
import type {
  BuildingAssetCatalog, CuratedDressingFile, LayoutPoint, StreetKind,
  TownLayoutSource, TownMapDocument, TownPointOverridesFile, TownSurface,
} from "@dc2d/content";

export interface TownTargetConfig {
  readonly id: string;
  readonly label: string;
  readonly bounds: TownLayoutSource["bounds"];
}

export const NEWBURY_TOWN_TARGET: TownTargetConfig = {
  id: "newbury",
  label: "Newbury (Floor 1)",
  bounds: { minX: -64, minY: -64, maxX: 63, maxY: 63 },
};

export const TOWN_TARGETS: readonly TownTargetConfig[] = [NEWBURY_TOWN_TARGET];

export type EditorToolId = "select" | "terrain" | "building" | "dressing" | "geometry";

export interface OverlayFlags {
  readonly footprints: boolean;
  readonly overhangs: boolean;
  readonly doors: boolean;
  readonly terrainGrid: boolean;
  readonly worldPoints: boolean;
}

export const DEFAULT_OVERLAY_FLAGS: OverlayFlags = {
  footprints: true,
  overhangs: true,
  doors: true,
  terrainGrid: true,
  worldPoints: true,
};

export type TerrainBrushMode = "brush" | "region" | "street" | "water" | "wall";
export type BuildingSnapMode = "int" | "ortho" | "chamfer45";
export type DressingSnapMode = 0.5 | 0.25 | 0;

export type SelectionRef =
  | { readonly kind: "building"; readonly id: string }
  | { readonly kind: "buildingVertex"; readonly id: string; readonly vertexIndex: number }
  | { readonly kind: "prop"; readonly id: string }
  | { readonly kind: "street"; readonly id: string }
  | { readonly kind: "water"; readonly id: string }
  | { readonly kind: "wall"; readonly id: string }
  | { readonly kind: "region"; readonly id: string }
  | { readonly kind: "zone"; readonly id: string }
  | { readonly kind: "anchor"; readonly key: string }
  | { readonly kind: "readable"; readonly id: string }
  | { readonly kind: "secret"; readonly id: string }
  | { readonly kind: "npcWaypoint"; readonly npcId: string; readonly route: "day" | "night"; readonly index: number };

export interface EditorSnapshot {
  readonly townMap: TownMapDocument;
  readonly catalog: BuildingAssetCatalog;
  readonly layout: TownLayoutSource;
  readonly dressing: CuratedDressingFile;
  readonly pointOverrides: TownPointOverridesFile;
  readonly dirtyBuildingIds: readonly string[];
}

export interface TerrainToolOptions {
  readonly mode: TerrainBrushMode;
  readonly brushSize: 1 | 3 | 5;
  readonly surface: TownSurface;
  readonly elevation: number | "keep";
  readonly streetKind: StreetKind;
  readonly streetWidth: number;
}

export interface BuildingToolOptions {
  readonly snapMode: BuildingSnapMode;
  readonly editVertices: boolean;
  readonly pickDoorMode: boolean;
  readonly selectedAssetId: string;
}

export interface DressingToolOptions {
  readonly snap: DressingSnapMode;
  readonly defaultLayer: "ysort" | "canopy";
  readonly activeKitPath: string | null;
}

export interface ManifestDimLookup {
  (kitKey: string): { readonly width: number; readonly height: number; readonly scale: number; readonly anchorY: number } | null;
}

export type ValidationIssueKind = "overlap" | "blocked-door" | "hidden-door" | "unreachable";

export interface ValidationIssue {
  readonly kind: ValidationIssueKind;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly buildingId?: string | undefined;
}

export interface ValidationReport {
  readonly overlaps: number;
  readonly blockedDoors: number;
  readonly hiddenDoors: number;
  readonly unreachable: number;
  readonly issues: readonly ValidationIssue[];
}

export interface EditorDraftShape {
  readonly kind: "region" | "street" | "water" | "wall" | "zone";
  readonly points: readonly LayoutPoint[];
}

export interface HoverHitTarget {
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly cursor: string;
}
