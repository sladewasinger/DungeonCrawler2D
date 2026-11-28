/** Anti-deadlock NPC steering, stuck pass-through recovery, soft pairwise settling separation & speaker facing. */
import type { CityNpcDef } from "@dc2d/content";
import type { InteriorId } from "@dc2d/contracts";
import { INTERIOR_NORTH_WALL_TILES, INTERIOR_SOUTH_WALL_TILES, INTERIOR_SPECS, INTERIOR_WALL_SIDE_TILES } from "../interiorLayouts.js";
import { resolveSafeNpcPosition, type NavCoord } from "./townNavigation.js";

export interface NpcSteeringState {
  readonly def: CityNpcDef;
  zoneId: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  moving: boolean;
  pauseFacingTimer: number;
  focusLockCount: number;
  stuckTimer: number;
  phaseThroughTimer: number;
  lastProgressX: number;
  lastProgressY: number;
}

const OVERWORLD = "overworld" as const;
const MIN_NPC_SEPARATION = 0.88;
const STEER_LOOKAHEAD_TILES = 1.35;
const STUCK_TRIGGER_SEC = 1.0;
const PHASE_THROUGH_DURATION_SEC = 2.4;

export function faceNpcToward(
  npc: Pick<NpcSteeringState, "x" | "y" | "facingX" | "facingY" | "pauseFacingTimer" | "moving">,
  speaker: { readonly x: number; readonly y: number },
): void {
  const dx = speaker.x - npc.x;
  const dy = speaker.y - npc.y;
  const mag = Math.hypot(dx, dy);
  if (mag > 0.05) {
    npc.facingX = dx / mag;
    npc.facingY = dy / mag;
  }
  npc.pauseFacingTimer = 8.0;
  npc.moving = false;
}

function hashSeed(id: string, stop: number): number {
  let h = stop * 2654435761;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 2246822519);
  return ((h >>> 0) % 1000) / 1000;
}

function computePeerSidestep(opts: {
  readonly npc: NpcSteeringState; readonly peers: readonly NpcSteeringState[]; readonly ux: number; readonly uy: number;
}): number {
  const { npc, peers, ux, uy } = opts;
  const rx = -uy;
  const ry = ux;
  let sidestep = 0;
  for (const peer of peers) {
    if (peer === npc || peer.phaseThroughTimer > 0) continue;
    const dx = peer.x - npc.x;
    const dy = peer.y - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01 || dist > STEER_LOOKAHEAD_TILES || dx * ux + dy * uy <= 0.15) continue;
    const side = dx * rx + dy * ry;
    const strength = (STEER_LOOKAHEAD_TILES - dist) / STEER_LOOKAHEAD_TILES;
    sidestep += (side >= 0 ? -1 : 1) * strength * 0.9;
  }
  return Math.max(-0.9, Math.min(0.9, sidestep));
}

export function steerAroundNearbyNpcs(opts: {
  readonly npc: NpcSteeringState;
  readonly peers: readonly NpcSteeringState[];
  readonly ux: number;
  readonly uy: number;
  readonly stepLen: number;
}): NavCoord {
  const { npc, peers, ux, uy, stepLen } = opts;
  if (npc.phaseThroughTimer > 0) return { x: npc.x + ux * stepLen, y: npc.y + uy * stepLen };
  const clamped = computePeerSidestep({ npc, peers, ux, uy });
  const steerX = ux - uy * clamped;
  const steerY = uy + ux * clamped;
  const mag = Math.hypot(steerX, steerY) || 1;
  return { x: npc.x + (steerX / mag) * stepLen, y: npc.y + (steerY / mag) * stepLen };
}

