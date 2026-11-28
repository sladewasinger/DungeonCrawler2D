/** Photoshop-style horizontal contextual options bar synced with the active Left Tool Rail selection. */
import { CITY_NPC_ROSTER, type StreetKind, type TownSurface } from "@dc2d/content";
import type { TerrainTileAtlas } from "../../render/textures/terrainTextures.js";
import type {
  BuildingSnapMode, BuildingToolOptions, DressingSnapMode, DressingToolOptions, EditorDraftShape,
  EditorToolId, OverlayFlags, SelectionRef, TerrainShapeMode, TerrainToolOptions, WaypointToolOptions,
} from "../model/editorTypes.js";
import { el, makeButton, makeCheckbox, makeSelect } from "./domHelpers.js";
import { renderMaterialSwatchDataUrl, terrainSurfaceLabel } from "./terrainMaterialCatalog.js";
import { makeToolIcon, type ToolIconId } from "./toolIcons.js";

const MINI_BTN = "te-btn-mini";

const STREET_KINDS: readonly { readonly value: StreetKind; readonly label: string }[] = [
  { value: "high-street", label: "High Street" }, { value: "lane", label: "Lane" },
  { value: "alley", label: "Alley" }, { value: "stair", label: "Stair" },
  { value: "ramp", label: "Ramp" }, { value: "bridge", label: "Bridge" }, { value: "pier", label: "Pier" },
];

const ELEV_OPTIONS = ["keep", "0", "1", "2", "3", "4", "5", "6", "7"].map((v) => ({
  value: v,
  label: v === "keep" ? "Keep" : v,
}));

const TOOL_LABELS: Readonly<Record<EditorToolId, { readonly icon: ToolIconId; readonly label: string; readonly key: string }>> = {
  select: { icon: "select", label: "Select", key: "V" },
  brush: { icon: "brush", label: "Brush", key: "B" },
  eyedropper: { icon: "eyedropper", label: "Eyedropper", key: "I" },
  raise: { icon: "raise", label: "Raise (+1)", key: "R" },
  lower: { icon: "lower", label: "Lower (-1)", key: "L" },
  stairs: { icon: "stairs", label: "Stairs", key: "S" },
  shape: { icon: "shape", label: "Shape", key: "P" },
};

export interface ToolOptionsCallbacks {
  readonly onTerrainOpts: (patch: Partial<TerrainToolOptions>) => void;
  readonly onBuildingOpts: (patch: Partial<BuildingToolOptions>) => void;
  readonly onDressingOpts: (patch: Partial<DressingToolOptions>) => void;
  readonly onWaypointOpts: (patch: Partial<WaypointToolOptions>) => void;
  readonly onToggleOverlay: (key: keyof OverlayFlags, val: boolean) => void;
  readonly onToggleMaterialsDrawer: () => void;
  readonly onToggleAssetsDrawer: () => void;
  readonly onResetNpcRoute: () => void;
  readonly onCommitDraft: () => void;
  readonly onCancelDraft: () => void;
}

export class ToolOptionsBar {
  readonly el = el("div", "te-subbar");
  private atlas: TerrainTileAtlas | null = null;

  constructor(private readonly cb: ToolOptionsCallbacks) {}

  setAtlas(atlas: TerrainTileAtlas): void {
    this.atlas = atlas;
  }

  render(opts: {
    readonly tool: EditorToolId;
    readonly overlays: OverlayFlags;
    readonly selection: SelectionRef | null;
    readonly terrain: TerrainToolOptions;
    readonly building: BuildingToolOptions;
    readonly dressing: DressingToolOptions;
    readonly waypoint?: WaypointToolOptions | undefined;
    readonly draft: EditorDraftShape | null;
  }): void {
    this.el.replaceChildren();
    this.el.append(this.buildToolBadge(opts.tool));
    if (opts.tool === "select") { this.renderSelectOpts(opts); return; }
    if (opts.tool === "brush") { this.renderBrushOpts(opts.terrain); return; }
    if (opts.tool === "eyedropper") { this.renderEyedropperOpts(opts.terrain); return; }
    if (opts.tool === "raise" || opts.tool === "lower") { this.renderHeightOpts(opts.tool, opts.terrain); return; }
    if (opts.tool === "stairs") { this.renderStairsOpts(opts.terrain); return; }
    this.renderShapeOpts(opts.terrain, opts.draft);
  }

  private buildToolBadge(tool: EditorToolId): HTMLElement {
    const meta = TOOL_LABELS[tool];
    const badge = el("span", "te-tool-badge");
    badge.append(makeToolIcon(meta.icon, 14), el("span", undefined, `${meta.label} (${meta.key})`));
    return badge;
  }

