/** Pure material priority rules & Canvas2D rounded corner + curb border painting for elevated plateaus [REQ-P14-43]. */
import { GroundKind, type WorldChunkCache } from "@dc2d/engine";
import { TERRAIN_TEX_PX, type TerrainTileAtlas } from "../textures/terrainTextures.js";

export type SurfaceMaterialGroup = "water" | "earth" | "turf" | "gravel" | "stone" | "brick" | "wood";
export interface TransitionBorderPalette {
  readonly group: SurfaceMaterialGroup; readonly priority: number; readonly dark: string; readonly rim: string;
}

const PALETTE_STONE: TransitionBorderPalette = { group: "stone", priority: 4, dark: "#272a33", rim: "#c4bfb2" };
const PALETTE_BRICK: TransitionBorderPalette = { group: "brick", priority: 4, dark: "#2c1d1f", rim: "#cf8e72" };
const PALETTE_WOOD: TransitionBorderPalette = { group: "wood", priority: 4, dark: "#261a11", rim: "#a98155" };
const PALETTE_GRAVEL: TransitionBorderPalette = { group: "gravel", priority: 3, dark: "#3e3426", rim: "#dfd5b4" };
const PALETTE_TURF: TransitionBorderPalette = { group: "turf", priority: 2, dark: "#223f1c", rim: "#72b34e" };
const PALETTE_EARTH: TransitionBorderPalette = { group: "earth", priority: 1, dark: "#3c281a", rim: "#9d734b" };
const PALETTE_WATER: TransitionBorderPalette = { group: "water", priority: 0, dark: "#17324a", rim: "#6cb0d6" };

const PALETTE_BY_GROUND: Readonly<Partial<Record<GroundKind, TransitionBorderPalette>>> = {
  [GroundKind.HighStreetCobble]: PALETTE_STONE, [GroundKind.LaneCobble]: PALETTE_STONE,
  [GroundKind.PlazaFlagstone]: PALETTE_STONE, [GroundKind.CityCobble]: PALETTE_STONE,
  [GroundKind.CityPlazaStone]: PALETTE_STONE, [GroundKind.RuinFlagstone]: PALETTE_STONE,
  [GroundKind.Embankment]: PALETTE_STONE, [GroundKind.IronGrate]: PALETTE_STONE,
  [GroundKind.StairStone]: PALETTE_STONE, [GroundKind.HerringboneBrick]: PALETTE_BRICK,
  [GroundKind.Boardwalk]: PALETTE_WOOD, [GroundKind.CityWoodPlank]: PALETTE_WOOD,
  [GroundKind.GardenGravel]: PALETTE_GRAVEL, [GroundKind.FlowerBed]: PALETTE_GRAVEL,
  [GroundKind.Grass]: PALETTE_TURF, [GroundKind.MeadowGrass]: PALETTE_TURF,
  [GroundKind.GardenLawn]: PALETTE_TURF, [GroundKind.CityGardenGrass]: PALETTE_TURF,
  [GroundKind.AutumnGrass]: PALETTE_TURF, [GroundKind.MossStone]: PALETTE_TURF,
  [GroundKind.BogMoss]: PALETTE_TURF, [GroundKind.CursedMoss]: PALETTE_TURF,
  [GroundKind.DirtPath]: PALETTE_EARTH, [GroundKind.PackedDirt]: PALETTE_EARTH,
  [GroundKind.Sand]: PALETTE_EARTH, [GroundKind.ForestFloor]: PALETTE_EARTH,
  [GroundKind.AutumnFloor]: PALETTE_EARTH, [GroundKind.BogMud]: PALETTE_EARTH,
  [GroundKind.CliffStone]: PALETTE_EARTH, [GroundKind.SlateRock]: PALETTE_EARTH,
  [GroundKind.AshGround]: PALETTE_EARTH, [GroundKind.DeepWater]: PALETTE_WATER,
  [GroundKind.ShallowWater]: PALETTE_WATER,
};

