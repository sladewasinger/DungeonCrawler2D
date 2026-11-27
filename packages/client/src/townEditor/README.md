# Standalone Town Map & Dressing Editor (`packages/client/src/townEditor`)

Full-screen PixiJS v8 WebGL2 town map, `.dcmap.json` grid, `.blend` catalog building placement, and curated prop editor mounted at `/town-editor.html` (authoring `newbury.dcmap.json` + `buildingCatalog.json`):

- [`model/README.md`](./model/README.md): Pure immutable editor store syncing `TownMapDocument` + `BuildingAssetCatalog`, Undo/Redo stack, grid brush/catalog building ops, and layout validation.
- [`viewport/README.md`](./viewport/README.md): Live 1:1 WebGL2 `ChunkRenderer` + shaders + lighting viewport and 5 toggleable debug overlays.
- [`panels/README.md`](./panels/README.md): Top toolbar (`.dcmap.json` export/import, `.blend` sync/import, `Ctrl+S` save), contextual tool bar, searchable `sprite-manifest.json` palette, inspector subpanels, and validation bar.
- `townEditorSelection.ts`, `townEditorDrag.ts`, & `townEditorController.ts`: Zoom-aware handle/entity hit-testing, pan/zoom camera input, `Ctrl+S` / tool shortcuts, and drag transactions.
- `townEditorApi.ts`, `townEditorActions.ts`, `townEditorStyles.ts`, & `townEditorMain.ts`: Loopback dev endpoints client (`save-town-map`, `save-building-catalog`, `scan-building-blends`, `import-building-blend`), `.dcmap.json` file workflows, dark studio styles, and application bootstrap.