  private makeMaterialChip(surface: TownSurface | "keep"): HTMLButtonElement {
    const btn = el("button", "te-swatch-chip");
    btn.type = "button";
    btn.title = "Open Terrain Materials Grid (M)";
    const img = el("img", "te-swatch-chip-img");
    img.src = this.atlas ? renderMaterialSwatchDataUrl(this.atlas, surface) : "";
    img.alt = terrainSurfaceLabel(surface);
    btn.append(img, el("span", undefined, terrainSurfaceLabel(surface)), el("span", "te-muted", "▾"));
    btn.addEventListener("click", this.cb.onToggleMaterialsDrawer);
    return btn;
  }

  private makeSizeGroup(size: 1 | 3 | 5): HTMLElement {
    const seg = el("div", "te-seg");
    for (const s of [1, 3, 5] as const) {
      seg.append(makeButton({ label: `${s}×${s}`, className: MINI_BTN, active: size === s, onClick: () => this.cb.onTerrainOpts({ brushSize: s }) }));
    }
    return seg;
  }

  private makeElevSelect(elevation: number | "keep"): HTMLSelectElement {
    return makeSelect({
      options: ELEV_OPTIONS,
      value: String(elevation),
      onChange: (v) => this.cb.onTerrainOpts({ elevation: v === "keep" ? "keep" : Number(v) }),
    });
  }

  private renderSelectOpts(opts: {
    readonly overlays: OverlayFlags; readonly selection: SelectionRef | null;
    readonly building: BuildingToolOptions; readonly dressing: DressingToolOptions; readonly waypoint?: WaypointToolOptions | undefined;
  }): void {
    const snapSeg = el("div", "te-seg");
    for (const s of [{ v: 0.5, l: "0.5t" }, { v: 0.25, l: "0.25t" }, { v: 0, l: "Free" }] as const) {
      snapSeg.append(makeButton({ label: s.l, className: MINI_BTN, active: opts.dressing.snap === s.v, onClick: () => this.cb.onDressingOpts({ snap: s.v as DressingSnapMode }) }));
    }
    this.el.append(el("span", "te-muted", "Prop Snap:"), snapSeg, makeButton({ label: "Assets Drawer (A)", className: MINI_BTN, onClick: this.cb.onToggleAssetsDrawer }));
    const isBldg = opts.selection?.kind === "building" || opts.selection?.kind === "buildingVertex";
    if (isBldg) this.appendSelectedBuildingControls(opts.building);
    this.appendSelectOverlayControls(opts.overlays, opts.waypoint);
  }

  private appendSelectOverlayControls(overlays: OverlayFlags, waypoint?: WaypointToolOptions | undefined): void {
    if (overlays.npcRoutes && waypoint) { this.appendWaypointControls(waypoint); return; }
    if (overlays.anchors) {
      this.el.append(makeCheckbox({ label: "Camera Views (view.*)", checked: overlays.cameraViews, onChange: (v) => this.cb.onToggleOverlay("cameraViews", v) }));
    }
    this.el.append(el("span", "te-muted", "Click & drag objects · Del to delete · Space+drag or Right-drag to pan."));
  }

