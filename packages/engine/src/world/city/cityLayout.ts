/** Master spatial geometry for the 256x256 fortified Havenhold Sanctuary City. */
import { PropKind, type InteriorId } from "@dc2d/contracts";

export const SANCTUARY_CITY_HALF_SIZE = 128;
export const CITY_GATE_HALF_WIDTH = 3;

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
  readonly id: "north" | "south" | "east" | "west";
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

export interface CityHeroDoorSpec {
  readonly interiorId: InteriorId;
  readonly name: string;
  readonly facadeKind: PropKind;
  readonly facadeX: number;
  readonly facadeY: number;
  readonly doorX: number;
  readonly doorY: number;
  readonly returnX: number;
  readonly returnY: number;
}

export interface CutawayCottageSpec {
  readonly id: string;
  readonly x0: number;
  readonly y0: number;
  readonly w: number;
  readonly h: number;
}

export const CITY_DISTRICTS: readonly CityDistrictSpec[] = [
  { id: "grand-plaza", name: "Havenhold Grand Plaza", minX: -32, maxX: 32, minY: -32, maxY: 32, pinX: 0.5, pinY: -6.5 },
  { id: "tavern-row", name: "Saloon & Entertainment Row", minX: 4, maxX: 62, minY: -62, maxY: -4, pinX: 18.5, pinY: -18 },
  { id: "forge-quarter", name: "Anvil & Artisan Quarter", minX: -62, maxX: -4, minY: -62, maxY: -4, pinX: -28, pinY: -18 },
  { id: "market-square", name: "Grand Market Square", minX: 4, maxX: 62, minY: 4, maxY: 62, pinX: 28, pinY: 24 },
  { id: "guild-precinct", name: "Guild & Vault Precinct", minX: -62, maxX: -4, minY: 4, maxY: 62, pinX: -22, pinY: 22 },
  { id: "residential-west", name: "Sunlit Cottages & Housing", minX: -124, maxX: -66, minY: -94, maxY: 94, pinX: -82, pinY: 12 },
  { id: "botanical-gardens", name: "Botanical Commons & Gardens", minX: -62, maxX: 62, minY: -124, maxY: -66, pinX: 0, pinY: -88 },
  { id: "garrison-ward", name: "East Garrison & Gate Ward", minX: 66, maxX: 124, minY: -62, maxY: 62, pinX: 88, pinY: -12 },
];

export const CITY_GATES: readonly CityGateSpec[] = [
  { id: "north", name: "Highland Road Gate", x: 0, y: -127.5 },
  { id: "south", name: "Southern Timber Gate", x: 0, y: 127.5 },
  { id: "east", name: "Frontier Trail Gate", x: 127.5, y: 0 },
  { id: "west", name: "Sunken Causeway Gate", x: -127.5, y: 0 },
];

export const CITY_HERO_DOORS: readonly CityHeroDoorSpec[] = [
  {
    interiorId: "interior:tavern", name: "The Rusty Flagon",
    facadeKind: PropKind.FacadeSaloon, facadeX: 18.5, facadeY: -16.5,
    doorX: 18.5, doorY: -14.5, returnX: 18.5, returnY: -13.2,
  },
  {
    interiorId: "interior:blacksmith", name: "The Iron Anvil",
    facadeKind: PropKind.FacadeBlacksmith, facadeX: -18.5, facadeY: -16.5,
    doorX: -18.5, doorY: -14.5, returnX: -18.5, returnY: -13.2,
  },
  {
    interiorId: "interior:merchant", name: "The Gilded Scale",
    facadeKind: PropKind.FacadeMerchant, facadeX: 18.5, facadeY: 14.5,
    doorX: 18.5, doorY: 16.5, returnX: 18.5, returnY: 17.8,
  },
  {
    interiorId: "interior:artisan", name: "The Artisan's Workshop",
    facadeKind: PropKind.FacadeArtisan, facadeX: -46.5, facadeY: -16.5,
    doorX: -46.5, doorY: -14.5, returnX: -46.5, returnY: -13.2,
  },
  {
    interiorId: "interior:guild", name: "Guild Hall & Vault",
    facadeKind: PropKind.FacadeGuild, facadeX: -18.5, facadeY: 14.5,
    doorX: -18.5, doorY: 16.5, returnX: -18.5, returnY: 17.8,
  },
  {
    interiorId: "interior:player-cottage", name: "Your Havenhold Cottage",
    facadeKind: PropKind.FacadeCottage, facadeX: -78.5, facadeY: 14.5,
    doorX: -78.5, doorY: 16.5, returnX: -78.5, returnY: 17.8,
  },
];

