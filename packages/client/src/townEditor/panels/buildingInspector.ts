/** Right-hand Building Inspector with catalog asset swap, flipX, doors, overhang/gap readouts, and .blend rebakes. */
import type {
  BuildingAssetCatalog, BuildingRecipe, BuildingStyleOverride, BuildingUse, CardinalFacing, DoorLockReason,
  LayoutBuilding, LayoutDoor, PlacedTownBuilding, RoofMaterialId, RoofStyleId, TownDistrictId, TownRaster, WallMaterialId,
} from "@dc2d/content";
import { buildingBBox, computeNorthClearGrassGap, computeNorthRoofOverhang } from "../model/buildingOps.js";
import type { ManifestDimLookup } from "../model/editorTypes.js";
import { el, makeButton, makeCheckbox, makeField, makeInput, makeSelect } from "./domHelpers.js";

const DISTRICTS: readonly TownDistrictId[] = [
  "lantern-market", "anvil-row", "canalside", "civic-heights", "hearthstone-row", "the-sump", "gate-quarters",
];
const USES: readonly BuildingUse[] = ["service", "shop", "home", "residence", "civic", "utility", "gatehouse"];
const LOCKS: readonly DoorLockReason[] = [
  "open", "closed-hours", "private-residence", "key-locked", "quest-locked", "condemned", "members-only", "renovation",
];
const ROOF_STYLES: readonly RoofStyleId[] = ["gable", "hip", "mansard", "cone-turret", "sawtooth-skylight", "flat-parapet", "lean-to"];
const ROOF_MATS: readonly RoofMaterialId[] = ["terracotta", "blue-slate", "copper-verdigris", "wood-shingle", "patched-tin"];
const PLASTER_TIMBER = "wall-plaster-timber";
const WALL_MATS: readonly WallMaterialId[] = [
  PLASTER_TIMBER, "wall-red-brick", "wall-dressed-limestone", "wall-soot-brick", "wall-weathered-boards", "wall-copper-clad",
];

export interface BuildingInspectorCallbacks {
  readonly onPatch: (id: string, patch: Partial<LayoutBuilding>) => void;
  readonly onPatchStyle: (id: string, style: BuildingStyleOverride) => void;
  readonly onChangeAsset: (id: string, assetId: string) => void;
  readonly onToggleFlipX: (id: string, flipX: boolean) => void;
  readonly onRebake: (assetId: string, opts: { readonly forceProcedural: boolean; readonly saveBlend: boolean }) => void;
  readonly onDelete: (id: string) => void;
}

function makeDoorXYRow(door: LayoutDoor, updateDoor: (patch: Partial<LayoutDoor>) => void): HTMLElement {
  const row = el("div", "te-row2");
  row.append(
    makeInput({ type: "number", value: String(door.x), step: "1", onChange: (v) => updateDoor({ x: Math.round(Number(v)) }) }),
    makeInput({ type: "number", value: String(door.y), step: "1", onChange: (v) => updateDoor({ y: Math.round(Number(v)) }) }),
  );
  return row;
}

function appendDoorRow(opts: {
  readonly host: HTMLElement;
  readonly b: LayoutBuilding;
  readonly door: LayoutDoor;
  readonly idx: number;
  readonly onPatch: (id: string, patch: Partial<LayoutBuilding>) => void;
}): void {
  const { host, b, door, idx, onPatch } = opts;
  const updateDoor = (patch: Partial<LayoutDoor>): void => {
    onPatch(b.id, { doors: b.doors.map((d, i) => (i === idx ? { ...d, ...patch } : d)) });
  };
  const card = el("div", "te-subcard");
  card.append(
    makeField("Door X / Y", makeDoorXYRow(door, updateDoor)),
    makeField("Facing", makeSelect({ options: ["south", "north", "east", "west"].map((f) => ({ value: f, label: f })), value: door.facing, onChange: (v) => updateDoor({ facing: v as CardinalFacing }) })),
    makeField("Lock", makeSelect({ options: LOCKS.map((l) => ({ value: l, label: l })), value: door.lock, onChange: (v) => updateDoor({ lock: v as DoorLockReason }) })),
    makeField("Interior ID", makeInput({ type: "text", value: door.interiorId ?? "", placeholder: "(none)", onChange: (v) => updateDoor({ interiorId: v.trim() || undefined }) })),
  );
  if (b.doors.length > 1) {
    card.append(makeButton({ label: "Remove Door", className: "te-btn te-btn-danger", onClick: () => onPatch(b.id, { doors: b.doors.filter((_, i) => i !== idx) }) }));
  }
  host.append(card);
}

