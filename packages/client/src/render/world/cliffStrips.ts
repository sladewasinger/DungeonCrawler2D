/** Renders lifted 3/4 cliff plateau rows, vertical cliff strata, rim bevels, and sloped staircases at 32px/tile. */
import { CHUNK_SIZE, GroundKind, TILE_PX, getHavenholdElevationAt, worldTileIndex, type WorldChunkCache } from "@dc2d/engine";
import { Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../textures/pixelCanvas.js";
import { TERRAIN_TEX_PX, type TerrainTileAtlas } from "../textures/terrainTextures.js";
import { isGoldenSuppressedTile, paintGoldenBuildingPad, paintGreyboxSouthWall, paintGreyboxTopCell } from "./cityGreybox.js";
import { detectStairAscentDir, detectStairEdgeFlags, paintStairCell } from "./stairPainter.js";
import { paintElevatedTileTransitions } from "./tileTransitionHelper.js";

export const ELEVATION_LIFT_PX = 10;
const LIFT_TEX_PX = ELEVATION_LIFT_PX * 2;
const STRIP_SCALE = TILE_PX / TERRAIN_TEX_PX;

export interface ElevatedRowStrip {
  readonly texture: Texture;
  readonly x: number;
  readonly y: number;
  readonly zIndex: number;
  readonly scale: number;
}

const RIM_DARK = "#1b202a";

/** Underlying terrain elevation with `+2` greybox building lift stripped so adjacent cliffs render cleanly. */
export function effectiveTerrainElevation(cache: WorldChunkCache, wx: number, wy: number): number {
  const t = cache.tileAt(wx, wy);
  return isGoldenSuppressedTile(wx, wy, t.ground) ? getHavenholdElevationAt(wx, wy) : t.elevation;
}

function paintDropOffBevels(input: {
  readonly ctx: CanvasRenderingContext2D;
  readonly cache: WorldChunkCache;
  readonly wx: number;
  readonly wy: number;
  readonly px: number;
  readonly elev: number;
}): void {
  const { ctx, cache, wx, wy, px, elev } = input;
  const n = cache.tileAt(wx, wy - 1);
  const w = cache.tileAt(wx - 1, wy);
  const e = cache.tileAt(wx + 1, wy);
  if (effectiveTerrainElevation(cache, wx, wy - 1) < elev && !n.stairs) {
    ctx.fillStyle = RIM_DARK;
    ctx.fillRect(px, 0, TERRAIN_TEX_PX, 2);
    ctx.fillStyle = "rgba(232, 244, 198, 0.42)";
    ctx.fillRect(px, 2, TERRAIN_TEX_PX, 4);
  }
  if (effectiveTerrainElevation(cache, wx - 1, wy) < elev && !w.stairs) {
    ctx.fillStyle = RIM_DARK;
    ctx.fillRect(px, 0, 2, TERRAIN_TEX_PX);
    ctx.fillStyle = "rgba(232, 244, 198, 0.30)";
    ctx.fillRect(px + 2, 0, 4, TERRAIN_TEX_PX);
  }
  if (effectiveTerrainElevation(cache, wx + 1, wy) < elev && !e.stairs) {
    ctx.fillStyle = RIM_DARK;
    ctx.fillRect(px + TERRAIN_TEX_PX - 2, 0, 2, TERRAIN_TEX_PX);
    ctx.fillStyle = "rgba(18, 24, 34, 0.34)";
    ctx.fillRect(px + TERRAIN_TEX_PX - 6, 0, 4, TERRAIN_TEX_PX);
  }
}

function paintCliffOverhangRim(ctx: CanvasRenderingContext2D, px: number, wx: number): void {
  ctx.fillStyle = "#6ea84b";
  ctx.fillRect(px, TERRAIN_TEX_PX - 4, TERRAIN_TEX_PX, 3);
  ctx.fillStyle = "#589340";
  ctx.fillRect(px, TERRAIN_TEX_PX - 1, TERRAIN_TEX_PX, 2);
  for (let i = 0; i < 4; i++) {
    const sx = px + i * 8 + (((wx * 3 + i) & 1) === 0 ? 1 : 2);
    const drop = 2 + ((wx + i) % 3);
    ctx.fillStyle = "#437632";
    ctx.fillRect(sx, TERRAIN_TEX_PX + 1, 5, drop);
    ctx.fillStyle = "#242832";
    ctx.fillRect(sx, TERRAIN_TEX_PX + 1 + drop, 5, 2);
  }
}

function paintCliffAshlarDetail(opts: { readonly ctx: CanvasRenderingContext2D; readonly px: number; readonly wx: number; readonly wy: number }): void {
  const { ctx, px, wx, wy } = opts;
  for (let col = 0; col < 3; col++) {
    const cx = px + 3 + col * 10 + ((wx + col) % 2);
    ctx.fillStyle = "#9fa59f";
    ctx.fillRect(cx, TERRAIN_TEX_PX + 4, 6, 1);
    ctx.fillStyle = "#2f3440";
    ctx.fillRect(cx + 5, TERRAIN_TEX_PX + 3, 2, 7);
    ctx.fillRect(cx - 1, TERRAIN_TEX_PX + 11, 2, 6);
    if ((wx + wy + col) % 3 === 0) {
      ctx.fillStyle = "#3e7832";
      ctx.fillRect(cx + 1, TERRAIN_TEX_PX + 3, 3, 7);
      ctx.fillStyle = "#65a846";
      ctx.fillRect(cx + 2, TERRAIN_TEX_PX + 5, 2, 4);
    }
  }
}

function paintSouthCliffWall(input: {
  readonly ctx: CanvasRenderingContext2D;
  readonly cache: WorldChunkCache;
  readonly wx: number;
  readonly wy: number;
  readonly px: number;
  readonly elev: number;
}): void {
  const { ctx, cache, wx, wy, px, elev } = input;
  const south = cache.tileAt(wx, wy + 1);
  if (effectiveTerrainElevation(cache, wx, wy + 1) >= elev || south.stairs) return;

  ctx.fillStyle = "#474c57";
  ctx.fillRect(px, TERRAIN_TEX_PX, TERRAIN_TEX_PX, LIFT_TEX_PX);
  ctx.fillStyle = "#7a808a";
  ctx.fillRect(px, TERRAIN_TEX_PX + 2, TERRAIN_TEX_PX, 7);
  ctx.fillStyle = "#606670";
  ctx.fillRect(px, TERRAIN_TEX_PX + 9, TERRAIN_TEX_PX, 6);
  ctx.fillStyle = RIM_DARK;
  ctx.fillRect(px, TERRAIN_TEX_PX + LIFT_TEX_PX - 2, TERRAIN_TEX_PX, 2);

  paintCliffAshlarDetail({ ctx, px, wx, wy });
  paintCliffOverhangRim(ctx, px, wx);
  ctx.fillStyle = RIM_DARK;
  if (effectiveTerrainElevation(cache, wx - 1, wy) < elev) ctx.fillRect(px, TERRAIN_TEX_PX, 2, LIFT_TEX_PX);
  if (effectiveTerrainElevation(cache, wx + 1, wy) < elev) ctx.fillRect(px + TERRAIN_TEX_PX - 2, TERRAIN_TEX_PX, 2, LIFT_TEX_PX);
}

interface RowCellCtx {
  readonly canvasData: ReturnType<typeof createPixelCanvas>;
  readonly cache: WorldChunkCache;
  readonly atlas: TerrainTileAtlas;
  readonly variant: Uint8Array;
  readonly wx: number;
  readonly wy: number;
  readonly lx: number;
  readonly ly: number;
  readonly elev: number;
  readonly isStair: boolean;
}

function paintTileSurface(opts: {
  readonly ctx: RowCellCtx; readonly px: number; readonly ground: GroundKind; readonly isGreybox: boolean;
}): void {
  const { ctx, px, ground, isGreybox } = opts;
  if (isGreybox) {
    paintGreyboxTopCell({ ctx: ctx.canvasData.ctx, px, wx: ctx.wx, wy: ctx.wy, ground });
    return;
  }
  const v = ctx.variant[worldTileIndex(ctx.lx, ctx.ly)] ?? 0;
  const img = ctx.atlas.variants.get(ground)?.[v % 4];
  if (img) ctx.canvasData.ctx.drawImage(img, px, 0);
  paintElevatedTileTransitions({
    ctx: ctx.canvasData.ctx, cache: ctx.cache, atlas: ctx.atlas,
    px, wx: ctx.wx, wy: ctx.wy, elev: ctx.elev, ground, variantIdx: v,
  });
}

function paintRowCell(ctx: RowCellCtx, pxOffset: number): void {
  const px = (ctx.lx - pxOffset) * TERRAIN_TEX_PX;
  if (ctx.isStair) {
    const baseElev = ctx.elev - 1;
    const dir = detectStairAscentDir({ cache: ctx.cache, wx: ctx.wx, wy: ctx.wy, baseElev });
    const edges = detectStairEdgeFlags({ cache: ctx.cache, wx: ctx.wx, wy: ctx.wy, baseElev, dir });
    paintStairCell({ ctx: ctx.canvasData.ctx, px, dir, edges });
    return;
  }
  const tile = ctx.cache.tileAt(ctx.wx, ctx.wy);
  if (isGoldenSuppressedTile(ctx.wx, ctx.wy, tile.ground)) { paintGoldenBuildingPad(ctx.canvasData.ctx, px); return; }
  const isGreybox = tile.ground === GroundKind.BuildingRoof || tile.ground === GroundKind.TownWall;
  paintTileSurface({ ctx, px, ground: tile.ground, isGreybox });
  paintDropOffBevels({ ctx: ctx.canvasData.ctx, cache: ctx.cache, wx: ctx.wx, wy: ctx.wy, px, elev: ctx.elev });
  if (isGreybox) paintGreyboxSouthWall({ ctx: ctx.canvasData.ctx, cache: ctx.cache, wx: ctx.wx, wy: ctx.wy, px, elev: ctx.elev, ground: tile.ground });
  else paintSouthCliffWall({ ctx: ctx.canvasData.ctx, cache: ctx.cache, wx: ctx.wx, wy: ctx.wy, px, elev: ctx.elev });
}

function tileVisualElevCap(opts: {
  readonly tile: { readonly elevation: number; readonly ground: GroundKind; readonly stairs: boolean };
  readonly wx: number; readonly wy: number; readonly elev: number;
}): boolean {
  if (opts.tile.stairs && opts.elev === opts.tile.elevation + 1) return true;
  if (opts.tile.elevation < opts.elev) return false;
  if (isGoldenSuppressedTile(opts.wx, opts.wy, opts.tile.ground)) return opts.elev <= getHavenholdElevationAt(opts.wx, opts.wy);
  return true;
}

function findRowElevSpan(opts: {
  readonly cache: WorldChunkCache; readonly cx: number; readonly wy: number; readonly elev: number;
}): { readonly minLx: number; readonly maxLx: number } | null {
  let minLx = CHUNK_SIZE;
  let maxLx = -1;
  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    const wx = opts.cx * CHUNK_SIZE + lx;
    const tile = opts.cache.tileAt(wx, opts.wy);
    if (!tileVisualElevCap({ tile, wx, wy: opts.wy, elev: opts.elev })) continue;
    if (lx < minLx) minLx = lx;
    if (lx > maxLx) maxLx = lx;
  }
  return maxLx >= minLx ? { minLx, maxLx } : null;
}

