/** 3/4 perspective stair painters (north, south, east, west ascents) with cohesive multi-tile stitching [REQ-P14-51]. */
import type { WorldChunkCache } from "@dc2d/engine";
import { TERRAIN_TEX_PX } from "../textures/terrainTextures.js";

const RIM_DARK = "#1b202a";
const LIFT_TEX_PX = 20;

export type StairAscentDir = "north" | "south" | "east" | "west";
export interface StairNeighborFlags { readonly leftOpen: boolean; readonly rightOpen: boolean; readonly topOpen: boolean; readonly bottomOpen: boolean }
export interface StairPaintOpts { readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly dir: StairAscentDir; readonly edges?: StairNeighborFlags | undefined }
const DEFAULT_EDGES: StairNeighborFlags = { leftOpen: true, rightOpen: true, topOpen: true, bottomOpen: true };

export function detectStairAscentDir(opts: { readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number; readonly baseElev: number }): StairAscentDir {
  const { cache, wx, wy, baseElev } = opts;
  if (cache.tileAt(wx, wy - 1).elevation === baseElev + 1) return "north";
  if (cache.tileAt(wx, wy + 1).elevation === baseElev + 1) return "south";
  if (cache.tileAt(wx + 1, wy).elevation === baseElev + 1) return "east";
  return cache.tileAt(wx - 1, wy).elevation === baseElev + 1 ? "west" : "north";
}

function isMatchingStairNeighbor(opts: { readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number; readonly baseElev: number; readonly dir: StairAscentDir }): boolean {
  const t = opts.cache.tileAt(opts.wx, opts.wy);
  return Boolean(t.stairs && t.elevation === opts.baseElev && detectStairAscentDir({ cache: opts.cache, wx: opts.wx, wy: opts.wy, baseElev: opts.baseElev }) === opts.dir);
}

export function detectStairEdgeFlags(opts: { readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number; readonly baseElev: number; readonly dir: StairAscentDir }): StairNeighborFlags {
  const { cache, wx, wy, baseElev, dir } = opts;
  return {
    leftOpen: !isMatchingStairNeighbor({ cache, wx: wx - 1, wy, baseElev, dir }), rightOpen: !isMatchingStairNeighbor({ cache, wx: wx + 1, wy, baseElev, dir }),
    topOpen: !isMatchingStairNeighbor({ cache, wx, wy: wy - 1, baseElev, dir }), bottomOpen: !isMatchingStairNeighbor({ cache, wx, wy: wy + 1, baseElev, dir }),
  };
}

const SOUTH_TREAD_TONES = ["#b2babf", "#aab2b8"] as const;
const SOUTH_RISER_TONES = ["#656d79", "#5e6672"] as const;

function paintSouthFacingStep(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly startX: number;
  readonly treadW: number; readonly stepIdx: number; readonly pitch: number;
}): void {
  const { ctx, px, startX, treadW, stepIdx, pitch } = opts;
  const sy = stepIdx * pitch;
  const endX = startX + treadW;
  const offset = (stepIdx % 2) * 8;
  for (let bx = px - offset; bx < endX; bx += 16) {
    const x0 = Math.max(startX, bx);
    const x1 = Math.min(endX, bx + 16);
    const bw = x1 - x0;
    if (bw <= 0) continue;
    const toneIdx = (Math.floor((bx - px + 16) / 16) + stepIdx) & 1;
    ctx.fillStyle = SOUTH_TREAD_TONES[toneIdx]!;
    ctx.fillRect(x0, sy, bw, 9);
    ctx.fillStyle = SOUTH_RISER_TONES[toneIdx]!;
    ctx.fillRect(x0, sy + 9, bw, pitch - 9);
    if (x1 < endX) {
      ctx.fillStyle = "rgba(27, 32, 42, 0.28)"; ctx.fillRect(x1 - 1, sy + 1, 1, 7);
      ctx.fillStyle = "rgba(27, 32, 42, 0.40)"; ctx.fillRect(x1 - 1, sy + 10, 1, pitch - 11);
    }
  }
  ctx.fillStyle = stepIdx === 0 ? "rgba(27, 32, 42, 0.12)" : "rgba(27, 32, 42, 0.26)";
  ctx.fillRect(startX, sy, treadW, 1);
  if (stepIdx > 0) {
    ctx.fillStyle = "rgba(27, 32, 42, 0.11)"; ctx.fillRect(startX, sy + 1, treadW, 1);
  }
  ctx.fillStyle = "#c8d0d4"; ctx.fillRect(startX, sy + 7, treadW, 1);
  ctx.fillStyle = stepIdx === 0 ? "#e6ece9" : "#dfe5e2";
  ctx.fillRect(startX, sy + 8, treadW, 1);
  ctx.fillStyle = "#3d4450"; ctx.fillRect(startX, sy + 9, treadW, 1);
  ctx.fillStyle = "#232833"; ctx.fillRect(startX, sy + pitch - 1, treadW, 1);
}

