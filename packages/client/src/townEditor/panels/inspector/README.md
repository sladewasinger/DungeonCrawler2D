# Town Editor Inspector Panels (`packages/client/src/townEditor/panels/inspector`)

Right-hand entity and quick-jump inspectors:

- `inspectorPanel.ts`: Quick-jump list (buildings & key anchors, `♪ Town Music & Sound…` entry) and selection dispatcher.
- `buildingInspector.ts`: Building catalog asset swap, `flipX`, metadata, doors, overhang/clear-grass readouts, recipe style, and `.blend` / procedural rebake triggers.
- `dressingInspector.ts`: Curated prop coordinates, elevation, layer, animations, and lamp light settings.
- `geometryInspector.ts`: Streets, regions, walls, water, anchors, readables, secrets, and NPC route waypoint controls.
- `townAudioInspector.ts`: Town audio panel (Inside Town / Outside Town music + ambient sound, Combat & Boss music, per-building summary), per-building **Interior Music & Sound** cards appended under the Building Inspector, and the selectable track library (every file in the repo `assets/music/` library, via `/__dev/list-audio-tracks`).
- `audioPlaylistEditor.ts`: Reusable playlist card — ★ primary track (always plays first), randomly queued tracks, add/remove/promote, single shared ▶ preview player, and volume slider.
