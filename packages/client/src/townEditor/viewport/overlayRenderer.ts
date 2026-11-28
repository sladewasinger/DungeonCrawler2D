/** Coordinates O(1) zoom-reactive debug overlays on top of the live PixiJS scene. */
import { rasterIndexOf, type LayoutPoint, type TownRaster } from "@dc2d/content";
import { TILE_PX } from "@dc2d/engine";
import { Container, Graphics, Text } from "pixi.js";
import { ELEVATION_LIFT_PX } from "../../render/world/cliffStrips.js";
import { allCuratedPlacements } from "../model/dressingOps.js";
import type {
  AssetDropPreview, EditorDraftShape, EditorSnapshot, EditorToolId, HoverHitTarget, ManifestDimLookup,
  OverlayFlags, SelectionRef, TerrainToolOptions, ValidationReport, WaypointToolOptions,
} from "../model/editorTypes.js";
import { resolveEffectiveNpcRoute } from "../model/geometryOps.js";
import { drawBuildingOverlays } from "./buildingOverlay.js";
import { getCachedNpcRoutePreview, sampleGhostNpcPose, type GhostNpcPose } from "./npcRoutePreview.js";
import { drawPointOverlays } from "./pointsOverlay.js";
import { drawHoverOverlay, drawTerrainOverlays, drawTileGridOverlay } from "./terrainOverlay.js";

export interface OverlayRenderState {
  readonly snapshot: EditorSnapshot;
  readonly raster: TownRaster;
  readonly flags: OverlayFlags;
  readonly selection: SelectionRef | null;
  readonly tool: EditorToolId;
  readonly terrainOpts: TerrainToolOptions;
  readonly waypointOpts?: WaypointToolOptions | undefined;
  readonly editVertices: boolean;
  readonly hoverTile: LayoutPoint | null;
  readonly hoverTarget: HoverHitTarget | null;
  readonly assetDropPreview?: AssetDropPreview | null | undefined;
  readonly draft: EditorDraftShape | null;
  readonly validation: ValidationReport;
  readonly zoom: number;
  readonly lookup: ManifestDimLookup;
}

const isAnchorLabelVisible = (state: OverlayRenderState): boolean =>
  state.flags.anchors && (state.zoom >= 1.05 || state.selection?.kind === "anchor");

function resolveActiveGhostPose(state: OverlayRenderState, ghostTimeSec: number): GhostNpcPose | null {
  const wp = state.waypointOpts;
  if (!wp?.ghostPlaying) return null;
  if (!state.flags.npcRoutes && state.selection?.kind !== "npcWaypoint") return null;
  const pts = resolveEffectiveNpcRoute(wp.npcId, wp.route, state.snapshot.pointOverrides);
  const legs = getCachedNpcRoutePreview({ npcId: wp.npcId, route: wp.route, waypoints: pts, raster: state.raster });
  return sampleGhostNpcPose({ legs, waypoints: pts, timeSec: ghostTimeSec, speedMult: wp.ghostSpeed ?? 2.5 });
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
  private readonly ghostGfx = new Graphics();
  private readonly ghostLabel = new Text({
    text: "",
    style: { fontFamily: "system-ui, sans-serif", fontSize: 10, fontWeight: "800", fill: 0xfef08a, stroke: { color: 0x090f17, width: 3 } },
  });
  private dirty = true;
  private hoverDirty = true;

  constructor() {
    this.ghostLabel.anchor.set(0.5, 1);
    this.ghostLabel.visible = false;
    this.root.addChild(
      this.tileGridGfx, this.terrainGfx, this.terrainLabels, this.buildingGfx,
      this.pointsGfx, this.pointLabels, this.hoverGfx, this.ghostGfx, this.ghostLabel,
    );
  }

  markDirty(): void { this.dirty = true; this.hoverDirty = true; }
  markHoverDirty(): void { this.hoverDirty = true; }

  private applyZoomVisibility(state: OverlayRenderState): void {
    this.tileGridGfx.visible = state.flags.terrainGrid && state.zoom >= 1.05;
    this.tileGridGfx.alpha = Math.min(0.28, Math.max(0, (state.zoom - 1.05) * 0.18));
    this.terrainLabels.visible = state.flags.terrainGrid && state.zoom >= 1.5;
    const npcVisible = state.flags.npcRoutes || state.selection?.kind === "npcWaypoint";
    this.pointLabels.visible = npcVisible || isAnchorLabelVisible(state);
  }

  sync(state: OverlayRenderState, ghostTimeSec = 0): void {
    this.applyZoomVisibility(state);
    if (this.dirty) {
      this.dirty = false;
      this.hoverDirty = true;
      const props = allCuratedPlacements(state.snapshot.dressing);
      const assetIds = new Map(state.snapshot.townMap.buildings.map((b) => [b.id, b.assetId]));
      drawTileGridOverlay(this.tileGridGfx, state.snapshot.layout, state.raster);
      drawTerrainOverlays({ g: this.terrainGfx, labelLayer: this.terrainLabels, layout: state.snapshot.layout, raster: state.raster, flags: state.flags, selection: state.selection });
      drawBuildingOverlays({
        g: this.buildingGfx, layout: state.snapshot.layout, raster: state.raster, props, flags: state.flags,
        selection: state.selection, editVertices: state.editVertices, dirtyIds: new Set(state.snapshot.dirtyBuildingIds),
        validation: state.validation, lookup: state.lookup, assetIds,
      });
      drawPointOverlays({
        g: this.pointsGfx, labelLayer: this.pointLabels, layout: state.snapshot.layout, raster: state.raster,
        props, pointOverrides: state.snapshot.pointOverrides, flags: state.flags, selection: state.selection, waypointOpts: state.waypointOpts,
      });
    }
    if (this.hoverDirty) {
      this.hoverDirty = false;
      drawHoverOverlay({
        g: this.hoverGfx, raster: state.raster, tool: state.tool, hoverTile: state.hoverTile,
        terrainOpts: state.terrainOpts, draft: state.draft, hoverTarget: state.hoverTarget, assetDropPreview: state.assetDropPreview,
      });
    }
    this.syncGhost(state, ghostTimeSec);
  }

  private drawGhostMarker(pose: GhostNpcPose, raster: TownRaster): void {
    const ri = rasterIndexOf(raster, Math.floor(pose.x), Math.floor(pose.y));
    const elev = ri >= 0 && raster.inside[ri] === 1 ? (raster.elevation[ri] ?? 1) : 1;
    const xPx = pose.x * TILE_PX;
    const yPx = pose.y * TILE_PX - elev * ELEVATION_LIFT_PX;
    this.ghostGfx.circle(xPx, yPx, 9).fill({ color: 0xfef08a, alpha: 0.3 }).stroke({ color: 0xfacc15, width: 2 });
    this.ghostGfx.circle(xPx, yPx, 5.5).fill(0x38bdf8).stroke({ color: 0x090f17, width: 1.6 });
    this.ghostGfx.moveTo(xPx, yPx).lineTo(xPx + pose.facingX * 11, yPx + pose.facingY * 11).stroke({ color: 0xffffff, width: 2 });
    this.ghostLabel.text = pose.label;
    this.ghostLabel.position.set(xPx, yPx - 11);
    this.ghostLabel.visible = true;
  }

  private syncGhost(state: OverlayRenderState, ghostTimeSec: number): void {
    this.ghostGfx.clear();
    this.ghostLabel.visible = false;
    const pose = resolveActiveGhostPose(state, ghostTimeSec);
    if (pose) this.drawGhostMarker(pose, state.raster);
  }
}
