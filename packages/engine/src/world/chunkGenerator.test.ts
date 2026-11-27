import { cityAnchor, getHavenholdRaster } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { generateChunk, generateFloorChunk } from "./chunkGenerator.js";
import { GroundKind, PropKind, worldTileIndex, worldToChunkCoord, worldToLocalCoord } from "./types.js";

describe("chunkGenerator", () => {
  it("generates byte-identical chunks deterministically for identical seeds", () => {
    const a = generateChunk(4242, 0, 0);
    const b = generateChunk(4242, 0, 0);
    expect(Array.from(a.ground)).toEqual(Array.from(b.ground));
    expect(Array.from(a.elevation)).toEqual(Array.from(b.elevation));
    expect(Array.from(a.stairs)).toEqual(Array.from(b.stairs));
    expect(a.props).toEqual(b.props);
    expect(a.lights).toEqual(b.lights);
  });

  it("keeps the spawn plaza clear and places the Sanctuary Hearth campfire with point light", () => {
    const [sx, sy] = cityAnchor("spawn");
    const cx = worldToChunkCoord(Math.floor(sx));
    const cy = worldToChunkCoord(Math.floor(sy));
    const spawnChunk = generateChunk(1337, cx, cy);
    const spawnIdx = worldTileIndex(worldToLocalCoord(Math.floor(sx), cx), worldToLocalCoord(Math.floor(sy), cy));
    expect(spawnChunk.ground[spawnIdx]).toBe(GroundKind.HighStreetCobble);
    const [fx, fy] = cityAnchor("clockFountain");
    const fcx = worldToChunkCoord(Math.floor(fx));
    const fcy = worldToChunkCoord(Math.floor(fy));
    const plazaChunk = generateChunk(1337, fcx, fcy);
    expect(plazaChunk.ground[worldTileIndex(worldToLocalCoord(Math.floor(fx), fcx), worldToLocalCoord(Math.floor(fy), fcy))]).toBe(GroundKind.PlazaFlagstone);

    const [hx, hy] = cityAnchor("hearth");
    const hcx = worldToChunkCoord(Math.floor(hx));
    const hcy = worldToChunkCoord(Math.floor(hy));
    const hearthChunk = generateChunk(1337, hcx, hcy);
    expect(hearthChunk.props.find((p) => p.kind === PropKind.Campfire)).toBeDefined();
    expect(hearthChunk.lights.some((light) => light.kind === "campfire")).toBe(true);
    const blockersAtOrigin = spawnChunk.props.filter((p) => p.blocksMovement && Math.hypot(p.x - sx, p.y - sy) < 2);
    expect(blockersAtOrigin).toHaveLength(0);
  });

  it("includes walkable stairs in Havenhold and omits Havenhold on deeper floors", () => {
    const r = getHavenholdRaster();
    const stairIdx = r.stairs.findIndex((v) => v === 1);
    expect(stairIdx).toBeGreaterThanOrEqual(0);
    const wx = r.minX + (stairIdx % r.width);
    const wy = r.minY + Math.floor(stairIdx / r.width);
    const scx = worldToChunkCoord(wx);
    const scy = worldToChunkCoord(wy);
    const stairChunk = generateChunk(1337, scx, scy);
    expect(stairChunk.stairs[worldTileIndex(worldToLocalCoord(wx, scx), worldToLocalCoord(wy, scy))]).toBe(1);

    const floor2 = generateFloorChunk({ worldSeed: 1337, cx: 0, cy: 0, floorNumber: 2 });
    expect(new Set(floor2.ground).has(GroundKind.PlazaFlagstone)).toBe(false);
  });
});
