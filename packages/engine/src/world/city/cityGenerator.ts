/** Deterministic chunk generator for the 128x128 Havenhold town box: authored layout tiles, greybox building blocks, wilderness fill. */
import {
  TOWN_SURFACES, WILDERNESS_SURFACE, cityAnchor, getActiveTownLayout, getHavenholdRaster, rasterIndexOf,
  type TownRaster, type TownSurface,
} from "@dc2d/content";
import { GroundKind, PropKind } from "@dc2d/contracts";
import { hashUnit2d } from "../../math/noise.js";
import { chooseBiomeTileProp } from "../biomes/biomeProps.js";
import { sampleWorldTile } from "../biomeSampler.js";
import { CHUNK_SIZE, worldTileIndex, type ChunkProp, type PointLightSpec, type WorldChunk } from "../types.js";
import { buildingHasDiagonalEdge, isTileFullyInsideBuilding } from "./buildingPolygonCollision.js";
import { TOWN_BOX_HALF_SIZE } from "./cityLayout.js";

/** G1 greybox: buildings and walls render as raised blocks this many levels above their terrace. */
const GREYBOX_STRUCTURE_LIFT = 2;
const LANTERN_COLOR = 0xffc168;
const CAMPFIRE_COLOR = 0xff9a3c;

const SURFACE_GROUND: Readonly<Record<TownSurface, GroundKind>> = {
  "high-street-cobble": GroundKind.HighStreetCobble, "lane-cobble": GroundKind.LaneCobble,
  "plaza-flagstone": GroundKind.PlazaFlagstone, "herringbone-brick": GroundKind.HerringboneBrick,
  "garden-gravel": GroundKind.GardenGravel, "packed-dirt": GroundKind.PackedDirt,
  boardwalk: GroundKind.Boardwalk, "iron-grate": GroundKind.IronGrate,
  "garden-lawn": GroundKind.GardenLawn, "flower-bed": GroundKind.FlowerBed,
  "stair-stone": GroundKind.StairStone, embankment: GroundKind.Embankment,
  "river-water": GroundKind.DeepWater, "canal-water": GroundKind.DeepWater,
  building: GroundKind.BuildingRoof, "town-wall": GroundKind.TownWall,
};

interface ChunkGrids {
  readonly ground: Uint8Array;
  readonly elevation: Uint8Array;
  readonly stairs: Uint8Array;
  readonly variant: Uint8Array;
  readonly props: ChunkProp[];
}

interface TileCtx {
  readonly worldSeed: number;
  readonly wx: number;
  readonly wy: number;
  readonly idx: number;
}

export function isHavenholdCityChunk(cx: number, cy: number): boolean {
  const lo = -TOWN_BOX_HALF_SIZE / CHUNK_SIZE;
  return cx >= lo && cx < -lo && cy >= lo && cy < -lo;
}

const structureElevOffset = (surface: TownSurface): number =>
  surface === "building" || surface === "town-wall" ? GREYBOX_STRUCTURE_LIFT : 0;

function isPartialDiagonalBuildingTile(r: TownRaster, ri: number, t: TileCtx): boolean {
  const bi = r.building[ri] ?? -1;
  const b = bi >= 0 ? getActiveTownLayout().buildings[bi] : undefined;
  return Boolean(b && buildingHasDiagonalEdge(b.id) && !isTileFullyInsideBuilding(t.wx, t.wy, b.polygon));
}

function tryWriteSpecialCityTile(opts: {
  readonly g: ChunkGrids; readonly r: TownRaster; readonly ri: number;
  readonly surface: TownSurface; readonly t: TileCtx; readonly variant: number;
}): boolean {
  if (opts.surface !== "building") return false;
  if (!isPartialDiagonalBuildingTile(opts.r, opts.ri, opts.t)) return false;
  opts.g.ground[opts.t.idx] = GroundKind.LaneCobble;
  opts.g.elevation[opts.t.idx] = opts.r.elevation[opts.ri] ?? 0;
  opts.g.stairs[opts.t.idx] = 0;
  opts.g.variant[opts.t.idx] = opts.variant;
  return true;
}

