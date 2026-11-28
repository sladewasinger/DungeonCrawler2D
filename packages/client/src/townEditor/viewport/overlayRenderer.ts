/** Coordinates O(1) zoom-reactive debug overlays on top of the live PixiJS scene. */
import type { LayoutPoint, TownRaster } from "@dc2d/content";
import { Container, Graphics } from "pixi.js";
import { allCuratedPlacements } from "../model/dressingOps.js";
import type {
  EditorDraftShape, EditorSnapshot, EditorToolId, HoverHitTarget, ManifestDimLookup,
  OverlayFlags, SelectionRef, TerrainToolOptions, ValidationReport,
} from "../model/editorTypes.js";
import { drawBuildingOverlays } from "./buildingOverlay.js";
import { drawPointOverlays } from "./pointsOverlay.js";
import { drawHoverOverlay, drawTerrainOverlays, drawTileGridOverlay } from "./terrainOverlay.js";

export interface OverlayRenderState {
  readonly snapshot: EditorSnapshot;
  readonly raster: TownRaster;
  readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null;
  readonly tool: EditorToolId;
  readonly terrainOpts: TerrainToolOptions;
  readonly editVertices: boolean;
  readonly hoverTile: LayoutPoint | null;
  readonly hoverTarget: HoverHitTarget | null;
  readonly draft: EditorDraftShape | null;
  readonly validation: ValidationReport;
  readonly zoom: number;
  readonly lookup: ManifestDimLookup;
}

export class OverlayRenderer {
  readonly root = new Container();
  private readonly tileGridGfx = new Graphics();
  private readonly terrainGfx = new Graphics();
  private readonly terrainLabels = new Container();
  private readonly buildingGfx = new Graphics();
  private readonly pointsGfx = new Graphics();
  private readonly pointLabels = new Container();
  private readonly hoverGfx = new Graphics();
  private dirty = true;
  private hoverDirty = true;

  constructor() {
    this.root.addChild(
      this.tileGridGfx,
      this.terrainGfx,
      this.terrainLabels,
      this.buildingGfx,
      this.pointsGfx,
      this.pointLabels,
      this.hoverGfx,
    );
  }

  markDirty(): void {
    this.dirty = true;
    this.hoverDirty = true;
  }

  markHoverDirty(): void {
    this.hoverDirty = true;
  }

  private applyZoomVisibility(state: OverlayRenderState): void {
    this.tileGridGfx.visible = state.flags.terrainGrid && state.zoom >= 1.05;
    this.tileGridGfx.alpha = Math.min(0.28, Math.max(0, (state.zoom - 1.05) * 0.18));
    this.terrainLabels.visible = state.flags.terrainGrid && state.zoom >= 1.5;
    this.pointLabels.visible = state.flags.worldPoints && (state.zoom >= 1.05 || state.selection?.kind === "anchor");
  }

  sync(state: OverlayRenderState): void {
    this.applyZoomVisibility(state);
    if (this.dirty) {
      this.dirty = false;
      this.hoverDirty = true;
      const props = allCuratedPlacements(state.snapshot.dressing);
      const assetIds = new Map(state.snapshot.townMap.buildings.map((b) => [b.id, b.assetId]));
      drawTileGridOverlay(this.tileGridGfx, state.snapshot.layout);
      drawTerrainOverlays({
        g: this.terrainGfx, labelLayer: this.terrainLabels, layout: state.snapshot.layout,
        raster: state.raster, flags: state.flags, selection: state.selection,
      });
      drawBuildingOverlays({
        g: this.buildingGfx, layout: state.snapshot.layout, raster: state.raster, props, flags: state.flags,
        selection: state.selection, editVertices: state.editVertices, dirtyIds: new Set(state.snapshot.dirtyBuildingIds),
        validation: state.validation, lookup: state.lookup, assetIds,
      });
      drawPointOverlays({
        g: this.pointsGfx, labelLayer: this.pointLabels, layout: state.snapshot.layout, raster: state.raster,
        props, pointOverrides: state.snapshot.pointOverrides, flags: state.flags, selection: state.selection,
      });
    }
    if (this.hoverDirty) {
      this.hoverDirty = false;
      drawHoverOverlay({
        g: this.hoverGfx, raster: state.raster, hoverTile: state.hoverTile,
        showBrushPreview: state.tool === "terrain", terrainOpts: state.terrainOpts,
        draft: state.draft, hoverTarget: state.hoverTarget,
      });
    }
  }
}
