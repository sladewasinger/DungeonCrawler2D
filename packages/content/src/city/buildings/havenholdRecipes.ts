/** Deterministic Havenhold building recipe generator & accessor [REQ-P14-10][REQ-P14-11][REQ-P14-12]. */
import type { CardinalFacing, TownDistrictId, TownLayoutSource } from "../layout/layoutTypes.js";
import { HAVENHOLD_LAYOUT } from "../layout/havenholdLayout.js";
import type {
  BuildingRecipe, DoorKitId, LightScheduleId, RecipeAttachmentSpec, RecipeWindowSpec,
  RoofMaterialId, RoofStyleId, WallMaterialId, WindowKitId,
} from "./buildingRecipeTypes.js";
import { applyBuildingStyleOverride } from "./recipeOverrides.js";
import generatedRecipes from "./havenholdRecipes.json" with { type: "json" };

export { type BuildingRecipe };

const W_PLASTER = "wall-plaster-timber" as const;
const W_RED_BRICK = "wall-red-brick" as const;
const W_LIMESTONE = "wall-dressed-limestone" as const;
const W_SOOT_BRICK = "wall-soot-brick" as const;
const W_COPPER = "wall-copper-clad" as const;

const R_TERRACOTTA = "terracotta" as const;
const R_BLUE_SLATE = "blue-slate" as const;
const R_VERDIGRIS = "copper-verdigris" as const;
const R_WOOD_SHINGLE = "wood-shingle" as const;
const R_PATCHED_TIN = "patched-tin" as const;

const WIN_SHUTTERED = "window-shuttered" as const;
const WIN_BAY = "window-bay" as const;
const WIN_DORMER = "window-dormer" as const;
const WIN_ARCHED = "window-arched" as const;
const WIN_LEADED = "window-leaded" as const;
const WIN_BARRED = "window-barred" as const;
const WIN_ATTIC = "window-attic" as const;

const ATT_LANTERN = "attach-wall-lantern" as const;
const ATT_FLOWER = "attach-flower-box" as const;
const ATT_BANNER = "attach-banner" as const;

const RS_GABLE = "gable" as const;
const RS_MANSARD = "mansard" as const;
const RS_HIP = "hip" as const;
const RS_TURRET = "cone-turret" as const;
const RS_PARAPET = "flat-parapet" as const;
const RS_LEAN_TO = "lean-to" as const;
const RS_SAWTOOTH = "sawtooth-skylight" as const;

const WALL_MATS: Readonly<Record<TownDistrictId, readonly WallMaterialId[]>> = {
  "lantern-market": [W_PLASTER, W_RED_BRICK, W_LIMESTONE],
  "anvil-row": [W_SOOT_BRICK, W_RED_BRICK, W_COPPER, W_PLASTER],
  canalside: [W_PLASTER, W_LIMESTONE, W_RED_BRICK],
  "civic-heights": [W_LIMESTONE, W_PLASTER, W_COPPER],
  "hearthstone-row": [W_PLASTER, W_RED_BRICK, W_LIMESTONE],
  "the-sump": ["wall-weathered-boards", W_SOOT_BRICK, W_COPPER],
  "gate-quarters": [W_LIMESTONE, W_SOOT_BRICK, W_PLASTER],
};

const ROOF_STYLES: Readonly<Record<TownDistrictId, readonly RoofStyleId[]>> = {
  "lantern-market": [RS_GABLE, RS_MANSARD, RS_HIP, RS_TURRET, RS_PARAPET],
  "anvil-row": [RS_SAWTOOTH, RS_GABLE, RS_LEAN_TO, RS_HIP, RS_PARAPET],
  canalside: [RS_HIP, RS_MANSARD, RS_GABLE, RS_TURRET, RS_LEAN_TO],
  "civic-heights": [RS_MANSARD, RS_TURRET, RS_HIP, RS_PARAPET, RS_GABLE],
  "hearthstone-row": [RS_GABLE, RS_HIP, RS_MANSARD, RS_LEAN_TO, RS_PARAPET],
  "the-sump": [RS_LEAN_TO, RS_PARAPET, RS_SAWTOOTH, RS_GABLE],
  "gate-quarters": [RS_HIP, RS_PARAPET, RS_GABLE, RS_TURRET],
};

