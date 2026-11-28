/** Cached A* street-path leg solver and Ghost NPC simulator for the Town Editor Waypoints tool. */
import type { LayoutPoint, TownRaster } from "@dc2d/content";
import { findTownNavPath, type NavCoord } from "@dc2d/engine";

export interface PreviewRouteLeg {
  readonly fromIdx: number;
  readonly toIdx: number;
  readonly reachable: boolean;
  readonly path: readonly NavCoord[];
}

export interface GhostNpcPose {
  readonly x: number;
  readonly y: number;
  readonly facingX: number;
  readonly facingY: number;
  readonly label: string;
  readonly stopIdx: number;
}

interface LegTiming {
  readonly leg: PreviewRouteLeg;
  readonly dist: number;
  readonly walkSec: number;
  readonly dwellSec: number;
}

const PREVIEW_WALK_SPEED = 1.65;
const PREVIEW_DWELL_SEC = 1.2;
const routeCache = new Map<string, { readonly sig: string; readonly legs: readonly PreviewRouteLeg[] }>();

function routeSignature(opts: {
  readonly npcId: string; readonly route: "day" | "night"; readonly wps: readonly LayoutPoint[]; readonly r: TownRaster;
}): string {
  const { npcId, route, wps, r } = opts;
  let sum = 0;
  for (const [x, y] of wps) {
    const gx = Math.floor(x) - r.minX;
    const gy = Math.floor(y) - r.minY;
    if (gx >= 0 && gy >= 0 && gx < r.width && gy < r.height) sum = (sum * 31 + (r.surface[gy * r.width + gx] ?? 0)) | 0;
  }
  return `${npcId}:${route}:${wps.map(([x, y]) => `${x},${y}`).join("|")}:${sum}`;
}

export function getCachedNpcRoutePreview(opts: {
  readonly npcId: string; readonly route: "day" | "night"; readonly waypoints: readonly LayoutPoint[]; readonly raster: TownRaster;
}): readonly PreviewRouteLeg[] {
  const { npcId, route, waypoints, raster } = opts;
  if (waypoints.length < 2) return [];
  const cacheKey = `${npcId}:${route}`;
  const sig = routeSignature({ npcId, route, wps: waypoints, r: raster });
  const hit = routeCache.get(cacheKey);
  if (hit && hit.sig === sig) return hit.legs;
  const legs = waypoints.map(([ax, ay], i) => {
    const nextIdx = (i + 1) % waypoints.length;
    const [bx, by] = waypoints[nextIdx]!;
    const solved = findTownNavPath({ x: ax, y: ay }, { x: bx, y: by }, 6000);
    return solved.length >= 2
      ? { fromIdx: i, toIdx: nextIdx, reachable: true, path: [{ x: ax, y: ay }, ...solved.slice(1, -1), { x: bx, y: by }] }
      : { fromIdx: i, toIdx: nextIdx, reachable: false, path: [{ x: ax, y: ay }, { x: bx, y: by }] };
  });
  routeCache.set(cacheKey, { sig, legs });
  return legs;
}

function buildLegTimings(legs: readonly PreviewRouteLeg[], speedMult: number): readonly LegTiming[] {
  return legs.map((leg) => {
    let dist = 0;
    for (let i = 1; i < leg.path.length; i++) dist += Math.hypot(leg.path[i]!.x - leg.path[i - 1]!.x, leg.path[i]!.y - leg.path[i - 1]!.y);
    return { leg, dist, walkSec: dist / Math.max(0.2, PREVIEW_WALK_SPEED * speedMult), dwellSec: PREVIEW_DWELL_SEC / Math.max(1, speedMult * 0.6) };
  });
}

function samplePathPose(st: LegTiming, targetDist: number): GhostNpcPose | null {
  let acc = 0;
  for (let i = 1; i < st.leg.path.length; i++) {
    const a = st.leg.path[i - 1]!; const b = st.leg.path[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + seg < targetDist && i !== st.leg.path.length - 1) { acc += seg; continue; }
    const t = seg > 1e-4 ? (targetDist - acc) / seg : 1;
    const len = Math.max(0.01, seg);
    return {
      x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
      facingX: (b.x - a.x) / len, facingY: (b.y - a.y) / len,
      label: `${st.leg.fromIdx + 1}→${st.leg.toIdx + 1}${st.leg.reachable ? "" : " (blocked!)"}`,
      stopIdx: st.leg.fromIdx,
    };
  }
  return null;
}

export function sampleGhostNpcPose(opts: {
  readonly legs: readonly PreviewRouteLeg[]; readonly waypoints: readonly LayoutPoint[];
  readonly timeSec: number; readonly speedMult: number;
}): GhostNpcPose | null {
  const { legs, waypoints, timeSec, speedMult } = opts;
  if (waypoints.length === 0) return null;
  if (legs.length === 0) return { x: waypoints[0]![0], y: waypoints[0]![1], facingX: 0, facingY: 1, label: "Stop #1", stopIdx: 0 };
  const timings = buildLegTimings(legs, speedMult);
  const totalSec = timings.reduce((s, st) => s + st.dwellSec + st.walkSec, 0);
  if (totalSec <= 0.01) return null;
  let rem = ((timeSec % totalSec) + totalSec) % totalSec;
  for (const st of timings) {
    const startPt = waypoints[st.leg.fromIdx]!;
    if (rem <= st.dwellSec) return { x: startPt[0], y: startPt[1], facingX: 0, facingY: 1, label: `Wait #${st.leg.fromIdx + 1}`, stopIdx: st.leg.fromIdx };
    rem -= st.dwellSec;
    if (rem <= st.walkSec) return samplePathPose(st, (rem / Math.max(0.01, st.walkSec)) * st.dist);
    rem -= st.walkSec;
  }
  return { x: waypoints[0]![0], y: waypoints[0]![1], facingX: 0, facingY: 1, label: "Stop #1", stopIdx: 0 };
}
