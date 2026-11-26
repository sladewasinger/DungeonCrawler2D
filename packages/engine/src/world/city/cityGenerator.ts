/** Deterministic 32x32 chunk generator for the 256x256 fortified Havenhold Sanctuary City. */
import { GroundKind } from "@dc2d/contracts";
import { hashUnit2d } from "../../math/noise.js";
import { sampleWorldTile } from "../biomeSampler.js";
import { CHUNK_SIZE, worldTileIndex, type ChunkProp, type PointLightSpec, type WorldChunk } from "../types.js";
import { stampCityBuildingsAndProps } from "./cityBuildings.js";
import {
  CITY_CUTAWAY_COTTAGES, isInHavenholdCity, isOnCityRoad,
} from "./cityLayout.js";
import { stampCityWallsAndGates, type ChunkBox } from "./cityWallsAndGates.js";

function inElevatedDais(wx: number, wy: number): boolean {
  return wx >= -13 && wx <= -7 && wy >= -13 && wy <= -7;
}

function isDaisStair(wx: number, wy: number): boolean {
  return wx >= -10 && wx <= -9 && wy === -7;
}

function isInsideCutawayCottage(wx: number, wy: number): boolean {
  return CITY_CUTAWAY_COTTAGES.some((c) => wx >= c.x0 && wx < c.x0 + c.w && wy >= c.y0 && wy < c.y0 + c.h);
}

function inRect(wx: number, wy: number, b: { readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }): boolean {
  return wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1;
}

function isCityGardenTile(wx: number, wy: number): boolean {
  if (inRect(wx, wy, { x0: -14, x1: -4, y0: 5, y1: 13 })) return true;
  if (isOnCityRoad(wx, wy)) return false;
  return inRect(wx, wy, { x0: -58, x1: 58, y0: -120, y1: -68 }) || inRect(wx, wy, { x0: 68, x1: 120, y0: 68, y1: 120 });
}

function sampleInsideCityGround(wx: number, wy: number): GroundKind {
  if (isInsideCutawayCottage(wx, wy)) return GroundKind.CityWoodPlank;
  if (isCityGardenTile(wx, wy)) return GroundKind.CityGardenGrass;
  if (Math.abs(wx) <= 18 && Math.abs(wy) <= 18) return GroundKind.CityPlazaStone;
  return isOnCityRoad(wx, wy) ? GroundKind.CityCobble : GroundKind.CityPlazaStone;
}

function sampleCityTile(worldSeed: number, wx: number, wy: number): {
  readonly ground: GroundKind;
  readonly elevation: number;
  readonly stairs: boolean;
  readonly variant: number;
} {
  if (!isInHavenholdCity(wx, wy)) {
    const wild = sampleWorldTile(worldSeed, wx, wy);
    return { ground: wild.ground, elevation: wild.elevation, stairs: wild.stairs, variant: wild.variant };
  }
  const variant = Math.floor(hashUnit2d(701, wx, wy) * 4);
  if (inElevatedDais(wx, wy)) {
    const stairs = isDaisStair(wx, wy);
    return { ground: GroundKind.CityPlazaStone, elevation: stairs ? 0 : 1, stairs, variant };
  }
  return { ground: sampleInsideCityGround(wx, wy), elevation: 0, stairs: false, variant };
}

export function isHavenholdCityChunk(cx: number, cy: number): boolean {
  return cx >= -4 && cx <= 4 && cy >= -4 && cy <= 4;
}

export function generateCityChunk(worldSeed: number, cx: number, cy: number): WorldChunk {
  const size = CHUNK_SIZE * CHUNK_SIZE;
  const ground = new Uint8Array(size);
  const elevation = new Uint8Array(size);
  const stairs = new Uint8Array(size);
  const variant = new Uint8Array(size);
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    const wy = cy * CHUNK_SIZE + ly;
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const idx = worldTileIndex(lx, ly);
      const t = sampleCityTile(worldSeed, cx * CHUNK_SIZE + lx, wy);
      ground[idx] = t.ground;
      elevation[idx] = t.elevation;
      stairs[idx] = t.stairs ? 1 : 0;
      variant[idx] = t.variant;
    }
  }
  const box: ChunkBox = {
    minX: cx * CHUNK_SIZE, maxX: cx * CHUNK_SIZE + CHUNK_SIZE - 0.01,
    minY: cy * CHUNK_SIZE, maxY: cy * CHUNK_SIZE + CHUNK_SIZE - 0.01,
  };
  const props: ChunkProp[] = [];
  const lights: PointLightSpec[] = [];
  stampCityWallsAndGates({ box, props, lights });
  stampCityBuildingsAndProps({ box, props, lights });
  return { cx, cy, ground, elevation, stairs, variant, props, lights, pois: [] };
}
