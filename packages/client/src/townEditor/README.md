# Standalone Town Map & Dressing Editor (`packages/client/src/townEditor`)

Full-screen PixiJS v8 WebGL2 town map, `.dcmap.json` grid, `.blend` catalog building placement, and curated prop editor mounted at `/town-editor.html` (authoring `newbury.dcmap.json` + `buildingCatalog.json`):

- [`model/README.md`](./model/README.md): Pure immutable editor store syncing `TownMapDocument` + `BuildingAssetCatalog`, Undo/Redo stack, grid brush/elevation/catalog ops, and layout validation.
- [`viewport/README.md`](./viewport/README.md): Live 1:1 WebGL2 `ChunkRenderer` + shaders + lighting viewport, elevation-aware brush/grid/drop overlays, and multi-NPC A* route preview.
- [`panels/README.md`](./panels/README.md): Photoshop/Blender-style left tool rail (`Select`, `Brush`, `Eyedropper`, `Raise`, `Lower`, `Stairs`, `Shape`), visual 2×2 Terrain Materials picker grid, drag-and-drop Assets drawer (`Props` & `Buildings`), contextual horizontal options bar, compact top header with `File ▾` menu, and validation bar.
- [`panels/inspector/README.md`](./panels/inspector/README.md): Right-hand quick-jump list and property inspectors for buildings, curated props, shapes, and NPC routes.
- `townEditorSelection.ts`, `townEditorHandleHit.ts`, `townEditorDrag.ts`, `townEditorController.ts`, & `townEditorInputHelpers.ts`: Elevation-aware hit-testing (`MAX_VISUAL_ELEVATION = 9`), pan/zoom, Eyedropper (`I` / `Alt+Click`) auto-return to Brush, tool/size shortcuts, and drag transactions.
- `townEditorApi.ts`, `townEditorActions.ts`, `townEditorIoHandlers.ts`, `townEditorStyles.ts`, & `townEditorMain.ts`: Loopback dev endpoints client (incl. `/__dev/list-audio-tracks`), `.dcmap.json`/`.blend` workflows, town audio edits, drag-drop canvas placement, unsaved-changes `beforeunload` guard (also catches Vite full reloads), studio styles, and application bootstrap.
