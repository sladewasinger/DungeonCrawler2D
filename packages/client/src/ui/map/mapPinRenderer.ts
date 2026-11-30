/** Category-colored [M] Overworld Map pins, Waystone '?' beacons, and discovery counter formatting. */
import { getActiveTownLayout, getBiomeEntry, type TownLayoutSource } from "@dc2d/content";
import type { InteriorId } from "@dc2d/contracts";
import { drawShieldBadge } from "./fogOverlay.js";
import {
  CITY_DISTRICTS, CITY_GATES, TOTAL_POI_TYPES, computeDangerTier, getInteriorSpec, getPoiCatalogEntry, isInHavenholdCity, sampleMacroBiome,
  type DiscoveryStateSnapshot, type PoiCategory, type PoiKind, type WorldChunkCache,
} from "@dc2d/engine";

interface EnterableDoorPin { readonly x: number; readonly y: number }
let cachedDoorLayout: TownLayoutSource | null = null;
let cachedEnterableDoors: readonly EnterableDoorPin[] = [];

function getActiveEnterableDoors(): readonly EnterableDoorPin[] {
  const layout = getActiveTownLayout();
  if (layout === cachedDoorLayout) return cachedEnterableDoors;
  cachedDoorLayout = layout;
  cachedEnterableDoors = layout.buildings.flatMap((b) => (b.enterable && b.doors[0] ? [{ x: b.doors[0].x + 0.5, y: b.doors[0].y + 0.5 }] : []));
  return cachedEnterableDoors;
}

const CATEGORY_PIN: Readonly<Record<PoiCategory, { readonly color: string; readonly shape: "diamond" | "star" | "square" | "cross" | "dot" }>> = {
  shrine: { color: "#38bdf8", shape: "diamond" },
  lair: { color: "#ef4444", shape: "star" },
  puzzle: { color: "#fbbf24", shape: "square" },
  friendly: { color: "#4ade80", shape: "cross" },
  micro: { color: "#2dd4bf", shape: "dot" },
  camp: { color: "#fb923c", shape: "square" },
  ruins: { color: "#94a3b8", shape: "diamond" },
};

const ROMAN: Readonly<Record<number, string>> = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V" };