function appendAssetAndMetaFields(opts: {
  readonly host: HTMLElement;
  readonly b: LayoutBuilding;
  readonly placed: PlacedTownBuilding | undefined;
  readonly catalog: BuildingAssetCatalog;
  readonly cb: BuildingInspectorCallbacks;
}): void {
  const { host, b, placed, catalog, cb } = opts;
  const activeAssetId = placed?.assetId ?? b.id;
  const assetOptions = Object.values(catalog.assets)
    .sort((a, c) => a.label.localeCompare(c.label))
    .map((a) => ({ value: a.assetId, label: a.label }));
  host.append(
    makeField("Asset (.blend)", makeSelect({ options: assetOptions, value: activeAssetId, onChange: (v) => cb.onChangeAsset(b.id, v) })),
    makeCheckbox({ label: "Flip X (Mirror)", checked: Boolean(placed?.flipX), onChange: (v) => cb.onToggleFlipX(b.id, v) }),
    makeField("Name", makeInput({ type: "text", value: b.name, onChange: (v) => cb.onPatch(b.id, { name: v }) })),
    makeField("District", makeSelect({ options: DISTRICTS.map((d) => ({ value: d, label: d })), value: b.district, onChange: (v) => cb.onPatch(b.id, { district: v as TownDistrictId }) })),
    makeField("Use", makeSelect({ options: USES.map((u) => ({ value: u, label: u })), value: b.use, onChange: (v) => cb.onPatch(b.id, { use: v as BuildingUse }) })),
    makeField("Floors", makeSelect({ options: ["1", "2", "3"].map((f) => ({ value: f, label: `${f}F` })), value: String(b.floors), onChange: (v) => cb.onPatch(b.id, { floors: Number(v) as 1 | 2 | 3 }) })),
    makeCheckbox({ label: "Enterable", checked: b.enterable, onChange: (v) => cb.onPatch(b.id, { enterable: v }) }),
    makeField("Roof Color", makeInput({ type: "color", value: b.roofColor, onChange: (v) => cb.onPatch(b.id, { roofColor: v }) })),
    makeField("Resident NPC", makeInput({ type: "text", value: b.residentNpc ?? "", placeholder: "(optional)", onChange: (v) => cb.onPatch(b.id, { residentNpc: v.trim() || undefined }) })),
  );
}

function resolveRecipeDefaults(recipe: BuildingRecipe | undefined) {
  if (!recipe) return { roofStyle: "gable" as const, roofMaterial: "terracotta" as const, wallMaterial: PLASTER_TIMBER as WallMaterialId, upperWallMaterial: PLASTER_TIMBER as WallMaterialId, signage: "" };
  return { roofStyle: recipe.roofStyle, roofMaterial: recipe.roofMaterial, wallMaterial: recipe.wallMaterial, upperWallMaterial: recipe.upperWallMaterial, signage: recipe.signage ?? "" };
}

function appendStyleFields(opts: {
  readonly host: HTMLElement;
  readonly b: LayoutBuilding;
  readonly recipe: BuildingRecipe | undefined;
  readonly cb: BuildingInspectorCallbacks;
}): void {
  const { host, b, recipe, cb } = opts;
  const defs = resolveRecipeDefaults(recipe);
  host.append(
    el("div", "te-section-title", "Recipe Style"),
    makeField("Roof Style", makeSelect({ options: ROOF_STYLES.map((s) => ({ value: s, label: s })), value: defs.roofStyle, onChange: (v) => cb.onPatchStyle(b.id, { roofStyle: v }) })),
    makeField("Roof Material", makeSelect({ options: ROOF_MATS.map((m) => ({ value: m, label: m })), value: defs.roofMaterial, onChange: (v) => cb.onPatchStyle(b.id, { roofMaterial: v }) })),
    makeField("Wall Material", makeSelect({ options: WALL_MATS.map((m) => ({ value: m, label: m })), value: defs.wallMaterial, onChange: (v) => cb.onPatchStyle(b.id, { wallMaterial: v }) })),
    makeField("Upper Wall", makeSelect({ options: WALL_MATS.map((m) => ({ value: m, label: m })), value: defs.upperWallMaterial, onChange: (v) => cb.onPatchStyle(b.id, { upperWallMaterial: v }) })),
    makeField("Signage", makeInput({ type: "text", value: defs.signage, placeholder: "(none)", onChange: (v) => cb.onPatchStyle(b.id, { signage: v }) })),
  );
}

