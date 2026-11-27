/** Right-hand Inspector shell dispatching to Building, Dressing, or Geometry sub-inspectors. */
import type { BuildingRecipe, TownRaster } from "@dc2d/content";
import { allCuratedPlacements } from "../model/dressingOps.js";
import type { EditorSnapshot, ManifestDimLookup, SelectionRef } from "../model/editorTypes.js";
import { renderBuildingInspector, type BuildingInspectorCallbacks } from "./buildingInspector.js";
import { el } from "./domHelpers.js";
import { renderDressingInspector, type DressingInspectorCallbacks } from "./dressingInspector.js";
import { renderGeometryInspector, type GeometryInspectorCallbacks } from "./geometryInspector.js";

export interface InspectorCallbacks {
  readonly building: BuildingInspectorCallbacks;
  readonly dressing: DressingInspectorCallbacks;
  readonly geometry: GeometryInspectorCallbacks;
}

export class InspectorPanel {
  readonly el = el("aside", "te-inspector");

  constructor(private readonly cb: InspectorCallbacks) {}

  render(opts: {
    readonly snapshot: EditorSnapshot;
    readonly raster: TownRaster;
    readonly recipes: readonly BuildingRecipe[];
    readonly selection: SelectionRef | null;
    readonly lookup: ManifestDimLookup;
  }): void {
    this.el.replaceChildren();
    const sel = opts.selection;
    if (!sel) {
      this.el.append(
        el("div", "te-panel-head", "Inspector"),
        el("div", "te-muted", "No selection. Click a building, prop, street, water shape, wall, region, anchor, or NPC waypoint."),
      );
      return;
    }
    if (sel.kind === "building" || sel.kind === "buildingVertex") { this.renderBuilding(opts, sel.id); return; }
    if (sel.kind === "prop") { this.renderProp(opts.snapshot, sel.id); return; }
    renderGeometryInspector({
      host: this.el, layout: opts.snapshot.layout, pointOverrides: opts.snapshot.pointOverrides,
      selection: sel, cb: this.cb.geometry,
    });
  }

  private renderBuilding(opts: {
    readonly snapshot: EditorSnapshot;
    readonly raster: TownRaster;
    readonly recipes: readonly BuildingRecipe[];
    readonly lookup: ManifestDimLookup;
  }, id: string): void {
    const b = opts.snapshot.layout.buildings.find((item) => item.id === id);
    if (!b) return;
    renderBuildingInspector({
      host: this.el,
      building: b,
      placed: opts.snapshot.townMap.buildings.find((p) => p.id === id),
      catalog: opts.snapshot.catalog,
      recipe: opts.recipes.find((r) => r.id === id),
      raster: opts.raster,
      dirty: opts.snapshot.dirtyBuildingIds.includes(id),
      lookup: opts.lookup,
      cb: this.cb.building,
    });
  }

  private renderProp(snap: EditorSnapshot, id: string): void {
    const p = allCuratedPlacements(snap.dressing).find((item) => item.id === id);
    if (p) renderDressingInspector({ host: this.el, prop: p, cb: this.cb.dressing });
  }
}
