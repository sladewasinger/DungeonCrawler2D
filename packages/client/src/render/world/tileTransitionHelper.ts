/** Pure material priority rules & Canvas2D rounded corner + curb border painting for elevated plateaus [REQ-P14-43]. */
import { GroundKind, type WorldChunkCache } from "@dc2d/engine";
import { TERRAIN_TEX_PX, type TerrainTileAtlas } from "../textures/terrainTextures.js";

export type SurfaceMaterialGroup = "water" | "earth" | "turf" | "gravel" | "stone" | "brick" | "wood";

export interface TransitionBorderPalette {
  readonly group: SurfaceMaterialGroup;
  readonly priority: number;
  readonly dark: string;
  readonly rim: string;
}

const PALETTE_STONE: TransitionBorderPalette = { group: "stone", priority: 4, dark: "#272a33", rim: "#c4bfb2" };
const PALETTE_BRICK: TransitionBorderPalette = { group: "brick", priority: 4, dark: "#2c1d1f", rim: "#cf8e72" };
const PALETTE_WOOD: TransitionBorderPalette = { group: "wood", priority: 4, dark: "#261a11", rim: "#a98155" };
const PALETTE_GRAVEL: TransitionBorderPalette = { group: "gravel", priority: 3, dark: "#3e3426", rim: "#dfd5b4" };
const PALETTE_TURF: TransitionBorderPalette = { group: "turf", priority: 2, dark: "#223f1c", rim: "#72b34e" };
const PALETTE_EARTH: TransitionBorderPalette = { group: "earth", priority: 1, dark: "#3c281a", rim: "#9d734b" };
const PALETTE_WATER: TransitionBorderPalette = { group: "water", priority: 0, dark: "#17324a", rim: "#6cb0d6" };

const PALETTE_BY_GROUND: Readonly<Partial<Record<GroundKind, TransitionBorderPalette>>> = {
  [GroundKind.HighStreetCobble]: PALETTE_STONE,
  [GroundKind.LaneCobble]: PALETTE_STONE,
  [GroundKind.PlazaFlagstone]: PALETTE_STONE,
  [GroundKind.CityCobble]: PALETTE_STONE,
  [GroundKind.CityPlazaStone]: PALETTE_STONE,
  [GroundKind.RuinFlagstone]: PALETTE_STONE,
  [GroundKind.Embankment]: PALETTE_STONE,
  [GroundKind.IronGrate]: PALETTE_STONE,
  [GroundKind.StairStone]: PALETTE_STONE,
  [GroundKind.HerringboneBrick]: PALETTE_BRICK,
  [GroundKind.Boardwalk]: PALETTE_WOOD,
  [GroundKind.CityWoodPlank]: PALETTE_WOOD,
  [GroundKind.GardenGravel]: PALETTE_GRAVEL,
  [GroundKind.FlowerBed]: PALETTE_GRAVEL,
  [GroundKind.Grass]: PALETTE_TURF,
  [GroundKind.MeadowGrass]: PALETTE_TURF,
  [GroundKind.GardenLawn]: PALETTE_TURF,
  [GroundKind.CityGardenGrass]: PALETTE_TURF,
  [GroundKind.AutumnGrass]: PALETTE_TURF,
  [GroundKind.MossStone]: PALETTE_TURF,
  [GroundKind.BogMoss]: PALETTE_TURF,
  [GroundKind.CursedMoss]: PALETTE_TURF,
  [GroundKind.DirtPath]: PALETTE_EARTH,
  [GroundKind.PackedDirt]: PALETTE_EARTH,
  [GroundKind.Sand]: PALETTE_EARTH,
  [GroundKind.ForestFloor]: PALETTE_EARTH,
  [GroundKind.AutumnFloor]: PALETTE_EARTH,
  [GroundKind.BogMud]: PALETTE_EARTH,
  [GroundKind.CliffStone]: PALETTE_EARTH,
  [GroundKind.SlateRock]: PALETTE_EARTH,
  [GroundKind.AshGround]: PALETTE_EARTH,
  [GroundKind.DeepWater]: PALETTE_WATER,
  [GroundKind.ShallowWater]: PALETTE_WATER,
};

