/** Public exports for @dc2d/content. */
export { BIOME_CATALOG, getBiomeEntry } from "./biomes/biomeCatalog.js";
export type { AmbientParticleTheme, BiomeCatalogEntry, ContentBiomeId, ContentDangerTier } from "./biomes/biomeCatalog.js";
export { PROP_SPECS, getPropSpec } from "./props/propSpecs.js";
export { ITEM_CATALOG, STARTER_ARMOR, STARTER_LOADOUT, getItemDef, isBowItem, isHotbarAutoEligible, isMeleeItem, isShieldItem, maxStackForItem, resolveBlockMode } from "./items/catalog.js";
export { ALL_LOOT_TABLE_ITEM_IDS, classifyPoiLootCategory, rollChestLoot, rollEnemyDrop } from "./items/lootTables.js";
export type { LootPoiCategory, RolledLootEntry } from "./items/lootTables.js";
export type {
  ArmorSlot, BlockMode, CosmeticLayerSlot, GoreStyle, ItemBuffEffectSpec, ItemCategory, ItemDef,
  ItemVisualLayerSpec, ItemWeaponArchetype, PlaceableStructureKind, StarterArmorLoadout, StarterLoadoutEntry,
} from "./items/catalog.js";
export { RARITY_META, RARITY_ORDER, bumpRarity, getRarityMeta } from "./items/rarities.js";
export type { ItemRarity, RarityMeta } from "./items/rarities.js";
export { PREFIX_CATALOG, eligiblePrefixesForItem, getPrefixDef, prefixGroupsForItem } from "./items/prefixes.js";
export type { ItemPerkKind, ItemPrefixDef, PrefixTargetGroup } from "./items/prefixes.js";
export { resolveItemInstance } from "./items/statResolver.js";
export type { ResolvedItemStats } from "./items/statResolver.js";
export {
  computeItemValue,
  computeReforgeCost,
  computeSellPrice,
  computeUpgradeCost,
  isItemReforgeableOrUpgradeable,
  rollGoldDrop,
} from "./items/pricing.js";
export type { MaterialCostSpec } from "./items/pricing.js";
export { MERCHANT_STOCK, findMerchantOffer, resolveMerchantCatalog } from "./hubs/merchantCatalog.js";
export type { MerchantOfferDef } from "./hubs/merchantCatalog.js";
export { FLOOR_GUIDE_QUESTS, getGuideQuestDef } from "./hubs/quests.js";
export type { GuideQuestDef, HubObjectiveKind } from "./hubs/quests.js";
export { BOUNTY_TEMPLATES, generateFloorBounties, getBountyTemplateDef } from "./hubs/bounties.js";
export type { BountyTemplateDef } from "./hubs/bounties.js";
export { RECIPE_CATALOG, getRecipeDef } from "./recipes/recipes.js";
export type { RecipeDef, RecipeIngredientDef } from "./recipes/recipes.js";
export {
  ARMOR_VISUAL_STYLES,
  EYE_PALETTES,
  HAIR_PALETTES,
  SKIN_PALETTES,
  UNDERWEAR_PALETTE,
  getArmorVisualStyle,
} from "./character/palettes.js";
export type { ArmorVisualStyle, HairPalette, ToneTriad } from "./character/palettes.js";
export { FOREST_LIGHT_STYLE, QUALITY_PRESETS } from "./world/palettes.js";
export type { QualityPresetId, QualityPresetSpec } from "./world/palettes.js";
export { ACTIVE_OUTLINE_STYLE, TARGET_OUTLINE_WORLD_PX, outlineTexelsForScale } from "./world/outlineConfig.js";
export type { OutlineStyleSpec } from "./world/outlineConfig.js";
export * from "./city/npcRoster.js";
export * from "./city/shopRules.js";
export * from "./city/dialogueTrees.js";
export * from "./city/cityMysteries.js";
export * from "./city/citySecrets.js";
export * from "./city/tavernCatalog.js";
export * from "./city/housingCatalog.js";
export * from "./city/interactions/townReadables.js";
export * from "./city/layout/layoutTypes.js";
export * from "./city/buildings/buildingRecipeTypes.js";
export * from "./city/dressing/dressingTypes.js";
export {
  ALL_CURATED_DRESSING, CURATED_DRESSING_DATA, CURATED_GOLDEN_DRESSING, OUTER_DISTRICTS_DRESSING,
  TOWN_POINT_OVERRIDES, applyNpcWaypointOverrides, applyZonePointOverrides,
  getActiveCuratedDressing, getActivePointOverrides, setActiveCuratedDressingOverride, setActivePointOverrides,
} from "./city/dressing/curatedDressing.js";
export {
  HAVENHOLD_RECIPES, buildHavenholdRecipes, getBuildingRecipe, setActiveBuildingRecipesOverride,
} from "./city/buildings/havenholdRecipes.js";
export {
  HAVENHOLD_LAYOUT, CITY_VIEWPOINT_IDS, cityAnchor, getActiveTownLayout, getHavenholdRaster, setActiveTownLayoutOverride,
} from "./city/layout/havenholdLayout.js";
export * from "./maps/buildingCatalogTypes.js";
export * from "./maps/buildingCatalog.js";
export * from "./maps/townMapTypes.js";
export * from "./maps/townMapCodec.js";
export * from "./maps/townMapCompat.js";
export * from "./maps/townMap.js";
export * from "./maps/townAudioTypes.js";
export * from "./maps/townAudio.js";
export { rasterIndexOf, rasterizeTownLayout, surfaceIndex } from "./city/layout/layoutRaster.js";
export { distToPolyline, pointInPolygon, segmentLength, turnAngleDeg } from "./city/layout/layoutGeometry.js";
export * from "./progression/perks.js";
export * from "./progression/masteries.js";
export * from "./progression/bossSpecs.js";
