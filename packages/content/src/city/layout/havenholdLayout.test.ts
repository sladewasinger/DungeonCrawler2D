/** Unit verification of the hand-authored Havenhold layout source and its raster [REQ-P14-01][REQ-P14-02][REQ-P14-06]. */
import { describe, expect, it } from "vitest";
import { CITY_NPC_ROSTER } from "../npcRoster.js";
import { HAVENHOLD_LAYOUT, CITY_VIEWPOINT_IDS, cityAnchor, getHavenholdRaster } from "./havenholdLayout.js";
import { segmentLength, pointInPolygon, distToPolyline } from "./layoutGeometry.js";
import { rasterIndexOf } from "./layoutRaster.js";
import { TOWN_SURFACES, UNASSIGNED_SURFACE, type LayoutDoor, type TownRaster } from "./layoutTypes.js";

const FACING_INWARD: Readonly<Record<LayoutDoor["facing"], readonly [number, number]>> = {
  north: [0, 1], south: [0, -1], east: [-1, 0], west: [1, 0],
};
const BLOCKING = new Set(["river-water", "canal-water", "building", "town-wall"]);

function surfaceNameAt(r: TownRaster, idx: number): string {
  return TOWN_SURFACES[r.surface[idx] ?? 0] ?? "outside";
}

function surfaceTotals(r: TownRaster): { readonly inside: number; readonly land: number; readonly building: number; readonly water: number; readonly green: number } {
  let inside = 0; let water = 0; let building = 0; let green = 0;
  for (let i = 0; i < r.surface.length; i++) {
    if (r.inside[i] !== 1) continue;
    inside++;
    const name = surfaceNameAt(r, i);
    if (name.endsWith("water")) water++;
    if (name === "building") building++;
    if (name === "garden-lawn" || name === "flower-bed") green++;
  }
  return { inside, land: inside - water, building, water, green };
}

function doorErrors(r: TownRaster): string[] {
  const errors: string[] = [];
  HAVENHOLD_LAYOUT.buildings.forEach((b, bi) => {
    for (const d of b.doors) {
      const [ox, oy] = FACING_INWARD[d.facing];
      const stoop = rasterIndexOf(r, d.x, d.y);
      const inward = rasterIndexOf(r, d.x + ox, d.y + oy);
      if (r.building[inward] !== bi) errors.push(`${b.id}: inward tile of door (${d.x},${d.y}) is not part of the footprint`);
      if (BLOCKING.has(surfaceNameAt(r, stoop))) errors.push(`${b.id}: stoop (${d.x},${d.y}) is ${surfaceNameAt(r, stoop)}`);
    }
  });
  return errors;
}

const REQUIRED_BY_DISTRICT: Readonly<Record<string, readonly string[]>> = {
  "lantern-market": ["gilded-scale", "sera-bakery", "posy-florist", "wren-tea-house"],
  "anvil-row": ["iron-anvil", "artisans-workshop", "brassfeather-clockworks", "ottoline-tailor-dyer"],
  canalside: ["rusty-flagon", "harrow-fishmonger"],
  "civic-heights": ["guild-hall", "lantern-quill-library", "steamcopper-bathhouse", "greenleaf-apothecary", "havenhold-bell-tower"],
  "hearthstone-row": ["player-cottage", "greta-estate-office", "finn-cottage", "helena-lamplighter-loft", "marcus-mason-house"],
  "the-sump": ["vane-pawn-curios", "pip-family-home", "smugglers-den"],
  "gate-quarters": ["garrison-barracks", "garrison-gatehouse-west", "bertram-water-mill", "bridge-gate-toll-house"],
};

