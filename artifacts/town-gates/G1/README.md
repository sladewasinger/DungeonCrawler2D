# Havenhold Living Town — Gate G1 (Greybox) Deliverable Report

> **Gate Status**: Ready for Austin's review and approval.
> **Spec Reference**: [Phase 14 — Havenhold Living Town Rebuild](../../../docs/phases/phase-14-havenhold-living-town.md) (§2 row G1, §3, §17, Appendix E)

---

## 1. Deliverables in `artifacts/town-gates/G1/`

1. **`overview.png`** (`1024×1024`, `8×` tile scale): Full top-down raster overview color-coded by surface material, terrace elevation (`0 / 1 / 2`), building roof colors, yellow/red door stoop markers, white anchors, and cyan viewpoint markers (`V01`–`V12`).
2. **`street-graph.png`** (`1024×1024`, `8×` tile scale): Street-network graph overlay color-coded by street kind (`high-street` yellow, `lane` cyan, `alley` pink, `stair` white, `ramp` lime, `funicular` purple, `bridge` orange, `pier` amber) with building footprints dimmed.
3. **96 In-Engine Viewpoint Captures** (`48` Desktop + `48` Mobile): `desktop-V01..V12-{noon,2200}-{hud-on,hud-off}.png` (`1280×720`) and `mobile-V01..V12-{noon,2200}-{hud-on,hud-off}.png` (`390×844`).
4. **Automated Layout & Reachability Report** (§2 below) and **One-Page Walk Narrative** (§3 below).

---

## 2. Automated Layout Test Report

Verified by `packages/content/src/city/layout/havenholdLayout.test.ts` (7 tests, including all `12` viewpoints and all overworld NPC waypoints), `packages/engine/src/world/city/layout/streetNetwork.test.ts` (5 tests), `packages/engine/src/world/city/layout/townReachability.test.ts` (4 tests), and `packages/engine/src/world/city/layout/edgeContracts.test.ts` (2 tests):

| Metric / Rule | Measured Result | Spec Target |
| :--- | :--- | :--- |
| Footprint box | `[-64, 63] × [-64, 63]` (`128×128`), irregular outline | `128×128`, longest straight edge ≤ `20` tiles |
| Unassigned inside tiles | `0` | `0` (no implicit default paving) |
| Buildings | `105` (`22` enterable, `83` locked) | ~`70–130` (`22` enterable) |
| Non-rectangular footprints | `47.6%` (`50 / 105`) | ≥ `40%` |
| Land-use ratios | Footprints `46.0%` of land · Paved `35.3%` · Green `17.8%` · Water `12.8%` of inside | `45–60%` / `25–40%` / ≥ `15%` / `8–15%` |
| Street straight runs & crossings | `0` straight runs > `14` tiles · `2` four-way crossings | ≤ `14` tiles · ≤ `2` four-way crossings |
| Alleys, plazas & loops | `12` alleys (`5` dead-ends, `3` under-arch) · `2` plazas (≤ `14×14`) · `>= 6` loops | ≥ `12` alleys (≥ `4` dead-end, ≥ `3` arch) · ≤ `4` plazas · ≥ `6` loops |
| Terraces & verticality | `3` elevations (`0, 1, 2`) · `7` stairways · `4` ramps · `1` funicular | `3` levels · ≥ `6` stairs · ≥ `2` ramps · `1` funicular |
| Water & bridges | `1` river · `2` canals + harbor basin · `6` bridges + `2` piers (`embankment`, `boardwalk`, `iron-grate`) | `1` river · `2–3` canals · ≥ `5` bridges (stone/wood/iron) |
| BFS reachability | `0` unreachable doors or anchors from `spawn` and all `3` gates | `100%` reachability |
| NPC & Door grounding | `0` door stoop errors · all `Z_OV` NPC routes, `6` hero exits, & Sparring Yard dummies (`[35, -46.5]`) verified walkable | Every NPC, door exit, & target on walkable ground |
| Floor & edge contracts | Floor `1` only · river + `3` gate roads continue ≥ `16` tiles outside box | Floor `1` only · continuous river & gate roads |

> **Density & Grounding Note:** Density Pass 3 raised building footprint coverage to `46.0%` (within the spec's original `45–60%` target), re-homed all overworld `Z_OV` NPC patrol waypoints onto walkable streets/plazas/yards of the `128×128` raster, fixed hero interior exits (`returnX/Y`) and wall-flush `InteriorDoor` prop placement with full-height (`34`-texel) south doorways, added sticky-wall depenetration & corner sliding (`tileWallSlide.ts`), and relocated the three training dummies into Garrison Gate's **Sparring Yard** (`[35, -46.5]`, `elevation 2`). All `98` unit test files (`326` tests), production builds, and `96` Playwright captures pass.

---

## 3. One-Page Walk Narrative (`Gate -> Market -> Canal -> Heights -> Sump`)

You step onto Floor 1 from the **Mill Gate** on the western road (`[-63, -7.5]`), climbing a short cobbled ramp between the twin gatehouse towers. To your right the western canal rushes past **Bertram's Water Mill** and its turning wheel (`[-54.5, -0.5]`), while ahead the `5`-tile **High Street** bends past **Ottoline's Tailor & Dyer** and **Brassfeather Clockworks** in **Anvil Row**, with **The Iron Anvil** and **The Artisan's Workshop** tucked along the upper canal towpath.

Rounding the bend past **Sera's Bakery** and **Posy's Florist**, High Street opens into **Lantern Market Plaza** (`14×14` cream flagstone, centered on the **clock-tower fountain** at `[-4.5, -1.5]`). You spawn at the plaza's eastern edge (`[0.5, 0.5]`) beside the warm **Sanctuary Hearth**, with **The Gilded Scale** framing the north side and two winding brick stall streets climbing toward the canal. Following High Street east past **Auntie Wren's Tea House**, you reach **Canalside**: **The Rusty Flagon** looks out over a wooden boardwalk terrace and moored harbor basin (`[26..40, -8..6]`) next to **Harrow's Fishmonger** and the eastern river channel.

Crossing the **Grand Arch Bridge** north out of Market Plaza and climbing the **Grand Civic Stair** (or riding the **Heights Funicular** just east of it), you rise onto **Civic Heights** (`elevation 2`). **Guild Hall & Vault** anchors the square flanked by **Lantern & Quill Library**, **Magistrate's Court**, and **Steamcopper Bathhouse**, while the path east passes **Greenleaf Apothecary** to the **Bell Tower Overlook** (`[9.5, -34.5]`) and three stepped **Terraced Botanical Gardens** leading toward **Garrison Gate** and its archery/sparring yards. Turning west along winding **Heights Lane** brings you through **Hearthstone Row**, a cluster of L-shaped cottages, three courtyard gardens, and your own buyable **Havenhold Cottage** (`[-40, -43]`).

Descending the **Sump Steps** south from Market Plaza (or the **Cart Ramp** from Anvil Row) drops you onto **elevation 0** packed earth in **The Sump**. Tight `2`-tile alleys thread past **Pip's Family Home**, **Vane's Pawn & Curios**, steam-venting chem-works, condemned tenements, a secret **sewer grate** (`[-22, 39.5]`), and boardwalk **Sump Docks** along the curved southern river bend—before High Street crosses the fortified **Bridge Gate Crossing** (`[-11.5, 41..64]`) out into the southern wilderness.
