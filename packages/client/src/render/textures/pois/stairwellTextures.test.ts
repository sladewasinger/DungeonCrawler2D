/** Unit tests validating procedural Stairwell & Keystone Pedestal HD textures [REQ-P10-14]. */
import { PropKind } from "@dc2d/contracts";
import { describe, expect, it, vi } from "vitest";

vi.mock("pixi.js", () => ({
  Texture: { from: (src: { width?: number; height?: number }) => ({ width: src?.width ?? 64, height: src?.height ?? 64 }) },
}));
vi.mock("../pixelCanvas.js", () => ({
  createPixelCanvas: (w: number, h: number) => ({
    canvas: { width: w, height: h },
    ctx: { fillStyle: "", fillRect: vi.fn(), getImageData: () => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: vi.fn() },
  }),
  stampSelOutOutline: vi.fn(),
  fillEllipsePixel: vi.fn(),
  canvasToNearestTexture: (c: { width: number; height: number }) => ({ width: c.width, height: c.height }),
}));

import { STAIRWELL_PROP_KINDS, createStairwellPropTextures } from "./stairwellTextures.js";

describe("Stairwell Procedural Textures [REQ-P10-14]", () => {
  it("builds textures for StairwellSealed, StairwellOpen, and SealPedestal", () => {
    expect(STAIRWELL_PROP_KINDS).toEqual([PropKind.StairwellSealed, PropKind.StairwellOpen, PropKind.SealPedestal]);
    const set = createStairwellPropTextures();
    expect(set.stairwellSealed.width).toBeGreaterThanOrEqual(48);
    expect(set.stairwellOpen.width).toBeGreaterThanOrEqual(48);
    expect(set.sealPedestal.width).toBeGreaterThanOrEqual(32);
  });
});
