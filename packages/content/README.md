# `@dc2d/content`

Tier-2 pure declarative game catalogs and visual palettes (depends only on `@dc2d/contracts`):

## Architecture & Directories
| Directory | Covers |
| --- | --- |
| [`src/items/`](./src/items/README.md) | `76` item definitions, `5` rarity tiers, `18` prefixes, stat resolver, pricing/upgrades, and loot tables |
| [`src/hubs/`](./src/hubs/README.md) | Merchant stock (`MERCHANT_STOCK`), Floor Guide side-quests (`FLOOR_GUIDE_QUESTS`), and rotating 3-Bounty templates |
| [`src/city/`](./src/city/README.md) | Havenhold NPC roster (`22`), dialogue trees, `5` mysteries, `12` secrets, Saloon menu, and Cottage furnishings |
| [`src/maps/`](./src/maps/README.md) | Authored `newbury.dcmap.json` `128×128` town map, `buildingCatalog.json` Blender asset registry, grid codec, and compat layout projection |
| [`src/progression/`](./src/progression/README.md) | `20` DCC Perk Drafts, 4 passive Masteries (`Lv 1..5`), and Ironbound Warden Floor Boss specs |
| [`src/props/`](./src/props/README.md) | Compile-time-exhaustive `PROP_SPECS` capability registry (`satisfies Record<PropKind, PropSpec>`) |
| `src/biomes/` | Overworld biome metadata (`BIOME_CATALOG`: names, danger tiers, wildlife rosters, particle themes) |
| `src/recipes/` | Hand, campfire, and smelting/crafting recipes (`RECIPE_CATALOG`) |
| `src/character/` | Armor recolor palettes, skin/eye/hair tone triads (`HAIR_PALETTES`, `ARMOR_VISUAL_STYLES`) |
| `src/world/` | Atmospheric light palettes (`FOREST_LIGHT_STYLE`), quality presets (`QUALITY_PRESETS`), and outline presets |