function appendBuildingMetrics(opts: {
  readonly host: HTMLElement;
  readonly b: LayoutBuilding;
  readonly placed: PlacedTownBuilding | undefined;
  readonly assetId: string;
  readonly catalog: BuildingAssetCatalog;
  readonly raster: TownRaster;
  readonly dirty: boolean;
  readonly lookup: ManifestDimLookup;
}): void {
  const { host, b, placed, assetId, catalog, raster, dirty, lookup } = opts;
  const box = buildingBBox(b.polygon);
  const overhang = computeNorthRoofOverhang(b, lookup, assetId);
  const clearGap = computeNorthClearGrassGap(b, raster);
  const badge = el("span", "te-pill", dirty ? "Dirty — Needs Rebake" : "Sprite Synced");
  badge.dataset.warn = String(dirty);
  const originLine = placed
    ? `Origin: (${placed.x}, ${placed.y})${placed.flipX ? " [flipX]" : ""}`
    : `Bounds: [${box.minX}, ${box.minY}]..[${box.maxX}, ${box.maxY}]`;
  const metrics = el("div", "te-subcard");
  metrics.append(
    el("div", "te-metric", originLine),
    el("div", "te-metric", `Footprint: ${box.width} × ${box.height} tiles (${b.polygon.length}v)`),
    el("div", "te-metric", `North Overhang: ${overhang.overhangTiles}t${overhang.estimated ? " (est)" : ""}`),
    el("div", "te-metric", `North Clear-Grass Gap: ${clearGap} tiles`),
    el("div", "te-metric", `Blend: ${catalog.assets[assetId]?.blendFile ?? `tools/sprite-studio/buildings/${assetId}.blend`}`),
  );
  host.append(el("div", "te-panel-head", b.id), badge, metrics);
}

export function renderBuildingInspector(opts: {
  readonly host: HTMLElement;
  readonly building: LayoutBuilding;
  readonly placed: PlacedTownBuilding | undefined;
  readonly catalog: BuildingAssetCatalog;
  readonly recipe: BuildingRecipe | undefined;
  readonly raster: TownRaster;
  readonly dirty: boolean;
  readonly lookup: ManifestDimLookup;
  readonly cb: BuildingInspectorCallbacks;
}): void {
  const { host, building: b, placed, catalog, recipe, raster, dirty, lookup, cb } = opts;
  const assetId = placed?.assetId ?? b.id;
  const box = buildingBBox(b.polygon);
  appendBuildingMetrics({ host, b, placed, assetId, catalog, raster, dirty, lookup });
  appendAssetAndMetaFields({ host, b, placed, catalog, cb });
  host.append(el("div", "te-section-title", `Doors (${b.doors.length})`));
  b.doors.forEach((door, idx) => appendDoorRow({ host, b, door, idx, onPatch: cb.onPatch }));
  host.append(makeButton({
    label: "+ Add South Door",
    onClick: () => cb.onPatch(b.id, { doors: [...b.doors, { x: Math.floor((box.minX + box.maxX) * 0.5), y: box.maxY, facing: "south", lock: "open" }] }),
  }));
  appendStyleFields({ host, b, recipe, cb });
  const actions = el("div", "te-col");
  actions.append(
    makeButton({ label: "Rebake From .blend", className: "te-btn te-btn-save", onClick: () => cb.onRebake(assetId, { forceProcedural: false, saveBlend: false }) }),
    makeButton({ label: "Rebuild Procedural + .blend", className: "te-btn te-btn-warn", onClick: () => cb.onRebake(assetId, { forceProcedural: true, saveBlend: true }) }),
    makeButton({ label: "Delete Building", className: "te-btn te-btn-danger", onClick: () => cb.onDelete(b.id) }),
  );
  host.append(actions);
}
