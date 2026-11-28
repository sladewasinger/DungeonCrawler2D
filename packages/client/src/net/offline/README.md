# Offline World Simulation Helpers (`packages/client/src/net/offline/`)

- **`offlineWorldController.ts`**: Stateful coordinator handling `localStorage` snapshot hydration/flushing, placement/dismantle mutations, bed bindings, consumables, admin item grants, Fog steps, and resets.
- **`offlineWorldSim.ts`**: Pure client-side offline preview parity handlers matching `@dc2d/game-server` rules (`isNearOfflinePropKind`, `hydrateOfflineWorld`, `placeOfflineStructure`, `dismantleOfflineStructure`, `applyOfflineConsumableUse`, `stepOfflineSurvival`, `resetOfflineDefaults`).
- **`offlineHubs.ts`**: Offline preview simulation parity for Fog-of-War (`stepOfflineFog`, `encodeFogMask`/`decodeFogMask`), Merchant Buy/Sell, Blacksmith Reforge/Upgrade, Sanctuary Stash quick transfers, Bounties, Floor Guide Quests, and Gold grants.
- **`offlineCity.ts`**: Offline preview simulation parity for Havenhold City NPCs, Pocket Interior entry/exit, City Mysteries & Lore Secrets, and Rusty Flagon bar/gifting.
- **`offlineCityActivities.ts`**: Offline Cottage Housing, Tavern Dice, and Garrison Arena minigame parity helpers extracted from `offlineCity.ts`.
