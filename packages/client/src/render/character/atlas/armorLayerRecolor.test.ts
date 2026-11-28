/** Unit checks confirming batched single-pass armor layer recolor and bounded LRU caching [PERF-05]. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { drawRecoloredSlots } from "./armorLayerRecolor.js";

function installMockCanvasEnv() {
  let getCalls = 0;
  let drawCalls = 0;
  vi.stubGlobal("document", {
    createElement: () => {
      let cw = 1; let ch = 1;
      const ctx = {
        clearRect: () => {},
        drawImage: () => { drawCalls += 1; },
        getImageData: (...args: number[]) => {
          const w = args[2] ?? 1; const h = args[3] ?? 1;
          getCalls += 1;
          const data = new Uint8ClampedArray(w * h * 4);
          data[0] = 140; data[1] = 100; data[2] = 70; data[3] = 255;
          return { data, width: w, height: h };
        },
        putImageData: () => {},
      };
      return {
        get width() { return cw; }, set width(v: number) { cw = v; },
        get height() { return ch; }, set height(v: number) { ch = v; },
        getContext: () => ctx,
      };
    },
  });
  return { getCalls: () => getCalls, drawCalls: () => drawCalls };
}

describe("armorLayerRecolor batched pass & LRU", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it("reads ImageData once across many slots and reuses LRU cached layer", () => {
    const metrics = installMockCanvasEnv();
    const target = { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D;
    const slots = Array.from({ length: 24 }, (_, idx) => ({
      clip: "idle", dirIdx: 0, col: idx, srcX: idx * 8, srcY: 0, dstX: idx * 8, dstY: 0, w: 8, h: 8, trimX: 0, trimY: 0,
    }));
    drawRecoloredSlots({ ctx: target, source: {} as CanvasImageSource, slots, layerId: "armor-chest-test", recolorPrimary: "#3f6b3a", recolorTrim: "#78a85a" });
    expect(metrics.getCalls()).toBe(1);
    expect(metrics.drawCalls()).toBe(24);

    // Repeat call with identical layerId + palette hits LRU without another getImageData readback.
    drawRecoloredSlots({ ctx: target, source: {} as CanvasImageSource, slots, layerId: "armor-chest-test", recolorPrimary: "#3f6b3a", recolorTrim: "#78a85a" });
    expect(metrics.getCalls()).toBe(1);
    expect((target.drawImage as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(2);
  });
});
