/** Unit tests ensuring chunks with tall north-overhanging building roofs stay visible within viewport padding. */
import { describe, expect, it } from "vitest";
import { isChunkInVisualBounds } from "./chunkRenderer.js";

describe("Chunk Visual Visibility Padding", () => {
  it("keeps south chunk (0, 1) visible when viewport reaches near y=24 so tall roofs do not pop out", () => {
    const viewAtSump = { minX: -24, maxX: 12, minY: 6, maxY: 24 };
    expect(isChunkInVisualBounds(0, 1, viewAtSump)).toBe(true);
    expect(isChunkInVisualBounds(-1, 1, viewAtSump)).toBe(true);
  });

  it("culls distant chunks well beyond overhang padding", () => {
    const viewFarNorth = { minX: -20, maxX: 20, minY: -20, maxY: 10 };
    expect(isChunkInVisualBounds(0, 1, viewFarNorth)).toBe(false);
    expect(isChunkInVisualBounds(0, 0, undefined)).toBe(true);
  });
});
