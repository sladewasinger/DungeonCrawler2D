/** 32x32 Cainos-style pixel-art terrain overlays and cliff/stair preview tiles. */
import { GroundKind } from "@dc2d/engine";
import { createPixelCanvas, seededPixelNoise } from "./pixelCanvas.js";
import {
  paintCloverCluster,
  paintDuneRipple,
  paintForestMossAndLeaves,
  paintGrassTuft3,
  paintMossCushion,
  paintNaturalStoneFractures,
  paintSmallPebble,
  paintWaterShimmer,
  paintWildflower,
  px,
  TERRAIN_TEX_PX,
  wrapPx,
  type TilePalette,
} from "./terrainTileMotifs.js";

export { TERRAIN_TEX_PX, type TilePalette } from "./terrainTileMotifs.js";

const GRASS_SET = new Set<GroundKind>([
  GroundKind.Grass, GroundKind.MeadowGrass, GroundKind.ForestFloor,
  GroundKind.AutumnGrass, GroundKind.AutumnFloor, GroundKind.BogMoss, GroundKind.CursedMoss,
  GroundKind.CityGardenGrass, GroundKind.GardenLawn, GroundKind.FlowerBed,
]);
const EARTH_SET = new Set<GroundKind>([GroundKind.Sand, GroundKind.DirtPath, GroundKind.BogMud, GroundKind.AshGround, GroundKind.PackedDirt, GroundKind.GardenGravel]);
const STONE_SET = new Set<GroundKind>([GroundKind.CliffStone, GroundKind.MossStone, GroundKind.SlateRock, GroundKind.RuinFlagstone]);
const CITY_ARCH_SET = new Set<GroundKind>([
  GroundKind.CityCobble, GroundKind.CityPlazaStone, GroundKind.CityWoodPlank,
  GroundKind.HighStreetCobble, GroundKind.LaneCobble, GroundKind.PlazaFlagstone, GroundKind.HerringboneBrick,
  GroundKind.Boardwalk, GroundKind.IronGrate, GroundKind.StairStone, GroundKind.Embankment,
  GroundKind.BuildingRoof, GroundKind.TownWall,
]);
const LARGE_STONE_KINDS = new Set<GroundKind>([GroundKind.CityPlazaStone, GroundKind.PlazaFlagstone, GroundKind.Embankment, GroundKind.TownWall]);

export interface DetailPaintInput {
  readonly ctx: CanvasRenderingContext2D;
  readonly kind: GroundKind;
  readonly variant: number;
  readonly palette: TilePalette;
}

export function paintOrganicDetails(input: DetailPaintInput): void {
  if (input.kind === GroundKind.InteriorVoid) return;
  if (CITY_ARCH_SET.has(input.kind)) paintCityArchOverlay(input);
  else if (GRASS_SET.has(input.kind)) paintFoliageOverlay(input);
  else if (EARTH_SET.has(input.kind)) paintEarthOverlay(input);
  else if (STONE_SET.has(input.kind)) paintStoneOverlay(input);
  else paintWaterRipples(input.ctx, input.variant, input.palette);
}

function paintHerringbone(ctx: CanvasRenderingContext2D, p: TilePalette, variant: number): void {
  for (let row = 0; row < TERRAIN_TEX_PX; row += 8) {
    const shift = ((row / 8) & 1) * 4;
    for (let col = 0; col < TERRAIN_TEX_PX; col += 8) {
      const bx = (col + shift) % TERRAIN_TEX_PX;
      const shade = (row + col + variant) % 3 === 0 ? p.mid : p.base;
      px(ctx, p.dark, [bx, row, 8, 8]);
      px(ctx, shade, [bx + 1, row + 1, 6, 6]);
      px(ctx, p.highlight, [bx + 1, row + 1, 5, 1]);
      if ((row + col + variant * 2) % 7 === 0 && p.accent) px(ctx, p.accent, [bx + 3, row + 3, 2, 2]);
    }
  }
}

