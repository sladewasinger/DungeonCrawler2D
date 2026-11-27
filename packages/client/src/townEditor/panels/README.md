# Town Editor UI Panels (`packages/client/src/townEditor/panels`)

Safe DOM-built editor chrome (`innerHTML`-free):

- `domHelpers.ts`: Typed DOM element, button, select, input, and checkbox builders.
- `topToolbar.ts`: Town selector (`Newbury`), 5 tool modes, 5 debug overlay checkboxes, Time-of-Day slider & presets, Undo/Redo, Save Map (`Ctrl+S`), `.dcmap.json` Export/Import, `.blend` Sync/Import, Reload Sprites, and Rebake Dirty trigger.
- `toolOptionsBar.ts`: Context-sensitive controls for direct Terrain grid brush, catalog asset selector + `+ Place Building`, Building vertex/door editing, Dressing snap/layer, and Geometry creation.
- `spritePalette.ts`: Searchable `.webp` thumbnail palette built from `sprite-manifest.json` (`kit/props/*`, `kit/foliage/*`, `kit/arch/*`).
- `inspectorPanel.ts`, `buildingInspector.ts`, `dressingInspector.ts`, `geometryInspector.ts`: Property editors, catalog asset switcher + `flipX`, overhang/clear-grass readouts, and per-building `.blend` / procedural rebake actions.
- `validationBar.ts`: Hover tile inspector and live invariant pills with clickable jump-to-issue navigation.
