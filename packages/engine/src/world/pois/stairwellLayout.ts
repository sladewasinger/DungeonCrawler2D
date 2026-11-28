/** Deterministic Floor Stairwell Boss Arena layout stamped strictly outside Havenhold [REQ-P10-09]. */
import { CHUNK_SIZE, GroundKind, PropKind } from "@dc2d/contracts";
import { hashUnit2d } from "../../math/noise.js";
import type { ChunkPoi, ChunkProp, PointLightSpec } from "../types.js";

export const STAIRWELL_MIN_RADIUS = 160;
export const STAIRWELL_MAX_RADIUS = 200;
export const STAIRWELL_ARENA_RADIUS = 12;

export function computeFloorStairwellPos(worldSeed: number, floorNumber = 1): { readonly x: number; readonly y: number } {
  const f = Math.max(1, Math.floor(floorNumber));
  const angle = hashUnit2d(worldSeed + f * 313, f, 17) * Math.PI * 2;
  const dist = STAIRWELL_MIN_RADIUS + hashUnit2d(worldSeed + f * 577, f, 29) * (STAIRWELL_MAX_RADIUS - STAIRWELL_MIN_RADIUS);
  const wx = Math.round(Math.cos(angle) * dist);
  const wy = Math.round(Math.sin(angle) * dist);
  return { x: wx + 0.5, y: wy + 0.5 };
}

export function isInsideStairwellArena(pos: { readonly x: number; readonly y: number }, wx: number, wy: number): boolean {
  return Math.hypot(wx + 0.5 - pos.x, wy + 0.5 - pos.y) <= STAIRWELL_ARENA_RADIUS;
}

export const STAIRWELL_PEDESTAL_OFFSETS: readonly (readonly [number, number])[] = [
  [-3.5, 2.5], [3.5, 2.5], [0, -3.5],
];

const TORCH_OFFSETS: readonly (readonly [number, number])[] = [
  [-6.5, -6.5], [6.5, -6.5], [-6.5, 6.5], [6.5, 6.5],
];

function stampArenaTile(opts: {
  readonly pos: { readonly x: number; readonly y: number }; readonly wx: number; readonly wy: number;
  readonly idx: number; readonly ground: Uint8Array; readonly elevation: Uint8Array; readonly stairs: Uint8Array;
}): boolean {
  const d = Math.hypot(opts.wx + 0.5 - opts.pos.x, opts.wy + 0.5 - opts.pos.y);
  if (d > STAIRWELL_ARENA_RADIUS) return false;
  opts.ground[opts.idx] = d <= 5.5 ? GroundKind.CityPlazaStone : GroundKind.RuinFlagstone;
  opts.elevation[opts.idx] = 0;
  opts.stairs[opts.idx] = 0;
  return true;
}

function inChunkBounds(opts: { readonly cx: number; readonly cy: number; readonly x: number; readonly y: number }): boolean {
  const x0 = opts.cx * CHUNK_SIZE;
  const y0 = opts.cy * CHUNK_SIZE;
  return opts.x >= x0 && opts.x < x0 + CHUNK_SIZE && opts.y >= y0 && opts.y < y0 + CHUNK_SIZE;
}

function addArenaProps(opts: {
  readonly pos: { readonly x: number; readonly y: number }; readonly cx: number; readonly cy: number;
  readonly props: ChunkProp[]; readonly lights: PointLightSpec[]; readonly pois: ChunkPoi[];
}): void {
  const { pos, cx, cy, props, lights, pois } = opts;
  if (inChunkBounds({ cx, cy, x: pos.x, y: pos.y })) {
    props.push({ id: "floor-stairwell-portal", kind: PropKind.StairwellSealed, x: pos.x, y: pos.y, variant: 0, elevation: 0, radius: 0.9, blocksMovement: true });
    lights.push({ id: "stairwell-beacon", kind: "torch", x: pos.x, y: pos.y, color: 0x38bdf8, radiusPx: 230, intensity: 1.15 });
    pois.push({
      id: "poi:floor-stairwell", kind: "floor-stairwell", layout: "floor-stairwell",
      cx, cy, centerX: pos.x, centerY: pos.y, radiusX: 10, radiusY: 10, elevation: 0,
      chestX: pos.x + 2.5, chestY: pos.y - 2.5, hasChest: false, eliteKind: "warden-boss", eliteTitle: "The Ironbound Warden",
      loreText: "Sealed Floor Stairwell: Slay The Ironbound Warden or insert 3 Floor Seal Keystones to descend.",
    });
  }
  STAIRWELL_PEDESTAL_OFFSETS.forEach(([dx, dy], idx) => {
    const px = pos.x + dx; const py = pos.y + dy;
    if (!inChunkBounds({ cx, cy, x: px, y: py })) return;
    props.push({ id: `seal-pedestal:${idx}`, kind: PropKind.SealPedestal, x: px, y: py, variant: idx, elevation: 0, radius: 0.34, blocksMovement: true });
  });
  TORCH_OFFSETS.forEach(([dx, dy], idx) => {
    const tx = pos.x + dx; const ty = pos.y + dy;
    if (!inChunkBounds({ cx, cy, x: tx, y: ty })) return;
    props.push({ id: `stairwell-torch:${idx}`, kind: PropKind.Torch, x: tx, y: ty, variant: 0, elevation: 0, radius: 0.2, blocksMovement: false });
    lights.push({ id: `stairwell-tlight:${idx}`, kind: "torch", x: tx, y: ty, color: 0xffb357, radiusPx: 170, intensity: 1.0 });
  });
}

export function stampStairwellArenaChunk(opts: {
  readonly worldSeed: number; readonly floorNumber?: number | undefined;
  readonly cx: number; readonly cy: number;
  readonly ground: Uint8Array; readonly elevation: Uint8Array; readonly stairs: Uint8Array;
  readonly props: ChunkProp[]; readonly lights: PointLightSpec[]; readonly pois: ChunkPoi[];
}): void {
  const pos = computeFloorStairwellPos(opts.worldSeed, opts.floorNumber ?? 1);
  const x0 = opts.cx * CHUNK_SIZE;
  const y0 = opts.cy * CHUNK_SIZE;
  if (pos.x + STAIRWELL_ARENA_RADIUS < x0 || pos.x - STAIRWELL_ARENA_RADIUS > x0 + CHUNK_SIZE) return;
  if (pos.y + STAIRWELL_ARENA_RADIUS < y0 || pos.y - STAIRWELL_ARENA_RADIUS > y0 + CHUNK_SIZE) return;
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      stampArenaTile({ pos, wx: x0 + lx, wy: y0 + ly, idx: ly * CHUNK_SIZE + lx, ground: opts.ground, elevation: opts.elevation, stairs: opts.stairs });
    }
  }
  addArenaProps({ pos, cx: opts.cx, cy: opts.cy, props: opts.props, lights: opts.lights, pois: opts.pois });
}
