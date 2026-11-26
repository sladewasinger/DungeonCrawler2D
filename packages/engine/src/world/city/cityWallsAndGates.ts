/** Perimeter battlemented stone walls, corner/interval bastions, and 4 cardinal gatehouses. */
import { PropKind } from "@dc2d/contracts";
import type { ChunkProp, PointLightSpec } from "../types.js";
import { isOnCityWallRing } from "./cityLayout.js";

const TORCH_COLOR = 0xffb357;
const TOWER_SPANS = [-96, -64, -32, 32, 64, 96] as const;

export interface ChunkBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

function inChunk(box: ChunkBox, x: number, y: number): boolean {
  return x >= box.minX && x <= box.maxX && y >= box.minY && y <= box.maxY;
}

function pushCityProp(
  props: ChunkProp[],
  kind: PropKind,
  opts: { readonly x: number; readonly y: number; readonly radius: number; readonly blocks: boolean },
): void {
  props.push({
    id: `${kind}:${Math.round(opts.x * 10)},${Math.round(opts.y * 10)}`,
    kind,
    x: opts.x,
    y: opts.y,
    variant: 0,
    elevation: 0,
    radius: opts.radius,
    blocksMovement: opts.blocks,
  });
}

function stampWallSegment(opts: { readonly box: ChunkBox; readonly props: ChunkProp[]; readonly wx: number; readonly wy: number }): void {
  if (!isOnCityWallRing(opts.wx, opts.wy)) return;
  const x = opts.wx + 0.5;
  const y = opts.wy + 0.5;
  if (inChunk(opts.box, x, y)) {
    pushCityProp(opts.props, PropKind.CityWall, { x, y, radius: 0.5, blocks: true });
  }
}

function stampWallRingInChunk(box: ChunkBox, props: ChunkProp[]): void {
  const x0 = Math.max(-128, Math.floor(box.minX));
  const x1 = Math.min(128, Math.ceil(box.maxX));
  const y0 = Math.max(-128, Math.floor(box.minY));
  const y1 = Math.min(128, Math.ceil(box.maxY));
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      if (Math.abs(wx) >= 127 || Math.abs(wy) >= 127) stampWallSegment({ box, props, wx, wy });
    }
  }
}

function stampBastionTowers(box: ChunkBox, props: ChunkProp[], lights: PointLightSpec[]): void {
  const coords: [number, number][] = [
    [-127.5, -127.5], [127.5, -127.5], [-127.5, 127.5], [127.5, 127.5],
  ];
  for (const span of TOWER_SPANS) {
    coords.push([span + 0.5, -127.5], [span + 0.5, 127.5], [-127.5, span + 0.5], [127.5, span + 0.5]);
  }
  for (const [x, y] of coords) {
    if (!inChunk(box, x, y)) continue;
    pushCityProp(props, PropKind.CityWallTower, { x, y, radius: 0.8, blocks: true });
    lights.push({ id: `tower:${x},${y}`, kind: "torch", x, y, color: TORCH_COLOR, radiusPx: 170, intensity: 0.95 });
  }
}

function stampGateTowers(box: ChunkBox, props: ChunkProp[], lights: PointLightSpec[]): void {
  const gatePairs: [number, number][] = [
    [-4.5, -127.5], [3.5, -127.5],
    [-4.5, 127.5], [3.5, 127.5],
    [127.5, -4.5], [127.5, 3.5],
    [-127.5, -4.5], [-127.5, 3.5],
  ];
  for (const [x, y] of gatePairs) {
    if (!inChunk(box, x, y)) continue;
    pushCityProp(props, PropKind.CityGateTower, { x, y, radius: 0.85, blocks: true });
    lights.push({ id: `gate:${x},${y}`, kind: "torch", x, y, color: TORCH_COLOR, radiusPx: 210, intensity: 1.15 });
  }
}

export function stampCityWallsAndGates(opts: {
  readonly box: ChunkBox;
  readonly props: ChunkProp[];
  readonly lights: PointLightSpec[];
}): void {
  stampWallRingInChunk(opts.box, opts.props);
  stampBastionTowers(opts.box, opts.props, opts.lights);
  stampGateTowers(opts.box, opts.props, opts.lights);
}
