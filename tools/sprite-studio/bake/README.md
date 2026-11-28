# Node Sprite Bakers (`tools/sprite-studio/bake`)

Node.js lossless `.webp` post-processing, outlines, spritesheet packing, and manifest synchronization scripts invoked by `../runBake.mjs` and `../runPlayerBake.mjs`:

- `bakeSpriteSheet.mjs` & `manifestSync.mjs`: Creature turntable packing & `sprite-manifest.json` updates.
- `bakePlayerAssets.mjs`: Player Holdout layer & socket exporter to `player-rig.json`.
- `bakeGearAssets.mjs`: Held gear & weapon sheet baker (`scale = 0.3333`).
- `bakeCityAssets.mjs`, `catalogSync.mjs`, `cityDownsample.mjs`: Havenhold 3D architecture & city prop baker (`npm run city:bake`; supports `--buildings-only`, `--only <id>`, `--save-blend`, `--skip-render`, `--force-procedural` via `tools/sprite-studio/buildings/<id>.blend`).
- `contactSheets/` ([`contactSheets/README.md`](./contactSheets/README.md)): Gate G2 Kit Contact Sheet compositor (`makeContactSheets.mjs`, `sheetCompositor.mjs`, `sheetRefs.mjs`; invoked by `npm run city:sheets`).
- `pixelPost.mjs` & `pngCodec.mjs`: Outline sel-out post-processing and PNG/WebP encoding.
