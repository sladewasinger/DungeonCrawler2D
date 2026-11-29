# Town Editor Model (`packages/client/src/townEditor/model`)

Pure, framework-free state management, native `TownMapDocument` operations, and layout invariant validation:

- `editorTypes.ts`: Town target registry, tool IDs, `TownMapDocument` + `BuildingAssetCatalog` snapshot state, selection union, and validation contracts.
- `editorStore.ts`: Immutable snapshot store with Undo/Redo transactions (`MAX_HISTORY = 80`) and live `@dc2d/content` catalog/map/layout/dressing override syncing.
- `townMapOps.ts`: Catalog building placement, `assetId` swapping, `flipX` mirroring, direct `TownMapDocument.grid` tile brush painting & shape stamping, and compat layout bidirectional sync.
- `buildingOps.ts`: Building move, edge resize, polygon vertex edit/snap (`int`/`ortho`/`chamfer45`), creation, style overrides, manifest roof overhang math, and north clear-grass gap readout.
- `terrainOps.ts`: Affected chunk calculation and overlay region/street/water/wall helpers.
- `dressingOps.ts`: Curated prop placement, coordinate snapping, and JSON serialization.
- `geometryOps.ts`: Polyline/polygon vertex editing and anchor/readable/secret/NPC waypoint override updates.
- `layoutValidation.ts`: Live validation of building polygon overlaps, blocked doors, hidden doors under north roof overhangs, and BFS reachability from `spawn`.
- `townAudioOps.ts`: `TownMapDocument.audio` edits — scene/mood/building playlist targets (`readTargetPlaylist` / `writeTargetPlaylist`) and primary/add/remove/volume playlist ops that tidy emptied playlists.
