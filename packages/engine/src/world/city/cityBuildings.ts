/** Stamps Havenhold Hero Facades, cutaway cottages, market stalls, plaza decor, and lore pedestals. */
import { PropKind } from "@dc2d/contracts";
import type { ChunkProp, PointLightSpec } from "../types.js";
import { CITY_CUTAWAY_COTTAGES, CITY_HERO_DOORS, type CutawayCottageSpec } from "./cityLayout.js";
import type { ChunkBox } from "./cityWallsAndGates.js";

const LANTERN_COLOR = 0xffc168;
const CAMPFIRE_COLOR = 0xff9a3c;

function inBox(box: ChunkBox, x: number, y: number): boolean {
  return x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;
}

function addProp(
  props: ChunkProp[],
  kind: PropKind,
  opts: { readonly x: number; readonly y: number; readonly radius: number; readonly blocks: boolean; readonly variant?: number },
): void {
  props.push({
    id: `${kind}:${Math.round(opts.x * 10)},${Math.round(opts.y * 10)}`,
    kind,
    x: opts.x,
    y: opts.y,
    variant: opts.variant ?? 0,
    elevation: 0,
    radius: opts.radius,
    blocksMovement: opts.blocks,
  });
}

function stampHeroFacades(box: ChunkBox, props: ChunkProp[], lights: PointLightSpec[]): void {
  for (const door of CITY_HERO_DOORS) {
    if (inBox(box, door.facadeX, door.facadeY)) {
      addProp(props, door.facadeKind, { x: door.facadeX, y: door.facadeY, radius: 0.72, blocks: true });
      lights.push({ id: `hero:${door.interiorId}`, kind: "torch", x: door.doorX, y: door.doorY, color: LANTERN_COLOR, radiusPx: 185, intensity: 1.0 });
    }
    if (inBox(box, door.doorX, door.doorY)) {
      addProp(props, PropKind.InteriorDoor, { x: door.doorX, y: door.doorY, radius: 0, blocks: false });
    }
  }
  if (inBox(box, -76.5, 16.5)) {
    addProp(props, PropKind.CottageForSaleSign, { x: -76.5, y: 16.5, radius: 0.24, blocks: true });
  }
}

function isCottageWallTile(c: CutawayCottageSpec, dx: number, dy: number): boolean {
  const isBorder = dx === 0 || dx === c.w - 1 || dy === 0 || dy === c.h - 1;
  const isDoorGap = dy === c.h - 1 && dx === Math.floor(c.w / 2);
  return isBorder && !isDoorGap;
}

function stampCottageRow(opts: { readonly box: ChunkBox; readonly props: ChunkProp[]; readonly c: CutawayCottageSpec; readonly dy: number }): void {
  const { box, props, c, dy } = opts;
  for (let dx = 0; dx < c.w; dx++) {
    if (!isCottageWallTile(c, dx, dy)) continue;
    const wx = c.x0 + dx + 0.5;
    const wy = c.y0 + dy + 0.5;
    if (inBox(box, wx, wy)) addProp(props, PropKind.BuildingWall, { x: wx, y: wy, radius: 0.46, blocks: true });
  }
}

function stampSingleCottage(box: ChunkBox, props: ChunkProp[], c: CutawayCottageSpec): void {
  for (let dy = 0; dy < c.h; dy++) stampCottageRow({ box, props, c, dy });
  const rx = c.x0 + c.w * 0.5;
  const ry = c.y0 + c.h * 0.5 + 0.5;
  if (inBox(box, rx, ry)) {
    addProp(props, PropKind.CottageRoof, { x: rx, y: ry, radius: 0, blocks: false });
  }
  if (inBox(box, c.x0 + 2.5, c.y0 + 1.8)) {
    addProp(props, PropKind.TavernTable, { x: c.x0 + 2.5, y: c.y0 + 1.8, radius: 0.34, blocks: true });
  }
}

function stampMarketAndPlazaDecor(box: ChunkBox, props: ChunkProp[], lights: PointLightSpec[]): void {
  if (inBox(box, 2.2, 1.75)) {
    addProp(props, PropKind.Campfire, { x: 2.2, y: 1.75, radius: 0.78, blocks: true });
    lights.push({ id: "spawn-campfire", kind: "campfire", x: 2.2, y: 1.75, color: CAMPFIRE_COLOR, radiusPx: 230, intensity: 1.25 });
  }
  const plazaDecor: readonly [PropKind, number, number, number, boolean][] = [
    [PropKind.CityFountain, 0.5, -6.5, 0.92, true],
    [PropKind.CityFountain, 0.5, -88.5, 0.92, true],
    [PropKind.BountyBoard, -10.5, 14.5, 0.34, true],
    [PropKind.StashChest, -14.5, 16.5, 0.24, true],
    [PropKind.Workbench, -20.5, -12.5, 0.30, true],
    [PropKind.CityBench, -3.5, -6.5, 0.32, true],
    [PropKind.CityBench, 4.5, -6.5, 0.32, true],
    [PropKind.PlanterBox, -5.5, -4.5, 0.30, true],
    [PropKind.PlanterBox, 6.5, -4.5, 0.30, true],
    [PropKind.TownWell, -82.5, -42.5, 0.60, true],
    [PropKind.TownWell, 24.5, 42.5, 0.60, true],
  ];
  for (const [kind, x, y, radius, blocks] of plazaDecor) {
    if (inBox(box, x, y)) addProp(props, kind, { x, y, radius, blocks });
  }
}