function traceStarPath(ctx: CanvasRenderingContext2D, px: number, py: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 4.5 : 1.9;
    const ang = (i * Math.PI) / 4 - Math.PI / 2;
    const x = px + Math.cos(ang) * r;
    const y = py + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPinGlyph(ctx: CanvasRenderingContext2D, opts: { readonly px: number; readonly py: number; readonly color: string; readonly shape: string }): void {
  const { px, py, color, shape } = opts;
  ctx.save();
  ctx.fillStyle = "#090d14";
  ctx.fillRect(Math.round(px - 4), Math.round(py - 4), 8, 8);
  ctx.fillStyle = color;
  if (shape === "diamond") {
    ctx.beginPath();
    ctx.moveTo(px, py - 4); ctx.lineTo(px + 4, py); ctx.lineTo(px, py + 4); ctx.lineTo(px - 4, py);
    ctx.closePath(); ctx.fill();
  } else if (shape === "star") {
    traceStarPath(ctx, px, py);
  } else if (shape === "dot") {
    ctx.beginPath(); ctx.arc(px, py, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (shape === "cross") {
    ctx.fillRect(Math.round(px - 1), Math.round(py - 4), 2, 8);
    ctx.fillRect(Math.round(px - 4), Math.round(py - 1), 8, 2);
  } else {
    ctx.fillRect(Math.round(px - 3), Math.round(py - 3), 6, 6);
  }
  ctx.restore();
}

function drawBeaconMarker(ctx: CanvasRenderingContext2D, pos: { readonly px: number; readonly py: number; readonly pulse: number }): void {
  const { px, py, pulse } = pos;
  ctx.save();
  ctx.fillStyle = "#090d14";
  ctx.beginPath(); ctx.arc(px, py, 6 + pulse, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(px, py, 5 + pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#e0f2fe";
  ctx.font = "bold 9px monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", px, py + 0.5);
  ctx.restore();
}

function inBounds(px: number, py: number, mapPx: number): boolean {
  return px >= -6 && py >= -6 && px <= mapPx + 6 && py <= mapPx + 6;
}

interface PinEntry {
  readonly cx: number; readonly cy: number;
  readonly x: number; readonly y: number;
  readonly id: string; readonly kind: PoiKind; readonly color: string; readonly shape: string;
}

let cachedPinKey = "";
let cachedPins: PinEntry[] = [];

function getWindowPins(opts: { readonly cache: WorldChunkCache; readonly pcx: number; readonly pcy: number; readonly halfChunks: number }): readonly PinEntry[] {
  const { cache, pcx, pcy, halfChunks } = opts;
  const key = `${cache.worldSeed}:${pcx}:${pcy}:${halfChunks}`;
  if (key === cachedPinKey) return cachedPins;
  cachedPinKey = key;
  const out: PinEntry[] = [];
  for (let oy = -halfChunks; oy <= halfChunks; oy++) {
    for (let ox = -halfChunks; ox <= halfChunks; ox++) {
      for (const poi of cache.getChunk(pcx + ox, pcy + oy).pois) {
        const pin = CATEGORY_PIN[getPoiCatalogEntry(poi.kind).category];
        out.push({ cx: pcx + ox, cy: pcy + oy, x: poi.centerX, y: poi.centerY, id: poi.id, kind: poi.kind, ...pin });
      }
    }
  }
  cachedPins = out;
  return out;
}

function drawSinglePoiPin(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly poi: PinEntry;
  readonly localX: number; readonly localY: number; readonly zoom: number; readonly mapPx: number;
}): void {
  const center = opts.mapPx * 0.5;
  const px = center + (opts.poi.x - opts.localX) * opts.zoom;
  const py = center + (opts.poi.y - opts.localY) * opts.zoom;
  if (!inBounds(px, py, opts.mapPx)) return;
  if (opts.poi.kind === "safe-room") drawShieldBadge(opts.ctx, { px, py, fill: "#2563eb", rim: "#bae6fd" });
  else if (opts.poi.kind === "floor-stairwell") drawBeaconMarker(opts.ctx, { px, py, pulse: 1.5 });
  else drawPinGlyph(opts.ctx, { px, py, color: opts.poi.color, shape: opts.poi.shape });
}

function drawWindowPoiPins(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly cache: WorldChunkCache;
  readonly localX: number; readonly localY: number; readonly zoom: number; readonly mapPx: number;
  readonly discovered: ReadonlySet<string>;
}): void {
  const halfChunks = Math.min(8, Math.ceil(opts.mapPx / (2 * opts.zoom * 32)) + 1);
  const pcx = Math.floor(opts.localX / 32);
  const pcy = Math.floor(opts.localY / 32);
  for (const poi of getWindowPins({ cache: opts.cache, pcx, pcy, halfChunks })) {
    if (opts.discovered.has(poi.id)) drawSinglePoiPin({ ...opts, poi });
  }
}

function drawRevealedBeacons(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly beacons: readonly { readonly x: number; readonly y: number }[];
  readonly localX: number; readonly localY: number; readonly zoom: number; readonly mapPx: number; readonly nowMs: number;
}): void {
  const center = opts.mapPx * 0.5;
  const pulse = Math.sin(opts.nowMs * 0.006) * 1.2;
  for (const b of opts.beacons) {
    const px = center + (b.x - opts.localX) * opts.zoom;
    const py = center + (b.y - opts.localY) * opts.zoom;
    if (inBounds(px, py, opts.mapPx)) drawBeaconMarker(opts.ctx, { px, py, pulse });
  }
}

function drawDistrictPins(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly localX: number; readonly localY: number; readonly zoom: number; readonly mapPx: number;
}): void {
  const center = opts.mapPx * 0.5;
  opts.ctx.save();
  opts.ctx.font = "bold 10px Georgia, serif";
  opts.ctx.strokeStyle = "rgba(12, 10, 8, 0.9)";
  opts.ctx.lineWidth = 3;
  opts.ctx.fillStyle = "rgba(254, 240, 138, 0.95)";
  opts.ctx.textAlign = "center";
  for (const d of CITY_DISTRICTS) {
    const px = center + (d.pinX - opts.localX) * opts.zoom;
    const py = center + (d.pinY - opts.localY) * opts.zoom;
    if (!inBounds(px, py, opts.mapPx)) continue;
    opts.ctx.strokeText(d.name, px, py);
    opts.ctx.fillText(d.name, px, py);
  }
  opts.ctx.restore();
}