export const CORNER_RADIUS_PX = 9;

export function getSurfacePalette(ground: GroundKind): TransitionBorderPalette {
  return PALETTE_BY_GROUND[ground] ?? PALETTE_WATER;
}

function samePlateauGround(cache: WorldChunkCache, opts: {
  readonly wx: number; readonly wy: number; readonly elev: number;
}): GroundKind | null {
  const t = cache.tileAt(opts.wx, opts.wy);
  if (t.elevation !== opts.elev || t.stairs) return null;
  if (t.ground === GroundKind.BuildingRoof || t.ground === GroundKind.TownWall) return null;
  return t.ground;
}

export interface NeighborTransitions {
  readonly self: TransitionBorderPalette;
  readonly n: GroundKind | null;
  readonly s: GroundKind | null;
  readonly w: GroundKind | null;
  readonly e: GroundKind | null;
  readonly edgeN: boolean;
  readonly edgeS: boolean;
  readonly edgeW: boolean;
  readonly edgeE: boolean;
  readonly outerNW: boolean;
  readonly outerNE: boolean;
  readonly outerSW: boolean;
  readonly outerSE: boolean;
  readonly innerNW: GroundKind | null;
  readonly innerNE: GroundKind | null;
  readonly innerSW: GroundKind | null;
  readonly innerSE: GroundKind | null;
}

function isLowerNeighbor(nb: GroundKind | null, selfPriority: number): boolean {
  return nb !== null && getSurfacePalette(nb).priority < selfPriority;
}

function sharedHigherCorner(a: GroundKind | null, b: GroundKind | null, selfPriority: number): GroundKind | null {
  if (a === null || b === null) return null;
  const pa = getSurfacePalette(a);
  const pb = getSurfacePalette(b);
  if (pa.priority <= selfPriority || pb.priority <= selfPriority) return null;
  if (pa.group !== pb.group && pa.priority !== pb.priority) return null;
  return a;
}

export function evaluateNeighborTransitions(opts: {
  readonly cache: WorldChunkCache; readonly wx: number; readonly wy: number;
  readonly ground: GroundKind; readonly elev: number;
}): NeighborTransitions {
  const { cache, wx, wy, ground, elev } = opts;
  const self = getSurfacePalette(ground);
  const n = samePlateauGround(cache, { wx, wy: wy - 1, elev });
  const s = samePlateauGround(cache, { wx, wy: wy + 1, elev });
  const w = samePlateauGround(cache, { wx: wx - 1, wy, elev });
  const e = samePlateauGround(cache, { wx: wx + 1, wy, elev });
  const edgeN = isLowerNeighbor(n, self.priority);
  const edgeS = isLowerNeighbor(s, self.priority);
  const edgeW = isLowerNeighbor(w, self.priority);
  const edgeE = isLowerNeighbor(e, self.priority);
  return {
    self, n, s, w, e, edgeN, edgeS, edgeW, edgeE,
    outerNW: edgeN && edgeW, outerNE: edgeN && edgeE,
    outerSW: edgeS && edgeW, outerSE: edgeS && edgeE,
    innerNW: sharedHigherCorner(n, w, self.priority),
    innerNE: sharedHigherCorner(n, e, self.priority),
    innerSW: sharedHigherCorner(s, w, self.priority),
    innerSE: sharedHigherCorner(s, e, self.priority),
  };
}

function strokeCornerBorder(ctx: CanvasRenderingContext2D, opts: {
  readonly cx: number; readonly cy: number; readonly a0: number; readonly a1: number; readonly pal: TransitionBorderPalette;
}): void {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = opts.pal.rim;
  ctx.beginPath(); ctx.arc(opts.cx, opts.cy, CORNER_RADIUS_PX, opts.a0, opts.a1); ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = opts.pal.dark;
  ctx.beginPath(); ctx.arc(opts.cx, opts.cy, CORNER_RADIUS_PX, opts.a0, opts.a1); ctx.stroke();
  ctx.restore();
}

