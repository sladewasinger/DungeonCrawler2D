# Town Editor UI Panels (`packages/client/src/townEditor/panels`)

Safe DOM-built editor chrome (`innerHTML`-free):

- `domHelpers.ts` & `toolIcons.ts`: Typed DOM builders and safe `createElementNS` SVG icon builders.
- `toolRail.ts`: Left vertical tool rail (`V` Select, `B` Brush, `I` Eyedropper, `R` Raise, `L` Lower, `S` Stairs, `P` Shape) plus `M` Materials and `A` Assets drawer toggles.
- `topToolbar.ts` & `toolOptionsBar.ts`: Single-row header (`View:` toggles, time-of-day controls, Undo/Redo, `Save Map`, `File ▾` menu, contextual `Rebake`) and horizontal contextual options bar synced to the active tool.
- `terrainMaterialCatalog.ts` & `materialsPanel.ts`: Live `2×2` pixel-art terrain material swatches tiled from the runtime atlas with category/search filters.
- `spritePalette.ts`: Expandable drag-and-drop Assets drawer (`Props` & `Buildings`) placing 1 copy at the dropped terrain elevation.
- [`inspector/README.md`](./inspector/README.md): Right-hand entity inspectors and quick-jump selector.
- `validationBar.ts`: Elevation-compensated hover tile inspector and live invariant pills with clickable jump-to-issue navigation.