export const CORNER_RADIUS_PX = 9;
export function getSurfacePalette(ground: GroundKind): TransitionBorderPalette {
  return PALETTE_BY_GROUND[ground] ?? PALETTE_WATER;
}

function samePlateauGround(cache: WorldChunkCache, opts: { readonly wx: number; readonly wy: number; readonly elev: number }): GroundKind | null {
  const t = cache.tileAt(opts.wx, opts.wy);
  if (t.elevation !== opts.elev || t.stairs) return null;
  if (t.ground === GroundKind.BuildingRoof || t.ground === GroundKind.TownWall) return null;
  return t.ground;
}

export interface NeighborTransitions {
  readonly self: TransitionBorderPalette;
  readonly n: GroundKind | null; readonly s: GroundKind | null; readonly w: GroundKind | null; readonly e: GroundKind | null;
  readonly edgeN: boolean; readonly edgeS: boolean; readonly edgeW: boolean; readonly edgeE: boolean;
  readonly outerNW: boolean; readonly outerNE: boolean; readonly outerSW: boolean; readonly outerSE: boolean;
  readonly dNW: boolean; readonly dNE: boolean; readonly dSW: boolean; readonly dSE: boolean;
  readonly innerNW: GroundKind | null; readonly innerNE: GroundKind | null; readonly innerSW: GroundKind | null; readonly innerSE: GroundKind | null;
}

const isLowerNeighbor = (nb: GroundKind | null, prio: number): boolean => nb !== null && getSurfacePalette(nb).priority < prio;
const sameTierCorner = (nb: GroundKind | null, prio: number): boolean => nb !== null && getSurfacePalette(nb).priority === prio;

function sharedHigherCorner(a: GroundKind | null, b: GroundKind | null, selfPriority: number): GroundKind | null {
  if (a === null || b === null) return null;
  const pa = getSurfacePalette(a);
  const pb = getSurfacePalette(b);
  if (pa.priority <= selfPriority || pb.priority <= selfPriority) return null;
  return (pa.group === pb.group || pa.priority === pb.priority) ? a : null;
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
    outerNW: edgeN && edgeW, outerNE: edgeN && edgeE, outerSW: edgeS && edgeW, outerSE: edgeS && edgeE,
    dNW: sameTierCorner(samePlateauGround(cache, { wx: wx - 1, wy: wy - 1, elev }), self.priority),
    dNE: sameTierCorner(samePlateauGround(cache, { wx: wx + 1, wy: wy - 1, elev }), self.priority),
    dSW: sameTierCorner(samePlateauGround(cache, { wx: wx - 1, wy: wy + 1, elev }), self.priority),
    dSE: sameTierCorner(samePlateauGround(cache, { wx: wx + 1, wy: wy + 1, elev }), self.priority),
    innerNW: sharedHigherCorner(n, w, self.priority), innerNE: sharedHigherCorner(n, e, self.priority),
    innerSW: sharedHigherCorner(s, w, self.priority), innerSE: sharedHigherCorner(s, e, self.priority),
  };
}

function drawSubTilePixel(ctx: CanvasRenderingContext2D, opts: {
  readonly img: HTMLCanvasElement | undefined; readonly lx: number; readonly ly: number; readonly dstX: number; readonly fallback: string;
}): void {
  if (opts.img) ctx.drawImage(opts.img, opts.lx, opts.ly, 1, 1, opts.dstX, opts.ly, 1, 1);
  else { ctx.fillStyle = opts.fallback; ctx.fillRect(opts.dstX, opts.ly, 1, 1); }
}

