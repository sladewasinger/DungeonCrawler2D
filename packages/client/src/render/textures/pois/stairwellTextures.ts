/** Procedural 48 px/tile HD pixel-art textures for Floor Stairwell Sealed/Open & Seal Pedestal [REQ-P10-14]. */
import { PropKind } from "@dc2d/contracts";
import type { Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas, fillEllipsePixel, stampSelOutOutline } from "../pixelCanvas.js";

export interface StairwellPropTextures {
  readonly stairwellSealed: Texture;
  readonly stairwellOpen: Texture;
  readonly sealPedestal: Texture;
}

export const STAIRWELL_PROP_KINDS: readonly PropKind[] = [
  PropKind.StairwellSealed,
  PropKind.StairwellOpen,
  PropKind.SealPedestal,
];

function paintStairwellTex(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void): Texture {
  const { canvas, ctx } = createPixelCanvas(w, h);
  paint(ctx);
  stampSelOutOutline(ctx, { w, h });
  return canvasToNearestTexture(canvas);
}

function makeStairwellSealed(): Texture {
  return paintStairwellTex(72, 72, (ctx) => {
    fillEllipsePixel(ctx, { cx: 36, cy: 40, rx: 30, ry: 22, color: "#1e293b" });
    fillEllipsePixel(ctx, { cx: 36, cy: 40, rx: 24, ry: 17, color: "#0f172a" });
    ctx.fillStyle = "#475569"; ctx.fillRect(14, 34, 44, 6); ctx.fillRect(32, 22, 8, 36);
    ctx.fillStyle = "#dc2626"; ctx.fillRect(28, 30, 16, 16);
    ctx.fillStyle = "#fca5a5"; ctx.fillRect(32, 34, 8, 8);
  });
}

function makeStairwellOpen(): Texture {
  return paintStairwellTex(72, 72, (ctx) => {
    fillEllipsePixel(ctx, { cx: 36, cy: 40, rx: 30, ry: 22, color: "#334155" });
    fillEllipsePixel(ctx, { cx: 36, cy: 40, rx: 22, ry: 15, color: "#082f49" });
    fillEllipsePixel(ctx, { cx: 36, cy: 40, rx: 14, ry: 10, color: "#0284c7" });
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#64748b" : "#475569";
      ctx.fillRect(24, 30 + i * 5, 24, 3);
    }
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(18, 26, 4, 4); ctx.fillRect(50, 26, 4, 4);
    ctx.fillRect(18, 48, 4, 4); ctx.fillRect(50, 48, 4, 4);
  });
}

function makeSealPedestal(): Texture {
  return paintStairwellTex(36, 48, (ctx) => {
    ctx.fillStyle = "#334155"; ctx.fillRect(9, 34, 18, 10);
    ctx.fillStyle = "#475569"; ctx.fillRect(12, 16, 12, 18);
    ctx.fillStyle = "#64748b"; ctx.fillRect(10, 11, 16, 6);
    ctx.fillStyle = "#38bdf8"; ctx.fillRect(15, 7, 6, 6);
  });
}

export function createStairwellPropTextures(): StairwellPropTextures {
  return {
    stairwellSealed: makeStairwellSealed(),
    stairwellOpen: makeStairwellOpen(),
    sealPedestal: makeSealPedestal(),
  };
}
