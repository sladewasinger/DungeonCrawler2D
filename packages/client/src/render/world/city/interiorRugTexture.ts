/** Crisp 1/3-scale procedural woven rug, ceiling chain & warm hearth aura textures for interiors. */
import { Texture, BlurFilter } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";

export const RUG_CRIMSON = "rug:crimson" as const;
export const RUG_EMERALD = "rug:emerald" as const;
export const RUG_SLATE = "rug:slate" as const;

const RUG_THEMES: Readonly<Record<string, readonly [string, string, string]>> = {
  [RUG_CRIMSON]: ["#7f1d1d", "#991b1b", "#eab308"],
  [RUG_EMERALD]: ["#14532d", "#166534", "#d97706"],
  [RUG_SLATE]: ["#334155", "#475569", "#cbd5e1"],
};

const rugTexCache = new Map<string, Texture>();
let cachedWarmAura: Texture | null = null;
let cachedChainTex: Texture | null = null;
let cachedDofBlur: BlurFilter | null = null;

export function getCeilingDofBlur(): BlurFilter {
  cachedDofBlur ??= new BlurFilter({ strength: 1.4, quality: 2 });
  return cachedDofBlur;
}

export function getCeilingChainTex(): Texture {
  if (cachedChainTex) return cachedChainTex;
  const { canvas, ctx } = createPixelCanvas(4, 34);
  for (let y = 0; y < 34; y += 3) { ctx.fillStyle = y % 6 === 0 ? "#4b4338" : "#27221d"; ctx.fillRect(1, y, 2, 2); }
  cachedChainTex = canvasToNearestTexture(canvas);
  return cachedChainTex;
}

export function warmAuraTexture(): Texture {
  if (cachedWarmAura) return cachedWarmAura;
  const { canvas, ctx } = createPixelCanvas(32, 32);
  const g = ctx.createRadialGradient(16, 16, 2, 16, 16, 16);
  g.addColorStop(0, "rgba(255, 224, 142, 0.55)");
  g.addColorStop(0.6, "rgba(255, 168, 64, 0.18)");
  g.addColorStop(1, "rgba(255, 168, 64, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  cachedWarmAura = canvasToNearestTexture(canvas);
  return cachedWarmAura;
}

export function getWovenRugTexture(key: string): Texture {
  const cached = rugTexCache.get(key);
  if (cached) return cached;
  const [dark, mid, trim] = RUG_THEMES[key] ?? RUG_THEMES[RUG_CRIMSON]!;
  const { canvas, ctx } = createPixelCanvas(144, 96);
  ctx.fillStyle = dark; ctx.fillRect(6, 4, 132, 88);
  ctx.fillStyle = trim; ctx.fillRect(10, 8, 124, 80);
  ctx.fillStyle = mid; ctx.fillRect(13, 11, 118, 74);
  ctx.fillStyle = dark; ctx.fillRect(24, 20, 96, 56);
  ctx.fillStyle = trim; ctx.fillRect(28, 24, 88, 48);
  ctx.fillStyle = mid; ctx.fillRect(31, 27, 82, 42);
  ctx.fillStyle = "#e7d8b9";
  for (let y = 6; y < 90; y += 6) {
    ctx.fillRect(2, y, 4, 3);
    ctx.fillRect(138, y, 4, 3);
  }
  const tex = canvasToNearestTexture(canvas);
  rugTexCache.set(key, tex);
  return tex;
}