function paintConvexPixel(ctx: CanvasRenderingContext2D, opts: {
  readonly d: number; readonly lx: number; readonly ly: number; readonly tilePxX: number;
  readonly underTile: HTMLCanvasElement | undefined; readonly pal: TransitionBorderPalette;
}): void {
  const r = CORNER_RADIUS_PX;
  const dstX = opts.tilePxX + opts.lx;
  if (opts.d > r) {
    drawSubTilePixel(ctx, { img: opts.underTile, lx: opts.lx, ly: opts.ly, dstX, fallback: opts.pal.dark });
    return;
  }
  if (opts.d <= r - 3.0) return;
  ctx.fillStyle = opts.d > r - 2.0 ? opts.pal.dark : opts.pal.rim;
  ctx.fillRect(dstX, opts.ly, 1, 1);
}

function paintConvexCorner(ctx: CanvasRenderingContext2D, opts: {
  readonly x0: number; readonly y0: number; readonly localCx: number; readonly localCy: number;
  readonly underTile: HTMLCanvasElement | undefined; readonly tilePxX: number; readonly pal: TransitionBorderPalette;
}): void {
  const r = CORNER_RADIUS_PX;
  for (let dy = 0; dy < r; dy++) {
    const ly = opts.y0 + dy;
    for (let dx = 0; dx < r; dx++) {
      const lx = opts.x0 + dx;
      const d = Math.hypot(lx + 0.5 - opts.localCx, ly + 0.5 - opts.localCy);
      paintConvexPixel(ctx, { d, lx, ly, tilePxX: opts.tilePxX, underTile: opts.underTile, pal: opts.pal });
    }
  }
}

function paintConcavePixel(ctx: CanvasRenderingContext2D, opts: {
  readonly d: number; readonly lx: number; readonly ly: number; readonly tilePxX: number;
  readonly overTile: HTMLCanvasElement | undefined; readonly pal: TransitionBorderPalette;
}): void {
  const r = CORNER_RADIUS_PX;
  if (opts.d <= r) return;
  const dstX = opts.tilePxX + opts.lx;
  if (opts.d > r + 3.0) {
    drawSubTilePixel(ctx, { img: opts.overTile, lx: opts.lx, ly: opts.ly, dstX, fallback: opts.pal.rim });
    return;
  }
  ctx.fillStyle = opts.d <= r + 2.0 ? opts.pal.dark : opts.pal.rim;
  ctx.fillRect(dstX, opts.ly, 1, 1);
}

function paintConcaveFillet(ctx: CanvasRenderingContext2D, opts: {
  readonly x0: number; readonly y0: number; readonly localCx: number; readonly localCy: number;
  readonly overTile: HTMLCanvasElement | undefined; readonly tilePxX: number; readonly pal: TransitionBorderPalette;
}): void {
  const r = CORNER_RADIUS_PX;
  for (let dy = 0; dy < r; dy++) {
    const ly = opts.y0 + dy;
    for (let dx = 0; dx < r; dx++) {
      const lx = opts.x0 + dx;
      const d = Math.hypot(lx + 0.5 - opts.localCx, ly + 0.5 - opts.localCy);
      paintConcavePixel(ctx, { d, lx, ly, tilePxX: opts.tilePxX, overTile: opts.overTile, pal: opts.pal });
    }
  }
}

function paintEdgeTangentArc(ctx: CanvasRenderingContext2D, opts: {
  readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number;
  readonly localCx: number; readonly localCy: number; readonly tilePxX: number; readonly pal: TransitionBorderPalette;
}): void {
  for (let ly = opts.y0; ly < opts.y1; ly++) {
    for (let lx = opts.x0; lx < opts.x1; lx++) {
      const dist = Math.hypot(lx + 0.5 - opts.localCx, ly + 0.5 - opts.localCy) - CORNER_RADIUS_PX;
      if (dist < 0 || dist >= 3.0) continue;
      ctx.fillStyle = dist < 2.0 ? opts.pal.dark : opts.pal.rim;
      ctx.fillRect(opts.tilePxX + lx, ly, 1, 1);
    }
  }
}

