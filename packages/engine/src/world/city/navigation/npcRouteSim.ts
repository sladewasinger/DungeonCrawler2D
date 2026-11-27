/** Shared A*-backed NPC town schedule, door-walking pocket transitions & hard pairwise separation [REQ-P14-24][REQ-P14-57]. */
import { CITY_NPC_ROSTER, type CityNpcDef, type CityNpcWaypoint } from "@dc2d/content";
import type { InteriorId } from "@dc2d/contracts";
import type { CityNpcSnapshot } from "../../../net/citySchemas.js";
import { CITY_HERO_DOORS } from "../cityLayout.js";
import { INTERIOR_NORTH_WALL_TILES, INTERIOR_SOUTH_WALL_TILES, INTERIOR_SPECS, INTERIOR_WALL_SIDE_TILES } from "../interiorLayouts.js";
import { findTownNavPath, resolveSafeNpcPosition, type NavCoord } from "./townNavigation.js";

export interface SimulatedCityNpc {
  readonly def: CityNpcDef;
  zoneId: string; x: number; y: number; facingX: number; facingY: number; moving: boolean;
  wpIdx: number; routeKey: "day" | "night"; navPath: readonly NavCoord[]; navIdx: number;
  dwellTimer: number; ambientTimer: number; ambientLine: string; lineIdx: number;
  pauseFacingTimer: number; zoneHoldTimer: number; focusLockCount: number;
}

const NPC_WALK_SPEED = 1.65;
const RUNNER_WALK_SPEED = 2.65;
const OVERWORLD = "overworld" as const;
const MIN_NPC_SEPARATION = 0.88;
const DOOR_REACH_TILES = 0.72;

export const isCityNightPhase = (dayPhase: number, wakePhase = 0.22): boolean =>
  dayPhase < wakePhase || dayPhase >= 0.78;

function resolveInteriorDoorPair(zoneId: string): {
  readonly extX: number; readonly extY: number; readonly intX: number; readonly intY: number;
} | null {
  const door = CITY_HERO_DOORS.find((d) => d.interiorId === zoneId);
  const spec = INTERIOR_SPECS[zoneId as InteriorId];
  if (!door || !spec) return null;
  return { extX: door.returnX, extY: door.returnY, intX: spec.exitX, intY: Math.max(INTERIOR_NORTH_WALL_TILES + 1, spec.exitY - 0.8) };
}

function hashNpcSeed(id: string, stop: number): number {
  let h = stop * 2654435761;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 2246822519);
  return ((h >>> 0) % 1000) / 1000;
}

function computeJobDwellSec(def: CityNpcDef, stopIdx: number): number {
  if (def.id === "npc-pip") return 1.8 + hashNpcSeed(def.id, stopIdx) * 1.4;
  return (def.role === "guard" ? 4.5 : 4.0) + hashNpcSeed(def.id, stopIdx) * 3.5;
}

function buildLegPath(npc: SimulatedCityNpc, goalPos: NavCoord): readonly NavCoord[] {
  if (npc.zoneId !== OVERWORLD) return [{ x: goalPos.x, y: goalPos.y }];
  const path = findTownNavPath({ x: npc.x, y: npc.y }, { x: goalPos.x, y: goalPos.y }, 16000);
  if (path.length >= 2) return path.slice(1);
  return path.length === 1 ? path : [];
}

function moveNpcStep(npc: SimulatedCityNpc, goal: NavCoord, maxStep: number): number {
  const dx = goal.x - npc.x; const dy = goal.y - npc.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.02) { npc.facingX = dx / dist; npc.facingY = dy / dist; }
  const arrived = dist <= maxStep || dist < 0.08;
  const next = arrived ? goal : { x: npc.x + npc.facingX * maxStep, y: npc.y + npc.facingY * maxStep };
  const safe = npc.zoneId === OVERWORLD ? resolveSafeNpcPosition({ x: npc.x, y: npc.y }, next) : next;
  npc.x = safe.x; npc.y = safe.y; npc.moving = true;
  if (!arrived) return 0;
  npc.navIdx += 1;
  return Math.max(0, maxStep - dist);
}

