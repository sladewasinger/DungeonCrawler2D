/** Pure live town layout invariant validator: overlaps, blocked doors, hidden doors, and BFS reachability. */
import {
  TOWN_SURFACES, WILDERNESS_SURFACE, pointInPolygon, rasterIndexOf,
  type CardinalFacing, type LayoutBuilding, type LayoutPoint, type TownLayoutSource, type TownRaster,
} from "@dc2d/content";
import { buildingBBox, computeNorthRoofOverhang } from "./buildingOps.js";
import type { ManifestDimLookup, ValidationIssue, ValidationReport } from "./editorTypes.js";

const FACING_INWARD: Readonly<Record<CardinalFacing, readonly [number, number]>> = {
  north: [0, 1], south: [0, -1], east: [-1, 0], west: [1, 0],
};
const BLOCKING_SURFACES = new Set(["river-water", "canal-water", "building", "town-wall"]);

function insetVertices(poly: readonly LayoutPoint[]): readonly LayoutPoint[] {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, y]) => [cx + (x - cx) * 0.99, cy + (y - cy) * 0.99] as const);
}

function collectBuildingOverlaps(layout: TownLayoutSource): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const all = layout.buildings;
  for (let i = 0; i < all.length; i++) {
    const a = all[i]!;
    const innerA = insetVertices(a.polygon);
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j]!;
      const hit = innerA.some((pt) => pointInPolygon(pt[0], pt[1], b.polygon))
        || insetVertices(b.polygon).some((pt) => pointInPolygon(pt[0], pt[1], a.polygon));
      if (!hit) continue;
      const box = buildingBBox(a.polygon);
      issues.push({
        kind: "overlap",
        label: `Overlap: ${a.id} <-> ${b.id}`,
        x: (box.minX + box.maxX) * 0.5,
        y: (box.minY + box.maxY) * 0.5,
        buildingId: a.id,
      });
    }
  }
  return issues;
}

function surfaceNameAt(r: TownRaster, idx: number): string {
  const si = idx >= 0 ? (r.surface[idx] ?? WILDERNESS_SURFACE) : WILDERNESS_SURFACE;
  return si === WILDERNESS_SURFACE ? "outside" : (TOWN_SURFACES[si] ?? "outside");
}

function isDoorBlocked(d: LayoutBuilding["doors"][number], bi: number, r: TownRaster): boolean {
  const [ox, oy] = FACING_INWARD[d.facing];
  const stoop = rasterIndexOf(r, d.x, d.y);
  const inward = rasterIndexOf(r, d.x + ox, d.y + oy);
  if (r.building[inward] !== bi) return true;
  if (stoop < 0 || r.inside[stoop] !== 1 || BLOCKING_SURFACES.has(surfaceNameAt(r, stoop))) return true;
  return (r.elevation[stoop] ?? 0) !== (r.elevation[inward] ?? 0);
}

function validateSingleBuildingDoors(b: LayoutBuilding, bi: number, r: TownRaster): ValidationIssue[] {
  return b.doors
    .filter((d) => isDoorBlocked(d, bi, r))
    .map((d) => ({ kind: "blocked-door", label: `Blocked door: ${b.id} (${d.x},${d.y})`, x: d.x + 0.5, y: d.y + 0.5, buildingId: b.id }));
}

function collectBlockedDoors(layout: TownLayoutSource, r: TownRaster): ValidationIssue[] {
  return layout.buildings.flatMap((b, bi) => validateSingleBuildingDoors(b, bi, r));
}

function buildOverhangRects(layout: TownLayoutSource, lookup: ManifestDimLookup) {
  return layout.buildings.map((b) => {
    const box = buildingBBox(b.polygon);
    const ov = computeNorthRoofOverhang(b, lookup);
    return { id: b.id, minX: box.minX, maxX: box.maxX, roofTopY: ov.roofTopY, minY: box.minY };
  });
}

