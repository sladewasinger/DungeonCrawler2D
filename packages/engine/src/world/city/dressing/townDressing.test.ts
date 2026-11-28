/** Unit verification of deterministic Havenhold Golden Block dressing & decals [REQ-P14-08][REQ-P14-14]. */
import { TOWN_SURFACES, getActiveTownLayout, getHavenholdRaster, rasterIndexOf } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { GOLDEN_BLOCK_BOUNDS, getGoldenBlockBuildings } from "./goldenBlock.js";
import { generateChunkGroundDecals, generateChunkKitDressing } from "./townDressing.js";

const CHUNK_COORDS: readonly (readonly [number, number])[] = [-2, -1, 0, 1].flatMap(
  (cy) => [-2, -1, 0, 1].map((cx) => [cx, cy] as const),
);

const NON_WALKABLE = new Set(["building", "town-wall", "river-water", "canal-water", "stair-stone", "embankment", "flower-bed"]);

function countWalkableInGoldenBlock(): number {
  const r = getHavenholdRaster();
  let walkableCount = 0;
  for (let y = GOLDEN_BLOCK_BOUNDS.minY; y < GOLDEN_BLOCK_BOUNDS.maxY; y++) {
    for (let x = GOLDEN_BLOCK_BOUNDS.minX; x < GOLDEN_BLOCK_BOUNDS.maxX; x++) {
      const sf = TOWN_SURFACES[r.surface[rasterIndexOf(r, x, y)] ?? 255];
      if (sf && !NON_WALKABLE.has(sf)) walkableCount++;
    }
  }
  return walkableCount;
}

const AQUATIC_PREFIXES = ["boat", "buoy", "reed", "lilypad"] as const;

function assertDrySurface(p: ReturnType<typeof generateChunkKitDressing>[number], r: ReturnType<typeof getHavenholdRaster>): void {
  if (!p.id.includes("-") || p.layer !== "ysort" || AQUATIC_PREFIXES.some((k) => p.kitPath.includes(k))) return;
  const ri = rasterIndexOf(r, Math.floor(p.x), Math.floor(p.y));
  const sf = TOWN_SURFACES[r.surface[ri] ?? 255] ?? "";
  if (p.kitPath.includes("prop-lamp") && sf === "town-wall") return;
  expect(["building", "town-wall", "canal-water", "river-water"]).not.toContain(sf);
}

function assertValidKitPlacement(
  p: ReturnType<typeof generateChunkKitDressing>[number],
  stoops: readonly { readonly x: number; readonly y: number }[],
): void {
  if (p.kitPath.includes("foliage-") && !p.kitPath.includes("pot")) {
    expect(p.layer, `${p.id} tree must be Y-sorted`).toBe("ysort");
  }
  assertDrySurface(p, getHavenholdRaster());
  if (p.layer !== "canopy") {
    for (const s of stoops) expect(Math.hypot(p.x - s.x, p.y - s.y), `${p.id} crowds door`).toBeGreaterThanOrEqual(1.2);
  }
  expect(p.x).toBeGreaterThanOrEqual(GOLDEN_BLOCK_BOUNDS.minX);
  expect(p.x).toBeLessThanOrEqual(GOLDEN_BLOCK_BOUNDS.maxX);
}

describe("Havenhold Town Dressing [REQ-P14-08][REQ-P14-14]", () => {
  it("[REQ-P14-14] generates deterministic props respecting door stoops and land/water rules", () => {
    const passA = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkKitDressing(cx, cy));
    const passB = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkKitDressing(cx, cy));
    expect(passA).toEqual(passB);
    expect(passA.length).toBeGreaterThanOrEqual(45);
    expect(getGoldenBlockBuildings().length).toBeGreaterThanOrEqual(6);
    const stoops = getActiveTownLayout().buildings.flatMap((b) => b.doors.map((d) => ({ x: d.x + 0.5, y: d.y + 0.5 })));
    for (const p of passA) assertValidKitPlacement(p, stoops);
  });

  it("[REQ-P14-08] places >= 1 wear decal per 6 walkable tiles with no 6x6 identical repeats", () => {
    const r = getHavenholdRaster();
    const walkableCount = countWalkableInGoldenBlock();
    const decals = CHUNK_COORDS.flatMap(([cx, cy]) => generateChunkGroundDecals(cx, cy));
    expect(decals.length).toBeGreaterThanOrEqual(Math.floor(walkableCount / 6));

    // Verify no identical (kind, variant, surface) repeats in a 6x6 tile window.
    const seenByWindow = new Set<string>();
    for (const d of decals) {
      const tx = Math.floor(d.x);
      const ty = Math.floor(d.y);
      const sf = TOWN_SURFACES[r.surface[rasterIndexOf(r, tx, ty)] ?? 0] ?? "";
      const key = `${Math.floor((tx + 64) / 6)},${Math.floor((ty + 64) / 6)}|${sf}|${d.kind}|${d.variant}`;
      expect(seenByWindow.has(key), `Duplicate decal in 6x6 window: ${key}`).toBe(false);
      seenByWindow.add(key);
    }
  });
});
