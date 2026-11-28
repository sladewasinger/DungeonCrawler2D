/** Havenhold town spatial API derived from the hand-authored layout (`@dc2d/content` city/layout). */
import {
  WILDERNESS_SURFACE, cityAnchor, getActiveTownLayout, getHavenholdRaster, rasterIndexOf,
  type CardinalFacing, type LayoutDoor, type TownLayoutSource,
} from "@dc2d/content";
import type { InteriorId } from "@dc2d/contracts";

/** Half-extent of the 128x128 town box (`x, y ∈ [-64, 63]`). */
export const TOWN_BOX_HALF_SIZE = 64;

export interface CityDistrictSpec {
  readonly id: string;
  readonly name: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly pinX: number;
  readonly pinY: number;
}

export interface CityGateSpec {
  readonly id: "garrison" | "mill" | "bridge";
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

export interface CityHeroDoorSpec {
  readonly interiorId: InteriorId;
  readonly name: string;
  readonly doorX: number;
  readonly doorY: number;
  readonly propX: number;
  readonly propY: number;
  readonly returnX: number;
  readonly returnY: number;
}

const INWARD: Readonly<Record<CardinalFacing, readonly [number, number]>> = {
  north: [0, 1], south: [0, -1], east: [-1, 0], west: [1, 0],
};

function toDistrictSpec(z: TownLayoutSource["zones"][number]): CityDistrictSpec {
  const xs = z.polygon.map((p) => p[0]);
  const ys = z.polygon.map((p) => p[1]);
  const minX = Math.min(...xs); const maxX = Math.max(...xs);
  const minY = Math.min(...ys); const maxY = Math.max(...ys);
  return { id: z.id, name: z.name, minX, maxX, minY, maxY, pinX: (minX + maxX) / 2, pinY: (minY + maxY) / 2 };
}

export const CITY_DISTRICTS: readonly CityDistrictSpec[] = getActiveTownLayout().zones
  .filter((z) => z.kind === "district")
  .map(toDistrictSpec);

function gateSpec(id: CityGateSpec["id"], name: string, anchor: string): CityGateSpec {
  const [x, y] = cityAnchor(anchor);
  return { id, name, x, y };
}

export const CITY_GATES: readonly CityGateSpec[] = [
  gateSpec("garrison", "Garrison Gate", "gateGarrison"),
  gateSpec("mill", "Mill Gate", "gateMill"),
  gateSpec("bridge", "Bridge Gate", "gateBridge"),
];

function toHeroDoor(name: string, d: LayoutDoor): CityHeroDoorSpec {
  const [ix, iy] = INWARD[d.facing];
  return {
    interiorId: d.interiorId as InteriorId, name,
    doorX: d.x + 0.5, doorY: d.y + 0.5,
    propX: d.x + 0.5 + ix * 0.22, propY: d.y + 0.5 + iy * 0.22,
    returnX: d.x + 0.5, returnY: d.y + 0.5,
  };
}

/** Doors that lead into the existing Pocket Interior zones. */
export function getActiveCityHeroDoors(): readonly CityHeroDoorSpec[] {
  return getActiveTownLayout().buildings.flatMap((b) =>
    b.doors.filter((d) => d.interiorId !== undefined).map((d) => toHeroDoor(b.name, d)),
  );
}

export const CITY_HERO_DOORS: readonly CityHeroDoorSpec[] = getActiveCityHeroDoors();

/** True when the tile lies inside the authored town outline. */
export function isInHavenholdCity(wx: number, wy: number): boolean {
  const r = getHavenholdRaster();
  const idx = rasterIndexOf(r, wx, wy);
  return idx >= 0 && r.inside[idx] === 1 && r.surface[idx] !== WILDERNESS_SURFACE;
}

export function getHavenholdElevationAt(wx: number, wy: number): number {
  const r = getHavenholdRaster();
  const idx = rasterIndexOf(r, wx, wy);
  return idx >= 0 && r.inside[idx] === 1 ? (r.elevation[idx] ?? 0) : 0;
}

export function getHavenholdSpawn(): { readonly x: number; readonly y: number; readonly elevation: number } {
  const [x, y] = cityAnchor("spawn");
  return { x, y, elevation: getHavenholdElevationAt(x, y) };
}

export function getHeroDoorById(interiorId: InteriorId): CityHeroDoorSpec {
  const doors = getActiveCityHeroDoors();
  const found = doors.find((d) => d.interiorId === interiorId);
  if (found) return found;
  return doors[0] as CityHeroDoorSpec;
}