function bakeSingleElevationRow(input: {
  readonly cache: WorldChunkCache; readonly atlas: TerrainTileAtlas; readonly variant: Uint8Array;
  readonly cx: number; readonly cy: number; readonly ly: number; readonly elev: number;
}): ElevatedRowStrip | null {
  const wy = input.cy * CHUNK_SIZE + input.ly;
  const span = findRowElevSpan({ cache: input.cache, cx: input.cx, wy, elev: input.elev });
  if (!span) return null;
  const stripArtW = (span.maxLx - span.minLx + 1) * TERRAIN_TEX_PX;
  const canvasData = createPixelCanvas(stripArtW, TERRAIN_TEX_PX + LIFT_TEX_PX, { willReadFrequently: false });
  for (let lx = span.minLx; lx <= span.maxLx; lx++) {
    const wx = input.cx * CHUNK_SIZE + lx;
    const tile = input.cache.tileAt(wx, wy);
    const isStair = tile.stairs && input.elev === tile.elevation + 1;
    if (!tileVisualElevCap({ tile, wx, wy, elev: input.elev })) continue;
    paintRowCell({ canvasData, cache: input.cache, atlas: input.atlas, variant: input.variant, wx, wy, lx, ly: input.ly, elev: input.elev, isStair }, span.minLx);
  }
  return {
    texture: canvasToNearestTexture(canvasData.canvas),
    x: (input.cx * CHUNK_SIZE + span.minLx) * TILE_PX,
    y: wy * TILE_PX - input.elev * ELEVATION_LIFT_PX,
    zIndex: wy * TILE_PX + (input.elev - 1) - 6,
    scale: STRIP_SCALE,
  };
}