export const CITY_CUTAWAY_COTTAGES: readonly CutawayCottageSpec[] = [
  { id: "cot-w1", x0: -92, y0: -52, w: 5, h: 4 },
  { id: "cot-w2", x0: -80, y0: -52, w: 5, h: 4 },
  { id: "cot-w3", x0: -92, y0: -22, w: 5, h: 4 },
  { id: "cot-w4", x0: -80, y0: -22, w: 5, h: 4 },
  { id: "cot-w5", x0: -92, y0: 42, w: 5, h: 4 },
  { id: "cot-w6", x0: -80, y0: 42, w: 5, h: 4 },
  { id: "cot-w7", x0: -112, y0: -22, w: 5, h: 4 },
  { id: "cot-w8", x0: -112, y0: 14, w: 5, h: 4 },
  { id: "cot-w9", x0: -112, y0: 42, w: 5, h: 4 },
  { id: "cot-w10", x0: -92, y0: 72, w: 5, h: 4 },
  { id: "cot-e1", x0: 72, y0: 14, w: 5, h: 4 },
  { id: "cot-e2", x0: 84, y0: 14, w: 5, h: 4 },
  { id: "cot-s1", x0: 42, y0: 74, w: 5, h: 4 },
  { id: "cot-n1", x0: 42, y0: -52, w: 5, h: 4 },
];

export function isInHavenholdCity(wx: number, wy: number): boolean {
  return Math.abs(wx) <= SANCTUARY_CITY_HALF_SIZE && Math.abs(wy) <= SANCTUARY_CITY_HALF_SIZE;
}

export function isInGateExitApron(wx: number, wy: number): boolean {
  const m = Math.max(Math.abs(wx), Math.abs(wy));
  return m > SANCTUARY_CITY_HALF_SIZE && m <= SANCTUARY_CITY_HALF_SIZE + 12;
}

export function isOnGateAperture(wx: number, wy: number): boolean {
  const ax = Math.abs(wx);
  const ay = Math.abs(wy);
  const onNsWall = ay >= 127 && ay <= 128 && wx >= -3 && wx <= 2;
  const onEwWall = ax >= 127 && ax <= 128 && wy >= -3 && wy <= 2;
  return onNsWall || onEwWall;
}

export function isOnCityWallRing(wx: number, wy: number): boolean {
  if (!isInHavenholdCity(wx, wy) || isOnGateAperture(wx, wy)) return false;
  return Math.abs(wx) >= 127 || Math.abs(wy) >= 127;
}

function isAvenueTile(coord: number): boolean {
  if (coord >= -3 && coord <= 2) return true;
  for (const c of [-96, -64, -32, 32, 64, 96]) {
    if (coord >= c - 2 && coord <= c + 1) return true;
  }
  return false;
}

export function isOnCityRoad(wx: number, wy: number): boolean {
  if (!isInHavenholdCity(wx, wy)) return false;
  const ringAlley = Math.max(Math.abs(wx), Math.abs(wy)) >= 123 && Math.max(Math.abs(wx), Math.abs(wy)) <= 126;
  return ringAlley || isAvenueTile(wx) || isAvenueTile(wy);
}

export function getCityDistrictAt(wx: number, wy: number): CityDistrictSpec | null {
  if (!isInHavenholdCity(wx, wy)) return null;
  const hit = CITY_DISTRICTS.find((d) => wx >= d.minX && wx <= d.maxX && wy >= d.minY && wy <= d.maxY);
  if (hit) return hit;
  return wy >= 66 && wx >= 66 ? (CITY_DISTRICTS[6] ?? null) : (CITY_DISTRICTS[0] ?? null);
}

export function getHeroDoorById(interiorId: InteriorId): CityHeroDoorSpec {
  const found = CITY_HERO_DOORS.find((d) => d.interiorId === interiorId);
  if (found) return found;
  return CITY_HERO_DOORS[0] as CityHeroDoorSpec;
}
