/** Contextual secondary toolbar adapting to Terrain, Buildings, Dressing, and Geometry tools. */
import type { BuildingAssetEntry, StreetKind, TownSurface } from "@dc2d/content";
import type {
  BuildingSnapMode, BuildingToolOptions, DressingSnapMode, DressingToolOptions,
  EditorDraftShape, EditorToolId, TerrainBrushMode, TerrainToolOptions,
} from "../model/editorTypes.js";
import { el, makeButton, makeCheckbox, makeSelect } from "./domHelpers.js";

const PAINTABLE_SURFACES: readonly { readonly value: TownSurface; readonly label: string }[] = [
  { value: "garden-lawn", label: "Garden Lawn" },
  { value: "high-street-cobble", label: "High Street Cobble" },
  { value: "lane-cobble", label: "Lane Cobble" },
  { value: "plaza-flagstone", label: "Plaza Flagstone" },
  { value: "herringbone-brick", label: "Herringbone Brick" },
  { value: "packed-dirt", label: "Packed Dirt" },
  { value: "garden-gravel", label: "Garden Gravel" },
  { value: "flower-bed", label: "Flower Bed" },
  { value: "boardwalk", label: "Boardwalk" },
  { value: "iron-grate", label: "Iron Grate" },
];

const STREET_KINDS: readonly { readonly value: StreetKind; readonly label: string }[] = [
  { value: "high-street", label: "High Street" }, { value: "lane", label: "Lane" },
  { value: "alley", label: "Alley" }, { value: "stair", label: "Stair Connector" },
  { value: "ramp", label: "Ramp" }, { value: "bridge", label: "Bridge" }, { value: "pier", label: "Pier" },
];

export interface ToolOptionsCallbacks {
  readonly onTerrainOpts: (patch: Partial<TerrainToolOptions>) => void;
  readonly onBuildingOpts: (patch: Partial<BuildingToolOptions>) => void;
  readonly onDressingOpts: (patch: Partial<DressingToolOptions>) => void;
  readonly onPlaceCatalogBuilding: () => void;
  readonly onStartDraft: (kind: EditorDraftShape["kind"]) => void;
  readonly onCommitDraft: () => void;
  readonly onCancelDraft: () => void;
}

export class ToolOptionsBar {
  readonly el = el("div", "te-subbar");

  constructor(private readonly cb: ToolOptionsCallbacks) {}

  render(opts: {
    readonly tool: EditorToolId;
    readonly terrain: TerrainToolOptions;
    readonly building: BuildingToolOptions;
    readonly dressing: DressingToolOptions;
    readonly catalogAssets: readonly BuildingAssetEntry[];
    readonly draft: EditorDraftShape | null;
  }): void {
    this.el.replaceChildren();
    if (opts.tool === "select") {
      this.el.append(el("span", "te-muted", "Click any building, street, water, wall, prop, anchor, readable, secret, or NPC waypoint. Middle/Right-drag or Space+drag to pan, wheel to zoom."));
      return;
    }
    if (opts.tool === "terrain") { this.renderTerrainBar(opts.terrain, opts.draft); return; }
    if (opts.tool === "building") { this.renderBuildingBar(opts.building, opts.catalogAssets); return; }
    if (opts.tool === "dressing") { this.renderDressingBar(opts.dressing); return; }
    this.renderGeometryBar(opts.draft);
  }

  private renderTerrainBar(t: TerrainToolOptions, draft: EditorDraftShape | null): void {
    const modes: readonly TerrainBrushMode[] = ["brush", "region", "street", "water", "wall"];
    this.el.append(
      el("span", "te-muted", "Mode:"),
      makeSelect({ options: modes.map((m) => ({ value: m, label: m.toUpperCase() })), value: t.mode, onChange: (v) => this.cb.onTerrainOpts({ mode: v as TerrainBrushMode }) }),
      el("span", "te-muted", "Brush:"),
      makeSelect({ options: [{ value: "1", label: "1×1" }, { value: "3", label: "3×3" }, { value: "5", label: "5×5" }], value: String(t.brushSize), onChange: (v) => this.cb.onTerrainOpts({ brushSize: Number(v) as 1 | 3 | 5 }) }),
      el("span", "te-muted", "Surface:"),
      makeSelect({ options: PAINTABLE_SURFACES, value: t.surface, onChange: (v) => this.cb.onTerrainOpts({ surface: v as TownSurface }) }),
      el("span", "te-muted", "Elev:"),
      makeSelect({ options: [{ value: "keep", label: "Keep" }, { value: "0", label: "0" }, { value: "1", label: "1" }, { value: "2", label: "2" }, { value: "3", label: "3" }], value: String(t.elevation), onChange: (v) => this.cb.onTerrainOpts({ elevation: v === "keep" ? "keep" : Number(v) }) }),
    );
    if (t.mode === "street") this.appendStreetExtras(t);
    if (draft) this.appendDraftActions(draft);
  }