const ROOF_MATS: Readonly<Record<TownDistrictId, readonly RoofMaterialId[]>> = {
  "lantern-market": [R_TERRACOTTA, R_BLUE_SLATE, R_VERDIGRIS, R_WOOD_SHINGLE],
  "anvil-row": [R_BLUE_SLATE, R_PATCHED_TIN, R_TERRACOTTA, R_WOOD_SHINGLE],
  canalside: [R_BLUE_SLATE, R_VERDIGRIS, R_TERRACOTTA, R_WOOD_SHINGLE],
  "civic-heights": [R_VERDIGRIS, R_BLUE_SLATE, R_TERRACOTTA],
  "hearthstone-row": [R_TERRACOTTA, R_WOOD_SHINGLE, R_BLUE_SLATE, R_VERDIGRIS],
  "the-sump": [R_PATCHED_TIN, R_WOOD_SHINGLE, R_BLUE_SLATE],
  "gate-quarters": [R_BLUE_SLATE, R_TERRACOTTA, R_WOOD_SHINGLE, R_PATCHED_TIN],
};

const WINDOWS_BY_DISTRICT: Readonly<Record<TownDistrictId, readonly WindowKitId[]>> = {
  "lantern-market": ["window-shop-display", WIN_SHUTTERED, WIN_LEADED, WIN_BAY, WIN_DORMER],
  "anvil-row": [WIN_BARRED, "window-porthole", "window-skylight", WIN_SHUTTERED, WIN_ATTIC],
  canalside: [WIN_LEADED, WIN_ARCHED, "window-oriel", WIN_SHUTTERED, WIN_DORMER],
  "civic-heights": ["window-tall-civic", "window-stained-round", WIN_ARCHED, "window-oriel", WIN_BAY],
  "hearthstone-row": [WIN_SHUTTERED, WIN_BAY, WIN_DORMER, WIN_LEADED, WIN_ATTIC],
  "the-sump": [WIN_BARRED, "window-boarded", "window-porthole", WIN_ATTIC],
  "gate-quarters": [WIN_ARCHED, WIN_BARRED, WIN_SHUTTERED, "window-tall-civic"],
};