function advanceAlongNavPath(npc: SimulatedCityNpc, dt: number): boolean {
  const speed = npc.def.id === "npc-pip" ? RUNNER_WALK_SPEED : NPC_WALK_SPEED;
  let remaining = speed * dt;
  while (remaining > 1e-4) {
    const goal = npc.navPath[npc.navIdx];
    if (!goal) break;
    remaining = moveNpcStep(npc, goal, remaining);
  }
  return npc.navIdx >= npc.navPath.length;
}

function pickAmbientPool(npc: SimulatedCityNpc, night: boolean): readonly string[] {
  const tipsy = npc.def.tipsyNightLines;
  return night && npc.zoneId === "interior:tavern" && tipsy && tipsy.length > 0 ? tipsy : npc.def.ambientLines;
}

function tickAmbientLine(npc: SimulatedCityNpc, dt: number, night: boolean): void {
  npc.ambientTimer -= dt;
  if (npc.ambientTimer > 0) return;
  npc.ambientTimer = 8.5 + hashNpcSeed(npc.def.id, npc.lineIdx) * 4.0;
  const lines = pickAmbientPool(npc, night);
  npc.lineIdx = (npc.lineIdx + 1) % Math.max(1, lines.length);
  npc.ambientLine = lines[npc.lineIdx] ?? "";
}

function syncRouteSchedule(npc: SimulatedCityNpc, night: boolean): readonly CityNpcWaypoint[] {
  const key = night ? "night" : "day";
  const route = night ? npc.def.nightRoute : npc.def.dayRoute;
  if (npc.routeKey !== key) {
    npc.routeKey = key; npc.wpIdx = 0; npc.navPath = [];
    npc.navIdx = 0; npc.dwellTimer = 0;
  }
  return route;
}

function needDoorRepath(npc: SimulatedCityNpc, doorPos: NavCoord): boolean {
  const last = npc.navPath[npc.navPath.length - 1];
  return npc.navIdx >= npc.navPath.length || !last || Math.hypot(last.x - doorPos.x, last.y - doorPos.y) > 1.2;
}

function enterInteriorDoor(npc: SimulatedCityNpc, targetZoneId: string): boolean {
  const door = resolveInteriorDoorPair(targetZoneId);
  if (!door) return false;
  if (Math.hypot(npc.x - door.extX, npc.y - door.extY) <= DOOR_REACH_TILES) {
    npc.zoneId = targetZoneId; npc.x = door.intX; npc.y = door.intY;
    npc.navPath = []; npc.navIdx = 0; npc.moving = false; npc.zoneHoldTimer = 1.5;
    return true;
  }
  if (needDoorRepath(npc, { x: door.extX, y: door.extY })) {
    npc.navPath = buildLegPath(npc, { x: door.extX, y: door.extY }); npc.navIdx = 0;
  }
  return false;
}

function exitInteriorDoor(npc: SimulatedCityNpc): boolean {
  const door = resolveInteriorDoorPair(npc.zoneId);
  if (!door) return false;
  if (Math.hypot(npc.x - door.intX, npc.y - door.intY) <= DOOR_REACH_TILES) {
    npc.zoneId = OVERWORLD; npc.x = door.extX; npc.y = door.extY;
    npc.navPath = []; npc.navIdx = 0; npc.moving = false; npc.zoneHoldTimer = 1.5;
    return true;
  }
  if (npc.navIdx >= npc.navPath.length) { npc.navPath = [{ x: door.intX, y: door.intY }]; npc.navIdx = 0; }
  return false;
}