export function updateNpcStuckProgress(npc: NpcSteeringState, dt: number): void {
  if (npc.phaseThroughTimer > 0) npc.phaseThroughTimer = Math.max(0, npc.phaseThroughTimer - dt);
  if (!npc.moving || npc.focusLockCount > 0 || npc.pauseFacingTimer > 0) {
    npc.stuckTimer = 0;
    npc.lastProgressX = npc.x;
    npc.lastProgressY = npc.y;
    return;
  }
  if (Math.hypot(npc.x - npc.lastProgressX, npc.y - npc.lastProgressY) >= 0.14) {
    npc.stuckTimer = 0;
    npc.lastProgressX = npc.x;
    npc.lastProgressY = npc.y;
    return;
  }
  npc.stuckTimer += dt;
  if (npc.stuckTimer >= STUCK_TRIGGER_SEC) {
    npc.phaseThroughTimer = PHASE_THROUGH_DURATION_SEC;
    npc.stuckTimer = 0;
  }
}

function applyZoneClamp(npc: NpcSteeringState, cx: number, cy: number): void {
  if (npc.zoneId === OVERWORLD) {
    const safe = resolveSafeNpcPosition({ x: npc.x, y: npc.y }, { x: cx, y: cy });
    npc.x = safe.x;
    npc.y = safe.y;
    return;
  }
  const spec = INTERIOR_SPECS[npc.zoneId as InteriorId];
  if (!spec) { npc.x = cx; npc.y = cy; return; }
  npc.x = Math.max(INTERIOR_WALL_SIDE_TILES + 0.6, Math.min(spec.width - INTERIOR_WALL_SIDE_TILES - 0.6, cx));
  npc.y = Math.max(INTERIOR_NORTH_WALL_TILES + 0.6, Math.min(spec.height - INTERIOR_SOUTH_WALL_TILES - 0.6, cy));
}

function shouldSkipPairSeparation(a: NpcSteeringState, b: NpcSteeringState): boolean {
  if (a.phaseThroughTimer > 0 || b.phaseThroughTimer > 0) return true;
  if (a.moving && b.moving) {
    const dot = a.facingX * b.facingX + a.facingY * b.facingY;
    if (dot < 0.25) return true;
  }
  return false;
}

function pairPushAxis(a: NpcSteeringState, b: NpcSteeringState): { readonly ux: number; readonly uy: number; readonly gap: number } | null {
  if (shouldSkipPairSeparation(a, b)) return null;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= MIN_NPC_SEPARATION) return null;
  const ang = hashSeed(a.def.id + b.def.id, 7) * Math.PI * 2;
  return { ux: dist > 1e-4 ? dx / dist : Math.cos(ang), uy: dist > 1e-4 ? dy / dist : Math.sin(ang), gap: MIN_NPC_SEPARATION - dist + 0.01 };
}

function pushNpcPairApart(a: NpcSteeringState, b: NpcSteeringState): void {
  const axis = pairPushAxis(a, b);
  if (!axis) return;
  const { ux, uy, gap } = axis;
  const aFixed = a.focusLockCount > 0 || a.moving;
  const bFixed = b.focusLockCount > 0 || b.moving;
  if (aFixed && !bFixed) applyZoneClamp(b, b.x + ux * gap, b.y + uy * gap);
  else if (bFixed && !aFixed) applyZoneClamp(a, a.x - ux * gap, a.y - uy * gap);
  else {
    applyZoneClamp(a, a.x - ux * gap * 0.5, a.y - uy * gap * 0.5);
    applyZoneClamp(b, b.x + ux * gap * 0.5, b.y + uy * gap * 0.5);
  }
}

function relaxZoneGroupPass(group: readonly NpcSteeringState[]): void {
  for (let i = 0; i < group.length; i++) {
    const a = group[i];
    if (!a) continue;
    for (let j = i + 1; j < group.length; j++) {
      const b = group[j];
      if (b) pushNpcPairApart(a, b);
    }
  }
}

export function groupNpcsByZone<T extends { readonly zoneId: string }>(npcs: Map<string, T>): Map<string, T[]> {
  const byZone = new Map<string, T[]>();
  for (const n of npcs.values()) {
    const arr = byZone.get(n.zoneId);
    if (arr) arr.push(n);
    else byZone.set(n.zoneId, [n]);
  }
  return byZone;
}

export function separateOverlappingNpcs(byZone: Map<string, NpcSteeringState[]>): void {
  for (const group of byZone.values()) {
    for (let pass = 0; pass < 2; pass++) relaxZoneGroupPass(group);
  }
}