const FACADE_ATTACH: Readonly<Record<TownDistrictId, readonly string[]>> = {
  "lantern-market": [ATT_LANTERN, ATT_FLOWER, ATT_BANNER, "attach-bunting"],
  "anvil-row": ["attach-wall-pipe", "attach-vent-hood", ATT_LANTERN, "attach-gear-crest"],
  canalside: [ATT_LANTERN, ATT_FLOWER, "attach-ivy-medium", "attach-drainpipe"],
  "civic-heights": [ATT_BANNER, "attach-carved-crest", "attach-ivy-tall", "attach-wall-clock"],
  "hearthstone-row": [ATT_FLOWER, "attach-ivy-small", "attach-birdhouse", "attach-mailbox"],
  "the-sump": ["attach-wall-pipe", "attach-laundry-anchor", "attach-poster", "attach-scaffolding"],
  "gate-quarters": [ATT_BANNER, ATT_LANTERN, "attach-carved-crest", "attach-drainpipe"],
};

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function bboxOf(poly: readonly (readonly [number, number])[]) {
  const xs = poly.map((p) => p[0]); const ys = poly.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

function areNeighbors(a: readonly (readonly [number, number])[], b: readonly (readonly [number, number])[]): boolean {
  const ba = bboxOf(a); const bb = bboxOf(b);
  const gapX = Math.max(0, bb.minX - ba.maxX, ba.minX - bb.maxX);
  const gapY = Math.max(0, bb.minY - ba.maxY, ba.minY - bb.maxY);
  return Math.hypot(gapX, gapY) <= 3;
}

const USE_DOOR_MAP: Readonly<Record<string, DoorKitId>> = {
  shop: "door-shop-glass",
  utility: "door-stable-split",
};

function pickLockedDoor(b: (typeof HAVENHOLD_LAYOUT.buildings)[number]): DoorKitId | null {
  const lock = b.doors[0]?.lock;
  if (lock === "condemned") return "door-boarded";
  if (lock === "members-only") return b.use === "civic" ? "door-double-civic" : "door-iron-vault";
  return null;
}

function pickDoorKit(b: (typeof HAVENHOLD_LAYOUT.buildings)[number]): DoorKitId {
  const locked = pickLockedDoor(b);
  if (locked) return locked;
  if (b.id === "rusty-flagon") return "door-tavern-double";
  if (b.district === "the-sump" && !b.enterable) return "door-sump-metal";
  return USE_DOOR_MAP[b.use] ?? (b.enterable ? "door-arched" : "door-plain-oak");
}

function scheduleFor(b: (typeof HAVENHOLD_LAYOUT.buildings)[number]): LightScheduleId {
  if (b.id === "rusty-flagon") return "tavern-dusk";
  if (b.district === "the-sump") return "sump-allnight";
  if (b.use === "civic") return "civic-late";
  if (b.use === "shop" || b.use === "service") return "shop-evening";
  return "residence-evening";
}

function buildWindows(b: (typeof HAVENHOLD_LAYOUT.buildings)[number], h: number): readonly RecipeWindowSpec[] {
  const box = bboxOf(b.polygon);
  const wTiles = Math.max(2, box.maxX - box.minX);
  const dTiles = Math.max(2, box.maxY - box.minY);
  const pool = WINDOWS_BY_DISTRICT[b.district];
  const out: RecipeWindowSpec[] = [];
  const faces: readonly CardinalFacing[] = ["south", "east", "west"];
  for (let floor = 1; floor <= b.floors; floor++) {
    const face = faces[(floor + h) % faces.length] ?? "south";
    const span = face === "south" ? wTiles : dTiles;
    const count = Math.max(1, Math.min(3, Math.floor(span / 2)));
    for (let k = 0; k < count; k++) {
      out.push({
        kitId: pool[(h + floor + k) % pool.length] ?? WIN_SHUTTERED,
        face: floor === 1 ? "south" : face,
        floor,
        offsetTiles: k - (count - 1) * 0.5,
      });
    }
  }
  return out;
}

function buildAttachments(b: (typeof HAVENHOLD_LAYOUT.buildings)[number], h: number): readonly RecipeAttachmentSpec[] {
  const pool = FACADE_ATTACH[b.district];
  const out: RecipeAttachmentSpec[] = [
    { kitId: pool[h % pool.length] ?? ATT_LANTERN, face: "south", floor: 1, offsetTiles: -1 },
    { kitId: pool[(h + 1) % pool.length] ?? ATT_FLOWER, face: "south", floor: 1, offsetTiles: 1 },
  ];
  if (b.enterable) {
    out.push({ kitId: `attach-sign-${(h % 5) + 1}`, face: "south", floor: 1, offsetTiles: 0 });
  }
  return out;
}

function candidateTuple(b: (typeof HAVENHOLD_LAYOUT.buildings)[number], h: number, step: number) {
  const styles = ROOF_STYLES[b.district];
  const rMats = ROOF_MATS[b.district];
  const wMats = WALL_MATS[b.district];
  const k = h + step;
  return {
    floors: (((b.floors - 1 + Math.floor(step / 9)) % 3) + 1) as 1 | 2 | 3,
    roofStyle: styles[k % styles.length] ?? RS_GABLE,
    roofMaterial: rMats[(k + Math.floor(step / 2)) % rMats.length] ?? R_TERRACOTTA,
    wallMaterial: wMats[(k + Math.floor(step / 3)) % wMats.length] ?? W_PLASTER,
  };
}

function pickUniqueTuple(opts: {
  readonly b: (typeof HAVENHOLD_LAYOUT.buildings)[number];
  readonly h: number;
  readonly neighborTuples: ReadonlySet<string>;
}) {
  for (let step = 0; step < 36; step++) {
    const t = candidateTuple(opts.b, opts.h, step);
    const sig = `${t.roofStyle}|${t.roofMaterial}|${t.wallMaterial}|${t.floors}`;
    if (!opts.neighborTuples.has(sig)) return t;
  }
  return candidateTuple(opts.b, 0, 0);
}

function collectNeighborTuples(
  buildings: typeof HAVENHOLD_LAYOUT.buildings, index: number, assigned: ReadonlyMap<string, string>,
): ReadonlySet<string> {
  const cur = buildings[index]!;
  const out = new Set<string>();
  for (let j = 0; j < index; j++) {
    const other = buildings[j]!;
    if (!areNeighbors(cur.polygon, other.polygon)) continue;
    const sig = assigned.get(other.id);
    if (sig) out.add(sig);
  }
  return out;
}

function chimneyForDistrict(district: TownDistrictId): string {
  if (district === "the-sump") return "chimney-tin-pipe";
  if (district === "anvil-row") return "chimney-forge-stack";
  return "chimney-brick";
}

function upperWallFor(wall: WallMaterialId, floors: number): WallMaterialId {
  return floors >= 2 && wall === W_LIMESTONE ? W_PLASTER : wall;
}

function assembleSingleRecipe(
  b: (typeof HAVENHOLD_LAYOUT.buildings)[number], h: number, chosen: ReturnType<typeof candidateTuple>,
): BuildingRecipe {
  const doorKit = pickDoorKit(b);
  const windows = buildWindows(b, h);
  const sched = scheduleFor(b);
  const interior = b.doors[0]?.interiorId;
  const hasChimney = chosen.floors >= 2 || b.enterable;
  const occLayers = chosen.floors >= 2 ? (["base", "upper", "roof", "overhang"] as const) : (["base", "roof", "overhang"] as const);
  return {
    id: b.id, name: b.name, district: b.district, footprint: b.polygon,
    floors: chosen.floors, wallMaterial: chosen.wallMaterial, upperWallMaterial: upperWallFor(chosen.wallMaterial, chosen.floors),
    roofStyle: chosen.roofStyle, roofMaterial: chosen.roofMaterial,
    palette: [b.roofColor, chosen.wallMaterial, chosen.roofMaterial],
    doors: b.doors.map((d) => ({ kitId: doorKit, x: d.x, y: d.y, facing: d.facing, lock: d.lock, ...(d.interiorId ? { interiorId: d.interiorId } : {}) })),
    windows, attachments: buildAttachments(b, h), chimneys: hasChimney ? [chimneyForDistrict(b.district)] : [],
    ...(b.enterable ? { signage: `${b.name} Signboard` } : {}),
    emissiveWindows: windows.map((_, idx) => ({ windowIndex: idx, scheduleId: sched })),
    occlusionLayers: occLayers,
    ...(interior ? { interior } : {}),
  };
}

export function buildHavenholdRecipes(layout: TownLayoutSource = HAVENHOLD_LAYOUT): readonly BuildingRecipe[] {
  const buildings = layout.buildings;
  const assigned = new Map<string, string>();
  return buildings.map((b, i) => {
    const h = strHash(b.id);
    const chosen = pickUniqueTuple({ b, h, neighborTuples: collectNeighborTuples(buildings, i, assigned) });
    const recipe = applyBuildingStyleOverride(assembleSingleRecipe(b, h, chosen), b);
    assigned.set(b.id, `${recipe.roofStyle}|${recipe.roofMaterial}|${recipe.wallMaterial}|${recipe.floors}`);
    return recipe;
  });
}

export const HAVENHOLD_RECIPES: readonly BuildingRecipe[] = generatedRecipes as unknown as readonly BuildingRecipe[];

const RECIPE_MAP = new Map<string, BuildingRecipe>(HAVENHOLD_RECIPES.map((r) => [r.id, r]));
let activeRecipeMap: ReadonlyMap<string, BuildingRecipe> | null = null;

export function setActiveBuildingRecipesOverride(recipes: readonly BuildingRecipe[] | null): void {
  activeRecipeMap = recipes ? new Map(recipes.map((r) => [r.id, r])) : null;
}

export function getBuildingRecipe(buildingId: string): BuildingRecipe | undefined {
  return (activeRecipeMap ?? RECIPE_MAP).get(buildingId);
}
