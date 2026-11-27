/** Shared A*-backed NPC town schedule & job-dwell simulator used by server & offline client [REQ-P14-24][REQ-P14-27]. */
import { CITY_NPC_ROSTER, type CityNpcDef, type CityNpcWaypoint } from "@dc2d/content";
import type { CityNpcSnapshot } from "../../../net/citySchemas.js";
import { computeNpcAvoidanceOffset, findTownNavPath, resolveSafeNpcPosition, type NavCoord } from "./townNavigation.js";

export interface SimulatedCityNpc {
  readonly def: CityNpcDef;
  zoneId: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  moving: boolean;
  wpIdx: number;
  routeKey: "day" | "night";
  navPath: readonly NavCoord[];
  navIdx: number;
  dwellTimer: number;
  ambientTimer: number;
  ambientLine: string;
  lineIdx: number;
  pauseFacingTimer: number;
  zoneHoldTimer: number;
  focusLockCount: number;
}

const NPC_WALK_SPEED = 1.65;
const RUNNER_WALK_SPEED = 2.65;
const OVERWORLD = "overworld" as const;

export const isCityNightPhase = (dayPhase: number): boolean => dayPhase < 0.22 || dayPhase >= 0.78;

function hashNpcSeed(id: string, stop: number): number {
  let h = stop * 2654435761;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 2246822519);
  return ((h >>> 0) % 1000) / 1000;
}

function computeJobDwellSec(def: CityNpcDef, stopIdx: number): number {
  if (def.id === "npc-pip") return 1.8 + hashNpcSeed(def.id, stopIdx) * 1.4;
  if (def.role === "guard") return 4.5 + hashNpcSeed(def.id, stopIdx) * 3.0;
  return 4.0 + hashNpcSeed(def.id, stopIdx) * 4.5;
}

function buildLegPath(npc: SimulatedCityNpc, target: CityNpcWaypoint): readonly NavCoord[] {
  if (npc.zoneId !== OVERWORLD) return [{ x: target.x, y: target.y }];
  const path = findTownNavPath({ x: npc.x, y: npc.y }, { x: target.x, y: target.y }, 16000);
  if (path.length >= 2) return path.slice(1);
  return path.length === 1 ? path : [];
}

function moveNpcStep(npc: SimulatedCityNpc, goal: NavCoord, maxStep: number): number {
  const dx = goal.x - npc.x;
  const dy = goal.y - npc.y;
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

function tickAmbientLine(npc: SimulatedCityNpc, dt: number): void {
  npc.ambientTimer -= dt;
  if (npc.ambientTimer > 0) return;
  npc.ambientTimer = 8.5 + hashNpcSeed(npc.def.id, npc.lineIdx) * 4.0;
  const lines = npc.def.ambientLines;
  npc.lineIdx = (npc.lineIdx + 1) % Math.max(1, lines.length);
  npc.ambientLine = lines[npc.lineIdx] ?? "";
}

function syncRouteSchedule(npc: SimulatedCityNpc, night: boolean): readonly CityNpcWaypoint[] {
  const key = night ? "night" : "day";
  const route = night ? npc.def.nightRoute : npc.def.dayRoute;
  if (npc.routeKey !== key) {
    npc.routeKey = key;
    npc.wpIdx = 0;
    npc.navPath = [];
    npc.navIdx = 0;
    npc.dwellTimer = 0;
  }
  return route;
}

function startNextLeg(npc: SimulatedCityNpc, route: readonly CityNpcWaypoint[]): void {
  const target = route[npc.wpIdx % route.length] ?? route[0];
  if (!target) return;
  npc.navPath = buildLegPath(npc, target);
  npc.navIdx = 0;
  if (npc.navPath.length === 0) {
    npc.wpIdx = (npc.wpIdx + 1) % route.length;
    npc.dwellTimer = 3.0;
    npc.moving = false;
  }
}

function tryZoneHoldOrWait(npc: SimulatedCityNpc, route: readonly CityNpcWaypoint[], dt: number): boolean {
  const target = route[npc.wpIdx % route.length] ?? route[0];
  if (!target || route.length <= 1) { npc.moving = false; return true; }
  if (npc.zoneHoldTimer > 0) { npc.zoneHoldTimer = Math.max(0, npc.zoneHoldTimer - dt); npc.moving = false; return true; }
  if (target.zoneId !== npc.zoneId) {
    npc.zoneId = target.zoneId; npc.x = target.x; npc.y = target.y;
    npc.navPath = []; npc.navIdx = 0; npc.moving = false; npc.zoneHoldTimer = 10.0;
    return true;
  }
  if (npc.dwellTimer > 0) { npc.dwellTimer = Math.max(0, npc.dwellTimer - dt); npc.moving = false; return true; }
  return false;
}

function stepSingleNpcState(npc: SimulatedCityNpc, dt: number, night: boolean): void {
  tickAmbientLine(npc, dt);
  if (npc.focusLockCount > 0) { npc.moving = false; return; }
  if (npc.pauseFacingTimer > 0) { npc.pauseFacingTimer = Math.max(0, npc.pauseFacingTimer - dt); npc.moving = false; return; }
  const route = syncRouteSchedule(npc, night);
  if (tryZoneHoldOrWait(npc, route, dt)) return;
  if (npc.navIdx >= npc.navPath.length) startNextLeg(npc, route);
  if (npc.navPath.length === 0 || !advanceAlongNavPath(npc, dt)) return;
  npc.moving = false; npc.facingX = 0; npc.facingY = 1;
  npc.wpIdx = (npc.wpIdx + 1) % route.length;
  npc.navPath = []; npc.navIdx = 0;
  npc.dwellTimer = computeJobDwellSec(npc.def, npc.wpIdx);
}

export function createSimulatedCityNpcMap(): Map<string, SimulatedCityNpc> {
  const npcs = new Map<string, SimulatedCityNpc>();
  for (const def of CITY_NPC_ROSTER) {
    const first = def.dayRoute[0];
    if (!first) continue;
    npcs.set(def.id, {
      def, zoneId: first.zoneId, x: first.x, y: first.y, facingX: 0, facingY: 1, moving: false,
      wpIdx: def.dayRoute.length > 1 ? 1 : 0, routeKey: "day", navPath: [], navIdx: 0, dwellTimer: 0,
      ambientTimer: 4 + (npcs.size % 5) * 1.4, ambientLine: def.ambientLines[0] ?? "", lineIdx: 0,
      pauseFacingTimer: 0, zoneHoldTimer: 0, focusLockCount: 0,
    });
  }
  return npcs;
}

export function stepSimulatedCityNpcs(npcs: Map<string, SimulatedCityNpc>, dtSeconds: number, dayPhase: number): void {
  const night = isCityNightPhase(dayPhase);
  const overworldPeers = [...npcs.values()]
    .filter((n) => n.zoneId === OVERWORLD)
    .map((n) => ({ id: n.def.id, x: n.x, y: n.y }));
  for (const npc of npcs.values()) {
    stepSingleNpcState(npc, dtSeconds, night);
    if (!npc.moving || npc.zoneId !== OVERWORLD) continue;
    const push = computeNpcAvoidanceOffset({ id: npc.def.id, x: npc.x, y: npc.y }, overworldPeers);
    if (Math.abs(push.x) < 1e-4 && Math.abs(push.y) < 1e-4) continue;
    const safe = resolveSafeNpcPosition({ x: npc.x, y: npc.y }, { x: npc.x + push.x * dtSeconds, y: npc.y + push.y * dtSeconds });
    npc.x = safe.x;
    npc.y = safe.y;
  }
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