function paintNorthSideCurb(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly curbX: number; readonly seamX: number;
  readonly hiX: number; readonly totalH: number; readonly pitch: number;
}): void {
  const { ctx, curbX, seamX, hiX, totalH, pitch } = opts;
  ctx.fillStyle = "rgba(18, 23, 32, 0.30)";
  ctx.fillRect(seamX, 0, 1, totalH);
  ctx.fillStyle = "#8c949e";
  ctx.fillRect(curbX, 0, 2, totalH);
  ctx.fillStyle = "#aeb6be";
  ctx.fillRect(hiX, 0, 1, totalH);
  ctx.fillStyle = "rgba(27, 32, 42, 0.35)";
  for (let i = 1; i < 4; i++) ctx.fillRect(curbX, i * pitch, 2, 1);
}

function paintNorthStairs(ctx: CanvasRenderingContext2D, px: number, edges: StairNeighborFlags): void {
  const totalH = TERRAIN_TEX_PX + LIFT_TEX_PX;
  const pitch = Math.floor(totalH / 4);
  const startX = px + (edges.leftOpen ? 3 : 0);
  const treadW = TERRAIN_TEX_PX - (edges.leftOpen ? 3 : 0) - (edges.rightOpen ? 3 : 0);
  ctx.fillStyle = "#484e5a";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, totalH);
  for (let i = 0; i < 4; i++) paintSouthFacingStep({ ctx, px, startX, treadW, stepIdx: i, pitch });
  if (edges.leftOpen) paintNorthSideCurb({ ctx, curbX: px + 1, seamX: startX, hiX: px + 2, totalH, pitch });
  if (edges.rightOpen) paintNorthSideCurb({ ctx, curbX: px + TERRAIN_TEX_PX - 3, seamX: startX + treadW - 1, hiX: px + TERRAIN_TEX_PX - 3, totalH, pitch });
}

const NORTH_DESC_STEPS: readonly (readonly [string, string, string])[] = [
  ["#232833", "#9ca4b0", "#6e7684"],
  ["#232833", "#b4bcc4", "#868e9a"],
  ["#232833", "#ccd4d8", "#9ca4ae"],
  ["#232833", "#e2e8e6", "#b2babf"],
];

function paintNorthDescendingCurbs(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly px: number;
  readonly bandTop: number; readonly bandH: number; readonly edges: StairNeighborFlags;
}): void {
  const { ctx, px, bandTop, bandH, edges } = opts;
  if (edges.leftOpen) {
    ctx.fillStyle = "rgba(18, 23, 32, 0.28)"; ctx.fillRect(px + 3, bandTop, 2, bandH);
    ctx.fillStyle = RIM_DARK; ctx.fillRect(px, bandTop - 1, 1, bandH + 1);
    ctx.fillStyle = "#8c949e"; ctx.fillRect(px + 1, bandTop, 1, 6);
    ctx.fillStyle = "#aeb6be"; ctx.fillRect(px + 1, bandTop + 6, 2, bandH - 6);
    ctx.fillStyle = RIM_DARK; ctx.fillRect(px + 1, bandTop - 1, 1, 1);
  }
  if (edges.rightOpen) {
    const rx = px + TERRAIN_TEX_PX;
    ctx.fillStyle = "rgba(18, 23, 32, 0.28)"; ctx.fillRect(rx - 5, bandTop, 2, bandH);
    ctx.fillStyle = "#8c949e"; ctx.fillRect(rx - 2, bandTop, 1, 6);
    ctx.fillStyle = "#aeb6be"; ctx.fillRect(rx - 3, bandTop + 6, 2, bandH - 6);
    ctx.fillStyle = RIM_DARK; ctx.fillRect(rx - 1, bandTop - 1, 1, bandH + 1);
    ctx.fillStyle = RIM_DARK; ctx.fillRect(rx - 2, bandTop - 1, 1, 1);
  }
}

function paintSouthStairs(ctx: CanvasRenderingContext2D, px: number, edges: StairNeighborFlags): void {
  const startX = px + (edges.leftOpen ? 3 : 0);
  const treadW = TERRAIN_TEX_PX - (edges.leftOpen ? 3 : 0) - (edges.rightOpen ? 3 : 0);
  const bandTop = LIFT_TEX_PX;
  const bandH = TERRAIN_TEX_PX - bandTop; // 12px bridge from y=20 (elev-1) to y=32 (elev)
  const endX = startX + treadW;
  ctx.fillStyle = "#484e5a";
  ctx.fillRect(startX, bandTop, treadW, bandH);
  NORTH_DESC_STEPS.forEach(([crease, lip, tread], i) => {
    const sy = bandTop + i * 3;
    ctx.fillStyle = crease; ctx.fillRect(startX, sy, treadW, 1);
    ctx.fillStyle = lip; ctx.fillRect(startX, sy + 1, treadW, 1);
    ctx.fillStyle = tread; ctx.fillRect(startX, sy + 2, treadW, 1);
    ctx.fillStyle = "rgba(27, 32, 42, 0.28)";
    const offset = (i % 2) * 8;
    for (let bx = px - offset + 16; bx < endX; bx += 16) {
      if (bx > startX) ctx.fillRect(bx - 1, sy + 1, 1, 2);
    }
  });
  paintNorthDescendingCurbs({ ctx, px, bandTop, bandH, edges });
}

