# Town Editor Viewport & Debug Overlays (`packages/client/src/townEditor/viewport`)

Live PixiJS v8 WebGL2 town renderer and toggleable inspection overlays:

- `townViewport.ts`: Mounts the live `ChunkRenderer`, shaders, `CastShadowLayer`, `LightingSystem`, pan/zoom camera, live `getBoundingClientRect()` coordinate unprojection, and shared terrain atlas access.
- `overlayRenderer.ts`: Dirty-tracked overlay compositor mounted in `emissiveCam` above night darkness, with O(1) zoom visibility/alpha scaling, elevation-lifted tile grid, and asset drop target previews.
- `buildingOverlay.ts`: Building footprint polygons, chamfer highlights, `0.22`-tile collision envelopes, resize/vertex handles, north roof-overhang rectangles, and door stoop badges.
- `terrainOverlay.ts`: Elevation-lifted tile grid (`View: Grid`), surface borders, polylines, color-coded brush/raise/lower/stairs/eyedropper previews, and drag-and-drop target rings.
- `pointsOverlay.ts` & `npcRoutePreview.ts`: World pins for anchors/readables/secrets plus multi-NPC color-coded A* patrol route previews with active NPC stop priority and animated ghost playback.
