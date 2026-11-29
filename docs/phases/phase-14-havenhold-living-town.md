# Phase 14 — Havenhold Living Town Rebuild

> **Status**: 📋 Spec Locked — **Build NEXT, before Phase 11** (phase number is ID-only; execution order is 14 -> 11 -> 12 -> 13)
> **Supersedes**: the layout, art, and density parts of [Havenhold Sanctuary City Handoff](../HAVENHOLD-SANCTUARY-CITY-HANDOFF.md) and `REQ-P9-17`..`REQ-P9-24` of [Phase 9](phase-9-fog-of-war-and-safe-room-hubs.md). Phase 9 *systems* (interiors, NPC sim, dialogue, voice, mysteries, affinity, secrets, minigames, housing, bounties, stash) are kept and re-homed.
> **Dependencies**: Phase 9 ✅, Phase 10 ✅, [Verification Gate](../VERIFICATION-GATE.md), [Repo Rules](../../AGENTS.md)
> **Primary Touchpoints**:
> `tools/sprite-studio/` (`blender/city/kit/*.blend`, `blender/city/assemble_building.py`, `blender/city/render_city_asset.py`, `blender/city/bake_portraits.py`, `bake/bakeCityAssets.mjs`),
> `@dc2d/content` (`src/city/layout/`, `src/city/buildings/`, `src/city/dialogue/`, `src/city/npcRoster.ts`, `src/city/cityMysteries.ts`, `src/city/citySecrets.ts`),
> `@dc2d/engine` (`src/world/city/` + new `layout/`, `dressing/`, `navigation/` subfolders, `src/world/chunkGenerator.ts`, `src/world/biomeSampler.ts`),
> `@dc2d/game-server` (`src/sim/city/` doors, life, vendors, jobs),
> `@dc2d/client` (`src/render/textures/city/`, `src/render/world/city/` occlusion + window lights, `src/render/world/npcs/`, `src/ui/dialogue/`, `src/audio/townSoundscape.ts`).
> **Folder-Size Guardrails**: `world/city/`, `sim/city/`, `content/src/city/` are near the `12`-file cap — every new module goes into a domain subfolder.

---

## 0. Why This Phase Exists — The Failure We Are Never Repeating

Phase 9 Pass 2 shipped a "city" that fails as a place. Austin's verdict: *ugly stone and empty space, with a house here and there.* Root causes, confirmed in code at `826cf751`:

| # | Shipped Anti-Pattern | Evidence | Banned From Now On |
| :--- | :--- | :--- | :--- |
| A1 | City far too big for its content | `256×256` = `65,536` tiles, ~`150` props total (`cityBuildings.ts`) | Footprint locked to `128×128` with ~`70` buildings and thousands of dressing props |
| A2 | Default ground = empty | `sampleInsideCityGround()` returns `CityPlazaStone` for every non-road tile | No "fallback paving". Every tile's surface is authored in the layout file |
| A3 | Math-grid streets | `isAvenueTile()` lays roads every `32` tiles; districts are rectangles | Hand-authored organic street network (§3.4 rules) |
| A4 | Copy-paste buildings | `14` identical `5×4` wall-box cottages + `6` facade sprites | Recipe-assembled buildings; no two neighbors share a silhouette + palette |
| A5 | Crude art | `31` city sprites at `0.5–11 KB`; ~`220` lines of Python for all architecture | Real `.blend` kit library, `48 px/tile`, human art review per asset |
| A6 | Flat, edgeless ground | One repeated pink-brick texture, no curbs, transitions, wear, moss | Autotiled material transitions + wear decals (§5) |
| A7 | Fake portraits | `dialoguePortrait.ts` paints `8` rectangles; ignores hair style; shirt color by role | Portraits baked from the NPC's own 3D rig + appearance (§12) |
| A8 | Thin dialogue | Elara: one line typed twice, only `Farewell`, gift offers equipped spear | Content minimums + bug fixes (§12) |
| A9 | No checkpoints | Handoff ordered "Continuous End-to-End Autonomous Build" | Six mandatory human approval gates (§1) |
| A10 | Test coordinates dictated layout | Spawn `(0.5,0.5)` clear radius, origin campfire, NW dais, herb garden `< 12` tiles | Tests read named anchors from the layout file (§17) |
| A11 | City stamped on every floor | `chunkGenerator.ts` `generateFloorChunk()` calls `generateCityChunk` for any floor | Havenhold exists on Floor 1 only (§17) |

**Kept and protected (do not regress):** `voiceSynth.ts` Animalese voices, typewriter cadence, punctuation pauses, per-NPC voice profiles. Austin explicitly approved these.

---

## 1. Locked `/grill-me` Decisions (2026-11-26)

| # | Topic | Decision |
| :--- | :--- | :--- |
| D1 | Size | `128×128` tiles (`x, y ∈ [-64, 63]`, chunks `cx, cy ∈ [-2, 1]`), irregular outline inside that box |
| D2 | Authoring | Hybrid: hand-authored layout map file + deterministic rule-based dressing pass |
| D3 | Art direction | Mostly cozy **Piltover** (brass, copper, art-nouveau ironwork, stained glass, ivy, flower boxes, canals, arched bridges, terraces) + one small gritty **Lower Ward "The Sump"** (tight alleys, pipes, steam vents, laundry, teal/green chem-glow, rough trade) |
| D4 | Art pipeline | Blender 3D, rendered at `4×` then reduced to the forest's `48 px/tile`, **mandatory human art review per asset** |
| D5 | Model source of truth | Real `.blend` kit libraries; buildings are JSON recipes assembled in Blender; one-command partial rebake |
| D6 | Doors | Every building has ≥ `1` real door. ~`30%` enterable, ~`70%` locked with a reason + response. Roof-fade for 1-room, pocket interiors for big/multi-room |
| D7 | Terrain | River-bend hill town: river + `2–3` canals + arched bridges, `3` terraces, natural edges + partial walls, `3` gates |
| D8 | Density standard | Review checklist (Appendix F), not an automated test |
| D9 | Roster | `6` existing services + `10` new shops + ~`6` named NPC homes = ~`22` enterable |
| D10 | Life | ~`30` named NPCs + `25–40` ambient townsfolk + critters + animated set dressing |
| D11 | Portraits | Baked from the same rig + appearance as the world sprite; `6` expressions; drift test |
| D12 | Dialogue | `6+` greetings, `3–5` topics, world-reactive lines, no back-to-back repeats per named NPC |
| D13 | Legacy | Old coordinate invariants dropped; tests use layout anchors; all Phase 9 systems re-homed |
| D14 | Process | Gates G1–G6, AI **must stop** at each gate for Austin's approval |
| D15 | Floors | Floor 1 only, stitched to wilderness via edge contracts; deeper-floor outpost hook reserved |
| D16 | Interactions | Reading, critters, street vendors, small jobs, hidden stuff, door knocking |
| D17 | Occlusion | Layered building sprites, upper floors + roof fade to `35%`, player silhouette |
| D18 | Lighting | Arcane golden-hour, per-window emissive schedules, lamplighter, chem-glow, reflections |
| D19 | Districts | `7` districts (§3.3) |
| D20 | Doc home | This file; REQ-P14 tracked by `verify:spec` / `verify:phase` |

---

## 2. Mandatory Gated Build Process (Stop Rules)

The implementing agent **MUST stop, present deliverables, and wait for Austin's explicit approval** at the end of every gate. "Approved" means Austin says so in chat. Silence, ambiguity, or "looks fine I guess" is not approval — ask. No gate may be skipped or merged. Work for gate `N+1` may not begin before gate `N` is approved.

Every gate re-captures the **12 Fixed Viewpoints** (Appendix E) at **noon** and **22:00**, Desktop `1280×720` and Mobile `390×844`, default zoom, into `artifacts/town-gates/G<N>/` and presents a before/after grid against the previous gate. All screenshots are taken with HUD visible (to judge real framing) and again with HUD hidden.

| Gate | Deliverables Presented to Austin | Approval Means |
| :--- | :--- | :--- |
| **G1 Greybox** | (a) Full top-down overview PNG of the layout file (`1 px` = `1` tile at `8×` scale, color-coded by surface, water, elevation, footprints, districts, anchors). (b) The 12 viewpoints rendered in-engine with flat-colored greybox blocks (buildings as extruded colored boxes with roof color + door markers). (c) Street-network graph overlay. (d) Automated layout test report (§3.7). (e) A one-page "walk" narrative: what you see walking Gate -> Market -> Canal -> Heights -> Sump | Street network, terrace levels, river/canals, lot shapes, district placement and density *intent* are right. Changes after G1 cost real time |
| **G2 Kit Contact Sheets** | For every kit module, prop, foliage model: a contact sheet PNG (final `48 px/tile` render at `1×` and `4×` nearest-neighbor zoom) placed **side by side with a forest screenshot** at the same scale, plus a palette swatch strip. Every building recipe rendered once. Turnaround of camera angle consistency (player sprite standing next to a door) | Style, scale, palette, detail level match the forest and the Arcane-cozy brief |
| **G3 Golden Block** | One fully finished region of ~`32×24` tiles (recommend: Canalside tavern terrace + arched bridge + a Lantern Market corner) at **final** quality: art, dressing, ground transitions, lighting day+night, doors (enterable + locked variants), NPCs, ambient townsfolk, critters, interactions, audio. Video capture (`20–40s` walk) + viewpoints | This block **is the quality bar**. Every other block in G4 is reviewed against it |
| **G4 Whole Town** | All districts built to golden-block standard. All 12 viewpoints + `1` extra screenshot per district per time of day. Appendix F checklist filled in per district with screenshot evidence per line | Town is complete as a *place* |
| **G5 Life, Dialogue & Portraits** | Full named roster + ambient life + critters; portrait contact sheet (every NPC × `6` expressions next to their world sprite); dialogue coverage report; door/knock matrix; interaction count report | Town feels alive and every NPC matches their portrait |
| **G6 Polish & Performance** | Perf report (§16), mobile captures, regression suite green, docs graduated | Phase sign-off |

**Stop-rule wording the agent must follow verbatim at each gate:** *"Gate G<N> complete. Deliverables are in `artifacts/town-gates/G<N>/`. I am stopping here until you approve or request changes."*

---

## 3. Town Layout Specification

### 3.1 Footprint, Coordinates & Edges
- Bounding box `x ∈ [-64, 63]`, `y ∈ [-64, 63]` (north = negative `y`). The **town outline is irregular**: it follows the cliff ridge (north), river bend (east + south), and a partial wall (west). No straight town edge longer than `20` tiles.
- Outside the outline but inside the box: wilderness (forest, riverbank, farm plots near Mill Gate) generated by the normal biome sampler **after** edge contracts are applied.
- Elevation levels: `0` Lower Ward / riverbank, `1` Middle Town, `2` Upper Terrace. Terrace steps are retaining walls with drawn stone faces (not invisible cliffs), crossed only at authored stairways, ramps, and the funicular.

