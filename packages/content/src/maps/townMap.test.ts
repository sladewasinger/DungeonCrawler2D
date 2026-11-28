/** Unit tests verifying authored `newbury.dcmap.json` + `buildingCatalog.json` decode invariants and editing ops. */
import { describe, expect, it } from "vitest";
import { BUILDING_CATALOG, getBuildingAsset } from "./buildingCatalog.js";
import { NEWBURY_MAP } from "./townMap.js";
import {
  decodeTownMapToRaster, isValidTownMapDocument, paintTownMapGridTiles,
  resolvePlacedBuildingDoors, resolvePlacedBuildingPolygon,
} from "./townMapCodec.js";

const ENTERABLE_HERO_IDS = [
  "guild-hall",
  "gilded-scale",
  "rusty-flagon",
  "iron-anvil",
  "artisans-workshop",
  "player-cottage",
] as const;

describe("Newbury Authored Town Map & Building Catalog", () => {
  it("validates schema and provides valid assets for every placed building", () => {
    expect(isValidTownMapDocument(NEWBURY_MAP)).toBe(true);
    expect(NEWBURY_MAP.buildings.length).toBeGreaterThanOrEqual(6);
    for (const id of ENTERABLE_HERO_IDS) {
      const b = NEWBURY_MAP.buildings.find((item) => item.id === id);
      expect(b?.enterable, `Expected enterable hero building ${id}`).toBe(true);
    }
    for (const b of NEWBURY_MAP.buildings) {
      const asset = getBuildingAsset(b.assetId);
      expect(asset, `Missing catalog asset for ${b.id}`).toBeDefined();
      const poly = resolvePlacedBuildingPolygon(b, asset);
      expect(poly.length).toBeGreaterThanOrEqual(3);
      expect(resolvePlacedBuildingDoors(b, asset).length).toBeGreaterThanOrEqual(1);
    }
  });

  it("decodes tile surfaces, elevations, stairs, inside flags, and building indices within 128x128 bounds", () => {
    const decoded = decodeTownMapToRaster(NEWBURY_MAP, BUILDING_CATALOG);
    expect(decoded.width).toBe(128);
    expect(decoded.height).toBe(128);
    expect(decoded.minX).toBe(-64);
    expect(decoded.minY).toBe(-64);
    expect(decoded.inside.reduce((n, v) => n + v, 0)).toBeGreaterThan(5000);
    expect(decoded.building.some((bi) => bi >= 0)).toBe(true);
    expect(decoded.stairs.some((st) => st === 1)).toBe(true);
  });

  it("mirrors localPolygon and door dx symmetrically when flipX is enabled", () => {
    const b = NEWBURY_MAP.buildings.find((item) => item.id === "guild-hall")!;
    const asset = getBuildingAsset(b.assetId)!;
    const normal = resolvePlacedBuildingPolygon({ ...b, flipX: false }, asset);
    const flipped = resolvePlacedBuildingPolygon({ ...b, flipX: true }, asset);
    expect(flipped).toHaveLength(normal.length);
    for (const [fx, fy] of flipped) {
      expect(normal.some(([nx, ny]) => Math.abs(ny - fy) < 1e-3 && Math.abs((nx - b.x) + (fx - b.x)) < 1e-3)).toBe(true);
    }
    const basePlaced = { ...b, doors: [] };
    const normalDoors = resolvePlacedBuildingDoors(basePlaced, asset);
    const flippedDoors = resolvePlacedBuildingDoors({ ...basePlaced, flipX: true }, asset);
    expect(flippedDoors).toHaveLength(normalDoors.length);
    expect(flippedDoors[0]!.x).toBe(Math.floor(b.x - asset.doors[0]!.dx));
  });

  it("paints surface, elevation, and stairs directly onto grid cells without vector layers", () => {
    const res = paintTownMapGridTiles(NEWBURY_MAP, {
      tiles: [[0, 0]],
      brushSize: 3,
      surface: "garden-lawn",
      elevation: 3,
      stairs: true,
    });
    expect(res.dirtyBox).toEqual({ minX: -1, maxX: 2, minY: -1, maxY: 2 });
    const decoded = decodeTownMapToRaster(res.doc, BUILDING_CATALOG);
    const idx = (0 - decoded.minY) * decoded.width + (0 - decoded.minX);
    expect(decoded.elevation[idx]).toBe(3);
    expect(decoded.stairs[idx]).toBe(1);
  });
});