describe("Havenhold layout source & raster", () => {
  const r = getHavenholdRaster();

  it("[REQ-P14-01] paints an explicit surface on every tile inside the outline (no implicit default)", () => {
    let unassigned = 0;
    for (let i = 0; i < r.surface.length; i++) if (r.inside[i] === 1 && r.surface[i] === UNASSIGNED_SURFACE) unassigned++;
    expect(unassigned).toBe(0);
    for (const key of ["outline", "regions", "zones", "streets", "water", "walls", "buildings", "anchors"] as const) {
      expect(HAVENHOLD_LAYOUT[key]).toBeDefined();
    }
  });

  it("[REQ-P14-01] gives every building unique id and valid doors with walkable stoops", () => {
    const ids = new Set(HAVENHOLD_LAYOUT.buildings.map((b) => b.id));
    expect(ids.size).toBe(HAVENHOLD_LAYOUT.buildings.length);
    expect(HAVENHOLD_LAYOUT.buildings.every((b) => b.doors.length >= 1)).toBe(true);
    expect(doorErrors(r)).toEqual([]);
  });

  it("[REQ-P14-02] fits the 128x128 box with an irregular outline and dense footprint ratios", () => {
    const { minX, minY, maxX, maxY } = HAVENHOLD_LAYOUT.bounds;
    expect([minX, minY, maxX, maxY]).toEqual([-64, -64, 63, 63]);
    const o = HAVENHOLD_LAYOUT.outline;
    const longest = Math.max(...o.map((p, i) => segmentLength(p, o[(i + 1) % o.length] ?? p)));
    expect(longest).toBeLessThanOrEqual(20);
    const t = surfaceTotals(r);
    expect(t.building / t.land).toBeGreaterThanOrEqual(0.45);
    expect(t.building / t.land).toBeLessThanOrEqual(0.6);
    expect(t.green / t.land).toBeGreaterThanOrEqual(0.15);
    expect(t.water / t.inside).toBeGreaterThanOrEqual(0.08);
    expect(t.water / t.inside).toBeLessThanOrEqual(0.15);
  });

  it("[REQ-P14-02] keeps ~90-130 buildings with 22 enterable and >= 40% non-rectangular footprints", () => {
    const all = HAVENHOLD_LAYOUT.buildings;
    expect(all.length).toBeGreaterThanOrEqual(90);
    expect(all.length).toBeLessThanOrEqual(130);
    expect(all.filter((b) => b.enterable).length).toBe(22);
    expect(all.filter((b) => b.polygon.length !== 4).length / all.length).toBeGreaterThanOrEqual(0.4);
  });

  it("[REQ-P14-06] places every required district building in its district", () => {
    for (const [district, ids] of Object.entries(REQUIRED_BY_DISTRICT)) {
      for (const id of ids) expect(HAVENHOLD_LAYOUT.buildings.find((b) => b.id === id)?.district).toBe(district);
    }
    const districts = new Set(HAVENHOLD_LAYOUT.zones.filter((z) => z.kind === "district").map((z) => z.district));
    expect(districts.size).toBe(7);
  });

  it("[REQ-P14-06] defines the 12 fixed viewpoints on walkable tiles inside the town", () => {
    expect(CITY_VIEWPOINT_IDS).toHaveLength(12);
    for (const id of CITY_VIEWPOINT_IDS) {
      const [x, y] = cityAnchor(id);
      const idx = rasterIndexOf(r, x, y);
      expect(r.inside[idx], id).toBe(1);
      expect(BLOCKING.has(surfaceNameAt(r, idx)), id).toBe(false);
    }
  });

  it("[REQ-P14-04] places every overworld NPC waypoint on a walkable inside tile", () => {
    for (const npc of CITY_NPC_ROSTER) {
      for (const wp of [...npc.dayRoute, ...npc.nightRoute]) {
        if (wp.zoneId !== "overworld") continue;
        const idx = rasterIndexOf(r, Math.floor(wp.x), Math.floor(wp.y));
        expect(r.inside[idx], `${npc.id}@${wp.x},${wp.y}`).toBe(1);
        expect(BLOCKING.has(surfaceNameAt(r, idx)), `${npc.id}@${wp.x},${wp.y}:${surfaceNameAt(r, idx)}`).toBe(false);
      }
    }
  });

  it("enforces 100% south-facing dry reachable doors and zero water or building overlaps", () => {
    const nonSouth = HAVENHOLD_LAYOUT.buildings.filter((b) => b.doors.some((d) => d.facing !== "south"));
    expect(nonSouth.map((b) => b.id)).toEqual([]);
    const waterHits = findWaterOverlappingBuildings(r);
    expect(waterHits).toEqual([]);
    const reachable = collectSpawnReachableTiles(r);
    for (const b of HAVENHOLD_LAYOUT.buildings) {
      const d = b.doors[0]!;
      expect(r.elevation[rasterIndexOf(r, d.x, d.y)], b.id).toBe(r.elevation[rasterIndexOf(r, d.x, d.y - 1)]);
      expect(reachable.has(`${d.x},${d.y}`), `${b.id}@${d.x},${d.y}`).toBe(true);
    }
  });

  it("[REQ-P14-60] surrounds all 4 sides with fortified perimeter walls and 0 building/wall overlaps", () => {
    const wallIds = HAVENHOLD_LAYOUT.walls.map((w) => w.id);
    expect(wallIds.some((id) => id.includes("north"))).toBe(true);
    expect(wallIds.some((id) => id.includes("south"))).toBe(true);
    expect(wallIds.some((id) => id.includes("east"))).toBe(true);
    expect(wallIds.some((id) => id.includes("west"))).toBe(true);
    expect(findWallOverlappingBuildings(r)).toEqual([]);
    expect(findBuildingPolygonOverlaps()).toEqual([]);
  });
});