function paintIronGrate(ctx: CanvasRenderingContext2D, p: TilePalette): void {
  px(ctx, p.dark, [0, 0, TERRAIN_TEX_PX, TERRAIN_TEX_PX]);
  for (let x = 2; x < TERRAIN_TEX_PX; x += 6) {
    px(ctx, p.mid, [x, 1, 3, TERRAIN_TEX_PX - 2]);
    px(ctx, p.highlight, [x, 1, 1, TERRAIN_TEX_PX - 2]);
  }
  px(ctx, p.mid, [0, 0, TERRAIN_TEX_PX, 2]);
  px(ctx, p.mid, [0, TERRAIN_TEX_PX - 2, TERRAIN_TEX_PX, 2]);
  px(ctx, p.accent ?? p.highlight, [2, 2, 2, 2]);
  px(ctx, p.accent ?? p.highlight, [TERRAIN_TEX_PX - 4, TERRAIN_TEX_PX - 4, 2, 2]);
}

function paintCobbleStone(ctx: CanvasRenderingContext2D, p: TilePalette, box: { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly tone: string }): void {
  const { x, y, w, h, tone } = box;
  px(ctx, p.dark, [x + 1, y, w - 2, h]);
  px(ctx, p.dark, [x, y + 1, w, h - 2]);
  px(ctx, tone, [x + 1, y + 1, w - 2, h - 2]);
  px(ctx, p.highlight, [x + 2, y + 1, Math.max(1, w - 4), 1]);
}

function paintCobbleRow(input: { readonly ctx: CanvasRenderingContext2D; readonly p: TilePalette; readonly y: number; readonly step: number; readonly variant: number }): void {
  const { ctx, p, y, step, variant } = input;
  const off = (Math.floor(y / step) & 1) * Math.floor(step / 2);
  for (let x = -off; x < TERRAIN_TEX_PX; x += step) {
    const w = Math.min(step, TERRAIN_TEX_PX - x);
    const h = Math.min(step, TERRAIN_TEX_PX - y);
    if (w < 4 || h < 4) continue;
    const tone = (x + y + variant) % 3 === 0 ? p.mid : p.base;
    paintCobbleStone(ctx, p, { x, y, w, h, tone });
  }
}

function paintCobbleTile(input: DetailPaintInput): void {
  const { ctx, variant, palette: p } = input;
  const step = 8;
  for (let y = 0; y < TERRAIN_TEX_PX; y += step) paintCobbleRow({ ctx, p, y, step, variant });
  if (p.accent && (variant & 1) === 0) {
    px(ctx, p.accent, [7 + (variant * 5) % 16, 14, 3, 2]);
    px(ctx, p.accent, [18 + (variant * 3) % 10, 4, 2, 2]);
  }
}

function paintPlankOverlay(input: DetailPaintInput): void {
  const { ctx, variant, palette: p } = input;
  for (let y = 0; y < TERRAIN_TEX_PX; y += 8) {
    const seamX = (8 + (y / 8) * 11 + variant * 5) % 28;
    px(ctx, p.dark, [0, y, TERRAIN_TEX_PX, 1]);
    px(ctx, p.highlight, [0, y + 1, TERRAIN_TEX_PX, 1]);
    px(ctx, p.mid, [2, y + 4, 9, 1]);
    px(ctx, p.dark, [seamX, y, 1, 8]);
    px(ctx, "#2c2824", [(seamX + 2) % 30, y + 3, 1, 1]);
  }
}

const CITY_ARCH_PAINTERS: Readonly<Partial<Record<GroundKind, (i: DetailPaintInput) => void>>> = {
  [GroundKind.CityWoodPlank]: (i) => paintPlankOverlay(i),
  [GroundKind.Boardwalk]: (i) => paintPlankOverlay(i),
  [GroundKind.HerringboneBrick]: (i) => paintHerringbone(i.ctx, i.palette, i.variant),
  [GroundKind.IronGrate]: (i) => paintIronGrate(i.ctx, i.palette),
  [GroundKind.HighStreetCobble]: (i) => paintCobbleTile(i),
  [GroundKind.LaneCobble]: (i) => paintCobbleTile(i),
};