### 3.2 Indicative Macro Topology (G1 proposes the tile-exact version)
Each cell ≈ `8×8` tiles. Indicative only — but every relationship below is required.

```
        x: -64 ................................................ 63
        0   1   2   3   4   5   6   7   8   9   A   B   C   D   E   F
  0     ^   ^   ^   ^   ^   ^   ^   ^   ^   ^   ^   ^   ^   N   ^   ~
  1     ^   h   h   h   c   c   c   c   c   g   g   h   h   h   ~   ~
  2     #   h   h   h   c   c   T   c   c   g   g   h   h   h   ~   ~
  3     #   h   h   h   c   c   c   c   g   g   g   h   h   ~   ~   .
  4     #   s   s   s   s   s   f   s   s   s   s   s   s   ~   ~   .
  5     #   =   =   =   =   =   =   =   =   =   =   =   =   ~   ~   .
  6     M   a   a   a   a   m   m   m   m   k   k   k   k   =   ~   .
  7     #   a   a   a   a   m   m   P   m   k   k   b   b   =   ~   .
  8     #   a   a   a   a   m   m   m   m   k   k   b   b   =   ~   .
  9     #   =   a   a   a   m   m   m   m   k   k   k   ~   ~   .   .
  A     #   =   s   s   s   s   f   s   s   s   s   ~   ~   .   .   .
  B     #   =   l   l   l   l   l   l   l   l   ~   ~   .   .   .   .
  C     #   =   l   l   l   l   l   l   l   d   ~   ~   .   .   .   .
  D     ~   ~   l   l   l   l   l   d   d   ~   .   .   .   .   .   .
  E     .   ~   ~   ~   ~   ~   S   ~   ~   ~   .   .   .   .   .   .
  F     .   .   .   .   .   .   S   .   .   .   .   .   .   .   .   .
```

Legend: `^` cliff ridge + forest (natural edge) · `#` partial town wall · `~` river · `=` canal · `.` wilderness · `h` Hearthstone Row · `c` Civic Heights · `g` terraced gardens · `T` bell tower overlook · `s` terrace-step stair band · `f` funicular / grand stair · `a` Anvil Row · `m` Lantern Market · `P` market plaza (≤ `14×14`) · `k` Canalside · `b` harbor basin / boat landing · `l` The Sump · `d` Sump docks · `N` Garrison Gate (north ridge road) · `M` Mill Gate (west, water wheel on canal outflow) · `S` Bridge Gate (fortified river crossing, south).

### 3.3 The 7 Districts — Required Contents

