/** Edge contracts: keep active river (if present) and the 3 gate roads continuous for 16 tiles past the town box (spec §17.2). */
import { cityAnchor, distToPolyline, getActiveTownLayout, type LayoutPoint } from "@dc2d/content";
import { TOWN_BOX_HALF_SIZE } from "../cityLayout.js";

export type TownEdgeTile = "river" | "road" | "shoulder";

const APRON_TILES = 16;
const ROAD_HALF_WIDTH = 2.5;
const SHOULDER_HALF_WIDTH = 6;

interface GateExit {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

function exitFromAnchor(anchor: string): GateExit {
  const [x, y] = cityAnchor(anchor);
  const lo = -TOWN_BOX_HALF_SIZE;
  const hi = TOWN_BOX_HALF_SIZE - 1;
  const gaps = [
    { d: y - lo, dx: 0, dy: -1 }, { d: hi - y, dx: 0, dy: 1 },
    { d: x - lo, dx: -1, dy: 0 }, { d: hi - x, dx: 1, dy: 0 },
  ].sort((a, b) => a.d - b.d);
  const best = gaps[0] ?? { dx: 0, dy: 1 };
  return { x, y, dx: best.dx, dy: best.dy };
}

const GATE_EXITS: readonly GateExit[] = ["gateGarrison", "gateMill", "gateBridge"].map(exitFromAnchor);

function extendEnd(a: LayoutPoint, b: LayoutPoint): LayoutPoint {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const k = (APRON_TILES + 8) / len;
  return [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k];
}

function extendedRiver(): { readonly points: readonly LayoutPoint[]; readonly halfWidth: number } | null {
  const river = getActiveTownLayout().water.find((w) => w.kind === "river");
  const pts = river?.points;
  if (!pts || pts.length < 2) return null;
  const head = extendEnd(pts[1] as LayoutPoint, pts[0] as LayoutPoint);
  const tail = extendEnd(pts[pts.length - 2] as LayoutPoint, pts[pts.length - 1] as LayoutPoint);
  return { points: [head, ...pts, tail], halfWidth: (river.width ?? 8) / 2 };
}

function boxDistance(wx: number, wy: number): number {
  const lo = -TOWN_BOX_HALF_SIZE;
  const hi = TOWN_BOX_HALF_SIZE - 1;
  return Math.max(lo - wx, wx - hi, lo - wy, wy - hi);
}

function gateRoadTile(px: number, py: number): TownEdgeTile | null {
  let best: TownEdgeTile | null = null;
  for (const g of GATE_EXITS) {
    const along = (px - g.x) * g.dx + (py - g.y) * g.dy;
    const lateral = Math.abs((px - g.x) * g.dy - (py - g.y) * g.dx);
    if (along <= 0 || along > TOWN_BOX_HALF_SIZE + APRON_TILES) continue;
    if (lateral <= ROAD_HALF_WIDTH) return "road";
    if (lateral <= SHOULDER_HALF_WIDTH) best = "shoulder";
  }
  return best;
}

/** Classifies a wilderness tile just outside the town box; null means "normal wilderness". */
export function classifyTownEdgeTile(wx: number, wy: number): TownEdgeTile | null {
  const d = boxDistance(wx, wy);
  if (d <= 0 || d > APRON_TILES) return null;
  const px = wx + 0.5;
  const py = wy + 0.5;
  const river = extendedRiver();
  if (river && distToPolyline(px, py, river.points) <= river.halfWidth) return "river";
  return gateRoadTile(px, py);
}