function paintConvexCorner(ctx: CanvasRenderingContext2D, opts: {
  readonly cornerX: number; readonly cornerY: number; readonly arcCx: number; readonly arcCy: number;
  readonly a0: number; readonly a1: number; readonly underTile: HTMLCanvasElement | undefined;
  readonly tilePxX: number; readonly pal: TransitionBorderPalette;
}): void {
  const { cornerX, cornerY, arcCx, arcCy, a0, a1, underTile, tilePxX, pal } = opts;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(cornerX, cornerY); ctx.arc(arcCx, arcCy, CORNER_RADIUS_PX, a0, a1, false);
  ctx.closePath(); ctx.clip();
  if (underTile) ctx.drawImage(underTile, tilePxX, 0);
  else { ctx.fillStyle = pal.dark; ctx.fillRect(tilePxX, 0, TERRAIN_TEX_PX, TERRAIN_TEX_PX); }
  ctx.restore();
  strokeCornerBorder(ctx, { cx: arcCx, cy: arcCy, a0, a1, pal });
}

function paintConcaveFillet(ctx: CanvasRenderingContext2D, opts: {
  readonly cornerX: number; readonly cornerY: number; readonly a0: number; readonly a1: number;
  readonly overTile: HTMLCanvasElement | undefined; readonly tilePxX: number; readonly pal: TransitionBorderPalette;
}): void {
  const { cornerX, cornerY, a0, a1, overTile, tilePxX, pal } = opts;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(cornerX, cornerY); ctx.arc(cornerX, cornerY, CORNER_RADIUS_PX, a0, a1, false);
  ctx.closePath(); ctx.clip();
  if (overTile) ctx.drawImage(overTile, tilePxX, 0);
  ctx.restore();
  strokeCornerBorder(ctx, { cx: cornerX, cy: cornerY, a0, a1, pal });
}

function paintStraightRow(ctx: CanvasRenderingContext2D, opts: {
  readonly start: number; readonly end: number; readonly rimY: number; readonly darkY: number; readonly pal: TransitionBorderPalette;
}): void {
  const len = Math.max(0, opts.end - opts.start);
  if (len <= 0) return;
  ctx.fillStyle = opts.pal.rim; ctx.fillRect(opts.start, opts.rimY, len, 2);
  ctx.fillStyle = opts.pal.dark; ctx.fillRect(opts.start, opts.darkY, len, 2);
}

function paintStraightCol(ctx: CanvasRenderingContext2D, opts: {
  readonly start: number; readonly end: number; readonly rimX: number; readonly darkX: number; readonly pal: TransitionBorderPalette;
}): void {
  const len = Math.max(0, opts.end - opts.start);
  if (len <= 0) return;
  ctx.fillStyle = opts.pal.rim; ctx.fillRect(opts.rimX, opts.start, 2, len);
  ctx.fillStyle = opts.pal.dark; ctx.fillRect(opts.darkX, opts.start, 2, len);
}

function edgeSpan(startRounded: boolean, endRounded: boolean, offset: number): { readonly start: number; readonly end: number } {
  return {
    start: offset + (startRounded ? CORNER_RADIUS_PX : 0),
    end: offset + TERRAIN_TEX_PX - (endRounded ? CORNER_RADIUS_PX : 0),
  };
}

function paintHorizontalEdges(ctx: CanvasRenderingContext2D, px: number, t: NeighborTransitions): void {
  if (t.edgeN) paintStraightRow(ctx, { ...edgeSpan(t.outerNW, t.outerNE, px), rimY: 1, darkY: 0, pal: t.self });
  if (t.edgeS) paintStraightRow(ctx, { ...edgeSpan(t.outerSW, t.outerSE, px), rimY: TERRAIN_TEX_PX - 3, darkY: TERRAIN_TEX_PX - 2, pal: t.self });
}

function paintVerticalEdges(ctx: CanvasRenderingContext2D, px: number, t: NeighborTransitions): void {
  if (t.edgeW) paintStraightCol(ctx, { ...edgeSpan(t.outerNW, t.outerSW, 0), rimX: px + 1, darkX: px, pal: t.self });
  if (t.edgeE) paintStraightCol(ctx, { ...edgeSpan(t.outerNE, t.outerSE, 0), rimX: px + TERRAIN_TEX_PX - 3, darkX: px + TERRAIN_TEX_PX - 2, pal: t.self });
}