function drawHavenholdOverlays(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly cache: WorldChunkCache;
  readonly localX: number; readonly localY: number; readonly zoom: number; readonly mapPx: number;
}): void {
  if ((opts.cache.zoneId ?? "overworld") !== "overworld" || opts.cache.getFloorNumber() !== 1) return;
  const center = opts.mapPx * 0.5;
  for (const gate of CITY_GATES) {
    const px = center + (gate.x - opts.localX) * opts.zoom;
    const py = center + (gate.y - opts.localY) * opts.zoom;
    if (inBounds(px, py, opts.mapPx)) drawPinGlyph(opts.ctx, { px, py, color: "#fbbf24", shape: "diamond" });
  }
  for (const shop of getActiveEnterableDoors()) {
    const px = center + (shop.x - opts.localX) * opts.zoom;
    const py = center + (shop.y - opts.localY) * opts.zoom;
    if (inBounds(px, py, opts.mapPx)) drawPinGlyph(opts.ctx, { px, py, color: "#4ade80", shape: "dot" });
  }
  drawDistrictPins(opts);
}

export function drawMapPins(opts: {
  readonly ctx: CanvasRenderingContext2D; readonly cache: WorldChunkCache;
  readonly localX: number; readonly localY: number; readonly zoom: number; readonly mapPx: number;
  readonly discovery?: DiscoveryStateSnapshot | undefined; readonly nowMs: number;
}): void {
  drawHavenholdOverlays(opts);
  const discovered = new Set(opts.discovery?.discoveredPoiIds ?? []);
  drawWindowPoiPins({ ...opts, discovered });
  drawRevealedBeacons({ ...opts, beacons: opts.discovery?.revealedBeacons ?? [] });
}

function formatCompassBiomeHint(opts: {
  readonly worldSeed: number;
  readonly floorNumber: number;
  readonly x: number;
  readonly y: number;
}): string {
  if (opts.floorNumber === 1 && isInHavenholdCity(opts.x, opts.y)) return `Newbury · ${Math.round(Math.hypot(opts.x, opts.y))}m`;
  const biome = sampleMacroBiome(opts.worldSeed, opts.x, opts.y);
  const entry = getBiomeEntry(biome);
  const tier = computeDangerTier(biome, opts.x, opts.y);
  const dist = Math.round(Math.hypot(opts.x, opts.y));
  return `${entry.displayName} · T${ROMAN[tier] ?? tier} · ${dist}m`;
}

function interiorBaseZoneId(zoneId: string): InteriorId | null {
  const parts = zoneId.split(":");
  if (parts.length < 2 || parts[0] !== "interior") return null;
  return `interior:${parts[1]}` as InteriorId;
}

export function formatLocationCompassHint(cache: WorldChunkCache, x: number, y: number): string {
  if (cache.zoneId?.startsWith("interior:")) {
    const id = interiorBaseZoneId(cache.zoneId);
    if (id) {
      const spec = getInteriorSpec(id);
      if (spec?.title) return spec.title;
    }
    return "Interior";
  }
  return formatCompassBiomeHint({ worldSeed: cache.worldSeed, floorNumber: cache.getFloorNumber(), x, y });
}

export function formatMapFooterSummary(opts: {
  readonly worldSeed: number;
  readonly floorNumber?: number | undefined;
  readonly x: number;
  readonly y: number;
  readonly discovery?: DiscoveryStateSnapshot | undefined;
}): string {
  const uniqueKinds = new Set<PoiKind>((opts.discovery?.discoveredPoiKinds ?? []) as PoiKind[]);
  const hint = formatCompassBiomeHint({ worldSeed: opts.worldSeed, floorNumber: opts.floorNumber ?? 1, x: opts.x, y: opts.y });
  return `${uniqueKinds.size}/${TOTAL_POI_TYPES} Landmarks · ${hint}`;
}
