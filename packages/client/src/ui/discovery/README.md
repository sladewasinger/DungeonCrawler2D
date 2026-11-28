# Client Biome & POI Discovery UI (`packages/client/src/ui/discovery`)

Biome entry banners, discovery count toasts, and interactive POI prompts:

- `discoveryOverlay.ts`: Animated biome/POI discovery banners (`X/20` landmarks), shrine/waystone buff feedback, and chime triggers.
- `readableModal.ts`: Nearly full-screen closeable reader dialog for monuments, plaques, notice boards, signs, and letters (`[✕]`, backdrop click, `Esc`).
- `poiPromptHelper.ts`: Facing-weighted contextual `[E]` / tap prompt labels at tight close-up interaction radii (`1.15–1.35` tiles for NPCs, doors, readables, forageables, and props) for nearby NPCs, Doors, Chests, Waystones, Shrines, Braziers, Readables, and live-moving Critters (with Havenhold flavor gated to Floor 1).
- `townInteractHelpers.ts`: Resolves nearby town readables, critter petting prompts, and locked-door knock prompts dynamically from `getActiveTownLayout()` (`newbury.dcmap.json`).
- `discoveryStyles.ts`: Scoped banner, spring-animated toast, and readable modal styling.
