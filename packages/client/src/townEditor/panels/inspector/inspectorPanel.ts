/** Right-hand Inspector shell dispatching to Quick-Jump list, Town Audio, Building, Dressing, or Geometry sub-inspectors. */
import { resolveTownAudioConfig, type BuildingRecipe, type TownRaster } from "@dc2d/content";
import { allCuratedPlacements } from "../../model/dressingOps.js";
import type { EditorSnapshot, ManifestDimLookup, SelectionRef } from "../../model/editorTypes.js";
import { el, makeButton } from "../domHelpers.js";
import { renderBuildingInspector, type BuildingInspectorCallbacks } from "./buildingInspector.js";
import { renderDressingInspector, type DressingInspectorCallbacks } from "./dressingInspector.js";
import { renderGeometryInspector, type GeometryInspectorCallbacks } from "./geometryInspector.js";
import { appendBuildingAudioSection, renderTownAudioInspector, type TownAudioInspectorCallbacks } from "./townAudioInspector.js";

export interface InspectorCallbacks {
  readonly building: BuildingInspectorCallbacks;
  readonly dressing: DressingInspectorCallbacks;
  readonly geometry: GeometryInspectorCallbacks;
  readonly audio: TownAudioInspectorCallbacks;
  readonly onSelectEntity: (sel: SelectionRef, focusPt: readonly [number, number]) => void;
  readonly onOpenNpcRoutes?: () => void;
}

interface InspectorRenderOpts {
  readonly snapshot: EditorSnapshot;
  readonly raster: TownRaster;
  readonly recipes: readonly BuildingRecipe[];
  readonly selection: SelectionRef | null;
  readonly lookup: ManifestDimLookup;
}

const QUICK_ANCHORS = ["spawn", "clockFountain", "civicStatue", "gateMill", "gateGarrison", "gateBridge"];

export class InspectorPanel {
  readonly el = el("aside", "te-inspector");
  private audioOpen = false;
  private lastOpts: InspectorRenderOpts | null = null;

  constructor(private readonly cb: InspectorCallbacks) {}

  /** Re-renders with the last snapshot (e.g. after the audio track library refreshes). */
  refresh(): void {
    if (this.lastOpts) this.render(this.lastOpts);
  }

  render(opts: InspectorRenderOpts): void {
    this.lastOpts = opts;
    this.el.replaceChildren();
    const sel = opts.selection;
    if (!sel) { this.renderUnselected(opts.snapshot); return; }
    if (sel.kind === "building" || sel.kind === "buildingVertex") { this.renderBuilding(opts, sel.id); return; }
    if (sel.kind === "prop") { this.renderProp(opts.snapshot, sel.id); return; }
    renderGeometryInspector({
      host: this.el, layout: opts.snapshot.layout, pointOverrides: opts.snapshot.pointOverrides,
      selection: sel, cb: this.cb.geometry,
    });
  }

  private renderUnselected(snap: EditorSnapshot): void {
    if (!this.audioOpen) { this.renderQuickJump(snap); return; }
    renderTownAudioInspector({
      host: this.el, doc: snap.townMap, config: resolveTownAudioConfig(snap.townMap), cb: this.cb.audio,
      onBack: () => { this.audioOpen = false; this.refresh(); },
    });
  }

  private renderQuickJump(snap: EditorSnapshot): void {
    this.el.append(
      el("div", "te-panel-head", "Inspector"),
      makeButton({ label: "♪ Town Music & Sound…", className: "te-btn te-btn-play", onClick: () => { this.audioOpen = true; this.refresh(); } }),
      el("div", "te-muted", "Click any building, waypoint, anchor, prop, or road on the map — or pick one below to jump right to it:"),
      el("div", "te-section-title", `Buildings (${snap.townMap.buildings.length})`),
      ...snap.townMap.buildings.map((b) => makeButton({
        label: b.name,
        className: "te-issue-row",
        onClick: () => this.cb.onSelectEntity({ kind: "building", id: b.id }, [b.x, b.y - 4]),
      })),
      el("div", "te-section-title", "Key Anchors"),
      ...QUICK_ANCHORS.filter((k) => snap.layout.anchors[k]).map((k) => makeButton({
        label: `Anchor: ${k}`,
        className: "te-issue-row",
        onClick: () => this.cb.onSelectEntity({ kind: "anchor", key: k }, snap.layout.anchors[k]!),
      })),
    );
  }

  private renderBuilding(opts: InspectorRenderOpts, id: string): void {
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
    appendBuildingAudioSection({
      host: this.el, doc: opts.snapshot.townMap, buildingId: id,
      config: resolveTownAudioConfig(opts.snapshot.townMap), cb: this.cb.audio,
    });
  }

  private renderProp(snap: EditorSnapshot, id: string): void {
    const p = allCuratedPlacements(snap.dressing).find((item) => item.id === id);
    if (p) renderDressingInspector({ host: this.el, prop: p, cb: this.cb.dressing });
  }
}
