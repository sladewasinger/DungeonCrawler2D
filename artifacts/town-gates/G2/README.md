# Havenhold Town — Gate G2: Kit Contact Sheets

All deliverables generated deterministically from the 3 Blender 5.3.0 `.blend` kit libraries and 105 typed building recipes at **4× supersampling (`192 px/tile`)** with pure **2-tone normal + shadow cel shading**, a crisp **4 px inner top-left border edge highlight** + palette-locked **sel-out outline downsampling to `48 px/tile`** (16 px world tile × `scale: 1/3`, matching the Forest screenshot reference scale).

## Contact Sheets (`artifacts/town-gates/G2/`)

| Contact Sheet | Contents | Asset Count |
| --- | --- | --- |
| [architecture-walls-roofs.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/architecture-walls-roofs.png) | 6 wall materials × 6 wall pieces + 7 roof styles × 5 materials | 71 |
| [architecture-openings-details.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/architecture-openings-details.png) | 14 windows + 12 doors + 8 balconies/railings + 10 awnings + 6 chimneys + 32 facade attachments | 82 |
| [props-street-market.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/props-street-market.png) | 28 street furniture pieces + 27 market stalls, carts, produce crates & festive bunting | 55 |
| [props-workshop-canal-sump-civic.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/props-workshop-canal-sump-civic.png) | 16 workshop + 16 canal/docks + 25 Sump industrial + 15 civic/garden props | 72 |
| [props-interiors.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/props-interiors.png) | 42 tavern, forge, bakery, apothecary, library, tailor, clockworks & cottage interior props | 42 |
| [foliage.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/foliage.png) | 7 tree species × 2 sizes + 6 shrubs + 4 wall vines + 8 flower patches + 8 pots/baskets + 4 tufts/moss | 44 |
| [buildings-recipes.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/buildings-recipes.png) | All 105 assembled building recipes (0 shared `{roofStyle, roofMaterial, wallMaterial, floors}` tuples within 3 tiles; unique signage on all 22 enterables) | 105 |
| [scale-turnaround.png](file:///d:/repos/dungeoncrawler2D/artifacts/town-gates/G2/scale-turnaround.png) | 1× + 3× shared-baseline comparison of Hero (`29×66 px` at `48 px/tile`) vs doors & plaster wall, plus Blender 38° ortho lineup | — |

**Totals**: `366` unique modular kit assets (`153` architecture, `169` props & interior furniture, `44` foliage) + `105` assembled building sprites (`471` total baked city PNG/WebP outputs under `packages/client/public/assets/city/kit/`).

## Reproduction Commands

- Rebuild `.blend` kit libraries & re-bake `192 px/tile` -> `48 px/tile` WebP/PNG outputs:
  `npm run city:bake` (supports `--only <id>` and `--kit arch|props|foliage|buildings`)
- Recompose all 8 Gate G2 contact sheets from cached PNGs:
  `npm run city:sheets`
