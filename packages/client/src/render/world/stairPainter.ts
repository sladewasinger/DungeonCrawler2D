/** 3/4 perspective stair painters (north, south, east, west ascents) with cohesive multi-tile stitching [REQ-P14-51]. */
import type { WorldChunkCache } from "@dc2d/engine";
import { TERRAIN_TEX_PX } from "../textures/terrainTextures.js";

const RIM_DARK = "#1b202a";
const LIFT_TEX_PX = 20;

export type StairAscentDir = "north" | "south" | "east" | "west";

export interface StairNeighborFlags {
  readonly leftOpen: boolean;
  readonly rightOpen: boolean;
  readonly topOpen: boolean;
  readonly bottomOpen: boolean;
}

export interface StairPaintOpts {
  readonly ctx: CanvasRenderingContext2D;
  readonly px: number;
  readonly dir: StairAscentDir;
  readonly edges?: StairNeighborFlags | undefined;
}

const DEFAULT_EDGES: StairNeighborFlags = { leftOpen: true, rightOpen: true, topOpen: true, bottomOpen: true };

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

function isMatchingStairNeighbor(opts: {
  readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number;
  readonly baseElev: number; readonly dir: StairAscentDir;
}): boolean {
  const t = opts.cache.tileAt(opts.wx, opts.wy);
  if (!t.stairs || t.elevation !== opts.baseElev) return false;
  return detectStairAscentDir({ cache: opts.cache, wx: opts.wx, wy: opts.wy, baseElev: opts.baseElev }) === opts.dir;
}

export function detectStairEdgeFlags(opts: {
  readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number;
  readonly baseElev: number; readonly dir: StairAscentDir;
}): StairNeighborFlags {
  const { cache, wx, wy, baseElev, dir } = opts;
  return {
    leftOpen: !isMatchingStairNeighbor({ cache, wx: wx - 1, wy, baseElev, dir }),
    rightOpen: !isMatchingStairNeighbor({ cache, wx: wx + 1, wy, baseElev, dir }),
    topOpen: !isMatchingStairNeighbor({ cache, wx, wy: wy - 1, baseElev, dir }),
    bottomOpen: !isMatchingStairNeighbor({ cache, wx, wy: wy + 1, baseElev, dir }),
  };
}

function paintNorthStairs(ctx: CanvasRenderingContext2D, px: number, edges: StairNeighborFlags): void {
  const totalH = TERRAIN_TEX_PX + LIFT_TEX_PX;
  const pitch = Math.floor(totalH / 4);
  const startX = px + (edges.leftOpen ? 3 : 0);
  const treadW = TERRAIN_TEX_PX - (edges.leftOpen ? 3 : 0) - (edges.rightOpen ? 3 : 0);
  ctx.fillStyle = "#484e5a";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, totalH);
  for (let i = 0; i < 4; i++) {
    const sy = i * pitch;
    ctx.fillStyle = "#d8dedc"; ctx.fillRect(startX, sy, treadW, 2);
    ctx.fillStyle = "#aeb6ba"; ctx.fillRect(startX, sy + 2, treadW, 5);
    ctx.fillStyle = "#626a76"; ctx.fillRect(startX, sy + 7, treadW, pitch - 8);
    ctx.fillStyle = "#232833"; ctx.fillRect(startX, sy + pitch - 1, treadW, 1);
  }
  ctx.fillStyle = "#878f98";
  if (edges.leftOpen) ctx.fillRect(px + 1, 0, 2, totalH);
  if (edges.rightOpen) ctx.fillRect(px + TERRAIN_TEX_PX - 3, 0, 2, totalH);
}