| District | Terrace | Required Buildings & Spaces | Mood & Signature Dressing |
| :--- | :--- | :--- | :--- |
| **Lantern Market** | Middle (1) | Market plaza ≤ `14×14` with **clock-tower fountain** centerpiece; `2` stall streets (≥ `10` stalls total, ≥ `4` vendor-interactive); *The Gilded Scale*; Bakery; Florist & Seed; Tea House; ≥ `6` locked residences/shops above and around; **player spawn + Sanctuary Hearth** | Striped awnings, bunting strung between buildings, produce crates, flower buckets, brass lamps, pigeons, busiest NPC traffic |
| **Anvil Row** | Middle (1), along upper canal | *The Iron Anvil*; *The Artisan's Workshop*; Artificer's Clockworks; Tailor & Dyer; ≥ `2` open workshop yards; ≥ `5` locked buildings (warehouse, guild-members-only lodge, under-renovation house with scaffolding) | Soot-darkened brick, forge glow, lumber stacks, gear piles, drying dyed cloth on racks, sparks VFX, clang audio |
| **Canalside** | Middle (1) | *The Rusty Flagon* with canal-side terrace seating; Fishmonger; harbor basin + boat landing; ≥ `2` arched stone bridges; ≥ `4` locked buildings | Moored boats, mooring posts, rope coils, lily pads, ducks, reflections, tavern music bleeding outdoors |
| **Civic Heights** | Upper (2) | *Guild Hall & Vault*; Bookshop/Library; Bathhouse; Apothecary/Herbalist; **bell tower overlook** (view across town); terraced botanical gardens (≥ `3` terrace beds with stairs) | Dressed limestone, copper-verdigris roofs, stained glass, statues, topiary, wisteria arbors, fountains, quieter, butterflies |
| **Hearthstone Row** | Upper (2) + Middle edge | Winding residential lanes; **player cottage** (buyable); ≥ `4` enterable named-NPC homes; ≥ `16` locked private residences; ≥ `3` courtyard gardens with laundry lines + a well | Half-timber + plaster, window boxes, cats on sills, doorstep pots, vines over doors, kids, chickens in one yard |
| **The Sump** (Lower Ward) | Lower (0), riverbank | Pawnbroker/Fence; ≥ `1` enterable named-NPC home (Pip's family); docks; **sewer grate** entrance (secret route); tight alleys (`1–2` tiles); ≥ `10` locked buildings (boarded/condemned, flophouse, chem-works "Keep Out") | Pipes on walls, steam vents, teal/green chem-glow lamps, puddles, graffiti, crates, laundry across alleys, rough barks, rats |
| **Gate Quarters** | Varies | **Garrison Gate** (north): barracks, archery yard, sparring yard, gatehouse. **Mill Gate** (west): water wheel mill, granary, farm road. **Bridge Gate** (south): fortified bridge gatehouse, toll booth | Banners, guards, wagons, hay, signposts pointing to wilderness roads |

### 3.4 Organic Street Network Rules (hard rules — G1 layout test enforces the measurable ones)
1. **Hierarchy**: `1` High Street (`4–5` tiles wide) winding Gate -> Market -> Canal; Lanes (`3` tiles) between districts; Alleys (`1–2` tiles); Stairways (`2–3` tiles); Bridges (`3–4` tiles).
2. **No straight run** of any street longer than `14` tiles without a bend (≥ `15°`), jog, width change, arch, stair, or plaza.
3. **No 4-way grid crossings** except at most `2` intentional ones (market plaza, one civic square). Prefer T-junctions and Y-forks.
4. **Every long view terminates on a landmark** (clock tower, bell tower, bridge, fountain, a notable facade). Any street segment ≥ `10` tiles must end on a feature, never on bare wall or nothing.
5. **Street widths vary** along a street (`±1` tile) and building fronts are **not** perfectly aligned: setbacks vary `0–2` tiles, with stoops, steps, and planters in the gaps.
6. **Alleys**: ≥ `12` alleys across the town; ≥ `4` are dead-ends that reward exploration (curio, critter, secret, view); ≥ `3` pass **under** an arch or upper-floor bridge between buildings.
7. **Plazas**: max `4` plazas, each ≤ `14×14`, each with a centerpiece + edge clutter + seating/stalls along edges.
8. **Loops**: the network has ≥ `6` loops (players never forced to backtrack through a dead-end to reach a district).
9. **Lot shapes**: irregular; ≥ `40%` of building footprints are non-rectangular (L, T, wedge, chamfered corner) or rotated to follow a curving street.
10. **Land-use ratios**: of land tiles (inside the outline, non-water) building footprints cover `45–60%`, walkable streets/plazas/alleys `25–40%`, gardens/lawn/flower beds ≥ `15%`; water covers `8–15%` of all inside tiles.
11. **Verticality**: ≥ `6` stairways, ≥ `2` ramps, `1` funicular/lift, ≥ `2` overlooks where upper terrace views lower town.

### 3.5 Water
- River enters at the town's NE edge and exits at the SW edge (exact tiles fixed by edge contract §17.2), `6–9` tiles wide, with riverbank reeds, stones, and a sandy/pebble shore outside walls and a stone embankment inside.
- `2–3` canals (`3–4` tiles wide) with stone embankments, steps down to the water, mooring rings, ≥ `1` lock gate, ≥ `5` bridges total (≥ `3` arched stone, ≥ `1` wooden footbridge, ≥ `1` iron Piltover-style bridge).
- Water uses the existing animated reflective water shader; canals get calmer flow + lamplight reflection (§14).

### 3.6 Layout Map File Format
- **Source**: Tiled JSON (`.tmj`) or an equivalent layered JSON at `packages/content/src/city/layout/havenholdLayout.json`, edited by hand (Tiled editor recommended) and loaded by a typed parser. ASCII-grid authoring is acceptable for G1 greybox only.
- **Required layers**:
  1. `surface` — one material id per tile (§5 list). **No implicit default material.** Unassigned tile inside outline = load error.
  2. `elevation` — `0/1/2` per tile; `stairs` flags; retaining-wall edges derived.
  3. `water` — river, canal, basin, puddle-prone tiles.
  4. `footprints` — polygon objects per building with `buildingId` -> recipe reference, door positions + facing, entrance stoop tiles.
  5. `zones` — districts, plazas, alleys, gardens, yards (named polygons used by dressing rules + map labels).
  6. `anchors` — named points (`spawn`, `hearth`, `sparringYard`, `archeryLine`, `bountyBoard`, `stash`, every door, every NPC home/work/leisure spot, every secret, every viewpoint camera).
  7. `paths` — NPC navigation graph hints (sidewalk lines, crossing points, bench spots).
  8. `dressing` — optional hand-placed props that override or supplement the rule pass.
- Parser exports `cityAnchors`, `cityBuildings`, `cityZones`, and a per-chunk tile/prop stream consumed by `generateCityChunk`.

### 3.7 Automated Layout Tests (Vitest, run on the layout file)
- Every tile inside the outline has a surface; no orphan footprints; every footprint has ≥ `1` door reachable by BFS from `spawn`.
- `100%` walkable reachability between all anchors, across all terrace levels, from all `3` gates.
- Street rules from §3.4 that are measurable: straight-run length, 4-way crossing count, plaza size, alley count, loop count, footprint coverage ratio, non-rectangular footprint ratio.
- No door opens onto water, a wall, or another footprint; every door has a `≥ 1×2` stoop tile clear of blocking props.
- Every anchor named in content (`npcRoster`, `cityMysteries`, `citySecrets`, interactions) exists in the layout.

---

## 4. Blender 3D Asset Pipeline

### 4.1 Source of Truth
- `tools/sprite-studio/blender/city/kit/kit_architecture.blend` — walls, corners, plinths, jetties, roofs, eaves, dormers, windows, doors, balconies, railings, awnings, chimneys, shutters, signs, trims, ironwork, ivy sheets, pipes, scaffolding.
- `tools/sprite-studio/blender/city/kit/kit_props.blend` — street furniture, market, workshop, canal, Sump, civic, interior furniture.
- `tools/sprite-studio/blender/city/kit/kit_foliage.blend` — trees, shrubs, hedges, vines, flowers, potted plants, grass tufts, moss.
- Blender Asset Browser catalogs mirror the categories in §6 and Appendix D. Each asset has a stable name = asset id used in recipes and the manifest.
- `.blend` files are tracked with **Git LFS** (add `.gitattributes` rule) so edits stay diffable in size and history.
- The agent may author/edit `.blend` content through the Blender MCP server; Austin may edit the same files in the Blender GUI. Either path must rebake cleanly.

### 4.2 Building Recipes
- One JSON per building at `packages/content/src/city/buildings/<buildingId>.json`:
  `{ id, district, footprint (polygon tiles), floors (1–3), wallMaterial, upperWallMaterial?, roofStyle, roofMaterial, palette, doors[], windows (per face, by kit id + pattern), attachments[] (kit id + face + offset), chimneys[], signage?, emissiveWindows[] (window id -> schedule id), occlusionLayers, interior? }`.
- `blender/city/assemble_building.py` reads the recipe, instances kit pieces along the footprint edges (corners auto-picked), stacks floors, generates the roof from footprint + style, attaches details, then renders.
- **Uniqueness rules**: no two adjacent buildings (sharing a wall or across a lane ≤ `3` tiles) share the same `{roofStyle, roofMaterial, wallMaterial, floors}` tuple; ≥ `25` distinct silhouettes across the town; every enterable building has a unique sign.

### 4.3 Camera, Density & Render Passes
- **One shared camera spec** for every city bake (constants in `studio_core.py`, same pitch as character rig bakes so the player stands believably in doorways). No per-asset camera tweaks.
- Final texel density **exactly `48 px/tile`** (matching `hd/` foliage). Render at `4×` (`192 px/tile`) with a toon/stepped shader, then reduce via `pixelPost.mjs` (palette lock to the town palette, sel-out outline, depth creases). Zero mixels: no runtime scaling of city sprites other than the global camera zoom.
- Passes per building: **color**, **normal** (for the existing relief lighting), **depth**, **emissive window mask** (one channel per window group for schedules), **shadow footprint** (sun-direction shadow matching in-game sun), and **occlusion layers** split: `base` (ground floor walls + doors), `upper` (upper floors), `roof`, `overhang` (awnings, balconies, signs, eaves that the player can stand under).
- Props/foliage: color + normal + shadow; tall props (trees, lamps, clock tower) split into `base`/`top` for y-sorting.

### 4.4 Bake Commands
- `npm run city:bake` — full rebake of kit-dependent assets.
- `npm run city:bake -- --only <assetId|buildingId>` — partial rebake; finishes in `< 60s` for one building.
- `npm run city:bake -- --kit <kitPieceId>` — rebakes every building whose recipe uses that kit piece (dependency index generated from recipes).
- `npm run city:sheets` — regenerates G2 contact sheets with forest comparison strips.
- Outputs `.webp` atlases under `packages/client/public/assets/city/` + manifest entries via `manifestSync.mjs`. Bake is deterministic (same inputs -> byte-identical outputs).

### 4.5 Art Review Rule
- No asset is wired into the game until it appears on a G2 contact sheet Austin approved. Assets changed after G2 are re-sheeted and flagged in the next gate's report.
- Review criteria per asset: reads clearly at `1×`; silhouette distinct; palette within town palette; no noisy dithering; outline consistent with forest trees; scale correct next to the player sprite (door height ≈ `1.35×` player height; ground floor ≈ `2.2` tiles tall on screen).

---

## 5. Ground Surfaces, Transitions & Wear

### 5.1 Required Surface Materials (each a `GroundKind` with `4+` variants at `48 px/tile`-equivalent detail)
| Material | Where | Must Look Like |
| :--- | :--- | :--- |
| `HighStreetCobble` | High Street, gate roads | Rounded warm-grey cobbles, worn smooth center lane, darker gutters at edges |
| `LaneCobble` | Lanes | Smaller, more irregular cobbles, moss in joints |
| `PlazaFlagstone` | Plazas, civic squares | Large cream limestone flags with inlaid brass/mosaic trim on centerpiece ring |
| `HerringboneBrick` | Market streets, Anvil Row yards | Terracotta herringbone with chipped bricks |
| `GardenGravel` | Garden paths | Pale gravel with stepping stones |
| `PackedDirt` | Sump alleys, yards, farm road | Muddy packed earth with ruts and puddle spots |
| `Boardwalk` | Canal edges, docks, Sump walkways | Weathered planks over water/mud, visible gaps, nail heads |
| `IronGrate` | Sump, drains, sewer grate | Riveted grates with dark depth beneath, occasional steam |
| `GardenLawn` | Courtyards, terraces | Manicured grass with clover/blossom flecks |
| `FlowerBed` | Planting beds | Dark soil with planted flower clusters (props on top) |
| `StairStone` | Stairways | Stepped stone with drawn risers, worn centers |
| `Embankment` | Canal/river edges | Dressed stone coping, wet darker lower course |

### 5.2 Transitions & Edges
- Autotiled transitions between every adjacent material pair that occurs in the layout (47-tile blob or dual-grid). **No hard square seams** between materials anywhere.
- Curb/edge strips: cobble streets get a stone curb against lawns/beds; canals get coping stones; terrace steps get retaining-wall faces with ivy.
- Building bases sit on a drawn plinth/stoop with contact shadow — buildings never float on paving.

### 5.3 Wear & Life Decals (rule-placed, deterministic)
- Moss in cracks, fallen leaves near trees, flower petals near florist/arbors, puddles (rain-ready masks for Phase 11), oil stains in Anvil Row, chalk drawings by kids, cart ruts on gate roads, worn footpath darkening along high-traffic NPC routes, hay near Mill Gate, fish scales/water splashes near Fishmonger, soot near forges, graffiti on Sump walls.
- Coverage: ≥ `1` decal per `6` walkable tiles on average; no single material tile repeats visibly in a `6×6` area (variant + decal rotation).

---

## 6. Kit, Prop & Foliage Minimum Counts

### 6.1 Architecture Kit (`kit_architecture.blend`)
| Category | Minimum | Notes |
| :--- | :--- | :--- |
| Wall materials | `6` | Plaster + half-timber, red brick, dressed limestone, soot brick (Anvil), weathered boards (Sump), copper-clad/pipe-clad (Sump/Artificer) |
| Wall pieces per material | `6` | Straight, outer corner, inner corner, plinth, upper-floor jetty, end cap |
| Roof styles | `7` | Gable, hip, mansard, cone turret, sawtooth skylight, flat w/ parapet + rooftop garden, lean-to |
| Roof materials | `5` | Terracotta, blue slate, copper verdigris, wood shingle, patched tin (Sump) |
| Windows | `14` | Shuttered, leaded, stained-glass round, bay, dormer, oriel, arched, shop display, barred (Sump), porthole (Artificer), skylight, broken/boarded, attic, tall civic |
| Doors | `12` | Plain oak, studded, double civic, shop glass-panel, arched, stable split door, iron (vault), boarded, Sump sheet-metal, cellar hatch, tavern double, garden gate |
| Balconies & railings | `8` | Art-nouveau ironwork variants, wooden, flower-laden |
| Awnings | `10` | Striped in ≥ `6` color schemes, scalloped, rolled-up, tattered (Sump) |
| Chimneys | `6` | Brick, stone, tin pipe, forge stack, crooked, double |
| Attachments | `30` | Hanging signs (per shop), wall lanterns, flower boxes, ivy sheets (3 sizes), drainpipes, wall pipes, gas meters, wall clocks, weathervanes, banners, laundry-line anchors, posters, scaffolding, stair railings, downspout barrels, birdhouses, bunting anchors, wall shrines, carved crests, mailbox slots |

### 6.2 Props (`kit_props.blend`) — ≥ `140` distinct models
- **Street furniture (≥ 25)**: brass lamp posts (3), chem-glow lamps (2), wall lamps (2), benches (3), bollards (2), signposts (2), notice boards (2), mailboxes (2), trash bins (2), water pump, clock-tower fountain, `2` other fountains, statues (2), gazebo, pergola, arbor.
- **Market (≥ 25)**: stall frames (6, each with distinct canopy), carts (4), produce crates (6), flower buckets (3), bread baskets, fish trays, spice sacks, hanging garlic/herbs, scales, bunting strands (3).
- **Workshop (≥ 15)**: anvil, grindstone, lumber stacks (2), gear piles (2), pipe bundles, drying cloth racks (2), barrels (3), toolboards, coal heaps, crates (2).
- **Canal & docks (≥ 15)**: moored boats (3), drifting boat (animated), mooring posts (2), rope coils, lily pads, reeds (3), lock gate, ladder, fishing nets, buoys.
- **Sump (≥ 20)**: pipe kit (6 pieces), steam vents (2), grates, chem barrels (2), broken cart, crate piles (2), puddles (3), graffiti decals (4), laundry lines (3), rat holes.
- **Civic & garden (≥ 15)**: bell tower, topiary (3), stone urns (2), garden walls, trellises (2), wisteria arbor, bird bath, statue plinths, lore lecterns, telescopes at overlook.
- **Interior furniture (≥ 40)**: per-interior sets (Appendix B), shared beds, tables, chairs, shelves, rugs, hearths, counters, books, bottles, cabinets, wall art.

### 6.3 Foliage (`kit_foliage.blend`) — ≥ `35` distinct models
- Trees (≥ `7` species): flowering cherry, wisteria-wrapped plane tree, linden, cypress column, fruit tree (apple), willow by canal, small courtyard olive. `2` size variants each, wind-sway compatible with the foliage shader.
- Shrubs & hedges (≥ `6`), climbing vines/ivy (≥ `4`), flower clusters (≥ `8` colors/types), potted plants (≥ `8`, incl. hanging baskets), grass tufts & moss patches (≥ `4`).
- Greenery appears in every district, including the Sump (weeds through grates, moss, a defiant potted geranium on a sill).

---

## 7. Deterministic Dressing Rules (applied after the layout file, seeded per tile/building)

Every rule below is a pure function from layout context -> placed props. Hand-placed `dressing` layer entries win over rules. All placements respect door stoops, NPC paths, and walkable minimums (alleys keep ≥ `1` clear tile; lanes ≥ `2`).

| Context | Rule |
| :--- | :--- |
| **Every door** | Stoop/step + `1–3` of: potted plant, boot scraper, lantern, crate, umbrella stand, cat, welcome mat, milk bottles. Shops add sign + display/A-frame board |
| **Every window (ground floor)** | `40%` flower box, `20%` shutters open, `10%` cat or pot on sill (Hearthstone), `15%` boarded (Sump only) |
| **Every facade face ≥ 3 tiles** | ≥ `1` vertical element (drainpipe, ivy, pipe, banner) and ≥ `1` attachment |
| **Street edge (per 3 tiles)** | ≥ `1` detail: planter, lamp, bench, crate, barrel, sign, bollard, vine, puddle, decal, critter spot |
| **Lamps** | High Street every `8–10` tiles alternating sides; lanes every `10–12`; Sump chem-glow every `12` (and gaps that feel dark on purpose) |
| **Between facing buildings ≤ 5 tiles apart** | `30%` bunting or laundry line (Sump/Hearthstone) or string lights (Market/Canalside) |
| **Canal edge** | Coping + mooring post every `6` tiles, `30%` moored boat, reeds/lily pads in corners, steps every `20` tiles |
| **Plaza** | Centerpiece + perimeter ring of benches/stalls/planters + `2–4` trees in grates |
| **Garden** | Beds + paths + `1` seating spot + `1` water feature or birdbath + butterflies spawn point |
| **Alley** | Crates/barrels clusters, pipes, laundry, puddles, cat/rat spots, `1` lamp max, dead-ends get a reward (curio, secret, view, critter) |
| **Yard (workshop/garrison/mill)** | Function-specific clutter set (lumber, anvil, targets, hay, sacks) filling ≥ `50%` of the yard edge |
| **Retaining wall faces** | Ivy/vines on ≥ `50%` of length, drain spouts, occasional wall shrine/plaque |

---

## 8. Doors, Locks & Interiors

### 8.1 Door State Machine (server-authoritative, synced to offline preview)
Each door: `{ doorId, buildingId, kind: "enterable" | "locked", lockReason?, schedule?, interiorId?, keyItemId?, questFlag? }`.

| Lock Reason | Behavior on `[E]` / tap | Knock Response |
| :--- | :--- | :--- |
| `open` (enterable, within hours) | Shop bell SFX, roof-fade or `≤ 300ms` fade into pocket interior | — |
| `closed-hours` (enterable shop outside hours) | Toast: "*The Bakery is closed. Opens at 6:00.*" Sign on door flips to CLOSED at night | Keeper voice-blip bark from upstairs ("*Come back at dawn, love!*") |
| `private-residence` | "*A private home.*" | Resident bark if home per schedule (`3+` unique barks per resident archetype), silence + "*No one answers.*" if away |
| `key-locked` | "*Locked. Needs <key name>.*" Unlocks with key item; stays unlocked per account | Optional bark |
| `quest-locked` | "*Barred from inside.*" Opens when quest flag set | Quest-relevant bark/clue |
| `condemned` | Boarded door sprite; "*Boarded up. Condemned by order of the Guild.*" | Creak/rat SFX |
| `members-only` | "*Guild members only.*" (affinity or quest unlock) | Doorman bark |
| `renovation` | Scaffolding facade; "*Under repair.*" | Hammering SFX + worker bark |

- Distribution target: ~`22` enterable, ~`48` locked with reasons spread: private ≥ `24`, condemned ≥ `5`, renovation ≥ `3`, members-only ≥ `3`, key/quest ≥ `6`, others as fits.
- Every door shows a hover/proximity prompt with its state icon (open door, moon/clock, lock, key, boards).

### 8.2 Interior Standards (apply to every enterable space)
- Same density bar as streets scaled to rooms: no `3×3` empty floor area except intentional walkways; walls have wall-hung props (shelves, art, sconces, windows) every `2–3` tiles.
- Windows in interiors show light shafts by time of day; night shows lit hearth/lamps.
- Pocket interiors: `≥ 2` rooms or a clear zone split (shop floor + back room / upstairs implied by stairs prop).
- Roof-fade interiors: furniture already placed under the roof layer; fade reveals a furnished room, never an empty box.
- Every interior has: keeper/resident (per schedule), `≥ 1` readable, `≥ 1` ambient animated element (fire, steam, clock pendulum, candle), and an exit door returning to the exact exterior stoop.
- Full per-interior contents: Appendix B.

---

## 9. Interactions Catalogue (minimum counts, all server-authoritative where they change state)

| Category | Minimum | Details |
| :--- | :--- | :--- |
| **Reading** | `40` readables | Notice boards (`3`, posts rotate daily from a pool of ≥ `30`), shop signs/menus on inspect (every shop), plaques/statue inscriptions (`8`), graffiti (`8` in Sump), mailbox letters (`8`, gossip and clues). Readables use the parchment UI, not toasts |
| **Critters** | `6` species | Cats (≥ `8`, pettable, purr SFX, some on sills/roofs), dog (`1`, follows player up to `20` tiles then returns home), ducks (canal flocks, feedable with `bread` -> gather), pigeons (plazas, feedable, scatter when player runs within `3` tiles), chickens (`1` Hearthstone yard, shoo -> flap away), rats (Sump, flee). Feeding consumes `1` item; petting has `10s` per-critter cooldown and a tiny daily "Warm Heart" mood buff once per day |
| **Street vendors** | `6` vendors | Open-air stalls/carts sell without entering a building: snacks (`2`), flowers, trinkets, fish skewers (Canalside), chem-candy (Sump). Each opens a compact buy panel; vendors pack up at dusk and leave on schedule |
| **Small jobs** | `4` repeatable chores | Package delivery (Pip hands a parcel -> deliver to a named door within time), sweep the plaza for coins (broom prop, `30s`), water flower boxes on Hearthstone Row for tips, fetch fish crate dock -> Fishmonger. Daily caps; payout `5–20g`; persisted |
| **Hidden stuff** | `12` secrets (re-homed list) + `6` loose bricks + `1` rooftop cat path + `1` sewer route | Loose bricks hide small stashes (once per account), the rooftop cat path is a hidden walkable route over Sump roofs to a secret, the sewer grate opens a short tunnel route linking The Sump to Canalside (with a secret) |
| **Door knocking** | every locked door | §8.1 responses |

---

## 10. Living Town: Population, Critters & Animated Set Dressing

### 10.1 Named NPCs (~30)
- Keep all `22` existing roster NPCs (names, voices, gifts) and re-home them (Appendix C).
- Add `8` new named NPCs as keepers: **Posy** (Florist & Seed), **Madame Ottoline** (Tailor & Dyer), **Ilsa Brassfeather** (Artificer's Clockworks), **Gill Harrow** (Fishmonger), **Auntie Wren** (Tea House), **Halden** (Bathhouse), **Silas Vane** (Pawnbroker/Fence, Sump), **Bertram** (Miller, Mill Gate). Existing NPCs take the other new shops: **Sera** runs the Bakery, **Elara** runs the Apothecary/Herbalist, **Vesper** runs the Bookshop/Library.
- Every named NPC has: a **home** (door anchor), a **work** spot, a **leisure** spot, and a `day / dusk / night / sleep` schedule. They walk real streets using the nav graph, open doors (door anim + SFX), and are inside their home asleep at night (their windows go dark).
- Each named NPC has a unique `CharacterAppearance` + outfit set (no two share hair style + hair color + outfit color).

### 10.2 Ambient Townsfolk (25–40 at a time)
- **Client-side deterministic cosmetic simulation** (seeded by world time; identical across clients; zero network cost). Rendered with the same rig as named NPCs using pooled outfits, LOD-culled outside the view.
- `≥ 10` archetypes with distinct outfits and props: porter (carries crate), sweeper (broom), shopper (basket), kids (run in pairs, play tag), gossiping pair (face each other, bubble barks), bench sitter, fisher (on bridges), lamplighter's apprentice, guard patrol pair, Sump laborer, flower girl, scholar with book.
- Idle activities are real animations or prop-holding poses (not just standing). `8+` barks per archetype (one-line overhead bubbles with voice blips at low volume, distance-attenuated).
- Population curve: dawn `15`, day `30–40`, dusk `25` (tavern crowd), night `5–8` (watch, drunks, Sump night-owls).

### 10.3 Animated Set Dressing (all looping, wind-synced with the foliage shader where relevant)
- Chimney smoke (every building with a lit hearth by schedule), laundry flapping, water wheel turning, hanging signs swinging, bunting flutter, canal boats drifting along a canal loop, steam vents puffing, clock-tower hands showing real in-game time, fountain water, forge sparks, tavern door swinging, banners, butterflies over gardens, fireflies at night, falling cherry petals near cherry trees.

---

## 11. Navigation & Wayfinding
- NPC nav graph generated from the layout `paths` layer + walkable tiles; NPCs keep to sidewalks/lane edges, cross at crossings, use stairs/bridges, never clip through buildings, props, or water, and yield to each other (simple local avoidance).
- `≥ 8` signposts at key junctions naming districts and gates (readable).
- `[M]` map + minimap render the authored town: streets, water, building footprints (roof colors), district labels, shop icons for every enterable shop, gate icons. No grey slabs.
- District entry banner (existing biome-banner style) when entering each district.

---

## 12. Dialogue, Portraits & Cinematic Mode

### 12.1 Portraits (fixes the Elara mismatch)
- `tools/sprite-studio/blender/city/bake_portraits.py` renders a **3/4 head-and-shoulders bust** of each named NPC from the **same player rig, same `CharacterAppearance`, same outfit** as their world sprite: `128×128`, sel-out outline, warm rim light.
- Frames per NPC: `6` expressions (`neutral`, `happy`, `sad`, `angry`, `surprised`, `thinking`) × mouth `closed/open` + `1` blink frame per expression. Rig needs face shape keys or swappable face textures — add them to the player rig if missing.
- Portrait atlas manifest stores the appearance hash used for the bake. **Test fails** if any NPC's portrait hash ≠ the hash of their roster appearance used by the world sprite.
- `dialoguePortrait.ts` rectangle painter is deleted. Portrait canvas plays mouth flaps synced to voice blips and blinks every `2–5s`.
- Dialogue lines carry an `emotion` tag; portrait switches expression per line.

### 12.2 Dialogue Content Minimums (per named NPC)
- `6+` greetings varied by: time of day, weather (Phase 11-ready hook), affinity tier, met/unmet.
- `3–5` topics: *Who are you?*, *Work*, *Town gossip* (rotating pool), *Personal thread* (affinity-gated, `3` beats), *Quest topic* when relevant.
- `≥ 3` world-reactive lines: floor countdown state, recent floor boss kill, equipped gear rarity/weapon.
- No line repeats back-to-back for the same player; gossip rotates.
- Shopkeepers: **Shop** is always choice `1`. Services (rest, forge, bounties, stash, housing, minigames) are direct choices.
- Every NPC has `≥ 1` night-only line (e.g., at the tavern or knocking reply).

### 12.3 Gifting Fixes
- Gift picker lists only items tagged giftable; never equipped weapons/armor/tools; never quest items.
- Each NPC has `loved` / `liked` / `neutral` / `disliked` item sets with **unique** response lines per tier (not generic).

### 12.4 Bugs That Must Be Fixed
- Line text duplicated in the typewriter box (Elara: "*Wildflowers thrive in the plaza loam.*" ×2).
- Townsfolk show only `Farewell`.
- Gift button offers the equipped Wooden Spear.
- Cinematic zoom (`~1.45×`), midpoint framing, letterbox bars, and speaker-faces-player must be **visibly** working; e2e asserts camera zoom delta and letterbox elements present.

---

## 13. Occlusion & Depth
- Buildings render as y-sorted layers (`base`, `upper`, `roof`, `overhang`). When the player (or a talking NPC) is behind a building's `upper`/`roof` bounds, those layers ease to `alpha 0.35` in `≤ 150ms` and back when clear.
- Hidden characters get a soft outline silhouette (player always; named NPCs within `6` tiles).
- Player can stand **under** awnings/balconies and in doorways with correct draw order; bridges and arches have over/under layers (walk under an arch, walk over a bridge, boats pass under bridges).
- Roof-fade interiors fade `roof` + `upper` to `0.12` when inside (Phase 9 behavior kept).

---

## 14. Lighting & Time of Day
- **Day**: warm sun; baked shadow footprints align with the in-game sun direction; long shadows morning/evening.
- **Dusk**: golden grade; **Helena** walks her route lighting lamps one by one (lamp light fades in as she reaches each lamp); shop windows switch on.
- **Night**: emissive window masks per building with per-window schedules (homes dim at bedtime `22:00–23:30`, tavern lit until `02:00`, bakery lit pre-dawn `04:30`); brass lamps cast warm pools; Sump chem-glow teal/green pools; canals reflect lamplight; fireflies over gardens; stars visible over bell tower overlook.
- **Interiors**: light shafts through windows by time of day; hearth/candle point lights.
- **Weather hook (Phase 11)**: wet-surface masks on cobbles/flags/boardwalk, puddle spots, and an `umbrella` NPC prop variant are authored now; activation waits for Phase 11 rain.
- Point-light budget respected per chunk (§16).

---

## 15. Town Soundscape (voices stay exactly as shipped)
- District ambience beds crossfading by zone: Market murmur + vendor calls, Anvil clangs + bellows, Canalside water lapping + gulls + muffled tavern music near the door, Civic birdsong + fountain + distant bell, Hearthstone domestic sounds (dishes, a dog bark, kids), Sump drips + steam hiss + distant machinery + rats.
- Spatial point emitters at sources (fountains, forge, water wheel, steam vents, busker-less music from tavern windows).
- Bell tower chimes the hour. Shop door bell SFX on enter. Footsteps per surface: cobble, flagstone, plank, grass, gravel, iron grate, puddle.
- Night variants of every bed; volume ducks during dialogue.
- **Authored soundtrack (Town Editor)**: `TownMapDocument.audio` assigns music + ambient-sound playlists to Inside Town, Outside Town (exploration), and each building interior (via its door `interiorId`), plus Combat and Boss music overrides. Each playlist opens on its ★ primary track, then randomly queues the pool with seamless crossfades; files live in the repo `assets/music/` library (dev serves all of them; production builds ship only tracks the map references). Settings → Audio exposes separate `Music`, `Ambient` (wind/birds/crickets/district beds), and `SFX` sliders.

---

## 16. Performance & Mobile Budgets
- Desktop `1280×720`: median ≥ `55 FPS`, p5 ≥ `45 FPS` walking a scripted route through all 7 districts at day and night.
- Mobile `390×844` (Playwright mobile profile): median ≥ `40 FPS`, no frame > `100ms` during district transitions.
- City texture atlases ≤ `64 MB` GPU memory total; buildings batched in atlases (no per-building texture binds).
- ≤ `24` dynamic point lights in view; window glow is emissive texture, not point lights.
- Ambient townsfolk + critters: simulated only within `1.5×` view radius; pooled sprites; ≤ `40` rig instances drawn.
- Chunk generation for any town chunk ≤ `8ms` on desktop.

---

## 17. Floors, Edge Contracts & Legacy Migration

### 17.1 Floor Scope
- `generateFloorChunk` stamps Havenhold **only when `floorNumber === 1`**. Floors ≥ `2` call a reserved `generateFloorOutpostChunk` hook (returns wilderness for now; out of scope).

### 17.2 Edge Contracts
- Layout file declares where the river enters/exits and where the `3` gate roads leave the box. `biomeSampler.ts` forces river continuity and dry dirt roads for `≥ 24` tiles beyond each contract point; no cliff or deep water blocks a gate exit; biome blending at the box edge (no hard seam between town box and forest).

### 17.3 Legacy Removal
- Delete `256×256` constants, `isAvenueTile`, `CITY_CUTAWAY_COTTAGES`, hard-coded prop coordinate arrays, `sampleInsideCityGround` fallback, and the old wall ring. Remove old `.webp` assets that are no longer referenced (content-integrity must show `0` orphans).
- Tests that pinned coordinates (`chunkGenerator.test.ts`, `collision.test.ts`, `combatSim.test.ts`, `combatRules.test.ts`, `safeRoomLayout.test.ts`, `survivalRules.test.ts`, `hubSim.test.ts`, wildlife/stealth/survival sims, `e2e/helpers/phase8Helpers.ts`, `e2e/phase-8.spec.ts`) are rewritten to read `cityAnchors.*`. "Is in sanctuary" checks use the layout outline, not a square.
- Re-home every Phase 9 location reference (mysteries, secrets, minigames, guards): Appendix C.

---

## 18. Requirement Traceability Table

| ID | Domain | Measurable Requirement & Pass Criteria | Verification Layer(s) | Automated Test Target |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-P14-01` | Layout File | `havenholdLayout.json` loads through a typed parser with all `8` layers; every tile inside the outline has an explicit surface; `0` implicit/default surfaces; unassigned tile = load error. | `unit` | `packages/content/src/city/layout/havenholdLayout.test.ts` |
| `REQ-P14-02` | Footprint | Town fits `x, y ∈ [-64, 63]` with an irregular outline (no straight edge > `20` tiles); building footprints `45–60%`, walkable paved `25–40%`, and lawn/beds ≥ `15%` of land inside the outline; water `8–15%` of inside tiles. | `unit` | `packages/content/src/city/layout/havenholdLayout.test.ts` |
| `REQ-P14-03` | Street Network | Straight runs ≤ `14` tiles; ≤ `2` four-way crossings; ≥ `12` alleys (≥ `4` dead-end with reward, ≥ `3` under arch/bridge); ≥ `6` loops; ≤ `4` plazas each ≤ `14×14`; ≥ `40%` non-rectangular or rotated footprints. | `unit` | `packages/engine/src/world/city/layout/streetNetwork.test.ts` |
| `REQ-P14-04` | Reachability | `100%` BFS reachability from `spawn` and all `3` gates to every door stoop and named anchor across all `3` elevation levels. | `unit`, `sim` | `packages/engine/src/world/city/layout/townReachability.test.ts` |
| `REQ-P14-05` | Terraces & Water | `3` elevation levels with drawn retaining walls; ≥ `6` stairways, ≥ `2` ramps, `1` funicular; river + `2–3` canals; ≥ `5` bridges incl. arched stone, wooden, and iron types with over/under passage. | `unit`, `visual` | `packages/engine/src/world/city/layout/townReachability.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-06` | Districts | All `7` districts exist as named zones containing every required building and space listed in §3.3. | `unit` | `packages/content/src/city/layout/havenholdLayout.test.ts` |
| `REQ-P14-07` | Surfaces | `12` surface materials with ≥ `4` variants each; autotiled transitions exist for every adjacent material pair present in the layout; curbs, coping, and retaining faces render. | `unit`, `visual` | `packages/client/src/render/textures/city/townSurfaces.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-08` | Wear Decals | Rule pass places ≥ `1` wear/life decal per `6` walkable tiles; no identical tile+decal combination repeats within any `6×6` window. | `unit` | `packages/engine/src/world/city/dressing/townDressing.test.ts` |
| `REQ-P14-09` | Kit Library | `kit_architecture.blend`, `kit_props.blend`, `kit_foliage.blend` exist (Git LFS tracked) and their exported asset index meets every minimum in §6.1–§6.3. | `static` | `tests/integration/cityKitIntegrity.test.ts` |
| `REQ-P14-10` | Building Recipes | ~`70–76` recipe JSONs validate against the schema; adjacent buildings never share the `{roofStyle, roofMaterial, wallMaterial, floors}` tuple; ≥ `25` distinct silhouettes; every enterable building has a unique sign. | `unit` | `packages/content/src/city/buildings/buildingRecipes.test.ts` |
| `REQ-P14-11` | Bake Pipeline | `city:bake` is deterministic (byte-identical rebake); `--only` rebakes one building in `< 60s`; `--kit` rebakes all dependents; every building emits color, normal, depth, emissive, shadow, and `4` occlusion layers. | `static` | `tests/integration/cityBakeIntegrity.test.ts` |
| `REQ-P14-12` | Pixel Density | Every city sprite is authored at exactly `48 px/tile`, palette-locked, sel-out outlined, and mounted without runtime scale factors other than camera zoom. | `static`, `unit` | `packages/client/src/render/textures/city/cityManifest.test.ts` |
| `REQ-P14-13` | Props & Foliage | ≥ `140` prop models and ≥ `35` foliage models are in the manifest and each is placed at least once in the town or an interior. | `static` | `tests/integration/cityKitIntegrity.test.ts` |
| `REQ-P14-14` | Dressing Rules | Every rule in §7 is a deterministic pure function; door stoops stay clear; alleys keep ≥ `1` and lanes ≥ `2` clear walkable tiles; hand-placed dressing overrides rules. | `unit` | `packages/engine/src/world/city/dressing/townDressing.test.ts` |
| `REQ-P14-15` | Doors | Every building has ≥ `1` door; ~`22` enterable; remaining locked doors meet the §8.1 reason distribution; every door shows a state-icon prompt. | `unit`, `sim` | `packages/game-server/src/sim/city/doors/townDoors.test.ts` |
| `REQ-P14-16` | Door Responses | Each lock reason returns its message; knocks return resident barks by schedule or "No one answers"; shops flip to `closed-hours` outside hours; key/quest unlocks persist per account. | `sim`, `e2e-desktop` | `packages/game-server/src/sim/city/doors/townDoors.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-17` | Interiors | All ~`22` enterable spaces exist with Appendix B contents, ≥ `1` readable, ≥ `1` animated element, keeper per schedule, and exit to the exact exterior stoop. | `unit`, `sim` | `packages/engine/src/world/city/interiorLayouts.test.ts` |
| `REQ-P14-18` | Roof Fade | Entering a 1-room building fades `roof`/`upper` to `0.12` and reveals a furnished room; leaving restores within `≤ 150ms`. | `e2e-desktop`, `visual` | `e2e/phase-14.spec.ts` |
| `REQ-P14-19` | Readables | ≥ `40` readables across the categories in §9; notice boards rotate daily from a pool ≥ `30`; readables open the parchment UI. | `unit`, `sim` | `packages/content/src/city/interactions/townInteractions.test.ts` |
| `REQ-P14-20` | Critters | `6` critter species with pet/feed/scatter/follow/shoo/flee behaviors; feeding consumes `1` item server-side; petting cooldown `10s`; daily mood buff once per day. | `sim`, `e2e-desktop` | `packages/game-server/src/sim/city/life/townLife.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-21` | Street Vendors | `6` open-air vendors open a compact buy panel without entering a building and pack up/leave at dusk per schedule. | `sim`, `e2e-desktop` | `packages/game-server/src/sim/city/vendors/streetVendors.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-22` | Small Jobs | `4` repeatable chores (delivery, sweeping, watering, fish crate) enforce daily caps, pay `5–20g` atomically, and persist across restarts. | `sim` | `packages/game-server/src/sim/city/jobs/townJobs.test.ts` |
| `REQ-P14-23` | Hidden Routes | `12` re-homed secrets + `6` loose-brick stashes + rooftop cat path + sewer route are reachable and award once per account. | `sim`, `e2e-desktop` | `packages/game-server/src/sim/city/citySim.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-24` | Named Roster | ~`30` named NPCs each have unique appearance+outfit, home/work/leisure anchors, `day/dusk/night/sleep` schedules, use doors, and sleep indoors with dark windows. | `unit`, `sim` | `packages/content/src/city/cityCatalog.test.ts`, `packages/game-server/src/sim/city/life/townLife.test.ts` |
| `REQ-P14-25` | Ambient Townsfolk | Deterministic client-side sim spawns `25–40` ambient townsfolk per the time-of-day curve from ≥ `10` archetypes with prop poses and `8+` barks each; identical across clients for the same world time. | `unit` | `packages/client/src/render/world/city/ambientTownsfolk.test.ts` |
| `REQ-P14-26` | Animated Dressing | Chimney smoke, laundry, water wheel, swinging signs, bunting, drifting boats, steam vents, fountain, forge sparks, petals, butterflies, fireflies, and a clock showing in-game time all animate. | `e2e-desktop`, `visual` | `e2e/phase-14.spec.ts` |
| `REQ-P14-27` | Navigation | NPCs path along the nav graph, use stairs/bridges/doors, never overlap buildings/water/blocking props, and avoid each other across a `24h` simulated day. | `unit`, `sim` | `packages/engine/src/world/city/navigation/townNavigation.test.ts` |
| `REQ-P14-28` | Wayfinding & Map | ≥ `8` readable signposts; `[M]` map and minimap draw streets, water, roof-colored footprints, district labels, shop and gate icons; district entry banners fire. | `e2e-desktop`, `e2e-mobile`, `visual` | `e2e/phase-14.spec.ts` |
| `REQ-P14-29` | Portrait Bake | Every named NPC has a `128×128` rig-baked bust atlas with `6` expressions × mouth open/closed + blink. | `static` | `tests/integration/cityBakeIntegrity.test.ts` |
| `REQ-P14-30` | Portrait Drift | Portrait manifest appearance hash equals each NPC's roster appearance hash; the rectangle painter is removed; mouth flaps sync to voice blips. | `unit` | `packages/client/src/ui/dialogue/dialoguePortrait.test.ts` |
| `REQ-P14-31` | Dialogue Coverage | Every named NPC has `6+` greetings, `3–5` topics, ≥ `3` world-reactive lines, ≥ `1` night line, emotion tags on every line, and no back-to-back repeats. | `unit` | `packages/content/src/city/dialogue/dialogueCoverage.test.ts` |
| `REQ-P14-32` | Gifting & Dialogue Bugs | Gift picker lists only giftable non-equipped items; unique loved/liked/neutral/disliked lines per NPC; no duplicated typewriter text; townsfolk offer topics beyond Farewell; shopkeepers list Shop first. | `unit`, `e2e-desktop` | `packages/content/src/city/dialogue/dialogueCoverage.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-33` | Cinematic Mode | Talking zooms camera ≥ `1.4×` toward the player/NPC midpoint, shows letterbox bars, and turns the NPC to face the player on desktop and mobile. | `e2e-desktop`, `e2e-mobile` | `e2e/phase-14.spec.ts` |
| `REQ-P14-34` | Voice Protection | `voiceSynth.ts` cadence, pauses, inflection, per-NPC profiles, and node cleanup behave exactly as shipped; new NPCs get distinct voice profiles. | `unit` | `packages/client/src/audio/voiceSynth.test.ts` |
| `REQ-P14-35` | Occlusion | Building `upper`/`roof` layers fade to `0.35` within `≤ 150ms` when they cover the player or a talking NPC; hidden characters get silhouettes; awnings, doorways, arches, and bridges sort correctly. | `unit`, `e2e-desktop`, `visual` | `packages/client/src/render/world/city/buildingOcclusion.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-36` | Lighting | Lamplighter lights lamps along her dusk route; per-window emissive schedules switch on/off; chem-glow, canal reflections, light shafts render; wet-surface masks exist for Phase 11. | `unit`, `e2e-desktop`, `visual` | `packages/client/src/render/world/city/windowLightSchedule.test.ts`, `e2e/phase-14.spec.ts` |
| `REQ-P14-37` | Soundscape | District ambience beds crossfade by zone, spatial emitters play at sources, the bell chimes hourly, footsteps match all surface materials, and ambience ducks during dialogue. | `unit` | `packages/client/src/audio/townSoundscape.test.ts` |
| `REQ-P14-38` | Floor Scope & Edges | Havenhold generates only on Floor 1; river and `3` gate roads continue ≥ `24` tiles past edge contracts with no cliff/deep-water block and no visible biome seam. | `unit` | `packages/engine/src/world/chunkGenerator.test.ts`, `packages/engine/src/world/city/layout/edgeContracts.test.ts` |
| `REQ-P14-39` | Legacy Migration | Old `256×256` constants, grid helpers, coordinate arrays, and unused assets are removed (`0` orphans); coordinate tests read `cityAnchors`; all Phase 9 systems pass at their new homes. | `static`, `unit`, `sim` | `scripts/verify/content-integrity.mjs`, `packages/game-server/src/sim/city/citySim.test.ts` |
| `REQ-P14-40` | Performance | §16 budgets hold on the scripted all-district route at noon and night on desktop and mobile with zero WebGL errors. | `e2e-desktop`, `e2e-mobile` | `e2e/phase-14.spec.ts` |
| `REQ-P14-41` | Gate Evidence | `artifacts/town-gates/G1..G6/` each contain the 12 viewpoints × noon/22:00 × desktop/mobile × HUD on/off, and G4 includes the filled Appendix F checklist. | `visual` | `e2e/phase-14.spec.ts` |
| `REQ-P14-42` | Offline Parity | Solo offline preview mirrors doors, knocks, interiors, readables, critters, vendors, jobs, secrets, NPC schedules, and dialogue. | `e2e-desktop` | `e2e/phase-14.spec.ts` |
| `REQ-P14-43` | Rounded Tile Transitions | Distinct surface transitions (both inside concave and outside convex corners) render rounded curves with crisp material border/curb edging at `elev >= 0`. | `unit`, `visual` | `packages/client/src/render/world/tileBuilder.test.ts`, `tests/headed-qa/` |
| `REQ-P14-44` | Detailed Chandeliers | `furn-chandelier-brass` depicts an ornate multi-arm wrought-brass chandelier with wax candles/flames, rendered at scaled ceiling size with DOF blur. | `visual` | `tests/headed-qa/` |
| `REQ-P14-45` | Guild Hall Vault | Guild Hall (`interior:guild`) contains a single prominent double-wide personal stash chest instead of duplicate stashes. | `unit`, `visual` | `packages/engine/src/world/city/interiorLayouts.test.ts` |
| `REQ-P14-46` | Interior Exit & Compass | Exiting any pocket interior notifies `"Returned to Newbury"`; top-right location compass shows concise building title only outdoors/indoors without `"Safe"`, `"Interior"`, or town prefix; `"Guild Hall & Vault"` renamed to `"Guild Hall"`; player-facing town renamed to **Newbury**. | `unit`, `visual` | `packages/client/src/ui/map/mapPinRenderer.test.ts` |
| `REQ-P14-47` | Solid Shops & Stalls | Roof-fade walk-in shops are removed (`0` walk-through houses); `sera-bakery`, `greenleaf-apothecary`, `posy-florist` are solid buildings paired with outdoor stalls/carts. | `unit`, `visual` | `packages/engine/src/world/city/buildingPolygonCollision.test.ts` |
| `REQ-P14-48` | Full-Screen Quest Board | Quest / Bounty modal renders full-screen (`min(1220px, 94vw) × min(800px, 90dvh)`), large sans-serif text, illustrated badges, non-truncated titles, pre-accept objectives & rewards, and clean action bar layout. | `unit`, `visual` | `packages/client/src/ui/hub/bountyModal.test.ts`, `tests/headed-qa/` |
| `REQ-P14-49` | Camera Snap & Join Preload | Camera snaps to player spawn/teleport/zone-change position immediately without panning from `(0, 0)`; loading preloader warms town raster and NPC spritesheets before title dismiss. | `unit`, `visual` | `packages/client/src/render/world/sceneCamera.test.ts` |
| `REQ-P14-50` | Unarmed Hotbar Toggle | Re-pressing `[1]`–`[9]` or re-clicking the active hotbar slot deselects to `selectedHotbar = -1` (unarmed), and clicking/pressing again re-equips cleanly. | `unit`, `sim` | `packages/game-server/src/sim/worldSim.test.ts` |
| `REQ-P14-51` | Cohesive Multi-Tile Stairs | Multi-tile N/S/E/W stairs join cleanly across inner tiles with outer-only curbs/shadows, zero top-edge gray artifact, and ground-level `zIndex` beneath actor feet. | `unit`, `visual` | `packages/client/src/render/world/stairPainter.test.ts`, `tests/headed-qa/` |
| `REQ-P14-52` | Crisp World Text Guard | All world-space floating text (e.g. `"Axe chops faster"`) uses `createCrispWorldText`; static guard test fails if any other renderer file instantiates `new Text(`. | `static`, `unit` | `packages/client/src/render/world/crispWorldText.test.ts` |
| `REQ-P14-53` | Visible Target Ring | Yellow interaction target highlight renders inside `layers.ysort` above ground strips and beneath target actors/critters (`targetZ - 1`). | `unit`, `visual` | `tests/headed-qa/` |
| `REQ-P14-54` | Grand Animated Fountain | Central town fountain renders as a large multi-tier multi-spout centerpiece with animated water arcs, ripples, and mist sparkles. | `visual` | `tests/headed-qa/` |
| `REQ-P14-55` | Polygon Building Y-Sort | Building occlusion & Y-sort evaluate exact polygon south/north edges (`southEdgeYAt`) so chamfered/diagonal buildings never fade or draw over players south of them (e.g. `-39, 8`). | `unit`, `visual` | `packages/client/src/render/world/city/buildingOcclusion.test.ts` |
| `REQ-P14-56` | Y-Sorted Trees & Audit | Trees sort in `layers.ysort` by trunk base and zero dressing props overlap buildings, doors, walls, or clip near `-29, -44`. | `unit`, `visual` | `packages/engine/src/world/city/dressing/townDressing.test.ts` |
| `REQ-P14-57` | Deeper Moat & Swim-Jump | Town banks sit at `elev >= 1` while moat/river sits at `elev = 0`; swimming jump (stamina `28`) lets players leap up a 1-tile ledge out of the moat. | `unit`, `sim` | `packages/engine/src/player/jumpPhysics.test.ts` |
| `REQ-P14-58` | Door-Walking NPCs | NPCs transitioning between overworld and pocket interiors walk to the real door stoop, pause briefly, spawn at the interior doorway, and walk to their seat (`0` teleports). | `unit`, `sim` | `packages/engine/src/world/city/navigation/npcRouteSim.test.ts` |
| `REQ-P14-59` | Pairwise NPC Separation | Moving and stationary NPCs in all zones enforce `>= 0.85` tile separation with non-overlapping schedule waypoints across `24h`. | `unit`, `sim` | `packages/engine/src/world/city/navigation/npcRouteSim.test.ts` |
| `REQ-P14-60` | Perimeter Walls & Lot Audit | Fortified town wall surrounds all dry sides of Newbury with padded walkways (`>= 1` tile clearance from buildings/water), `0` polygon overlaps across all `105` buildings, and `105` dry south doors. | `unit`, `static` | `packages/content/src/city/layout/havenholdLayout.test.ts` |
| `REQ-P14-61` | NPC Schedule & Writing Audit | Vendors stand at shop stalls during open business hours and refuse shop actions while off-duty at the tavern; tavern drinkers wake late, sway at night, and progress through sobriety dialogue stages with grounded Newbury lore. | `unit`, `sim` | `packages/content/src/city/dialogue/dialogueCoverage.test.ts` |
| `REQ-P14-62` | Menu Cursor & Centered Modals | Active menus/dialogs/modals force arrow cursor (`"default"`) with hand cursor on buttons; all full-screen overlays and monument plaques are horizontally dead-centered. | `unit`, `visual` | `packages/client/src/ui/dom/gameCursor.test.ts`, `tests/headed-qa/` |
| `REQ-P14-63` | `[E]`/`[F]` Branching Dialogue | `[E]` closes dialogue; `[F]` skips typing or selects highlighted option (showing right-aligned `[F]` badge); NPC greeting types out before revealing tight contextual options that prune used topics and unlock follow-ups. | `unit`, `visual` | `packages/client/src/ui/dialogue/dialogueModal.test.ts` |
| `REQ-P14-64` | Non-Lethal Sparring Dummy | Sparring training dummy telegraphs and swings with block/parry feedback but inflicts `0` HP damage (unblocked or blocked). | `unit`, `sim` | `packages/game-server/src/sim/dummySim.test.ts` |

### Wave 10 Status & Remaining Work (Paused Pending Town Map Editor)

**Shipped & Committed on `feat/havenhold-living-town`**:
- Waves 1–9 (`ea6c709a`–`809d0464` + cliff/L-sort fix): Newbury & Guild Hall renames, solid buildings + outdoor stalls (0 walk-in roof-fade houses), full perimeter walls, deeper moat + swim-jump, rounded tile transitions & borders, cohesive stairs, `createCrispWorldText` guard, polygon Y-sort/occlusion (without lowering L-cutout building `zIndex` behind terrain pads) + cliff-seam retaining wall fix beside lower buildings, Y-sorted trees, ornate chandelier (dedicated wind-free parallax `ceiling` layer with zero squeeze/ripple), global above-target `[E]` prompts, instant camera snap + preloader warm, toggleable unarmed hotbar, full-screen Bounty Board, centered readable plaques, forced menu cursor, 0-damage sparring dummy, door-walking NPCs, pairwise separation, `[E]`/`[F]` progressive dialogue, and Floor 1 collapse disabled (`FLOOR_1_COLLAPSE_DISABLED = true` across engine/server/offline/HUD/storm).

**Remaining Work (to resume after Town Map Editor ships)**:
1. **Newbury Layout Rebuild (via Town Map Editor) + Full Blender Rebake**:
   - Re-proportion exterior building footprints to favor East–West length over North–South depth (`W > H`) while keeping exterior footprints 1:1 with baked Blender visuals (pocket interiors stay generous inside).
   - Leave generous pure-grass clearance north of every building — with extra north clearance above tall 2–3 story buildings — so zero doors, roads, or props are covered by overhanging roofs.
   - Sync `havenholdRecipes.json`, `npcRoster.ts` waypoints, `ambientTownsfolk.ts` walkers/critters, curated dressing props (`townDressingRules.ts`, `townDressingDistricts.ts`), add north-roof shadow exclusion in `townDressing.ts`, and re-bake with `npm run city:bake -- --buildings-only`.
2. **Post-Relayout QA, Visual Audit & Phase 14 Exit Gate**:
   - Update `havenholdLayout.test.ts` (including a real `sprite-manifest.json` 0-hidden-doors guard), `tests/headed-qa/` tour/door lookups, and `e2e/phase-14.spec.ts` progressive `[F]` dialogue + visual screenshot captures.
   - Run `npm run build`, `npm run qa:headed`, `npm run qa:art-audit`, and visually inspect updated screenshots (`>= 9/10`, `>= 58` median / `>= 50` p5 FPS).
   - Add `REQ-P14-65..68` rows to the §18 traceability table, align `REQ-P14-43..68` test paths & tags, update remaining colocated `README.md`s, and pass `npm run verify:phase -- phase-14`.

---

## 19. Phase Exit Gate

Phase 14 may be marked `✅ Complete` only when **all six human gates (G1–G6) are approved by Austin in chat** AND `npm run verify:phase -- phase-14` exits `0` per [VERIFICATION-GATE.md](../VERIFICATION-GATE.md) with all `64` requirements (`REQ-P14-01`..`REQ-P14-64`) passing. Automated green without Austin's G4 and G5 approval is **not** completion.

---

## Appendix A — Building Roster (~76 buildings; G1 may adjust ±6 with Austin's approval)

### A.1 Enterable (22)
| # | Building | District | Interior Type | Keeper / Resident | Hours |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | *The Rusty Flagon* | Canalside | Pocket (taproom, stage, cellar, upstairs rooms implied) | Barnaby | `10:00–02:00` |
| 2 | *The Iron Anvil* | Anvil Row | Pocket (forge hall + back store) | Bramwell | `07:00–19:00` |
| 3 | *The Gilded Scale* | Lantern Market | Pocket (shop floor + vault room) | Valeria | `08:00–20:00` |
| 4 | *The Artisan's Workshop* | Anvil Row | Pocket (workbench hall + lumber loft) | Clara | `07:00–19:00` |
| 5 | *Guild Hall & Vault* | Civic Heights | Pocket (grand hall, bounty wing, vault wing) | Elder Thorne | always |
| 6 | Player Cottage | Hearthstone Row | Pocket (furnishable, per account) | Player | owner |
| 7 | Bakery | Lantern Market | Roof-fade (ovens, counter, flour sacks) | Sera | `04:30–14:00` |
| 8 | Apothecary/Herbalist | Civic Heights | Roof-fade (drying herbs, jars, still) | Elara | `08:00–18:00` |
| 9 | Tailor & Dyer | Anvil Row | Pocket (fitting room + dye vats yard) | Madame Ottoline | `09:00–18:00` |
| 10 | Artificer's Clockworks | Anvil Row | Pocket (gear-wall shop + tinkering bench) | Ilsa Brassfeather | `09:00–19:00` |
| 11 | Bookshop/Library | Civic Heights | Pocket (stacks, reading nook, mezzanine stair) | Vesper | `09:00–21:00` |
| 12 | Florist & Seed | Lantern Market | Roof-fade + glass greenhouse annex | Posy | `07:00–17:00` |
| 13 | Fishmonger | Canalside | Roof-fade (ice trays, hanging fish, canal hatch) | Gill Harrow | `05:00–13:00` |
| 14 | Tea House | Lantern Market | Pocket (tea room + walled courtyard garden) | Auntie Wren | `08:00–20:00` |
| 15 | Bathhouse | Civic Heights | Pocket (steam pools, changing room) — grants a buff | Halden | `06:00–22:00` |
| 16 | Pawnbroker/Fence | The Sump | Pocket (front counter + hidden back room) | Silas Vane | `12:00–04:00` |
| 17 | Old Finn's Cottage | Hearthstone Row | Roof-fade | Old Finn | home by schedule |
| 18 | Greta's Estate Office & Home | Hearthstone Row | Pocket (office + parlor) | Greta | `09:00–17:00` office |
| 19 | Helena's Lamplighter Loft | Hearthstone Row | Roof-fade (ladders, wick spools, lamp oil) | Helena | home by schedule |
| 20 | Marcus's Mason House | Hearthstone Row | Roof-fade (stone samples, chisels) | Marcus | home by schedule |
| 21 | Pip's Family Home | The Sump | Roof-fade (cramped, bunk beds, kettle) | Pip + family | home by schedule |
| 22 | Garrison Barracks | Garrison Gate | Pocket (bunk hall + Aldric's quarters + armory) | Commander Aldric | always |

### A.2 Locked (~54) — per district targets
| District | Count | Lock Reason Mix (examples) |
| :--- | :--- | :--- |
| Lantern Market | `8` | Private flats over shops (`5`), Clock Tower interior key-locked (`1`), Guild Exchange members-only (`1`), renovation with scaffolding (`1`) |
| Anvil Row | `7` | Warehouse key-locked (`2`), Smiths' Lodge members-only (`1`), private (`3`), condemned burnt workshop (`1`) |
| Canalside | `5` | Boathouse key-locked (`1`), private (`3`), lock-keeper's hut quest-locked (`1`) |
| Civic Heights | `5` | Magistrate's Court members-only (`1`), Observatory quest-locked (`1`), private villas (`3`) |
| Hearthstone Row | `16` | Private residences (`14`), renovation (`1`), haunted-rumor house quest-locked (`1`) |
| The Sump | `10` | Condemned (`3`), flophouse private (`2`), chem-works "Keep Out" key-locked (`1`), smugglers' den quest-locked (`1`), private shacks (`3`) |
| Gate Quarters | `3` | Mill (Bertram's working mill, private, knock reply), granary key-locked, Bridge Gate toll house (renovation or members-only) |

---

## Appendix B — Interior Content Minimums (each also meets §8.2)
| Interior | Must Contain |
| :--- | :--- |
| Rusty Flagon | Bar counter + taps + bottle wall, ≥ `6` tables w/ chairs, stage + Lyric at dusk, hearth, dice table, cellar hatch + ledger readable, ≥ `4` patrons at dusk, notice board |
| Iron Anvil | `2` forges with animated coals, anvil, quench trough, weapon racks, ore crates, grindstone, Bramwell's treatise readable |
| Gilded Scale | Display counters, shelved goods, rugs, ledger desk readable, VIP lockbox, window display |
| Artisan's Workshop | `2` workbenches, craft rack, lumber loft stair, sawdust decals, Clara's sketch readable |
| Guild Hall & Vault | Bounty board, guide desk, `3` stash chests, archive shelves + readable, banners, chandelier lights |
| Player Cottage | Phase 9 housing grid + furniture catalog, window light shafts, hearth |
| Bakery | `2` ovens glowing, bread racks, flour sacks, counter, cat by oven, daily menu readable |
| Apothecary | Hanging herb bundles, jar shelves, alembic/still with bubbling animation, mortar & pestle counter |
| Tailor & Dyer | Mannequins, fabric bolts, mirror, dye vats yard with steaming color pools, cosmetics shop panel |
| Artificer's Clockworks | Gear wall with animated gears, pendulum clocks, tinkering bench with sparks, brass gadgets shelf |
| Bookshop/Library | Tall stacks, ladders, reading nook with candle, globe, lore readables (`≥ 3`) |
| Florist & Seed | Flower buckets, seed drawers, greenhouse annex with potted rows, watering cans |
| Fishmonger | Ice trays, hanging fish, scales, canal hatch with water, gull at window |
| Tea House | Low tables, tea service, steaming kettles, courtyard garden with small pond + koi |
| Bathhouse | Steam pools with animated steam, towels, changing screens, tiled floor, buff service |
| Pawnbroker/Fence | Cluttered counter, curio shelves, caged valuables, hidden back room (quest/affinity unlock) |
| Named NPC homes (`5`) | Bed, table, hearth/stove, personal items reflecting the NPC (Finn's delver trophies, Helena's lamp oil, Marcus's stone samples, Greta's deeds, Pip's family bunks), ≥ `1` readable letter/diary |
| Garrison Barracks | Bunks, armory racks, map table, Aldric's quarters, training dummies, mess table |

---

## Appendix C — NPC Homes & Phase 9 Content Re-Homing

### C.1 Guards & Gates (4 cardinal gates -> 3 gates)
- **Watchman Kael** -> Garrison Gate (north). **Watchwoman Mira** -> Bridge Gate (south). **Sentinel Orin** -> Mill Gate (west). **Captain Garrick** -> Garrison Barracks second-in-command + wall patrol. **Corporal Doran** -> Sump/Canalside night patrol -> tavern at midnight. **Commander Aldric** -> Garrison sparring yard by day, barracks quarters at night.

### C.2 Mysteries
| Mystery | Old Locations | New Locations |
| :--- | :--- | :--- |
| `mystery-smugglers-cellar` | Tavern cellar, Tomas in Market Square, East Gate fence | Tavern cellar, Tomas at Canalside boat landing, the fence = **Silas Vane** (Pawnbroker back room) |
| `mystery-stolen-ingot` | Clara, Pip on Plaza, Northern Botanical cache | Clara, Pip in Lantern Market, cache in Civic Heights terraced gardens |
| `mystery-missing-watchman` | Orin at West Gate, Aldric at Barracks, Old Well in West Residential, Tavern | Orin at Mill Gate, Aldric at Garrison Barracks, courtyard well in Hearthstone Row, Tavern |
| `mystery-fountain-vault` | Plaques in Plaza, Guild Hall, East Garden | Plaques at the Lantern Market clock-tower fountain, Guild Hall, bell tower overlook |
| `mystery-cottage-deed` | Greta at West Cottage Row | Greta at her Hearthstone Row office; survey = Hearthstone well + neighbor Elara at the Apothecary |

### C.3 The 12 Secrets
| # | Secret | New Home |
| :--- | :--- | :--- |
| 1 | *Charter of Havenhold Walls* | Bell tower overlook plinth |
| 2 | *Barnaby's Watered-Ale Ledger* | Tavern cellar (unchanged) |
| 3 | *Bramwell's Tempering Treatise* | Iron Anvil back store |
| 4 | *Gilded Tariff Ledger* | Gilded Scale vault room |
| 5 | *Clara's Clockwork Sketch* | Artisan's Workshop loft |
| 6 | *First Dungeon Delver's Manifesto* | Guild archive |
| 7 | *Mason's Mark* | Garrison Gate tower inner stair |
| 8 | *Gardener's Midnight Seed Note* | Civic Heights terraced gardens |
| 9 | *Watchman's Chalk Tally* | Mill Gate guardhouse |
| 10 | *Forgotten Well Verse* | Hearthstone Row courtyard well |
| 11 | *Garrison Archery Record Board* | Garrison archery yard |
| 12 | *Hidden Rooftop Coin Cache* | End of the Sump rooftop cat path |

### C.4 Services & Minigames
- Bounty board: Guild Hall + `1` outdoor board in Lantern Market. Stash: Guild vault + player cottage. Workbench: Artisan's Workshop + `1` public bench in an Anvil Row yard. Tavern dice: Rusty Flagon. Archery challenge (Rowan): Garrison archery yard. Sparring (Aldric): Garrison sparring yard. Sanctuary Hearth + spawn: Lantern Market plaza edge (not blocking the clock-tower fountain).

---

## Appendix D — Asset Naming & Contact Sheet Format
- Asset ids are domain names in kebab-case: `wall-plaster-timber-corner-out`, `roof-mansard-copper`, `window-stained-round`, `prop-lamp-brass-tall`, `foliage-cherry-tree-large`. No branch, version, renderer, or pipeline words in ids.
- Contact sheet = one PNG per category: each asset at `1×` and `4×` nearest-neighbor, label, footprint grid, the player sprite for scale, a forest screenshot strip at the same scale, and the palette swatch row. Sheets live in `artifacts/town-gates/G2/`.

---

## Appendix E — The 12 Fixed Viewpoints
| ID | Viewpoint | Camera Anchor (layout `anchors`) | Must Show |
| :--- | :--- | :--- | :--- |
| V01 | Lantern Market plaza + spawn | `view.marketPlaza` | Clock-tower fountain, stalls, Gilded Scale, crowd, pigeons |
| V02 | Market stall street | `view.stallStreet` | Stall canopies, bunting, vendors, Bakery + Florist fronts |
| V03 | Anvil Row | `view.anvilRow` | Iron Anvil, workshop yard, canal edge, sparks/smoke |
| V04 | Canalside tavern terrace | `view.canalTerrace` | Rusty Flagon, terrace tables, arched bridge, boats, ducks |
| V05 | Civic Heights frontage | `view.civicFront` | Guild Hall, stained glass, statues, topiary |
| V06 | Terraced gardens + bell tower | `view.gardens` | Terrace beds, stairs, bell tower, butterflies |
| V07 | Hearthstone lane + player cottage | `view.hearthLane` | Winding lane, window boxes, cats, laundry courtyard |
| V08 | Sump alley | `view.sumpAlley` | Tight alley, pipes, steam, chem-glow, laundry, graffiti |
| V09 | Sump docks + sewer grate | `view.sumpDocks` | Boardwalk docks, river, Pawnbroker, grate |
| V10 | Mill Gate | `view.millGate` | Gatehouse, water wheel, farm road leaving town |
| V11 | Bridge Gate | `view.bridgeGate` | Fortified river crossing, toll house, river edge contract |
| V12 | Garrison Gate yard | `view.garrisonYard` | Barracks, archery + sparring yards, ridge road |

---

## Appendix F — Austin's Review Checklist (filled per district at G4, with a screenshot per line)

### F.1 Density (Decision D8)
- [ ] No `5×5` window of plain walkable paving anywhere except named plazas.
- [ ] Plazas ≤ `14×14`, each with a centerpiece + edge clutter.
- [ ] Every `3` tiles along every street edge has ≥ `1` detail.
- [ ] Every building front has ≥ `4` attached details (window box, sign, awning, lantern, ivy, steps, barrels...).
- [ ] ≥ `35%` of non-building tiles carry greenery (tufts, moss, vines, trees, hedges, beds, pots).
- [ ] Any `24×14`-tile view shows ≥ `3` NPCs or critters (daytime).

### F.2 Per Building
- [ ] Silhouette differs from both neighbors; roof/wall/palette tuple differs.
- [ ] Door is real and its state is obvious from the art (open shop, closed sign, boards, scaffolding).
- [ ] Sits on a plinth/stoop with contact shadow; no floating.
- [ ] Night: windows glow per schedule; chimney smoke when hearth lit.
- [ ] Occlusion fade + silhouette work when walking behind it.

### F.3 Per Street / Alley Segment
- [ ] Bends, jogs, or changes within `14` tiles; ends on a landmark.
- [ ] Surface has transitions, curb/edge strips, and wear decals; no visible tile repetition.
- [ ] Lighting rhythm correct for its type (High Street / lane / Sump).
- [ ] At least one thing to interact with or discover within any `10`-tile stretch.

### F.4 Per Interior
- [ ] Appendix B contents present; no `3×3` empty floor outside walkways.
- [ ] Keeper present in hours; readable present; animated element present.
- [ ] Light shafts by day, warm light by night.

### F.5 Per District Mood
- [ ] Reads as its district in a screenshot without labels (palette, materials, props, sound).
- [ ] Matches or exceeds the G3 golden block quality.
- [ ] Feels like the Arcane-cozy brief: compact, busy, verdant, warm (Sump: cramped, steamy, teal-lit, still lived-in).