function collectHiddenDoors(layout: TownLayoutSource, lookup: ManifestDimLookup): ValidationIssue[] {
  const rects = buildOverhangRects(layout, lookup);
  const issues: ValidationIssue[] = [];
  for (const b of layout.buildings) {
    for (const d of b.doors) {
      const sx = d.x + 0.5;
      const sy = d.y + 0.5;
      const occluder = rects.find((r) => r.id !== b.id && sx >= r.minX && sx <= r.maxX && sy >= r.roofTopY && sy <= r.minY);
      if (occluder) {
        issues.push({
          kind: "hidden-door",
          label: `Hidden door: ${b.id} under ${occluder.id}`,
          x: sx,
          y: sy,
          buildingId: b.id,
        });
      }
    }
  }
  return issues;
}

function canStepBfs(r: TownRaster, idx0: number, idx1: number): boolean {
  if (idx1 < 0 || r.inside[idx1] !== 1 || BLOCKING_SURFACES.has(surfaceNameAt(r, idx1))) return false;
  const de = Math.abs((r.elevation[idx1] ?? 0) - (r.elevation[idx0] ?? 0));
  return r.stairs[idx0] === 1 || r.stairs[idx1] === 1 ? de <= 1 : de === 0;
}

function isWalkableOrigin(r: TownRaster, idx: number): boolean {
  return idx >= 0 && r.inside[idx] === 1 && !BLOCKING_SURFACES.has(surfaceNameAt(r, idx));
}

function tileNeighborIndices(r: TownRaster, cur: number): readonly number[] {
  const x = cur % r.width;
  return [cur - r.width, cur + r.width, x > 0 ? cur - 1 : -1, x < r.width - 1 ? cur + 1 : -1];
}

function floodWalkableFromSpawn(layout: TownLayoutSource, r: TownRaster): Uint8Array {
  const seen = new Uint8Array(r.surface.length);
  const spawn = layout.anchors.spawn ?? [0, 0];
  const origin = rasterIndexOf(r, Math.floor(spawn[0]), Math.floor(spawn[1]));
  if (!isWalkableOrigin(r, origin)) return seen;
  const queue = [origin];
  seen[origin] = 1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head]!;
    for (const n of tileNeighborIndices(r, cur)) {
      if (n >= 0 && seen[n] !== 1 && canStepBfs(r, cur, n)) { seen[n] = 1; queue.push(n); }
    }
  }
  return seen;
}

function collectUnreachableDoors(layout: TownLayoutSource, r: TownRaster, seen: Uint8Array): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const b of layout.buildings) {
    for (const d of b.doors) {
      const idx = rasterIndexOf(r, d.x, d.y);
      if (idx < 0 || seen[idx] !== 1) {
        issues.push({ kind: "unreachable", label: `Unreachable door: ${b.id}`, x: d.x + 0.5, y: d.y + 0.5, buildingId: b.id });
      }
    }
  }
  return issues;
}

function collectUnreachableAnchors(layout: TownLayoutSource, r: TownRaster, seen: Uint8Array): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [name, [ax, ay]] of Object.entries(layout.anchors)) {
    const idx = rasterIndexOf(r, Math.floor(ax), Math.floor(ay));
    if (isWalkableOrigin(r, idx) && seen[idx] !== 1) {
      issues.push({ kind: "unreachable", label: `Unreachable anchor: ${name}`, x: ax, y: ay });
    }
  }
  return issues;
}

function collectUnreachable(layout: TownLayoutSource, r: TownRaster): ValidationIssue[] {
  const seen = floodWalkableFromSpawn(layout, r);
  return [...collectUnreachableDoors(layout, r, seen), ...collectUnreachableAnchors(layout, r, seen)];
}

export function validateTownLayout(opts: {
  readonly layout: TownLayoutSource;
  readonly raster: TownRaster;
  readonly manifestLookup: ManifestDimLookup;
}): ValidationReport {
  const overlaps = collectBuildingOverlaps(opts.layout);
  const blockedDoors = collectBlockedDoors(opts.layout, opts.raster);
  const hiddenDoors = collectHiddenDoors(opts.layout, opts.manifestLookup);
  const unreachable = collectUnreachable(opts.layout, opts.raster);
  return {
    overlaps: overlaps.length,
    blockedDoors: blockedDoors.length,
    hiddenDoors: hiddenDoors.length,
    unreachable: unreachable.length,
    issues: [...overlaps, ...blockedDoors, ...hiddenDoors, ...unreachable],
  };
}