function findWallOverlappingBuildings(r: TownRaster): string[] {
  const hits: string[] = [];
  for (let i = 0; i < r.building.length; i++) {
    const bi = r.building[i] ?? -1;
    if (bi < 0) continue;
    const tx = r.minX + (i % r.width);
    const ty = r.minY + Math.floor(i / r.width);
    const onWall = HAVENHOLD_LAYOUT.walls.some((w) => distToPolyline(tx + 0.5, ty + 0.5, w.points) <= w.width / 2 - 1e-4);
    if (onWall) hits.push(`${HAVENHOLD_LAYOUT.buildings[bi]?.id}@${tx},${ty}`);
  }
  return hits;
}

function insetVertices(poly: readonly (readonly [number, number])[]): readonly (readonly [number, number])[] {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, y]) => [cx + (x - cx) * 0.99, cy + (y - cy) * 0.99] as const);
}

function findBuildingPolygonOverlaps(): string[] {
  const hits: string[] = [];
  const all = HAVENHOLD_LAYOUT.buildings;
  for (let i = 0; i < all.length; i++) {
    const a = all[i]!;
    const innerA = insetVertices(a.polygon);
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j]!;
      const overlap = innerA.some((pt) => pointInPolygon(pt[0], pt[1], b.polygon))
        || insetVertices(b.polygon).some((pt) => pointInPolygon(pt[0], pt[1], a.polygon));
      if (overlap) hits.push(`${a.id}<->${b.id}`);
    }
  }
  return hits;
}

function isTileOnAnyWater(cx: number, cy: number): boolean {
  return HAVENHOLD_LAYOUT.water.some((w) => {
    if (w.polygon) return pointInPolygon(cx, cy, w.polygon);
    return w.points ? distToPolyline(cx, cy, w.points) <= (w.width ?? 1) / 2 + 1e-6 : false;
  });
}

function findWaterOverlappingBuildings(r: TownRaster): string[] {
  const hits: string[] = [];
  for (let i = 0; i < r.building.length; i++) {
    const bi = r.building[i] ?? -1;
    if (bi < 0) continue;
    const tx = r.minX + (i % r.width);
    const ty = r.minY + Math.floor(i / r.width);
    if (isTileOnAnyWater(tx + 0.5, ty + 0.5)) hits.push(`${HAVENHOLD_LAYOUT.buildings[bi]?.id}@${tx},${ty}`);
  }
  return hits;
}

interface WalkBfsCtx {
  readonly r: TownRaster;
  readonly cur: readonly [number, number];
  readonly seen: Set<string>;
  readonly queue: [number, number][];
}

function canStepNeighbor(r: TownRaster, idx0: number, idx1: number): boolean {
  if (r.inside[idx1] !== 1 || BLOCKING.has(surfaceNameAt(r, idx1))) return false;
  const de = Math.abs((r.elevation[idx1] ?? 0) - (r.elevation[idx0] ?? 0));
  return (r.stairs[idx0] === 1 || r.stairs[idx1] === 1) ? de <= 1 : de === 0;
}

function enqueueWalkableNeighbors(ctx: WalkBfsCtx): void {
  const { r, cur, seen, queue } = ctx;
  const [x, y] = cur;
  const idx0 = rasterIndexOf(r, x, y);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = x + dx; const ny = y + dy;
    const key = `${nx},${ny}`;
    if (seen.has(key)) continue;
    const idx1 = rasterIndexOf(r, nx, ny);
    if (idx1 < 0 || !canStepNeighbor(r, idx0, idx1)) continue;
    seen.add(key);
    queue.push([nx, ny]);
  }
}

function collectSpawnReachableTiles(r: TownRaster): Set<string> {
  const spawn = HAVENHOLD_LAYOUT.anchors.spawn ?? [0, 0];
  const sx = Math.floor(spawn[0]);
  const sy = Math.floor(spawn[1]);
  const seen = new Set<string>([`${sx},${sy}`]);
  const queue: [number, number][] = [[sx, sy]];
  for (let h = 0; h < queue.length; h++) {
    const cur = queue[h];
    if (cur) enqueueWalkableNeighbors({ r, cur, seen, queue });
  }
  return seen;
}