export function playerVisualElevation(input: {
  readonly cache: WorldChunkCache; readonly x: number; readonly y: number; readonly baseElev: number;
}): { readonly visualElev: number; readonly sortBoost: number } {
  const tx = Math.floor(input.x); const ty = Math.floor(input.y);
  const tile = input.cache.tileAt(tx, ty);
  if (!tile.stairs) return { visualElev: input.baseElev, sortBoost: input.baseElev * 2 };
  const dir = detectStairAscentDir({ cache: input.cache, wx: tx, wy: ty, baseElev: tile.elevation });
  const fx = input.x - tx; const fy = input.y - ty;
  let frac = 1 - fy;
  if (dir === "south") frac = fy;
  else if (dir === "east") frac = fx;
  else if (dir === "west") frac = 1 - fx;
  return { visualElev: tile.elevation + Math.max(0, Math.min(1, frac)), sortBoost: (tile.elevation + 1) * 2 };
}

export function findChunkMaxVisualElev(chunk: ReturnType<WorldChunkCache["getChunk"]>): number {
  let maxElev = 0;
  for (let i = 0; i < chunk.elevation.length; i++) {
    const e = (chunk.elevation[i] ?? 0) + (chunk.stairs[i] ? 1 : 0);
    if (e > maxElev) maxElev = Math.min(9, e);
  }
  return maxElev;
}