function writeTownTile(g: ChunkGrids, r: TownRaster, t: TileCtx): void {
  const ri = rasterIndexOf(r, t.wx, t.wy);
  const surface = TOWN_SURFACES[r.surface[ri] ?? 0] ?? "packed-dirt";
  const variant = Math.floor(hashUnit2d(701, t.wx, t.wy) * 4);
  if (tryWriteSpecialCityTile({ g, r, ri, surface, t, variant })) return;
  g.ground[t.idx] = SURFACE_GROUND[surface];
  g.elevation[t.idx] = (r.elevation[ri] ?? 0) + structureElevOffset(surface);
  g.stairs[t.idx] = r.stairs[ri] ?? 0;
  g.variant[t.idx] = variant;
}

function isNearAuthoredTown(r: TownRaster, wx: number, wy: number): boolean {
  for (let dy = -2; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((r.surface[rasterIndexOf(r, wx + dx, wy + dy)] ?? WILDERNESS_SURFACE) !== WILDERNESS_SURFACE) return true;
    }
  }
  return false;
}

function writeWildTile(g: ChunkGrids, r: TownRaster, t: TileCtx): void {
  const sample = sampleWorldTile(t.worldSeed, t.wx, t.wy);
  g.ground[t.idx] = sample.ground;
  g.elevation[t.idx] = sample.elevation;
  g.stairs[t.idx] = sample.stairs ? 1 : 0;
  g.variant[t.idx] = sample.variant;
  if (sample.stairs || sample.ground === GroundKind.DeepWater || sample.ground === GroundKind.ShallowWater) return;
  const roll = hashUnit2d(t.worldSeed + 887, t.wx, t.wy);
  const choice = chooseBiomeTileProp({ biome: sample.biome, ground: sample.ground, density: sample.forestDensity, roll, distOrigin: Math.hypot(t.wx, t.wy) });
  if (!choice) return;
  if (choice.blocks && isNearAuthoredTown(r, t.wx, t.wy)) return;
  g.props.push({
    id: `${choice.kind}:${t.wx * 10 + 5},${t.wy * 10 + 5}`, kind: choice.kind, x: t.wx + 0.5, y: t.wy + 0.5,
    variant: Math.floor(roll * 3), elevation: sample.elevation, radius: choice.radius, blocksMovement: choice.blocks,
  });
}

interface ChunkBox { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number }

const inBox = (b: ChunkBox, x: number, y: number): boolean => x >= b.minX && x < b.maxX && y >= b.minY && y < b.maxY;

function elevationAt(r: TownRaster, x: number, y: number): number {
  return r.elevation[rasterIndexOf(r, x, y)] ?? 0;
}

function addTownProp(out: { readonly props: ChunkProp[]; readonly r: TownRaster }, p: { readonly kind: PropKind; readonly x: number; readonly y: number; readonly radius: number }): void {
  out.props.push({
    id: `${p.kind}:${Math.round(p.x * 10)},${Math.round(p.y * 10)}`, kind: p.kind, x: p.x, y: p.y,
    variant: 0, elevation: elevationAt(out.r, p.x, p.y), radius: p.radius, blocksMovement: p.radius > 0,
  });
}

function stampDoorLights(box: ChunkBox, lights: PointLightSpec[]): void {
  for (const b of getActiveTownLayout().buildings) {
    if (!b.enterable) continue;
    for (const d of b.doors) {
      if (!inBox(box, d.x + 0.5, d.y + 0.5)) continue;
      lights.push({ id: `door:${b.id}`, kind: "torch", x: d.x + 0.5, y: d.y + 0.5, color: LANTERN_COLOR, radiusPx: 150, intensity: 0.9 });
    }
  }
}

const INWARD_OFFSET: Readonly<Record<string, readonly [number, number]>> = {
  north: [0, 1], south: [0, -1], east: [-1, 0], west: [1, 0],
};

