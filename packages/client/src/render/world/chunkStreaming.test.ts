/** Unit tests for cliff strip tight horizontal cropping, empty-chunk skip, incremental chunk streaming & Floor 1 town pinning. */
import { CHUNK_SIZE, GroundKind, TILE_PX, WorldChunkCache, chunkKey, worldTileIndex } from "@dc2d/engine";
import { Container, type Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import { TERRAIN_TEX_PX, type TerrainTileAtlas } from "../textures/terrainTextures.js";
import type { PropTextureSet } from "../textures/propTextures.js";

vi.mock("../textures/pixelCanvas.js", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  canvasToNearestTexture: () => ({}) as Texture,
}));

import { ChunkRenderer } from "./chunkRenderer.js";
import { isSoftwareRendererName, resolveEffectiveResolution, resolveEffectiveScenePreset, shouldRunLightingComposite } from "./sceneCamera.js";
import { bakeElevatedChunkRowSlice, bakeElevatedChunkRows } from "./cliffStrips.js";

function makeTestCanvas(width = 32, height = 32) {
  const ctx = {
    imageSmoothingEnabled: false, fillStyle: "", fillRect: () => {}, drawImage: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    clearRect: () => {},
    getImageData: () => ({ data: new Uint8ClampedArray(width * height * 4), width, height }),
    putImageData: () => {},
  };
  return { width, height, _w: width, getContext: () => ctx };
}

function withMockCanvas<T>(fn: (createdWidths: number[]) => T): T {
  const prevDoc = globalThis.document;
  const widths: number[] = [];
  globalThis.document = {
    createElement: (tag: string) => {
      if (tag !== "canvas") return {};
      const c = makeTestCanvas();
      Object.defineProperty(c, "width", {
        get: () => c._w,
        set: (v: number) => { c._w = v; widths.push(v); },
      });
      return c;
    },
  } as unknown as Document;
  try {
    return fn(widths);
  } finally {
    globalThis.document = prevDoc;
  }
}

function makeFakeAtlas(): TerrainTileAtlas {
  const variants = new Map<GroundKind, readonly HTMLCanvasElement[]>();
  const tile = makeTestCanvas() as unknown as HTMLCanvasElement;
  for (const k of Object.values(GroundKind)) {
    if (typeof k === "number") variants.set(k, [tile, tile, tile, tile]);
  }
  return { variants, gpuSheet: {} as TerrainTileAtlas["gpuSheet"], cliffFace: tile, stairFace: tile };
}

function makeLayers() {
  return { ground: new Container(), water: new Container(), grass: new Container(), ysort: new Container(), canopy: new Container() };
}