function paintStraightEdges(ctx: CanvasRenderingContext2D, px: number, t: NeighborTransitions): void {
  paintHorizontalEdges(ctx, px, t);
  paintVerticalEdges(ctx, px, t);
}

function paintAllConvexCorners(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly t: NeighborTransitions;
  readonly imgOf: (g: GroundKind | null) => HTMLCanvasElement | undefined;
}): void {
  const { px, t, imgOf } = opts;
  const r = CORNER_RADIUS_PX;
  const xMax = px + TERRAIN_TEX_PX;
  const yMax = TERRAIN_TEX_PX;
  if (t.outerNW) paintConvexCorner(ctx, { cornerX: px, cornerY: 0, arcCx: px + r, arcCy: r, a0: Math.PI, a1: Math.PI * 1.5, underTile: imgOf(t.n), tilePxX: px, pal: t.self });
  if (t.outerNE) paintConvexCorner(ctx, { cornerX: xMax, cornerY: 0, arcCx: xMax - r, arcCy: r, a0: Math.PI * 1.5, a1: Math.PI * 2, underTile: imgOf(t.n), tilePxX: px, pal: t.self });
  if (t.outerSW) paintConvexCorner(ctx, { cornerX: px, cornerY: yMax, arcCx: px + r, arcCy: yMax - r, a0: Math.PI * 0.5, a1: Math.PI, underTile: imgOf(t.s), tilePxX: px, pal: t.self });
  if (t.outerSE) paintConvexCorner(ctx, { cornerX: xMax, cornerY: yMax, arcCx: xMax - r, arcCy: yMax - r, a0: 0, a1: Math.PI * 0.5, underTile: imgOf(t.s), tilePxX: px, pal: t.self });
}

function paintAllConcaveFillets(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly t: NeighborTransitions;
  readonly imgOf: (g: GroundKind | null) => HTMLCanvasElement | undefined;
}): void {
  const { px, t, imgOf } = opts;
  const xMax = px + TERRAIN_TEX_PX;
  const yMax = TERRAIN_TEX_PX;
  if (t.innerNW !== null) paintConcaveFillet(ctx, { cornerX: px, cornerY: 0, a0: 0, a1: Math.PI * 0.5, overTile: imgOf(t.innerNW), tilePxX: px, pal: getSurfacePalette(t.innerNW) });
  if (t.innerNE !== null) paintConcaveFillet(ctx, { cornerX: xMax, cornerY: 0, a0: Math.PI * 0.5, a1: Math.PI, overTile: imgOf(t.innerNE), tilePxX: px, pal: getSurfacePalette(t.innerNE) });
  if (t.innerSW !== null) paintConcaveFillet(ctx, { cornerX: px, cornerY: yMax, a0: Math.PI * 1.5, a1: Math.PI * 2, overTile: imgOf(t.innerSW), tilePxX: px, pal: getSurfacePalette(t.innerSW) });
  if (t.innerSE !== null) paintConcaveFillet(ctx, { cornerX: xMax, cornerY: yMax, a0: Math.PI, a1: Math.PI * 1.5, overTile: imgOf(t.innerSE), tilePxX: px, pal: getSurfacePalette(t.innerSE) });
}

export function paintElevatedTileTransitions(opts: {
  readonly ctx: CanvasRenderingContext2D;
  readonly cache: WorldChunkCache;
  readonly atlas: TerrainTileAtlas;
  readonly px: number;
  readonly wx: number;
  readonly wy: number;
  readonly elev: number;
  readonly ground: GroundKind;
  readonly variantIdx: number;
}): void {
  const t = evaluateNeighborTransitions(opts);
  const imgOf = (g: GroundKind | null) => (g === null ? undefined : opts.atlas.variants.get(g)?.[opts.variantIdx % 4]);
  paintStraightEdges(opts.ctx, opts.px, t);
  paintAllConvexCorners(opts.ctx, { px: opts.px, t, imgOf });
  paintAllConcaveFillets(opts.ctx, { px: opts.px, t, imgOf });
}
