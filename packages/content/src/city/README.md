# Havenhold City Catalogs (`packages/content/src/city`)

Declarative Pass 2 catalogs for the fortified Havenhold Sanctuary City:

- `npcRoster.ts`, `extraTownNpcs.ts`, & `shopRules.ts`: `30` named 3D animated NPCs (`CITY_NPC_ROSTER`) with day/night schedules, `PlayerSprite` appearances, Animalese voice profiles, favorite gifts, and shared shopkeeper duty-zone rules (`isShopDialogueAction`, `isNpcInOwnShop`, `isInteriorShopOwnerInShop`).
- `dialogueTrees.ts` & [`dialogue/README.md`](dialogue/README.md): Per-NPC branching dialogue trees, first-person topics, anti-self-gossip pools, affinity tier lines, and UI service handoffs.
- `interactions/townReadables.ts` — see [`interactions/README.md`](interactions/README.md): `42` Havenhold world readables & daily rotating notice board posts.
- `cityMysteries.ts`: `5` multi-stage Havenhold City Mysteries (`CITY_MYSTERIES`) with Gold, item, and affinity rewards.
- `citySecrets.ts`: `12` hidden `LorePedestal` tomes & curios (`CITY_SECRETS`).
- `tavernCatalog.ts`: *The Rusty Flagon* Saloon menu (`TAVERN_MENU`), `5g` Hearth Rest (`TAVERN_REST_COST`), and Frontier rumors.
- `housingCatalog.ts`: Buyable Player City Cottage deed (`150g`), `10` placeable furnishings (`COTTAGE_FURNITURE_CATALOG`), and NPC affinity discount math.
- [`layout/README.md`](layout/README.md): Hand-authored `128×128` Havenhold layout schema, geometry helpers, rasterizer, and `cityAnchor()` lookup.
- [`buildings/README.md`](buildings/README.md): Kit-of-parts building recipes (`HAVENHOLD_RECIPES`), neighbor uniqueness rules, signage, and emissive schedules (`REQ-P14-10`..`12`).
- [`dressing/README.md`](dressing/README.md): Data-driven curated dressing placements (`curatedDressing.json`), procedural suppression rules, and world point overrides (`pointOverrides.json`).