function paintAshlarRow(opts: { readonly ctx: CanvasRenderingContext2D; readonly p: TilePalette; readonly step: number; readonly variant: number; readonly row: number }): void {
  const { ctx, p, step, variant, row } = opts;
  const stagger = (row / step) % 2 === 1 ? Math.floor(step / 2) : 0;
  for (let x = -stagger; x < TERRAIN_TEX_PX; x += step) {
    const rx = Math.max(0, x);
    const rw = Math.min(step, TERRAIN_TEX_PX - rx);
    if (rw >= 4) paintCobbleStone(ctx, p, { x: rx, y: row, w: rw, h: Math.min(step, TERRAIN_TEX_PX - row), tone: (rx + row + variant) % 3 === 0 ? p.mid : p.base });
  }
}

function paintAshlarGrid(opts: { readonly ctx: CanvasRenderingContext2D; readonly p: TilePalette; readonly step: number; readonly variant: number }): void {
  for (let row = 0; row < TERRAIN_TEX_PX; row += opts.step) paintAshlarRow({ ...opts, row });
  if (opts.p.accent) px(opts.ctx, opts.p.accent, [5 + opts.variant * 4, 15, 2, 2]);
}

function paintCityArchOverlay(input: DetailPaintInput): void {
  const custom = CITY_ARCH_PAINTERS[input.kind];
  if (custom) { custom(input); return; }
  paintAshlarGrid({ ctx: input.ctx, p: input.palette, step: LARGE_STONE_KINDS.has(input.kind) ? 16 : 8, variant: input.variant });
}

function paintClovers(ctx: CanvasRenderingContext2D, variant: number, p: TilePalette): void {
  for (let c = 0; c < 2; c++) {
    const cx = Math.floor(seededPixelNoise(929 + c * 17, variant, 7) * TERRAIN_TEX_PX);
    const cy = Math.floor(seededPixelNoise(937 + c * 19, variant, 8) * TERRAIN_TEX_PX);
    paintCloverCluster(ctx, { x: cx, y: cy }, p);
  }
}

function paintFoliageOverlay(input: DetailPaintInput): void {
  const { ctx, kind, variant, palette: p } = input;
  const tufts = kind === GroundKind.ForestFloor ? 5 : 6 + (variant % 2);
  for (let i = 0; i < tufts; i++) {
    const qx = ((i & 1) * 16 + Math.floor(seededPixelNoise(901 + variant, i, 1) * 16)) % TERRAIN_TEX_PX;
    const qy = (((i >> 1) & 1) * 16 + Math.floor(seededPixelNoise(907 + variant, i, 2) * 16)) % TERRAIN_TEX_PX;
    paintGrassTuft3(ctx, { x: qx, y: qy }, p);
  }
  if (kind !== GroundKind.ForestFloor) paintClovers(ctx, variant, p);
  if (kind === GroundKind.MeadowGrass && variant === 0) {
    const x = Math.floor(seededPixelNoise(951, variant, 3) * TERRAIN_TEX_PX);
    const y = Math.floor(seededPixelNoise(953, variant, 4) * TERRAIN_TEX_PX);
    paintWildflower(ctx, { x, y }, { p, white: false });
  }
  if (kind === GroundKind.ForestFloor) paintForestMossAndLeaves(ctx, variant, p);
}

