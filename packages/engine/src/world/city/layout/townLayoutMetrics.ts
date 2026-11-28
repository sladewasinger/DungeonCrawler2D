/** Measurable Havenhold street-network rules from spec §3.4 (straight runs, crossings, alleys, plazas, loops). */
import {
  distToPolyline, pointInPolygon, segmentLength, turnAngleDeg,
  type LayoutPoint, type LayoutStreet, type TownLayoutSource, type TownRaster,
} from "@dc2d/content";
import { canStepBetween, isWalkableIdx } from "./townReachability.js";

const ROAD_KINDS = new Set(["high-street", "lane", "alley"]);
const OPEN_ZONE_KINDS = new Set(["plaza", "quay", "docks", "overlook", "yard", "courtyard"]);
const MAX_STRAIGHT_RUN = 14;
const MIN_BEND_DEG = 15;
const JUNCTION_RADIUS = 2.5;

export interface StreetRuleReport {
  readonly straightRunViolations: readonly string[];
  readonly fourWayCrossings: number;
  readonly alleyCount: number;
  readonly deadEndAlleys: number;
  readonly underArchAlleys: number;
  readonly plazaCount: number;
  readonly oversizePlazas: readonly string[];
  readonly loopCount: number;
}

function isJunction(src: TownLayoutSource, street: LayoutStreet, pt: LayoutPoint): boolean {
  const nearStreet = src.streets.some((s) => s.id !== street.id && distToPolyline(pt[0], pt[1], s.points) <= JUNCTION_RADIUS);
  return nearStreet || src.zones.some((z) => OPEN_ZONE_KINDS.has(z.kind) && pointInPolygon(pt[0], pt[1], z.polygon));
}

function streetViolations(src: TownLayoutSource, s: LayoutStreet): string[] {
  const out: string[] = [];
  const p = s.points;
  for (let i = 1; i < p.length; i++) {
    const len = segmentLength(p[i - 1] as LayoutPoint, p[i] as LayoutPoint);
    if (len > MAX_STRAIGHT_RUN) out.push(`${s.id}: segment ${i} is ${len.toFixed(1)} tiles`);
  }
  for (let i = 1; i < p.length - 1; i++) {
    const turn = turnAngleDeg(p[i - 1] as LayoutPoint, p[i] as LayoutPoint, p[i + 1] as LayoutPoint);
    if (turn < MIN_BEND_DEG && !isJunction(src, s, p[i] as LayoutPoint)) out.push(`${s.id}: vertex ${i} bends only ${turn.toFixed(1)} deg`);
  }
  return out;
}

function cross(o: LayoutPoint, a: LayoutPoint, b: LayoutPoint): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