function edgeSpan(startRounded: boolean, endRounded: boolean, offset: number): { readonly start: number; readonly len: number } {
  const start = offset + (startRounded ? CORNER_RADIUS_PX : 0);
  const end = offset + TERRAIN_TEX_PX - (endRounded ? CORNER_RADIUS_PX : 0);
  return { start, len: Math.max(0, end - start) };
}

function paintHorizontalSide(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly pal: TransitionBorderPalette; readonly rimY: number; readonly darkY: number;
  readonly outerL: boolean; readonly dL: boolean; readonly outerR: boolean; readonly dR: boolean;
  readonly arcY0: number; readonly arcCy: number;
}): void {
  const r = CORNER_RADIUS_PX;
  const sz = TERRAIN_TEX_PX;
  const { start, len } = edgeSpan(opts.outerL || opts.dL, opts.outerR || opts.dR, opts.px);
  if (len > 0) {
    ctx.fillStyle = opts.pal.rim; ctx.fillRect(start, opts.rimY, len, 2);
    ctx.fillStyle = opts.pal.dark; ctx.fillRect(start, opts.darkY, len, 2);
  }
  if (!opts.outerL && opts.dL) paintEdgeTangentArc(ctx, { x0: 0, x1: r, y0: opts.arcY0, y1: opts.arcY0 + 4, localCx: r, localCy: opts.arcCy, tilePxX: opts.px, pal: opts.pal });
  if (!opts.outerR && opts.dR) paintEdgeTangentArc(ctx, { x0: sz - r, x1: sz, y0: opts.arcY0, y1: opts.arcY0 + 4, localCx: sz - r, localCy: opts.arcCy, tilePxX: opts.px, pal: opts.pal });
}

function paintVerticalSide(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly pal: TransitionBorderPalette; readonly rimX: number; readonly darkX: number;
  readonly outerT: boolean; readonly dT: boolean; readonly outerB: boolean; readonly dB: boolean;
  readonly arcX0: number; readonly arcCx: number;
}): void {
  const r = CORNER_RADIUS_PX;
  const sz = TERRAIN_TEX_PX;
  const { start, len } = edgeSpan(opts.outerT || opts.dT, opts.outerB || opts.dB, 0);
  if (len > 0) {
    ctx.fillStyle = opts.pal.rim; ctx.fillRect(opts.rimX, start, 2, len);
    ctx.fillStyle = opts.pal.dark; ctx.fillRect(opts.darkX, start, 2, len);
  }
  if (!opts.outerT && opts.dT) paintEdgeTangentArc(ctx, { x0: opts.arcX0, x1: opts.arcX0 + 4, y0: 0, y1: r, localCx: opts.arcCx, localCy: r, tilePxX: opts.px, pal: opts.pal });
  if (!opts.outerB && opts.dB) paintEdgeTangentArc(ctx, { x0: opts.arcX0, x1: opts.arcX0 + 4, y0: sz - r, y1: sz, localCx: opts.arcCx, localCy: sz - r, tilePxX: opts.px, pal: opts.pal });
}

function paintStraightEdges(ctx: CanvasRenderingContext2D, px: number, t: NeighborTransitions): void {
  const sz = TERRAIN_TEX_PX;
  const r = CORNER_RADIUS_PX;
  if (t.edgeN) paintHorizontalSide(ctx, { px, pal: t.self, rimY: 1, darkY: 0, outerL: t.outerNW, dL: t.dNW, outerR: t.outerNE, dR: t.dNE, arcY0: 0, arcCy: -r });
  if (t.edgeS) paintHorizontalSide(ctx, { px, pal: t.self, rimY: sz - 3, darkY: sz - 2, outerL: t.outerSW, dL: t.dSW, outerR: t.outerSE, dR: t.dSE, arcY0: sz - 4, arcCy: sz + r });
  if (t.edgeW) paintVerticalSide(ctx, { px, pal: t.self, rimX: px + 1, darkX: px, outerT: t.outerNW, dT: t.dNW, outerB: t.outerSW, dB: t.dSW, arcX0: 0, arcCx: -r });
  if (t.edgeE) paintVerticalSide(ctx, { px, pal: t.self, rimX: px + sz - 3, darkX: px + sz - 2, outerT: t.outerNE, dT: t.dNE, outerB: t.outerSE, dB: t.dSE, arcX0: sz - 4, arcCx: sz + r });
}