describe("Cliff strip optimization & ChunkRenderer streaming budget", () => {
  it("skips flat elevation-0 chunks with zero strips and tightly crops elevated row width", () => {
    withMockCanvas((widths) => {
      const cache = new WorldChunkCache(9001, { zoneId: "overworld", floorNumber: 2 });
      const atlas = makeFakeAtlas();
      const chunk = cache.getChunk(20, 20);
      chunk.elevation.fill(0);
      chunk.stairs.fill(0);
      expect(bakeElevatedChunkRows(cache, atlas, { cx: 20, cy: 20 })).toHaveLength(0);

      chunk.elevation[worldTileIndex(10, 5)] = 1;
      chunk.elevation[worldTileIndex(12, 5)] = 1;
      widths.length = 0;
      const strips = bakeElevatedChunkRows(cache, atlas, { cx: 20, cy: 20 });
      expect(strips).toHaveLength(1);
      expect(strips[0]!.x).toBe((20 * CHUNK_SIZE + 10) * TILE_PX);
      expect(widths).toContain(3 * TERRAIN_TEX_PX);
    });
  });

  it("mounts initial view immediately, throttles outer perimeter chunks to 1 per frame, and pins Floor 1 town chunks", () => {
    withMockCanvas(() => {
      const cache = new WorldChunkCache(1337, { zoneId: "overworld", floorNumber: 1 });
      const props = new Proxy({}, { get: (_t, prop) => (prop === "cityByKind" ? {} : undefined) }) as PropTextureSet;
      const renderer = new ChunkRenderer(makeLayers(), { terrain: makeFakeAtlas(), props });
      const spy = vi.spyOn(renderer as unknown as { mountChunk: (...args: unknown[]) => void }, "mountChunk").mockImplementation(
        (_c: unknown, loc: unknown) => {
          const item = loc as { key: string; cx: number; cy: number };
          (renderer as unknown as { mounted: Map<string, unknown> }).mounted.set(item.key, {
            key: item.key, cx: item.cx, cy: item.cy, revision: 0,
            ground: { mesh: { visible: true }, dispose: () => {} },
            grassSprites: [], ysortSprites: [], canopySprites: [], animatedProps: [],
            propSprites: new Map(), casters: [], lights: [],
          });
        },
      );

      renderer.syncVisibleChunks(cache, { x: 0, y: 0, radius: 1 });
      expect(renderer.mountedCount()).toBe(9);
      spy.mockClear();

      renderer.syncVisibleChunks(cache, { x: 32, y: 32, radius: 1 });
      expect(spy).toHaveBeenCalledTimes(1);
      expect((renderer as unknown as { mounted: Map<string, unknown> }).mounted.has(chunkKey(-1, -1))).toBe(true);
    });
  });

  it("slices elevated cliff strip baking incrementally and throttles offscreen chunk unmounts to 1 per frame", () => {
    withMockCanvas(() => {
      const cache = new WorldChunkCache(9001, { zoneId: "overworld", floorNumber: 2 });
      const atlas = makeFakeAtlas();
      const chunk = cache.getChunk(21, 21);
      chunk.elevation.fill(0); chunk.stairs.fill(0);
      chunk.elevation[worldTileIndex(4, 2)] = 1;
      chunk.elevation[worldTileIndex(4, 9)] = 1;
      const firstHalf = bakeElevatedChunkRowSlice({ cache, atlas, cx: 21, cy: 21, startLy: 0, maxRows: 5 });
      expect(firstHalf.done).toBe(false);
      expect(firstHalf.strips).toHaveLength(1);
      const secondHalf = bakeElevatedChunkRowSlice({ cache, atlas, cx: 21, cy: 21, startLy: firstHalf.nextLy, maxRows: 5 });
      expect(secondHalf.strips).toHaveLength(1);

      const props = new Proxy({}, { get: (_t, prop) => (prop === "cityByKind" ? {} : undefined) }) as PropTextureSet;
      const renderer = new ChunkRenderer(makeLayers(), { terrain: atlas, props });
      const mounted = (renderer as unknown as { mounted: Map<string, unknown> }).mounted;
      vi.spyOn(renderer as unknown as { mountChunk: (...args: unknown[]) => void }, "mountChunk").mockImplementation(() => {});
      renderer.syncVisibleChunks(cache, { x: 10 * CHUNK_SIZE, y: 10 * CHUNK_SIZE, radius: 1 });
      for (let cx = 10; cx <= 12; cx++) {
        const key = chunkKey(cx, 10);
        mounted.set(key, {
          key, cx, cy: 10, revision: 0, ground: { mesh: { visible: true }, dispose: () => {} },
          grassSprites: [], ysortSprites: [], canopySprites: [], animatedProps: [],
          propSprites: new Map(), casters: [], lights: [],
        });
      }
      const unmountSpy = vi.spyOn(renderer as unknown as { unmountChunk: (...args: unknown[]) => void }, "unmountChunk").mockImplementation(
        (entry: unknown) => { mounted.delete((entry as { key: string }).key); },
      );
      renderer.syncVisibleChunks(cache, { x: 25 * CHUNK_SIZE, y: 25 * CHUNK_SIZE, radius: 1 });
      expect(unmountSpy).toHaveBeenCalledTimes(1);
    });
  });

  it("detects software WebGL renderers while leaving hardware GPUs enabled for boot warmup", () => {
    expect(isSoftwareRendererName("Google SwiftShader")).toBe(true);
    expect(isSoftwareRendererName("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)")).toBe(true);
    expect(isSoftwareRendererName("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(isSoftwareRendererName("ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Direct3D11 vs_5_0 ps_5_0)")).toBe(false);
    expect(isSoftwareRendererName("Apple M2")).toBe(false);
    expect(resolveEffectiveScenePreset(true, "high").id).toBe("performance");
    expect(resolveEffectiveScenePreset(false, "high").id).toBe("high");
    expect(resolveEffectiveResolution(true, 2)).toBe(0.5);
    expect(resolveEffectiveResolution(false, 1.5)).toBe(1);
    expect(shouldRunLightingComposite(true, 0)).toBe(false);
    expect(shouldRunLightingComposite(true, 0.5)).toBe(true);
    expect(shouldRunLightingComposite(false, 0)).toBe(true);
  });

  it("unmounts all Floor 1 town chunks and re-mounts Floor 2 chunks when floorNumber changes", () => {
    withMockCanvas(() => {
      const cache = new WorldChunkCache(1337, { zoneId: "overworld", floorNumber: 1 });
      const props = new Proxy({}, { get: (_t, prop) => (prop === "cityByKind" ? {} : undefined) }) as PropTextureSet;
      const renderer = new ChunkRenderer(makeLayers(), { terrain: makeFakeAtlas(), props });
      const mounted = (renderer as unknown as { mounted: Map<string, { floor: number }> }).mounted;
      vi.spyOn(renderer as unknown as { mountChunk: (...args: unknown[]) => void }, "mountChunk").mockImplementation(
        (c: unknown, loc: unknown) => {
          const item = loc as { key: string; cx: number; cy: number };
          mounted.set(item.key, {
            floor: (c as WorldChunkCache).getFloorNumber(),
            key: item.key, cx: item.cx, cy: item.cy, revision: 0,
            ground: { mesh: { visible: true }, dispose: () => {} },
            grassSprites: [], ysortSprites: [], canopySprites: [], animatedProps: [],
            propSprites: new Map(), casters: [], lights: [],
          } as unknown as { floor: number });
        },
      );

      renderer.syncVisibleChunks(cache, { x: 0, y: 0, radius: 1 });
      expect(mounted.get(chunkKey(0, 0))?.floor).toBe(1);
      expect(mounted.get(chunkKey(-1, -1))?.floor).toBe(1);

      cache.setFloorNumber(2);
      renderer.syncVisibleChunks(cache, { x: 0, y: 0, radius: 1 });
      expect(mounted.size).toBe(9);
      expect(mounted.get(chunkKey(0, 0))?.floor).toBe(2);
      expect(mounted.get(chunkKey(-1, -1))?.floor).toBe(2);
    });
  });
});
