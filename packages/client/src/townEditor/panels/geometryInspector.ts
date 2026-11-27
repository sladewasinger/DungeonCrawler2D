/** Right-hand Inspector for streets, water, walls, regions, zones, anchors, readables, secrets, and NPC waypoints. */
import {
  TOWN_SURFACES, type LayoutPoint, type StreetKind, type TownLayoutSource, type TownPointOverridesFile, type TownSurface,
} from "@dc2d/content";
import type { SelectionRef } from "../model/editorTypes.js";
import type { ShapeKind } from "../model/geometryOps.js";
import { el, makeButton, makeField, makeInput, makeSelect } from "./domHelpers.js";

export interface GeometryInspectorCallbacks {
  readonly onPatchShape: (kind: ShapeKind, id: string, patch: Record<string, unknown>) => void;
  readonly onDeleteShape: (kind: ShapeKind, id: string) => void;
  readonly onMoveAnchor: (key: string, pt: LayoutPoint) => void;
  readonly onMovePointOverride: (kind: "readable" | "secret" | "npcWaypoint", key: string, pt: LayoutPoint) => void;
}

const DANGER_BTN = "te-btn te-btn-danger";
const PANEL_HEAD = "te-panel-head";
const SHAPE_STREET = "street" as const;
const SURFACE_OPTIONS = TOWN_SURFACES.map((s) => ({ value: s, label: s }));
const STREET_OPTIONS: readonly { readonly value: StreetKind; readonly label: string }[] = [
  { value: "high-street", label: "high-street" }, { value: "lane", label: "lane" },
  { value: "alley", label: "alley" }, { value: "stair", label: "stair" },
  { value: "ramp", label: "ramp" }, { value: "bridge", label: "bridge" }, { value: "pier", label: "pier" },
];

function renderXYRow(x: number, y: number, onCommit: (nx: number, ny: number) => void): HTMLElement {
  const row = el("div", "te-row2");
  row.append(
    makeInput({ type: "number", value: String(x), step: "0.5", onChange: (v) => onCommit(Number(v), y) }),
    makeInput({ type: "number", value: String(y), step: "0.5", onChange: (v) => onCommit(x, Number(v)) }),
  );
  return row;
}

function appendStreetInspector(opts: { readonly host: HTMLElement; readonly layout: TownLayoutSource; readonly id: string; readonly cb: GeometryInspectorCallbacks }): void {
  const s = opts.layout.streets.find((item) => item.id === opts.id);
  if (!s) return;
  opts.host.append(
    el("div", PANEL_HEAD, `Street: ${s.id}`),
    makeField("Kind", makeSelect({ options: STREET_OPTIONS, value: s.kind, onChange: (v) => opts.cb.onPatchShape(SHAPE_STREET, s.id, { kind: v }) })),
    makeField("Surface", makeSelect({ options: SURFACE_OPTIONS, value: s.surface, onChange: (v) => opts.cb.onPatchShape(SHAPE_STREET, s.id, { surface: v as TownSurface }) })),
    makeField("Width", makeInput({ type: "number", value: String(s.width), step: "0.5", onChange: (v) => opts.cb.onPatchShape(SHAPE_STREET, s.id, { width: Number(v) }) })),
    el("div", "te-metric", `Vertices: ${s.points.length}`),
    makeButton({ label: "Delete Street", className: DANGER_BTN, onClick: () => opts.cb.onDeleteShape(SHAPE_STREET, s.id) }),
  );
}

function appendRegionInspector(opts: { readonly host: HTMLElement; readonly layout: TownLayoutSource; readonly id: string; readonly cb: GeometryInspectorCallbacks }): void {
  const r = opts.layout.regions.find((item) => item.id === opts.id);
  if (!r) return;
  opts.host.append(
    el("div", PANEL_HEAD, `Region: ${r.id}`),
    makeField("Surface", makeSelect({ options: [{ value: "", label: "(keep)" }, ...SURFACE_OPTIONS], value: r.surface ?? "", onChange: (v) => opts.cb.onPatchShape("region", r.id, { surface: v || undefined }) })),
    makeField("Elevation", makeInput({ type: "number", value: r.elevation !== undefined ? String(r.elevation) : "", step: "1", onChange: (v) => opts.cb.onPatchShape("region", r.id, { elevation: v === "" ? undefined : Number(v) }) })),
    makeButton({ label: "Delete Region", className: DANGER_BTN, onClick: () => opts.cb.onDeleteShape("region", r.id) }),
  );
}

function waterVertCount(layout: TownLayoutSource, id: string): number {
  const w = layout.water.find((item) => item.id === id);
  return w?.points?.length ?? w?.polygon?.length ?? 0;
}