function paintOuterCorners(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly t: NeighborTransitions; readonly imgOf: (g: GroundKind | null) => HTMLCanvasElement | undefined;
}): void {
  const { px, t, imgOf } = opts;
  const r = CORNER_RADIUS_PX;
  const sz = TERRAIN_TEX_PX;
  if (t.outerNW) paintConvexCorner(ctx, { x0: 0, y0: 0, localCx: r, localCy: r, underTile: imgOf(t.n), tilePxX: px, pal: t.self });
  if (t.outerNE) paintConvexCorner(ctx, { x0: sz - r, y0: 0, localCx: sz - r, localCy: r, underTile: imgOf(t.n), tilePxX: px, pal: t.self });
  if (t.outerSW) paintConvexCorner(ctx, { x0: 0, y0: sz - r, localCx: r, localCy: sz - r, underTile: imgOf(t.s), tilePxX: px, pal: t.self });
  if (t.outerSE) paintConvexCorner(ctx, { x0: sz - r, y0: sz - r, localCx: sz - r, localCy: sz - r, underTile: imgOf(t.s), tilePxX: px, pal: t.self });
}

function paintInnerCorners(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly t: NeighborTransitions; readonly imgOf: (g: GroundKind | null) => HTMLCanvasElement | undefined;
}): void {
  const { px, t, imgOf } = opts;
  const r = CORNER_RADIUS_PX;
  const sz = TERRAIN_TEX_PX;
  if (t.innerNW !== null) paintConcaveFillet(ctx, { x0: 0, y0: 0, localCx: r, localCy: r, overTile: imgOf(t.innerNW), tilePxX: px, pal: getSurfacePalette(t.innerNW) });
  if (t.innerNE !== null) paintConcaveFillet(ctx, { x0: sz - r, y0: 0, localCx: sz - r, localCy: r, overTile: imgOf(t.innerNE), tilePxX: px, pal: getSurfacePalette(t.innerNE) });
  if (t.innerSW !== null) paintConcaveFillet(ctx, { x0: 0, y0: sz - r, localCx: r, localCy: sz - r, overTile: imgOf(t.innerSW), tilePxX: px, pal: getSurfacePalette(t.innerSW) });
  if (t.innerSE !== null) paintConcaveFillet(ctx, { x0: sz - r, y0: sz - r, localCx: sz - r, localCy: sz - r, overTile: imgOf(t.innerSE), tilePxX: px, pal: getSurfacePalette(t.innerSE) });
}

function paintCornerQuadrants(ctx: CanvasRenderingContext2D, opts: {
  readonly px: number; readonly t: NeighborTransitions; readonly imgOf: (g: GroundKind | null) => HTMLCanvasElement | undefined;
}): void {
  paintOuterCorners(ctx, opts);
  paintInnerCorners(ctx, opts);
}

export function paintElevatedTileTransitions(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly cache: WorldChunkCache; readonly atlas: TerrainTileAtlas;
  readonly px: number; readonly wx: number; readonly wy: number; readonly elev: number; readonly ground: GroundKind; readonly variantIdx: number;
}): void {
  const t = evaluateNeighborTransitions(opts);
  const imgOf = (g: GroundKind | null) => (g === null ? undefined : opts.atlas.variants.get(g)?.[opts.variantIdx % 4]);
  paintStraightEdges(opts.ctx, opts.px, t);
  paintCornerQuadrants(opts.ctx, { px: opts.px, t, imgOf });
}