function maybeAddHeroDoorProp(box: ChunkBox, d: { readonly x: number; readonly y: number; readonly facing: string; readonly interiorId?: string | undefined }, out: { readonly props: ChunkProp[]; readonly r: TownRaster }): void {
  if (d.interiorId === undefined) return;
  const [ix, iy] = INWARD_OFFSET[d.facing] ?? [0, -1];
  const propX = d.x + 0.5 + ix * 0.22;
  const propY = d.y + 0.5 + iy * 0.22;
  if (inBox(box, propX, propY)) addTownProp(out, { kind: PropKind.InteriorDoor, x: propX, y: propY, radius: 0 });
}

function stampHeroDoorProps(box: ChunkBox, out: { readonly props: ChunkProp[]; readonly r: TownRaster }): void {
  for (const b of getActiveTownLayout().buildings) {
    for (const d of b.doors) maybeAddHeroDoorProp(box, d, out);
  }
}

function stampServiceProps(box: ChunkBox, out: { readonly props: ChunkProp[]; readonly r: TownRaster }): void {
  const services: readonly [PropKind, string, number, number][] = [
    [PropKind.CityFountain, "clockFountain", 0, 0.92],
    [PropKind.BountyBoard, "bountyBoardOutdoor", 0, 0.34],
    [PropKind.StashChest, "bountyBoardOutdoor", 2, 0.24],
    [PropKind.Workbench, "publicWorkbench", 0, 0.3],
    [PropKind.ArcheryTarget, "archeryTarget1", 0, 0.38],
    [PropKind.ArcheryTarget, "archeryTarget2", 0, 0.38],
    [PropKind.ArcheryTarget, "archeryTarget3", 0, 0.38],
  ];
  for (const [kind, anchor, dx, radius] of services) {
    const [ax, ay] = cityAnchor(anchor);
    if (inBox(box, ax + dx, ay)) addTownProp(out, { kind, x: ax + dx, y: ay, radius });
  }
  stampHeroDoorProps(box, out);
}

function stampTownProps(box: ChunkBox, out: { readonly props: ChunkProp[]; readonly lights: PointLightSpec[]; readonly r: TownRaster }): void {
  const [hx, hy] = cityAnchor("hearth");
  if (inBox(box, hx, hy)) {
    addTownProp(out, { kind: PropKind.Campfire, x: hx, y: hy, radius: 0.78 });
    out.lights.push({ id: "spawn-campfire", kind: "campfire", x: hx, y: hy, color: CAMPFIRE_COLOR, radiusPx: 230, intensity: 1.25 });
  }
  stampServiceProps(box, out);
  stampDoorLights(box, out.lights);
}

export function generateCityChunk(worldSeed: number, cx: number, cy: number): WorldChunk {
  const size = CHUNK_SIZE * CHUNK_SIZE;
  const g: ChunkGrids = {
    ground: new Uint8Array(size), elevation: new Uint8Array(size), stairs: new Uint8Array(size), variant: new Uint8Array(size), props: [],
  };
  const r = getHavenholdRaster();
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const t: TileCtx = { worldSeed, wx: cx * CHUNK_SIZE + lx, wy: cy * CHUNK_SIZE + ly, idx: worldTileIndex(lx, ly) };
      const isTown = (r.surface[rasterIndexOf(r, t.wx, t.wy)] ?? WILDERNESS_SURFACE) !== WILDERNESS_SURFACE;
      if (isTown) writeTownTile(g, r, t);
      else writeWildTile(g, r, t);
    }
  }
  const box: ChunkBox = { minX: cx * CHUNK_SIZE, minY: cy * CHUNK_SIZE, maxX: (cx + 1) * CHUNK_SIZE, maxY: (cy + 1) * CHUNK_SIZE };
  const lights: PointLightSpec[] = [];
  stampTownProps(box, { props: g.props, lights, r });
  return { cx, cy, ground: g.ground, elevation: g.elevation, stairs: g.stairs, variant: g.variant, props: g.props, lights, pois: [] };
}
