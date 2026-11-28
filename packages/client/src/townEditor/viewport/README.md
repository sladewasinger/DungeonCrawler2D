# Town Editor Viewport & Debug Overlays (`packages/client/src/townEditor/viewport`)

Live PixiJS v8 WebGL2 town renderer and toggleable inspection overlays:

- `townViewport.ts`: Mounts the live `ChunkRenderer`, `WaterSurfaceEffect`, `FoliageWindEffect`, `CastShadowLayer`, `LightingSystem`, pan/zoom camera, Time-of-Day `dayPhase` (`0..1`), and selective chunk invalidation.
- `overlayRenderer.ts`: Dirty-tracked overlay compositor mounted in `emissiveCam` above night darkness, with O(1) zoom visibility/alpha scaling, dedicated `tileGridGfx` and `hoverGfx` layers, coarse step-4 elevation badges, and elevation-lift-compensated selection/dragging.
- `buildingOverlay.ts`: Building footprint polygons, chamfer highlights, `0.22`-tile collision envelopes, resize/vertex handles, sprite-manifest north roof-overhang rectangles (highlighting overlapped doors/props), and door stoop badges.
- `terrainOverlay.ts`: Tile grid, surface transition borders, street/water/wall/region/zone polylines, elevation badges, and active brush preview.
- `pointsOverlay.ts`: World pins for `anchors`, `STATIC_TOWN_READABLES`, overworld `CITY_SECRETS`, and `CITY_NPC_ROSTER` patrol routes.