function stampBotanicalAndGarrisonProps(box: ChunkBox, props: ChunkProp[]): void {
  const gardenForage: readonly [PropKind, number, number][] = [
    [PropKind.Wildflower, -6.5, 6.5], [PropKind.Wildflower, -11.5, 6.5],
    [PropKind.Wildflower, -6.5, 11.5], [PropKind.Wildflower, -12.5, 11.5],
    [PropKind.Bush, -8.5, 8.5], [PropKind.Bush, -10.5, 10.5], [PropKind.Bush, -5.5, 9.5],
  ];
  for (const [kind, x, y] of gardenForage) {
    if (inBox(box, x, y)) addProp(props, kind, { x, y, radius: kind === PropKind.Bush ? 0.34 : 0, blocks: kind === PropKind.Bush });
  }
  for (const tx of [84.5, 88.5, 92.5]) {
    if (inBox(box, tx, -18.5)) addProp(props, PropKind.ArcheryTarget, { x: tx, y: -18.5, radius: 0.38, blocks: true });
  }
}

function stampMarketStallsAndLanterns(box: ChunkBox, props: ChunkProp[], lights: PointLightSpec[]): void {
  const stalls: readonly [number, number][] = [
    [12.5, 22.5], [18.5, 22.5], [24.5, 22.5], [30.5, 22.5],
    [12.5, 30.5], [18.5, 30.5], [24.5, 30.5], [30.5, 30.5],
    [38.5, 22.5], [44.5, 22.5], [38.5, 30.5], [44.5, 30.5],
  ];
  for (const [x, y] of stalls) {
    if (inBox(box, x, y)) addProp(props, PropKind.MarketStall, { x, y, radius: 0.45, blocks: true });
  }
  const lanterns: readonly [number, number][] = [
    [-4.5, -2.5], [4.5, -2.5], [-4.5, 4.5], [4.5, 4.5],
    [0.5, -28.5], [0.5, 28.5], [-28.5, 0.5], [28.5, 0.5],
    [-64.5, 0.5], [64.5, 0.5], [0.5, -64.5], [0.5, 64.5],
  ];
  for (const [x, y] of lanterns) {
    if (!inBox(box, x, y)) continue;
    addProp(props, PropKind.CityLantern, { x, y, radius: 0.18, blocks: true });
    lights.push({ id: `lantern:${x},${y}`, kind: "torch", x, y, color: LANTERN_COLOR, radiusPx: 165, intensity: 0.9 });
  }
}

function stampOverworldLorePedestals(box: ChunkBox, props: ChunkProp[]): void {
  const pedestals: readonly [number, number][] = [
    [-10.5, -10.5], [18.5, -121.5], [-9.5, 9.5], [-118.5, -8.5], [88.5, -14.5], [92.5, 88.5],
  ];
  for (const [x, y] of pedestals) {
    if (!inBox(box, x, y)) continue;
    const elev = x >= -13 && x <= -7 && y >= -13 && y <= -7 ? 1 : 0;
    props.push({
      id: `${PropKind.LorePedestal}:${Math.round(x * 10)},${Math.round(y * 10)}`,
      kind: PropKind.LorePedestal, x, y, variant: 0, elevation: elev, radius: 0.30, blocksMovement: true,
    });
  }
}

export function stampCityBuildingsAndProps(opts: {
  readonly box: ChunkBox;
  readonly props: ChunkProp[];
  readonly lights: PointLightSpec[];
}): void {
  stampHeroFacades(opts.box, opts.props, opts.lights);
  for (const cot of CITY_CUTAWAY_COTTAGES) stampSingleCottage(opts.box, opts.props, cot);
  stampMarketAndPlazaDecor(opts.box, opts.props, opts.lights);
  stampBotanicalAndGarrisonProps(opts.box, opts.props);
  stampMarketStallsAndLanterns(opts.box, opts.props, opts.lights);
  stampOverworldLorePedestals(opts.box, opts.props);
}