function paintSouthStairs(ctx: CanvasRenderingContext2D, px: number, edges: StairNeighborFlags): void {
  const totalH = TERRAIN_TEX_PX + LIFT_TEX_PX;
  const startX = px + (edges.leftOpen ? 3 : 0);
  const treadW = TERRAIN_TEX_PX - (edges.leftOpen ? 3 : 0) - (edges.rightOpen ? 3 : 0);
  ctx.fillStyle = "#5a606d";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, totalH);
  for (let i = 0; i < 4; i++) {
    const sy = i * 8;
    ctx.fillStyle = "#2b303c"; ctx.fillRect(startX, sy, treadW, 2);
    ctx.fillStyle = "#9da5b0"; ctx.fillRect(startX, sy + 2, treadW, 5);
    ctx.fillStyle = "#cfd7de"; ctx.fillRect(startX, sy + 6, treadW, 1);
  }
  ctx.fillStyle = "#7a828c";
  if (edges.leftOpen) ctx.fillRect(px + 1, 0, 2, TERRAIN_TEX_PX);
  if (edges.rightOpen) ctx.fillRect(px + TERRAIN_TEX_PX - 3, 0, 2, TERRAIN_TEX_PX);
}

function paintSideStepColumn(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly sx: number; readonly eastUp: boolean;
  readonly dropY: number; readonly riserH: number;
}): void {
  const { ctx, sx, eastUp, dropY, riserH } = opts;
  const stepW = 6;
  ctx.fillStyle = "#c9d0d4"; ctx.fillRect(sx, dropY, stepW, 3);
  ctx.fillStyle = "#9ca4ae"; ctx.fillRect(sx, dropY + 3, stepW, 18);
  ctx.fillStyle = "#59606c"; ctx.fillRect(sx, dropY + 21, stepW, Math.max(4, riserH - 21));
  ctx.fillStyle = "#252a35"; ctx.fillRect(eastUp ? sx : sx + stepW - 1, dropY, 1, riserH);
}

function paintSideStairs(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly eastUp: boolean; readonly edges: StairNeighborFlags;
}): void {
  const { ctx, px, eastUp, edges } = opts;
  const topInset = edges.topOpen ? 2 : 0;
  const botExtend = edges.bottomOpen ? 10 : LIFT_TEX_PX;
  for (let i = 0; i < 5; i++) {
    const sx = eastUp ? px + 1 + i * 6 : px + TERRAIN_TEX_PX - 1 - (i + 1) * 6;
    const dropY = edges.topOpen ? topInset + (4 - i) * 3 : 0;
    paintSideStepColumn({ ctx, sx, eastUp, dropY, riserH: TERRAIN_TEX_PX + botExtend - dropY });
  }
  ctx.fillStyle = RIM_DARK;
  if (edges.topOpen) ctx.fillRect(px, 0, TERRAIN_TEX_PX, 2);
  if (edges.bottomOpen) ctx.fillRect(px, TERRAIN_TEX_PX + 10, TERRAIN_TEX_PX, 2);
}

function paintStairMossAndTrim(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly height: number; readonly edges: StairNeighborFlags;
}): void {
  const { ctx, px, height, edges } = opts;
  ctx.fillStyle = "#4d8a3c";
  if (edges.leftOpen) ctx.fillRect(px + 1, 6, 2, 4);
  if (edges.rightOpen) ctx.fillRect(px + TERRAIN_TEX_PX - 3, 18, 2, 4);
  ctx.fillStyle = RIM_DARK;
  if (edges.leftOpen) ctx.fillRect(px, 0, 1, height);
  if (edges.rightOpen) ctx.fillRect(px + TERRAIN_TEX_PX - 1, 0, 1, height);
}

export function paintStairCell(opts: StairPaintOpts): void {
  const edges = opts.edges ?? DEFAULT_EDGES;
  const height = TERRAIN_TEX_PX + LIFT_TEX_PX;
  if (opts.dir === "north") paintNorthStairs(opts.ctx, opts.px, edges);
  else if (opts.dir === "south") paintSouthStairs(opts.ctx, opts.px, edges);
  else paintSideStairs({ ctx: opts.ctx, px: opts.px, eastUp: opts.dir === "east", edges });
  paintStairMossAndTrim({ ctx: opts.ctx, px: opts.px, height, edges });
}