  private appendStreetExtras(t: TerrainToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Kind:"),
      makeSelect({ options: STREET_KINDS, value: t.streetKind, onChange: (v) => this.cb.onTerrainOpts({ streetKind: v as StreetKind }) }),
      el("span", "te-muted", "Width:"),
      makeSelect({ options: ["1", "2", "3", "4", "5", "6"].map((w) => ({ value: w, label: `${w}t` })), value: String(t.streetWidth), onChange: (v) => this.cb.onTerrainOpts({ streetWidth: Number(v) }) }),
    );
  }

  private renderBuildingBar(b: BuildingToolOptions, catalogAssets: readonly BuildingAssetEntry[]): void {
    const assetOpts = [...catalogAssets]
      .sort((a, c) => a.label.localeCompare(c.label))
      .map((a) => ({ value: a.assetId, label: `${a.label} (${a.widthTiles}×${a.depthTiles})` }));
    const activeAsset = assetOpts.some((o) => o.value === b.selectedAssetId) ? b.selectedAssetId : (assetOpts[0]?.value ?? "");
    this.el.append(
      el("span", "te-muted", "Asset:"),
      makeSelect({ options: assetOpts, value: activeAsset, onChange: (v) => this.cb.onBuildingOpts({ selectedAssetId: v }) }),
      makeButton({ label: "+ Place Building", className: "te-btn te-btn-play", onClick: this.cb.onPlaceCatalogBuilding }),
      el("span", "te-muted", "Snap:"),
      makeSelect({
        options: [{ value: "int", label: "Integer Tile" }, { value: "ortho", label: "Orthogonal" }, { value: "chamfer45", label: "45° Chamfer" }],
        value: b.snapMode,
        onChange: (v) => this.cb.onBuildingOpts({ snapMode: v as BuildingSnapMode }),
      }),
      makeCheckbox({ label: "Edit Vertices", checked: b.editVertices, onChange: (v) => this.cb.onBuildingOpts({ editVertices: v }) }),
      makeCheckbox({ label: "Pick Door Tile", checked: b.pickDoorMode, onChange: (v) => this.cb.onBuildingOpts({ pickDoorMode: v }) }),
    );
  }

  private renderDressingBar(d: DressingToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Snap:"),
      makeSelect({ options: [{ value: "0.5", label: "0.5t" }, { value: "0.25", label: "0.25t" }, { value: "0", label: "Free" }], value: String(d.snap), onChange: (v) => this.cb.onDressingOpts({ snap: Number(v) as DressingSnapMode }) }),
      el("span", "te-muted", "Layer:"),
      makeSelect({ options: [{ value: "ysort", label: "Y-Sort" }, { value: "canopy", label: "Canopy" }], value: d.defaultLayer, onChange: (v) => this.cb.onDressingOpts({ defaultLayer: v as "ysort" | "canopy" }) }),
      el("span", "te-pill", d.activeKitPath ? `Brush: ${d.activeKitPath.split("/").pop()}` : "Select / Drag Props"),
    );
  }

  private renderGeometryBar(draft: EditorDraftShape | null): void {
    const shapes: readonly EditorDraftShape["kind"][] = ["street", "water", "wall", "region", "zone"];
    for (const kind of shapes) this.el.append(makeButton({ label: `+ New ${kind}`, onClick: () => this.cb.onStartDraft(kind) }));
    if (draft) this.appendDraftActions(draft);
    else this.el.append(el("span", "te-muted", "Click polyline/polygon to select; drag vertices or click edge midpoint to insert."));
  }

  private appendDraftActions(draft: EditorDraftShape): void {
    this.el.append(
      el("span", "te-pill", `Draft ${draft.kind}: ${draft.points.length} pts`),
      makeButton({ label: "Finish (Enter)", className: "te-btn te-btn-play", onClick: this.cb.onCommitDraft }),
      makeButton({ label: "Cancel (Esc)", className: "te-btn te-btn-danger", onClick: this.cb.onCancelDraft }),
    );
  }
}
