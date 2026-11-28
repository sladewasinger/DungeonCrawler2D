/** Right-hand Inspector for curated props, foliage, street lamps, and bunting spans. */
import type { DressingAnimKind, KitPlacement } from "@dc2d/content";
import { el, makeButton, makeCheckbox, makeField, makeInput, makeSelect } from "../domHelpers.js";

const ANIM_MODES: readonly { readonly value: string; readonly label: string }[] = [
  { value: "", label: "none" }, { value: "sway", label: "sway" }, { value: "bob", label: "bob" },
  { value: "drift", label: "drift" }, { value: "smoke", label: "smoke" }, { value: "sparkle", label: "sparkle" },
];

export interface DressingInspectorCallbacks {
  readonly onPatch: (id: string, patch: { readonly x?: number; readonly y?: number; readonly elevation?: number; readonly layer?: KitPlacement["layer"]; readonly anim?: DressingAnimKind | undefined; readonly light?: KitPlacement["light"] | undefined }) => void;
  readonly onDelete: (id: string) => void;
}

function buildPropXYRow(p: KitPlacement, cb: DressingInspectorCallbacks): HTMLElement {
  const row = el("div", "te-row2");
  row.append(
    makeInput({ type: "number", value: String(p.x), step: "0.25", onChange: (v) => cb.onPatch(p.id, { x: Number(v) }) }),
    makeInput({ type: "number", value: String(p.y), step: "0.25", onChange: (v) => cb.onPatch(p.id, { y: Number(v) }) }),
  );
  return row;
}

function appendLightFields(host: HTMLElement, p: KitPlacement, cb: DressingInspectorCallbacks): void {
  if (!p.light) return;
  const light = p.light;
  host.append(
    makeField("Radius Px", makeInput({ type: "number", value: String(light.radiusPx), step: "8", onChange: (v) => cb.onPatch(p.id, { light: { ...light, radiusPx: Number(v) } }) })),
    makeField("Intensity", makeInput({ type: "number", value: String(light.intensity), step: "0.05", onChange: (v) => cb.onPatch(p.id, { light: { ...light, intensity: Number(v) } }) })),
  );
}

export function renderDressingInspector(opts: {
  readonly host: HTMLElement;
  readonly prop: KitPlacement;
  readonly cb: DressingInspectorCallbacks;
}): void {
  const { host, prop: p, cb } = opts;
  host.append(
    el("div", "te-panel-head", p.id),
    el("div", "te-metric", p.kitPath),
    makeField("X / Y", buildPropXYRow(p, cb)),
    makeField("Elevation", makeInput({ type: "number", value: String(p.elevation), step: "1", onChange: (v) => cb.onPatch(p.id, { elevation: Math.max(0, Math.round(Number(v))) }) })),
    makeField("Layer", makeSelect({ options: [{ value: "ysort", label: "ysort" }, { value: "canopy", label: "canopy" }, { value: "ground", label: "ground" }], value: p.layer, onChange: (v) => cb.onPatch(p.id, { layer: v as KitPlacement["layer"] }) })),
    makeField("Anim", makeSelect({ options: ANIM_MODES, value: p.anim ?? "", onChange: (v) => cb.onPatch(p.id, { anim: v ? (v as DressingAnimKind) : undefined }) })),
    makeCheckbox({
      label: "Night Lamp Light", checked: Boolean(p.light),
      onChange: (on) => cb.onPatch(p.id, { light: on ? { color: 0xffc670, radiusPx: 148, intensity: 0.96, nightOnly: true } : undefined }),
    }),
  );
  appendLightFields(host, p, cb);
  host.append(makeButton({ label: "Delete Prop (Del)", className: "te-btn te-btn-danger", onClick: () => cb.onDelete(p.id) }));
}