  private appendSelectedBuildingControls(b: BuildingToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Bldg Snap:"),
      makeSelect({
        options: [{ value: "int", label: "Integer" }, { value: "ortho", label: "Ortho" }, { value: "chamfer45", label: "45°" }],
        value: b.snapMode,
        onChange: (v) => this.cb.onBuildingOpts({ snapMode: v as BuildingSnapMode }),
      }),
      makeCheckbox({ label: "Vertices", checked: b.editVertices, onChange: (v) => this.cb.onBuildingOpts({ editVertices: v }) }),
      makeCheckbox({ label: "Pick Door", checked: b.pickDoorMode, onChange: (v) => this.cb.onBuildingOpts({ pickDoorMode: v }) }),
    );
  }

  private appendWaypointControls(w: WaypointToolOptions): void {
    const npcs = CITY_NPC_ROSTER
      .filter((n) => n.dayRoute.some((p) => p.zoneId === "overworld") || n.nightRoute.some((p) => p.zoneId === "overworld"))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((n) => ({ value: n.id, label: n.name }));
    const activeNpc = npcs.some((o) => o.value === w.npcId) ? w.npcId : (npcs[0]?.value ?? "");
    const playing = Boolean(w.ghostPlaying);
    const adding = Boolean(w.addStopMode);
    this.el.append(
      el("span", "te-muted", "NPC:"),
      makeSelect({ options: npcs, value: activeNpc, onChange: (v) => this.cb.onWaypointOpts({ npcId: v }) }),
      makeSelect({ options: [{ value: "day", label: "Day" }, { value: "night", label: "Night" }], value: w.route, onChange: (v) => this.cb.onWaypointOpts({ route: v as "day" | "night" }) }),
      makeCheckbox({ label: "All Routes", checked: !w.isolateSelected, onChange: (v) => this.cb.onWaypointOpts({ isolateSelected: !v }) }),
      makeButton({ label: adding ? "✓ Add Stops" : "+ Stop", className: MINI_BTN, active: adding, onClick: () => this.cb.onWaypointOpts({ addStopMode: !adding }) }),
      makeButton({ label: playing ? "⏹ Stop" : "▶ Ghost", className: playing ? "te-btn-mini te-btn-danger" : "te-btn-mini te-btn-play", onClick: () => this.cb.onWaypointOpts({ ghostPlaying: !playing }) }),
      makeButton({ label: "Reset", className: "te-btn-mini te-btn-warn", onClick: this.cb.onResetNpcRoute }),
    );
  }

  private renderBrushOpts(t: TerrainToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Material:"), this.makeMaterialChip(t.surface),
      el("span", "te-muted", "Size:"), this.makeSizeGroup(t.brushSize),
      el("span", "te-muted", "Elev:"), this.makeElevSelect(t.elevation),
      el("span", "te-muted", "Click/drag to paint · Alt+Click Eyedropper · [ / ] brush size"),
    );
  }

  private renderEyedropperOpts(t: TerrainToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Active:"), this.makeMaterialChip(t.surface),
      makeCheckbox({ label: "Sample Elevation", checked: t.eyedropElevation, onChange: (v) => this.cb.onTerrainOpts({ eyedropElevation: v }) }),
      el("span", "te-muted", "Click any tile to sample its surface and auto-return to Brush (B)."),
    );
  }

  private renderHeightOpts(tool: "raise" | "lower", t: TerrainToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Size:"), this.makeSizeGroup(t.brushSize),
      el("span", "te-muted", `Click/drag to ${tool} elevation by 1 without altering texture · [ / ] size`),
    );
  }

  private renderStairsOpts(t: TerrainToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Size:"), this.makeSizeGroup(t.brushSize),
      el("span", "te-muted", "Elev:"), this.makeElevSelect(t.elevation),
      el("span", "te-muted", "Paint on LOWER tiles beside a +1 plateau edge."),
    );
  }

  private renderShapeOpts(t: TerrainToolOptions, draft: EditorDraftShape | null): void {
    const kindSeg = el("div", "te-seg");
    for (const k of ["region", "street", "water", "wall"] as const) {
      kindSeg.append(makeButton({ label: k[0]!.toUpperCase() + k.slice(1), className: MINI_BTN, active: t.shapeMode === k, onClick: () => this.cb.onTerrainOpts({ shapeMode: k as TerrainShapeMode }) }));
    }
    this.el.append(el("span", "te-muted", "Kind:"), kindSeg);
    if (t.shapeMode === "region" || t.shapeMode === "street") this.el.append(el("span", "te-muted", "Material:"), this.makeMaterialChip(t.surface));
    this.el.append(el("span", "te-muted", "Elev:"), this.makeElevSelect(t.elevation));
    if (t.shapeMode === "street") this.appendStreetExtras(t);
    if (draft) {
      this.el.append(
        el("span", "te-pill", `${draft.kind}: ${draft.points.length} pts`),
        makeButton({ label: "Finish (Enter)", className: "te-btn-mini te-btn-play", onClick: this.cb.onCommitDraft }),
        makeButton({ label: "Cancel (Esc)", className: "te-btn-mini te-btn-danger", onClick: this.cb.onCancelDraft }),
      );
    }
  }

  private appendStreetExtras(t: TerrainToolOptions): void {
    this.el.append(
      el("span", "te-muted", "Type:"),
      makeSelect({ options: STREET_KINDS, value: t.streetKind, onChange: (v) => this.cb.onTerrainOpts({ streetKind: v as StreetKind }) }),
      el("span", "te-muted", "W:"),
      makeSelect({ options: ["1", "2", "3", "4", "5", "6"].map((w) => ({ value: w, label: `${w}t` })), value: String(t.streetWidth), onChange: (v) => this.cb.onTerrainOpts({ streetWidth: Number(v) }) }),
    );
  }
}
