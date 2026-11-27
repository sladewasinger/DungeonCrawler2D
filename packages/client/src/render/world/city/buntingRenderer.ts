/** Planter pot texture for paved-tile trees and physically anchored catenary bunting spans for Havenhold. */
import { TILE_PX } from "@dc2d/engine";
import { Graphics, Sprite, Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";
import type { WorldLayers } from "../chunkProps.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";
import type { KitPlacement } from "@dc2d/engine";

const BUNTING_PALETTES: Readonly<Record<"festive" | "lantern" | "market", readonly number[]>> = {
  festive: [0xe11d48, 0xfbbf24, 0x059669, 0x2563eb],
  lantern: [0xfde047, 0xfb923c, 0xf59e0b, 0xfef08a],
  market: [0xd97706, 0xea580c, 0x16a34a, 0xeef2ff],
};

let cachedPlanterTex: Texture | null = null;

export function getTreePlanterTexture(): Texture {
  if (cachedPlanterTex) return cachedPlanterTex;
  const { canvas, ctx } = createPixelCanvas(38, 26);
  ctx.fillStyle = "rgba(10, 14, 20, 0.36)";
  ctx.fillRect(3, 18, 32, 6);
  ctx.fillStyle = "#525866";
  ctx.fillRect(4, 10, 30, 11);
  ctx.fillStyle = "#7b8294";
  ctx.fillRect(3, 7, 32, 5);
  ctx.fillStyle = "#9da5b8";
  ctx.fillRect(5, 7, 28, 2);
  ctx.fillStyle = "#4b3621";
  ctx.fillRect(6, 9, 26, 4);
  ctx.fillStyle = "#4d8c3e";
  ctx.fillRect(7, 8, 5, 2);
  ctx.fillRect(24, 9, 6, 2);
  ctx.fillStyle = "#e45e8e";
  ctx.fillRect(9, 7, 2, 2);
  ctx.fillRect(26, 8, 2, 2);
  cachedPlanterTex = canvasToNearestTexture(canvas);
  return cachedPlanterTex;
}

export function mountPlanterForPavedTree(p: KitPlacement, layers: WorldLayers, baseZ: number): Sprite | null {
  if (!p.needsPlanter) return null;
  const pot = new Sprite(getTreePlanterTexture());
  pot.anchor.set(0.5, 0.65);
  pot.position.set(p.x * TILE_PX, p.y * TILE_PX - p.elevation * ELEVATION_LIFT_PX + 2);
  pot.zIndex = baseZ - 4;
  layers.ysort.addChild(pot);
  return pot;
}

export interface AnchoredBuntingEntry {
  readonly graphic: Graphics;
  readonly dx: number;
  readonly dy: number;
  readonly palette: readonly number[];
  readonly phase: number;
}

function drawFestoonPost(opts: {
  readonly layers: WorldLayers; readonly wx: number; readonly wy: number; readonly elev: number; readonly out: Sprite[];
}): void {
  const g = new Graphics();
  g.rect(-2, -34, 4, 34).fill(0x5c3d24);
  g.rect(-4, -36, 8, 3).fill(0x9a6d38);
  g.position.set(opts.wx * TILE_PX, opts.wy * TILE_PX - opts.elev * ELEVATION_LIFT_PX);
  g.zIndex = Math.round(opts.wy * TILE_PX) + opts.elev * 2;
  opts.layers.ysort.addChild(g);
  opts.out.push(g as unknown as Sprite);
}

export function redrawAnchoredBunting(entry: AnchoredBuntingEntry, timeSec: number): void {
  const { graphic: g, dx, dy, palette, phase } = entry;
  const len = Math.max(24, Math.hypot(dx, dy));
  const sag = Math.min(18, len * 0.14) + Math.sin(timeSec * 1.8 + phase) * 2.5;
  const swayX = Math.sin(timeSec * 1.4 + phase) * 2.2;
  const midX = dx * 0.5 + swayX;
  const midY = dy * 0.5 + sag;
  g.clear();
  g.moveTo(0, 0).quadraticCurveTo(midX, midY, dx, dy).stroke({ color: 0x3b2818, width: 2 });
  const count = Math.max(5, Math.min(14, Math.round(len / 14)));
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const omt = 1 - t;
    const px = omt * omt * 0 + 2 * omt * t * midX + t * t * dx;
    const py = omt * omt * 0 + 2 * omt * t * midY + t * t * dy;
    const col = palette[i % palette.length] ?? 0xfbbf24;
    g.poly([px - 3.5, py, px + 3.5, py, px + swayX * 0.35, py + 7]).fill(col);
  }
}

export function mountAnchoredBunting(p: KitPlacement, layers: WorldLayers, sprites: Sprite[]): AnchoredBuntingEntry | null {
  if (!p.span) return null;
  const { x1, y1, needsPosts, palette } = p.span;
  const elevY = p.elevation * ELEVATION_LIFT_PX;
  const anchorLift = 33;
  if (needsPosts) {
    drawFestoonPost({ layers, wx: p.x, wy: p.y, elev: p.elevation, out: sprites });
    drawFestoonPost({ layers, wx: x1, wy: y1, elev: p.elevation, out: sprites });
  }
  const g = new Graphics();
  const x0Px = p.x * TILE_PX;
  const y0Px = p.y * TILE_PX - elevY - anchorLift;
  const dx = x1 * TILE_PX - x0Px;
  const dy = (y1 * TILE_PX - elevY - anchorLift) - y0Px;
  g.position.set(x0Px, y0Px);
  g.zIndex = Math.round(Math.max(p.y, y1) * TILE_PX) + 46;
  layers.canopy.addChild(g);
  sprites.push(g as unknown as Sprite);
  const entry: AnchoredBuntingEntry = {
    graphic: g, dx, dy, palette: BUNTING_PALETTES[palette],
    phase: (Math.abs(Math.round(p.x * 11 + p.y * 5)) % 13) * 0.45,
  };
  redrawAnchoredBunting(entry, 0);
  return entry;
}