function paintEarthOverlay(input: DetailPaintInput): void {
  const { ctx, kind, variant, palette: p } = input;
  if (kind === GroundKind.DirtPath) {
    const pebbles = 8 + (variant % 3);
    for (let i = 0; i < pebbles; i++) {
      const x = ((i & 1) * 16 + Math.floor(seededPixelNoise(611 + variant, i, 1) * 16)) % TERRAIN_TEX_PX;
      const y = (((i >> 1) & 1) * 16 + Math.floor(seededPixelNoise(613 + variant, i, 2) * 16)) % TERRAIN_TEX_PX;
      paintSmallPebble(ctx, { x, y }, { p, wide: i % 3 === 0 });
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(seededPixelNoise(641 + variant, i, 3) * TERRAIN_TEX_PX);
    const y = (4 + i * 8 + variant * 3) % TERRAIN_TEX_PX;
    paintDuneRipple(ctx, { x, y }, p);
  }
  for (let g = 0; g < 3; g++) {
    const gx = Math.floor(seededPixelNoise(673 + variant, g, 4) * TERRAIN_TEX_PX);
    const gy = Math.floor(seededPixelNoise(677 + variant, g, 5) * TERRAIN_TEX_PX);
    wrapPx(ctx, p.accent ?? p.highlight, [gx, gy, 2, 1]);
  }
}

function paintStoneOverlay(input: DetailPaintInput): void {
  const { ctx, kind, variant, palette: p } = input;
  paintNaturalStoneFractures(ctx, variant, p);
  if (kind !== GroundKind.MossStone) return;
  for (let i = 0; i < 4; i++) {
    const x = ((i & 1) * 16 + Math.floor(seededPixelNoise(731 + variant, i, 1) * 16)) % TERRAIN_TEX_PX;
    const y = (((i >> 1) & 1) * 16 + Math.floor(seededPixelNoise(739 + variant, i, 2) * 16)) % TERRAIN_TEX_PX;
    paintMossCushion(ctx, { x, y }, p);
  }
}

function paintWaterRipples(ctx: CanvasRenderingContext2D, variant: number, p: TilePalette): void {
  for (let i = 0; i < 4; i++) {
    const x = ((i & 1) * 16 + Math.floor(seededPixelNoise(811 + variant, i, 1) * 16)) % TERRAIN_TEX_PX;
    const y = (3 + i * 8 + variant * 3) % TERRAIN_TEX_PX;
    paintWaterShimmer(ctx, { x, y }, p);
  }
}

export function paintCliffFaceTile32(): HTMLCanvasElement {
  const { canvas, ctx } = createPixelCanvas(TERRAIN_TEX_PX, TERRAIN_TEX_PX);
  px(ctx, "#474c57", [0, 0, 32, 32]);
  px(ctx, "#7a808a", [0, 6, 32, 10]);
  px(ctx, "#606670", [0, 14, 32, 10]);
  px(ctx, "#242832", [0, 5, 32, 2]);
  px(ctx, "#6ea84b", [0, 0, 32, 3]);
  px(ctx, "#4f843a", [0, 3, 32, 2]);
  for (let x = 2; x < 30; x += 6) {
    px(ctx, "#589340", [x, 4, 3, 2]);
    px(ctx, "#2f3440", [x + 2, 9, 1, 7]);
    px(ctx, "#8c939e", [x, 8, 4, 1]);
    px(ctx, "#2f3440", [(x + 4) % 28, 18, 1, 8]);
  }
  px(ctx, "#1b202a", [0, 30, 32, 2]);
  return canvas;
}

export function paintStairFaceTile32(): HTMLCanvasElement {
  const { canvas, ctx } = createPixelCanvas(TERRAIN_TEX_PX, TERRAIN_TEX_PX);
  px(ctx, "#6b717c", [0, 0, 32, 32]);
  for (let step = 0; step < 6; step++) {
    const y = 1 + step * 5;
    px(ctx, "#b4bcc8", [2, y, 28, 1]);
    px(ctx, "#8c94a0", [2, y + 1, 28, 2]);
    px(ctx, "#525864", [2, y + 3, 28, 1]);
    px(ctx, "#242832", [2, y + 4, 28, 1]);
  }
  px(ctx, "#4f843a", [1, 3, 2, 3]);
  px(ctx, "#4f843a", [29, 14, 2, 3]);
  px(ctx, "#1b202a", [0, 0, 2, 32]);
  px(ctx, "#1b202a", [30, 0, 2, 32]);
  return canvas;
}