/** True when segments ab and cd cross strictly through each other's interiors (a real 4-way crossing). */
function segmentsCross(a: LayoutPoint, b: LayoutPoint, seg: readonly [LayoutPoint, LayoutPoint]): boolean {
  const [c, d] = seg;
  const d1 = cross(c, d, a); const d2 = cross(c, d, b);
  const d3 = cross(a, b, c); const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function polylinesCross(p: readonly LayoutPoint[], q: readonly LayoutPoint[]): number {
  let hits = 0;
  for (let i = 1; i < p.length; i++) {
    for (let j = 1; j < q.length; j++) {
      if (segmentsCross(p[i - 1] as LayoutPoint, p[i] as LayoutPoint, [q[j - 1] as LayoutPoint, q[j] as LayoutPoint])) hits++;
    }
  }
  return hits;
}

function countFourWayCrossings(roads: readonly LayoutStreet[]): number {
  let total = 0;
  for (let i = 0; i < roads.length; i++) {
    for (let j = i + 1; j < roads.length; j++) total += polylinesCross((roads[i] as LayoutStreet).points, (roads[j] as LayoutStreet).points);
  }
  return total;
}

function plazaSizeViolations(src: TownLayoutSource): string[] {
  return src.zones.filter((z) => z.kind === "plaza").flatMap((z) => {
    const xs = z.polygon.map((pt) => pt[0]); const ys = z.polygon.map((pt) => pt[1]);
    const w = Math.max(...xs) - Math.min(...xs); const h = Math.max(...ys) - Math.min(...ys);
    return w > 14 || h > 14 ? [`${z.id}: ${w}x${h}`] : [];
  });
}

function findStreetIndexAt(streets: readonly LayoutStreet[], cx: number, cy: number): number {
  for (let si = streets.length - 1; si >= 0; si--) {
    const s = streets[si];
    if (s && distToPolyline(cx, cy, s.points) <= s.width * 0.5) return si;
  }
  return -1;
}

function featureAt(src: TownLayoutSource, r: TownRaster, idx: number): string | null {
  const si = r.street[idx] ?? -1;
  if (si >= 0) return `s${si}`;
  const cx = r.minX + (idx % r.width) + 0.5; const cy = r.minY + Math.floor(idx / r.width) + 0.5;
  const streetIdx = findStreetIndexAt(src.streets, cx, cy);
  if (streetIdx >= 0) return `s${streetIdx}`;
  for (let zi = src.zones.length - 1; zi >= 0; zi--) {
    const z = src.zones[zi];
    if (z && OPEN_ZONE_KINDS.has(z.kind) && pointInPolygon(cx, cy, z.polygon)) return `z${zi}`;
  }
  return null;
}

function linkPair(edges: Map<string, Set<string>>, a: string, b: string): void {
  let setA = edges.get(a);
  if (!setA) { setA = new Set(); edges.set(a, setA); }
  setA.add(b);
  let setB = edges.get(b);
  if (!setB) { setB = new Set(); edges.set(b, setB); }
  setB.add(a);
}

interface FeatureStepCtx {
  readonly r: TownRaster;
  readonly feature: readonly (string | null)[];
  readonly edges: Map<string, Set<string>>;
  readonly i: number;
}

function linkAdjacentFeatures(ctx: FeatureStepCtx): void {
  const f = ctx.feature[ctx.i];
  if (!f) return;
  const neighbors = (ctx.i + 1) % ctx.r.width !== 0 ? [ctx.i + 1, ctx.i + ctx.r.width] : [ctx.i + ctx.r.width];
  for (const n of neighbors) {
    const g = ctx.feature[n];
    if (g && g !== f && canStepBetween(ctx.r, ctx.i, n)) linkPair(ctx.edges, f, g);
  }
}

function featureEdges(src: TownLayoutSource, r: TownRaster): { readonly nodes: Set<string>; readonly edges: Map<string, Set<string>> } {
  const feature = Array.from({ length: r.surface.length }, (_, i) => (isWalkableIdx(r, i) ? featureAt(src, r, i) : null));
  const nodes = new Set<string>();
  const edges = new Map<string, Set<string>>();
  for (let i = 0; i < feature.length; i++) {
    const f = feature[i];
    if (!f) continue;
    nodes.add(f);
    linkAdjacentFeatures({ r, feature, edges, i });
  }
  return { nodes, edges };
}

function visitComponent(start: string, edges: ReadonlyMap<string, ReadonlySet<string>>, seen: Set<string>): void {
  const stack = [start];
  seen.add(start);
  while (stack.length > 0) {
    const cur = stack.pop() as string;
    for (const n of edges.get(cur) ?? []) {
      if (seen.has(n)) continue;
      seen.add(n);
      stack.push(n);
    }
  }
}

/** Independent cycles (E - V + C) of the street/plaza/quay adjacency graph. */
function countLoops(src: TownLayoutSource, r: TownRaster): number {
  const { nodes, edges } = featureEdges(src, r);
  let edgeCount = 0;
  for (const set of edges.values()) edgeCount += set.size;
  edgeCount /= 2;
  const seen = new Set<string>();
  let components = 0;
  for (const start of nodes) {
    if (seen.has(start)) continue;
    components++;
    visitComponent(start, edges, seen);
  }
  return edgeCount - nodes.size + components;
}

export function measureStreetRules(src: TownLayoutSource, r: TownRaster): StreetRuleReport {
  const roads = src.streets.filter((s) => ROAD_KINDS.has(s.kind));
  const alleys = src.streets.filter((s) => s.kind === "alley");
  return {
    straightRunViolations: roads.flatMap((s) => streetViolations(src, s)),
    fourWayCrossings: countFourWayCrossings(roads),
    alleyCount: alleys.length,
    deadEndAlleys: alleys.filter((s) => s.deadEnd === true).length,
    underArchAlleys: alleys.filter((s) => s.underArch === true).length,
    plazaCount: src.zones.filter((z) => z.kind === "plaza").length,
    oversizePlazas: plazaSizeViolations(src),
    loopCount: countLoops(src, r),
  };
}
