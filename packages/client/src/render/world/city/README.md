# Client City Scene Layer (`packages/client/src/render/world/city`)

Live PixiJS v8 rendering subsystems for Havenhold Living Town (Golden Block at G3, expanding across all districts at G4):

- `windowLightSchedule.ts`: Pure 24h emissive window alpha curves (`tavern-dusk`, `shop-evening`, `residence-evening`, `civic-late`, `sump-allnight`).
- `townWarmup.ts`: Boot-time post-warmup GPU texture uploader (`warmTownChunksAndGpu` + `uploadCharacterTexturesGpu`) collecting terrain, sprite manifest, prop atlas, mounted cliff strips, and composited hero/NPC rigs alongside Floor 1 Newbury chunk pre-warming on hardware GPUs while skipping eager software-WebGL (SwiftShader/llvmpipe) pre-uploads.
- `buildingOcclusion.ts`: Occlusion bounds test and `<= 150ms` ease to `alpha = 0.35` when actors walk behind multi-story roofs.
- `cityBuildingLayer.ts`: Mounts manifest-loaded `kit/buildings/<id>` sprites (`48 px/tile` -> `scale 1/3`), ground contact shadows, night window glow strips, and chimney smoke wisps.
- `cityDressingLayer.ts`: Mounts `KitPlacement` props/foliage/bunting/boats/street-lamps and deterministic ground wear decals from `townDressing.ts`, animating sway/bob/drift motion, district-polygon canal reflections and sump steam vents, and night lamp point lights.
- `interiorShellLayer.ts` & `interiorFurnishingLayer.ts`: Render pitch-black void + 3/4 cutaway north/side/exit interior walls with window light shafts and mount dense Blender `furn-*` kit layouts + roof-fade 1-room shop interiors (`sera-bakery`, `greenleaf-apothecary`, `posy-florist`).
- `ambientTownsfolk.ts`: Deterministic client-side cosmetic ambient villagers and critters (Plaza pigeons, pond ducks, doorstep cats, garden butterflies, yard chickens) whose home tiles are derived from authored `cityAnchor()` landmarks and `getHavenholdRaster()` walkability/water queries.
