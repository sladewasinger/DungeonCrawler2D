/** 3/4 perspective stair painters (north, south, east, west ascents) for cliff strips. */
import type { WorldChunkCache } from "@dc2d/engine";
import { TERRAIN_TEX_PX } from "../textures/terrainTextures.js";

const RIM_DARK = "#1b202a";
const LIFT_TEX_PX = 20;

export type StairAscentDir = "north" | "south" | "east" | "west";

export function detectStairAscentDir(opts: {
  readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number; readonly baseElev: number;
}): StairAscentDir {
  const { cache, wx, wy, baseElev } = opts;
  if (cache.tileAt(wx, wy - 1).elevation === baseElev + 1) return "north";
  if (cache.tileAt(wx, wy + 1).elevation === baseElev + 1) return "south";
  if (cache.tileAt(wx + 1, wy).elevation === baseElev + 1) return "east";
  if (cache.tileAt(wx - 1, wy).elevation === baseElev + 1) return "west";
  return "north";
}

function paintNorthStairs(ctx: CanvasRenderingContext2D, px: number): void {
  const stepCount = 4;
  const totalH = TERRAIN_TEX_PX + LIFT_TEX_PX;
  const pitch = Math.floor(totalH / stepCount);
  ctx.fillStyle = "#484e5a";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, totalH);
  for (let i = 0; i < stepCount; i++) {
    const sy = i * pitch;
    ctx.fillStyle = "#d8dedc";
    ctx.fillRect(px + 3, sy, TERRAIN_TEX_PX - 6, 2);
    ctx.fillStyle = "#aeb6ba";
    ctx.fillRect(px + 3, sy + 2, TERRAIN_TEX_PX - 6, 5);
    ctx.fillStyle = "#626a76";
    ctx.fillRect(px + 3, sy + 7, TERRAIN_TEX_PX - 6, pitch - 8);
    ctx.fillStyle = "#232833";
    ctx.fillRect(px + 3, sy + pitch - 1, TERRAIN_TEX_PX - 6, 1);
  }
  ctx.fillStyle = "#878f98";
  ctx.fillRect(px + 1, 0, 2, totalH);
  ctx.fillRect(px + TERRAIN_TEX_PX - 3, 0, 2, totalH);
}

function paintSouthStairs(ctx: CanvasRenderingContext2D, px: number): void {
  const totalH = TERRAIN_TEX_PX + LIFT_TEX_PX;
  ctx.fillStyle = "#5a606d";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, totalH);
  for (let i = 0; i < 4; i++) {
    const sy = i * 8;
    ctx.fillStyle = "#2b303c";
    ctx.fillRect(px + 3, sy, TERRAIN_TEX_PX - 6, 2);
    ctx.fillStyle = "#9da5b0";
    ctx.fillRect(px + 3, sy + 2, TERRAIN_TEX_PX - 6, 5);
    ctx.fillStyle = "#cfd7de";
    ctx.fillRect(px + 3, sy + 6, TERRAIN_TEX_PX - 6, 1);
  }
  ctx.fillStyle = "#7a828c";
  ctx.fillRect(px + 1, 0, 2, TERRAIN_TEX_PX);
  ctx.fillRect(px + TERRAIN_TEX_PX - 3, 0, 2, TERRAIN_TEX_PX);
}

function paintSideStairs(ctx: CanvasRenderingContext2D, px: number, eastUp: boolean): void {
  const stepW = 6;
  for (let i = 0; i < 5; i++) {
    const sx = eastUp ? px + 1 + i * stepW : px + TERRAIN_TEX_PX - 1 - (i + 1) * stepW;
    const dropY = 2 + (4 - i) * 3;
    const riserH = TERRAIN_TEX_PX + 10 - dropY;
    ctx.fillStyle = "#c9d0d4";
    ctx.fillRect(sx, dropY, stepW, 3);
    ctx.fillStyle = "#9ca4ae";
    ctx.fillRect(sx, dropY + 3, stepW, 18);
    ctx.fillStyle = "#59606c";
    ctx.fillRect(sx, dropY + 21, stepW, Math.max(4, riserH - 21));
    ctx.fillStyle = "#252a35";
    ctx.fillRect(eastUp ? sx : sx + stepW - 1, dropY, 1, riserH);
  }
  ctx.fillStyle = "#8a929c";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, 3);
}

export function paintStairCell(ctx: CanvasRenderingContext2D, px: number, dir: StairAscentDir): void {
  const height = TERRAIN_TEX_PX + LIFT_TEX_PX;
  if (dir === "north") paintNorthStairs(ctx, px);
  else if (dir === "south") paintSouthStairs(ctx, px);
  else paintSideStairs(ctx, px, dir === "east");
  ctx.fillStyle = "#4d8a3c";
  ctx.fillRect(px + 1, 6, 2, 4);
  ctx.fillRect(px + TERRAIN_TEX_PX - 3, 18, 2, 4);
  ctx.fillStyle = RIM_DARK;
  ctx.fillRect(px, 0, 1, height);
  ctx.fillRect(px + TERRAIN_TEX_PX - 1, 0, 1, height);
}
