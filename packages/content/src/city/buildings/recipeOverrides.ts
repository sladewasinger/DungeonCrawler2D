/** Helpers for applying layout building style overrides and active editor recipe overrides. */
import type { LayoutBuilding } from "../layout/layoutTypes.js";
import type {
  BuildingRecipe, RoofMaterialId, RoofStyleId, WallMaterialId,
} from "./buildingRecipeTypes.js";

function resolveSignage(ov: NonNullable<LayoutBuilding["styleOverride"]>, fallback: string | undefined): string | undefined {
  if (ov.signage === undefined) return fallback;
  return ov.signage || undefined;
}

function resolveOverrideMats(ov: NonNullable<LayoutBuilding["styleOverride"]>, recipe: BuildingRecipe) {
  return {
    roofStyle: (ov.roofStyle as RoofStyleId | undefined) ?? recipe.roofStyle,
    roofMaterial: (ov.roofMaterial as RoofMaterialId | undefined) ?? recipe.roofMaterial,
    wallMaterial: (ov.wallMaterial as WallMaterialId | undefined) ?? recipe.wallMaterial,
    upperWallMaterial: (ov.upperWallMaterial as WallMaterialId | undefined) ?? recipe.upperWallMaterial,
  };
}

export function applyBuildingStyleOverride(recipe: BuildingRecipe, b: LayoutBuilding): BuildingRecipe {
  const ov = b.styleOverride;
  if (!ov) return recipe;
  const mats = resolveOverrideMats(ov, recipe);
  const signage = resolveSignage(ov, recipe.signage);
  return {
    ...recipe,
    ...mats,
    palette: [b.roofColor, mats.wallMaterial, mats.roofMaterial],
    ...(signage !== undefined ? { signage } : {}),
  };
}