function atSingleStop(npc: SimulatedCityNpc, target: CityNpcWaypoint, routeLen: number): boolean {
  return routeLen <= 1 && Math.hypot(target.x - npc.x, target.y - npc.y) <= 0.25;
}

function tryZoneHoldOrWait(npc: SimulatedCityNpc, route: readonly CityNpcWaypoint[], dt: number): boolean {
  const target = route[npc.wpIdx % route.length] ?? route[0];
  if (!target) { npc.moving = false; return true; }
  if (npc.zoneHoldTimer > 0) { npc.zoneHoldTimer = Math.max(0, npc.zoneHoldTimer - dt); npc.moving = false; return true; }
  if (target.zoneId !== npc.zoneId) return npc.zoneId === OVERWORLD ? enterInteriorDoor(npc, target.zoneId) : exitInteriorDoor(npc);
  if (atSingleStop(npc, target, route.length)) { npc.moving = false; return true; }
  if (npc.dwellTimer > 0) { npc.dwellTimer = Math.max(0, npc.dwellTimer - dt); npc.moving = false; return true; }
  return false;
}

function finishLegArrival(npc: SimulatedCityNpc, target: CityNpcWaypoint | undefined, routeLen: number): void {
  npc.moving = false; npc.facingX = 0; npc.facingY = 1;
  npc.navPath = []; npc.navIdx = 0;
  if (target?.zoneId !== npc.zoneId) return;
  npc.wpIdx = (npc.wpIdx + 1) % routeLen; npc.dwellTimer = computeJobDwellSec(npc.def, npc.wpIdx);
}

function ensureActiveLegPath(npc: SimulatedCityNpc, route: readonly CityNpcWaypoint[], target: CityNpcWaypoint | undefined): boolean {
  if (!target || npc.navIdx < npc.navPath.length || target.zoneId !== npc.zoneId) return npc.navPath.length > 0;
  npc.navPath = buildLegPath(npc, target); npc.navIdx = 0;
  if (npc.navPath.length > 0) return true;
  npc.wpIdx = (npc.wpIdx + 1) % route.length; npc.dwellTimer = 3.0; npc.moving = false;
  return false;
}

function stepSingleNpcState(npc: SimulatedCityNpc, dt: number, dayPhase: number): void {
  const night = isCityNightPhase(dayPhase, npc.def.wakePhase);
  tickAmbientLine(npc, dt, night);
  if (npc.focusLockCount > 0 || npc.pauseFacingTimer > 0) {
    npc.pauseFacingTimer = Math.max(0, npc.pauseFacingTimer - dt); npc.moving = false; return;
  }
  const route = syncRouteSchedule(npc, night);
  if (tryZoneHoldOrWait(npc, route, dt)) return;
  const target = route[npc.wpIdx % route.length] ?? route[0];
  if (!ensureActiveLegPath(npc, route, target) || !advanceAlongNavPath(npc, dt)) return;
  finishLegArrival(npc, target, route.length);
}

function applyZoneClamp(npc: SimulatedCityNpc, cx: number, cy: number): void {
  if (npc.zoneId === OVERWORLD) {
    const safe = resolveSafeNpcPosition({ x: npc.x, y: npc.y }, { x: cx, y: cy });
    npc.x = safe.x; npc.y = safe.y; return;
  }
  const spec = INTERIOR_SPECS[npc.zoneId as InteriorId];
  if (!spec) { npc.x = cx; npc.y = cy; return; }
  npc.x = Math.max(INTERIOR_WALL_SIDE_TILES + 0.6, Math.min(spec.width - INTERIOR_WALL_SIDE_TILES - 0.6, cx));
  npc.y = Math.max(INTERIOR_NORTH_WALL_TILES + 0.6, Math.min(spec.height - INTERIOR_SOUTH_WALL_TILES - 0.6, cy));
}

