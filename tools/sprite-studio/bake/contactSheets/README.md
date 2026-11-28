# Gate G2 Kit Contact Sheets (`tools/sprite-studio/bake/contactSheets`)

Node.js contact sheet compositor for Havenhold / Newbury Gate G2 visual asset verification (`npm run city:sheets`), writing `8` PNG sheets under `artifacts/town-gates/G2/`:

- `makeContactSheets.mjs`: Entry CLI that ensures cached renders via `../bakeCityAssets.mjs` and lays out each contact sheet.
- `sheetCompositor.mjs`: Pure PNG bitmap font renderer, header/palette/forest strip, and `1x + 4x` nearest-neighbor sprite blitter.
- `sheetRefs.mjs`: Forest/player scale reference loaders and Gate G2 category sheet descriptors.
