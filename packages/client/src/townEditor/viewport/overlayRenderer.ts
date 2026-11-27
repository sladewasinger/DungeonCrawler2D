/** Coordinates debug overlays on top of the live PixiJS scene without unnecessary redraws. */
import type { LayoutPoint, TownRaster } from "@dc2d/content";
import { Container, Graphics } from "pixi.js";
import { allCuratedPlacements } from "../model/dressingOps.js";
import type {
  EditorDraftShape, EditorSnapshot, EditorToolId, ManifestDimLookup,
  OverlayFlags, SelectionRef, TerrainToolOptions, ValidationReport,
} from "../model/editorTypes.js";
import { drawBuildingOverlays } from "./buildingOverlay.js";
import { drawPointOverlays } from "./pointsOverlay.js";
import { drawTerrainOverlays } from "./terrainOverlay.js";

export interface OverlayRenderState {
  readonly snapshot: EditorSnapshot;
  readonly raster: TownRaster;
  readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null;
  readonly tool: EditorToolId;
  readonly terrainOpts: TerrainToolOptions;
  readonly editVertices: boolean;
  readonly hoverTile: LayoutPoint | null;
  readonly draft: EditorDraftShape | null;
  readonly validation: ValidationReport;
  readonly zoom: number;
  readonly lookup: ManifestDimLookup;
}

export class OverlayRenderer {
  readonly root = new Container();
  private readonly terrainGfx = new Graphics();
  private readonly terrainLabels = new Container();
  private readonly buildingGfx = new Graphics();
  private readonly pointsGfx = new Graphics();
  private readonly pointLabels = new Container();
  private dirty = true;
  private lastZoomBucket = -1;

  constructor() {
    this.root.addChild(
      this.terrainGfx,
      this.terrainLabels,
      this.buildingGfx,
      this.pointsGfx,
      this.pointLabels,
    );
  }

  markDirty(): void {
    this.dirty = true;
  }

  sync(state: OverlayRenderState): void {
    const zoomBucket = Math.round(state.zoom * 4);
    if (!this.dirty && zoomBucket === this.lastZoomBucket) return;
    this.dirty = false;
    this.lastZoomBucket = zoomBucket;
    const props = allCuratedPlacements(state.snapshot.dressing);
    const assetIds = new Map(state.snapshot.townMap.buildings.map((b) => [b.id, b.assetId]));
    drawTerrainOverlays({
      g: this.terrainGfx, labelLayer: this.terrainLabels, layout: state.snapshot.layout, raster: state.raster,
      flags: state.flags, selection: state.selection, zoom: state.zoom, hoverTile: state.hoverTile,
      showBrushPreview: state.tool === "terrain", terrainOpts: state.terrainOpts, draft: state.draft,
    });
    drawBuildingOverlays({
      g: this.buildingGfx, layout: state.snapshot.layout, raster: state.raster, props, flags: state.flags,
      selection: state.selection, editVertices: state.editVertices, dirtyIds: new Set(state.snapshot.dirtyBuildingIds),
      validation: state.validation, lookup: state.lookup, assetIds,
    });
    drawPointOverlays({
      g: this.pointsGfx, labelLayer: this.pointLabels, layout: state.snapshot.layout, raster: state.raster,
      props, pointOverrides: state.snapshot.pointOverrides, flags: state.flags, selection: state.selection, zoom: state.zoom,
    });
  }
}