function pairPushAxis(a: SimulatedCityNpc, b: SimulatedCityNpc): { readonly ux: number; readonly uy: number; readonly gap: number } | null {
  const dx = b.x - a.x; const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= MIN_NPC_SEPARATION) return null;
  const ang = hashNpcSeed(a.def.id + b.def.id, 7) * Math.PI * 2;
  return { ux: dist > 1e-4 ? dx / dist : Math.cos(ang), uy: dist > 1e-4 ? dy / dist : Math.sin(ang), gap: MIN_NPC_SEPARATION - dist + 0.01 };
}

function pushNpcPairApart(a: SimulatedCityNpc, b: SimulatedCityNpc): void {
  const axis = pairPushAxis(a, b);
  if (!axis) return;
  const { ux, uy, gap } = axis;
  const aLock = a.focusLockCount > 0; const bLock = b.focusLockCount > 0;
  if (aLock && !bLock) applyZoneClamp(b, b.x + ux * gap, b.y + uy * gap);
  else if (bLock && !aLock) applyZoneClamp(a, a.x - ux * gap, a.y - uy * gap);
  else if (!aLock && !bLock) {
    applyZoneClamp(a, a.x - ux * gap * 0.5, a.y - uy * gap * 0.5);
    applyZoneClamp(b, b.x + ux * gap * 0.5, b.y + uy * gap * 0.5);
  }
}

function relaxZoneGroupPass(group: readonly SimulatedCityNpc[]): void {
  for (let i = 0; i < group.length; i++) {
    const a = group[i]; if (!a) continue;
    for (let j = i + 1; j < group.length; j++) {
      const b = group[j]; if (b) pushNpcPairApart(a, b);
    }
  }
}

function separateOverlappingNpcs(npcs: Map<string, SimulatedCityNpc>): void {
  const byZone = new Map<string, SimulatedCityNpc[]>();
  for (const n of npcs.values()) {
    const arr = byZone.get(n.zoneId);
    if (arr) arr.push(n); else byZone.set(n.zoneId, [n]);
  }
  for (const group of byZone.values()) {
    for (let pass = 0; pass < 3; pass++) relaxZoneGroupPass(group);
  }
}

export function createSimulatedCityNpcMap(): Map<string, SimulatedCityNpc> {
  const npcs = new Map<string, SimulatedCityNpc>();
  for (const def of CITY_NPC_ROSTER) {
    const first = def.dayRoute[0]; if (!first) continue;
    npcs.set(def.id, {
      def, zoneId: first.zoneId, x: first.x, y: first.y, facingX: 0, facingY: 1, moving: false,
      wpIdx: def.dayRoute.length > 1 ? 1 : 0, routeKey: "day", navPath: [], navIdx: 0, dwellTimer: 0,
      ambientTimer: 4 + (npcs.size % 5) * 1.4, ambientLine: def.ambientLines[0] ?? "", lineIdx: 0,
      pauseFacingTimer: 0, zoneHoldTimer: 0, focusLockCount: 0,
    });
  }
  separateOverlappingNpcs(npcs);
  return npcs;
}

export function stepSimulatedCityNpcs(npcs: Map<string, SimulatedCityNpc>, dtSeconds: number, dayPhase: number): void {
  for (const npc of npcs.values()) stepSingleNpcState(npc, dtSeconds, dayPhase);
  separateOverlappingNpcs(npcs);
}

export function toCityNpcSnapshot(npc: SimulatedCityNpc, affinity: number): CityNpcSnapshot {
  return {
    id: npc.def.id, name: npc.def.name, title: npc.def.title, role: npc.def.role,
    x: Math.round(npc.x * 100) / 100, y: Math.round(npc.y * 100) / 100,
    facingX: Math.round(npc.facingX * 100) / 100, facingY: Math.round(npc.facingY * 100) / 100,
    moving: npc.moving, zoneId: npc.zoneId, appearance: npc.def.appearance,
    ambientLine: npc.ambientLine, voiceId: npc.def.id, affinity,
  };
}