function vertexCountOfShape(layout: TownLayoutSource, kind: "water" | "wall" | "zone", id: string): number {
  if (kind === "wall") return layout.walls.find((w) => w.id === id)?.points.length ?? 0;
  if (kind === "zone") return layout.zones.find((z) => z.id === id)?.polygon.length ?? 0;
  return waterVertCount(layout, id);
}

function renderStreetOrWallOrWater(opts: {
  readonly host: HTMLElement;
  readonly layout: TownLayoutSource;
  readonly sel: Extract<SelectionRef, { kind: "street" | "water" | "wall" | "region" | "zone" }>;
  readonly cb: GeometryInspectorCallbacks;
}): void {
  const { host, layout, sel, cb } = opts;
  if (sel.kind === SHAPE_STREET) { appendStreetInspector({ host, layout, id: sel.id, cb }); return; }
  if (sel.kind === "region") { appendRegionInspector({ host, layout, id: sel.id, cb }); return; }
  host.append(
    el("div", PANEL_HEAD, `${sel.kind.toUpperCase()}: ${sel.id}`),
    el("div", "te-metric", `Vertices: ${vertexCountOfShape(layout, sel.kind, sel.id)}`),
    makeButton({ label: `Delete ${sel.kind}`, className: DANGER_BTN, onClick: () => cb.onDeleteShape(sel.kind, sel.id) }),
  );
}

function appendCoordEditor(opts: {
  readonly host: HTMLElement;
  readonly title: string;
  readonly subLabel?: string | undefined;
  readonly pt: LayoutPoint;
  readonly onCommit: (nx: number, ny: number) => void;
}): void {
  opts.host.append(el("div", PANEL_HEAD, opts.title));
  if (opts.subLabel) opts.host.append(el("div", "te-metric", opts.subLabel));
  opts.host.append(makeField("Position X / Y", renderXYRow(opts.pt[0], opts.pt[1], opts.onCommit)));
}

function renderZonePinSelection(opts: {
  readonly host: HTMLElement;
  readonly pointOverrides: TownPointOverridesFile;
  readonly sel: SelectionRef;
  readonly cb: GeometryInspectorCallbacks;
}): void {
  const { host, pointOverrides, sel, cb } = opts;
  if (sel.kind === "npcWaypoint") {
    const key = `${sel.npcId}:${sel.route}:${sel.index}`;
    appendCoordEditor({ host, title: "NPC Waypoint", subLabel: key, pt: pointOverrides.npcWaypoints[key] ?? [0, 0], onCommit: (nx, ny) => cb.onMovePointOverride("npcWaypoint", key, [nx, ny]) });
    return;
  }
  if (sel.kind !== "readable" && sel.kind !== "secret") return;
  const map = sel.kind === "readable" ? pointOverrides.readables : pointOverrides.secrets;
  appendCoordEditor({ host, title: `${sel.kind}: ${sel.id}`, pt: map[sel.id] ?? [0, 0], onCommit: (nx, ny) => cb.onMovePointOverride(sel.kind, sel.id, [nx, ny]) });
}

function renderPointSelection(opts: {
  readonly host: HTMLElement;
  readonly layout: TownLayoutSource;
  readonly pointOverrides: TownPointOverridesFile;
  readonly sel: SelectionRef;
  readonly cb: GeometryInspectorCallbacks;
}): void {
  const { host, layout, pointOverrides, sel, cb } = opts;
  if (sel.kind === "anchor") {
    const pt = layout.anchors[sel.key];
    if (pt) appendCoordEditor({ host, title: `Anchor: ${sel.key}`, pt, onCommit: (nx, ny) => cb.onMoveAnchor(sel.key, [nx, ny]) });
    return;
  }
  renderZonePinSelection({ host, pointOverrides, sel, cb });
}

export function renderGeometryInspector(opts: {
  readonly host: HTMLElement;
  readonly layout: TownLayoutSource;
  readonly pointOverrides: TownPointOverridesFile;
  readonly selection: SelectionRef;
  readonly cb: GeometryInspectorCallbacks;
}): void {
  const sel = opts.selection;
  if (sel.kind === SHAPE_STREET || sel.kind === "water" || sel.kind === "wall" || sel.kind === "region" || sel.kind === "zone") {
    renderStreetOrWallOrWater({ host: opts.host, layout: opts.layout, sel, cb: opts.cb });
    return;
  }
  renderPointSelection({ host: opts.host, layout: opts.layout, pointOverrides: opts.pointOverrides, sel, cb: opts.cb });
}
