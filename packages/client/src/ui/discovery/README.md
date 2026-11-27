# Client Biome & POI Discovery UI (`packages/client/src/ui/discovery`)

Biome entry banners, discovery count toasts, and interactive POI prompts:

- `discoveryOverlay.ts`: Animated biome/POI discovery banners (`X/20` landmarks), shrine/waystone buff feedback, and chime triggers.
- `readableModal.ts`: Nearly full-screen closeable reader dialog for monuments, plaques, notice boards, signs, and letters (`[✕]`, backdrop click, `Esc`).
- `poiPromptHelper.ts`: Facing-weighted contextual `[E]` / tap prompt labels for nearby NPCs, Doors, Chests, Waystones, Shrines, Braziers, Readables, and live-moving Critters.
- `discoveryStyles.ts`: Scoped banner, spring-animated toast, and readable modal styling.