export function bakeElevatedChunkRowSlice(opts: {
  readonly cache: WorldChunkCache; readonly atlas: TerrainTileAtlas;
  readonly cx: number; readonly cy: number;
  readonly startLy: number; readonly maxRows: number; readonly maxElev?: number | undefined;
}): { readonly strips: readonly ElevatedRowStrip[]; readonly nextLy: number; readonly done: boolean } {
  const chunk = opts.cache.getChunk(opts.cx, opts.cy);
  const maxElev = opts.maxElev ?? findChunkMaxVisualElev(chunk);
  if (maxElev <= 0 || opts.startLy >= CHUNK_SIZE) return { strips: [], nextLy: CHUNK_SIZE, done: true };
  const endLy = Math.min(CHUNK_SIZE, opts.startLy + Math.max(1, opts.maxRows));
  const strips: ElevatedRowStrip[] = [];
  for (let ly = opts.startLy; ly < endLy; ly++) {
    for (let elev = 1; elev <= maxElev; elev++) {
      const row = bakeSingleElevationRow({ cache: opts.cache, atlas: opts.atlas, variant: chunk.variant, cx: opts.cx, cy: opts.cy, ly, elev });
      if (row) strips.push(row);
    }
  }
  return { strips, nextLy: endLy, done: endLy >= CHUNK_SIZE };
}

export function bakeElevatedChunkRows(
  cache: WorldChunkCache,
  atlas: TerrainTileAtlas,
  coords: { readonly cx: number; readonly cy: number },
): readonly ElevatedRowStrip[] {
  return bakeElevatedChunkRowSlice({ cache, atlas, cx: coords.cx, cy: coords.cy, startLy: 0, maxRows: CHUNK_SIZE }).strips;
}
