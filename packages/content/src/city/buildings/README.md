# Havenhold Building Recipes (`packages/content/src/city/buildings`)

Typed architectural building recipes feeding Blender assembly (`tools/sprite-studio/blender/city/assemble_building.py`) and occlusion layer mapping (`REQ-P14-10`, `REQ-P14-11`, `REQ-P14-12`).

- `buildingRecipeTypes.ts`: Typed kit IDs (`WallMaterialId`, `RoofStyleId`, `RoofMaterialId`, `WindowKitId`, `DoorKitId`) and `BuildingRecipe`.
- `havenholdRecipes.ts`: Deterministic `buildHavenholdRecipes()` builder + `HAVENHOLD_RECIPES` loaded from `havenholdRecipes.json`.
- `havenholdRecipes.json`: Exported `105` building recipes read identically by TypeScript and Python.
- `buildingRecipes.test.ts`: Enforces 100% coverage of `HAVENHOLD_LAYOUT.buildings`, no shared `{roofStyle, roofMaterial, wallMaterial, floors}` tuples within 3 tiles, `>= 25` silhouettes, unique enterable signage, and JSON parity.