const SIDE_STEP_COLORS: readonly string[] = [
  "#232833", "#dfe5e2", "#c6ced2", "#aeb6ba", "#aeb6ba", "#a6aeb4", "#9aa2aa", "#808892",
];

function paintSideCheekColumn(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly x: number; readonly lx: number;
  readonly stepBot: number; readonly isStepEdge: boolean;
}): void {
  const { ctx, x, lx, stepBot, isStepEdge } = opts;
  const totalBot = TERRAIN_TEX_PX + LIFT_TEX_PX;
  const cheekH = totalBot - stepBot;
  if (cheekH <= 0) return;
  ctx.fillStyle = "#474c57"; ctx.fillRect(x, stepBot, 1, cheekH);
  if (cheekH > 2) {
    ctx.fillStyle = "#7a808a"; ctx.fillRect(x, stepBot + 1, 1, Math.min(7, cheekH - 2));
  }
  if (cheekH > 9) {
    ctx.fillStyle = "#606670"; ctx.fillRect(x, stepBot + 8, 1, Math.max(0, cheekH - 10));
  }
  if (lx % 8 === 0 && cheekH > 4) {
    ctx.fillStyle = "rgba(35, 40, 51, 0.40)"; ctx.fillRect(x, stepBot + 1, 1, Math.min(8, cheekH - 3));
  }
  if (isStepEdge && cheekH > 2) {
    ctx.fillStyle = RIM_DARK; ctx.fillRect(x, stepBot, 1, cheekH);
  }
  ctx.fillStyle = RIM_DARK; ctx.fillRect(x, totalBot - Math.min(2, cheekH), 1, Math.min(2, cheekH));
}

function paintSideColumnSeamDots(ctx: CanvasRenderingContext2D, opts: {
  readonly x: number; readonly stepIdx: number; readonly stepTop: number; readonly stepBot: number;
}): void {
  ctx.fillStyle = "rgba(35, 40, 51, 0.30)";
  const seamOff = (opts.stepIdx % 2) * 6;
  for (const baseY of [10, 22, 34, 46]) {
    const sy = baseY + seamOff;
    if (sy >= opts.stepTop + 2 && sy <= opts.stepBot - 3) ctx.fillRect(opts.x, sy, 1, 1);
  }
}

function paintSideColumnSeamsAndCaps(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly x: number; readonly lx: number;
  readonly stepIdx: number; readonly localInStep: number; readonly stepTop: number; readonly edges: StairNeighborFlags;
}): void {
  const { ctx, x, lx, stepIdx, localInStep, stepTop, edges } = opts;
  const stepBot = stepTop + TERRAIN_TEX_PX;
  const inner = localInStep >= 1;
  if (inner) paintSideColumnSeamDots(ctx, { x, stepIdx, stepTop, stepBot });
  if (edges.topOpen) {
    ctx.fillStyle = RIM_DARK; ctx.fillRect(x, stepTop, 1, 1);
    if (inner) { ctx.fillStyle = "#d8dedc"; ctx.fillRect(x, stepTop + 1, 1, 1); }
  }
  if (!edges.bottomOpen) return;
  if (inner) { ctx.fillStyle = "#c6ced2"; ctx.fillRect(x, stepBot - 2, 1, 1); }
  ctx.fillStyle = RIM_DARK; ctx.fillRect(x, stepBot - 1, 1, 1);
  paintSideCheekColumn({ ctx, x, lx, stepBot, isStepEdge: !inner });
}

function paintSideColumn(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly lx: number;
  readonly eastUp: boolean; readonly edges: StairNeighborFlags;
}): void {
  const { ctx, px, lx, eastUp, edges } = opts;
  const x = px + lx;
  const distFromLow = eastUp ? lx : (TERRAIN_TEX_PX - 1 - lx);
  const stepIdx = Math.floor(distFromLow / 8);
  const localInStep = distFromLow & 7;
  const stepTop = (3 - stepIdx) * 5;
  ctx.fillStyle = SIDE_STEP_COLORS[localInStep]!;
  ctx.fillRect(x, stepTop, 1, TERRAIN_TEX_PX);
  paintSideColumnSeamsAndCaps({ ctx, x, lx, stepIdx, localInStep, stepTop, edges });
}

function paintSideStairs(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly eastUp: boolean; readonly edges: StairNeighborFlags;
}): void {
  const { ctx, px, eastUp, edges } = opts;
  for (let lx = 0; lx < TERRAIN_TEX_PX; lx++) {
    paintSideColumn({ ctx, px, lx, eastUp, edges });
  }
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
  if (opts.dir === "north") {
    paintNorthStairs(opts.ctx, opts.px, edges);
    paintStairMossAndTrim({ ctx: opts.ctx, px: opts.px, height, edges });
    return;
  }
  if (opts.dir === "south") paintSouthStairs(opts.ctx, opts.px, edges);
  else paintSideStairs({ ctx: opts.ctx, px: opts.px, eastUp: opts.dir === "east", edges });
}
