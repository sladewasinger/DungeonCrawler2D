/** Luminance-preserving 3D armor layer primary/trim recoloring with batched atlas pass and bounded LRU cache. */
import { createPixelCanvas } from "../../textures/pixelCanvas.js";
import { parseHexRgb, type RgbTriad } from "../playerRecolor.js";
import type { AtlasFrameSlot } from "./playerAtlasPacker.js";

export interface StyledLayerEntry {
  readonly id: string;
  readonly recolorPrimary?: string | undefined;
  readonly recolorTrim?: string | undefined;
}

const MAX_RECOLORED_LAYER_CACHE = 24;
const recoloredLayerCache = new Map<string, { readonly minX: number; readonly minY: number; readonly canvas: HTMLCanvasElement }>();

const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));

function isTrimPixel(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const sat = max - Math.min(r, g, b);
  return (sat < 22 && max >= 95) || (r > 180 && g > 140 && b < 110);
}

function recolorPixel(opts: { readonly data: Uint8ClampedArray; readonly p: number; readonly pri: RgbTriad; readonly trim: RgbTriad | null }): void {
  const { data, p, pri, trim } = opts;
  const r = data[p]!; const g = data[p + 1]!; const b = data[p + 2]!;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const useTrim = trim !== null && isTrimPixel(r, g, b);
  const palette = useTrim ? trim : pri;
  const scale = Math.max(0.45, Math.min(1.42, lum / (useTrim ? 155 : 112)));
  data[p] = clamp255(palette[0] * scale);
  data[p + 1] = clamp255(palette[1] * scale);
  data[p + 2] = clamp255(palette[2] * scale);
}

function recolorArmorImageData(data: Uint8ClampedArray, primaryHex: string, trimHex?: string): void {
  const pri = parseHexRgb(primaryHex);
  const trim = trimHex ? parseHexRgb(trimHex) : null;
  const u32 = (data.byteOffset & 3) === 0 ? new Uint32Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 4)) : null;
  const count = Math.floor(data.byteLength / 4);
  for (let i = 0; i < count; i++) {
    if (u32 && u32[i] === 0) continue;
    const p = i * 4;
    if (data[p + 3]! !== 0) recolorPixel({ data, p, pri, trim });
  }
}

function slotBoundingBox(slots: readonly AtlasFrameSlot[]): { readonly minX: number; readonly minY: number; readonly w: number; readonly h: number } {
  let minX = Infinity; let minY = Infinity; let maxX = 1; let maxY = 1;
  for (const s of slots) {
    minX = Math.min(minX, s.dstX); minY = Math.min(minY, s.dstY);
    maxX = Math.max(maxX, s.dstX + s.w); maxY = Math.max(maxY, s.dstY + s.h);
  }
  const safeMinX = Number.isFinite(minX) ? minX : 0;
  const safeMinY = Number.isFinite(minY) ? minY : 0;
  return { minX: safeMinX, minY: safeMinY, w: Math.max(1, maxX - safeMinX), h: Math.max(1, maxY - safeMinY) };
}

function storeRecoloredLru(key: string, entry: { readonly minX: number; readonly minY: number; readonly canvas: HTMLCanvasElement }): void {
  recoloredLayerCache.delete(key);
  recoloredLayerCache.set(key, entry);
  while (recoloredLayerCache.size > MAX_RECOLORED_LAYER_CACHE) {
    const oldest = recoloredLayerCache.keys().next().value;
    if (oldest !== undefined) recoloredLayerCache.delete(oldest);
  }
}

function bakeRecoloredScratchCanvas(opts: {
  readonly source: CanvasImageSource; readonly slots: readonly AtlasFrameSlot[];
  readonly box: { readonly minX: number; readonly minY: number; readonly w: number; readonly h: number };
  readonly recolorPrimary: string; readonly recolorTrim?: string | undefined;
}): HTMLCanvasElement {
  const { box } = opts;
  const scratch = createPixelCanvas(box.w, box.h);
  for (const s of opts.slots) scratch.ctx.drawImage(opts.source, s.srcX, s.srcY, s.w, s.h, s.dstX - box.minX, s.dstY - box.minY, s.w, s.h);
  const img = scratch.ctx.getImageData(0, 0, box.w, box.h);
  recolorArmorImageData(img.data, opts.recolorPrimary, opts.recolorTrim);
  scratch.ctx.putImageData(img, 0, 0);
  return scratch.canvas;
}

function buildRecolorCacheKey(opts: {
  readonly layerId?: string | undefined; readonly primary: string; readonly trim?: string | undefined;
  readonly box: { readonly minX: number; readonly minY: number; readonly w: number; readonly h: number }; readonly count: number;
}): string | null {
  if (!opts.layerId) return null;
  return `${opts.layerId}|${opts.primary}|${opts.trim ?? ""}|${opts.box.minX},${opts.box.minY},${opts.box.w}x${opts.box.h}|${opts.count}`;
}

export function drawRecoloredSlots(opts: {
  readonly ctx: CanvasRenderingContext2D;
  readonly source: CanvasImageSource;
  readonly slots: readonly AtlasFrameSlot[];
  readonly layerId?: string | undefined;
  readonly recolorPrimary?: string | undefined;
  readonly recolorTrim?: string | undefined;
}): void {
  if (!opts.recolorPrimary) {
    for (const s of opts.slots) opts.ctx.drawImage(opts.source, s.srcX, s.srcY, s.w, s.h, s.dstX, s.dstY, s.w, s.h);
    return;
  }
  if (opts.slots.length === 0) return;
  const box = slotBoundingBox(opts.slots);
  const cacheKey = buildRecolorCacheKey({ layerId: opts.layerId, primary: opts.recolorPrimary, trim: opts.recolorTrim, box, count: opts.slots.length });
  const cached = cacheKey ? recoloredLayerCache.get(cacheKey) : undefined;
  if (cached) { storeRecoloredLru(cacheKey!, cached); opts.ctx.drawImage(cached.canvas, cached.minX, cached.minY); return; }
  const canvas = bakeRecoloredScratchCanvas({ source: opts.source, slots: opts.slots, box, recolorPrimary: opts.recolorPrimary, recolorTrim: opts.recolorTrim });
  if (cacheKey) storeRecoloredLru(cacheKey, { minX: box.minX, minY: box.minY, canvas });
  opts.ctx.drawImage(canvas, box.minX, box.minY);
}

export function drawRecoloredCell(opts: {
  readonly ctx: CanvasRenderingContext2D;
  readonly source: CanvasImageSource;
  readonly sx: number; readonly sy: number;
  readonly w: number; readonly h: number;
  readonly recolorPrimary?: string | undefined;
  readonly recolorTrim?: string | undefined;
}): void {
  if (!opts.recolorPrimary) {
    opts.ctx.drawImage(opts.source, opts.sx, opts.sy, opts.w, opts.h, 0, 0, opts.w, opts.h);
    return;
  }
  const scratch = createPixelCanvas(opts.w, opts.h);
  scratch.ctx.drawImage(opts.source, opts.sx, opts.sy, opts.w, opts.h, 0, 0, opts.w, opts.h);
  const img = scratch.ctx.getImageData(0, 0, opts.w, opts.h);
  recolorArmorImageData(img.data, opts.recolorPrimary, opts.recolorTrim);
  scratch.ctx.putImageData(img, 0, 0);
  opts.ctx.drawImage(scratch.canvas, 0, 0);
}