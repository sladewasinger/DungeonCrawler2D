/** 4x -> 48px/tile downsample, locked palette quantizer, and PNG sheet blitting helpers. */
import { applyInternalDepthCreases, applyOuterSelOut, binarizeAndClean, measureSpriteBounds } from "./pixelPost.mjs";

export const TOWN_PALETTE_HEX = [
  "#244d21", "#3e7832", "#65a846", "#2d5c2a", "#4a8c3c", "#74bd54", "#1c3f28", "#2d643e", "#468956",
  "#9e3156", "#e45e8e", "#fba7c8", "#4d2e75", "#7c4eb5", "#b282e6", "#3c4e29", "#607a42", "#8ba665",
  "#2a4a24", "#447335", "#6aa14d", "#b8aa92", "#e8ddc6", "#fbf5e8", "#8c8475", "#c8beaa", "#ebe2cf",
  "#5c5954", "#8e887e", "#bab2a5", "#383b44", "#565b66", "#7e8492", "#6e2c20", "#a64532", "#cf664b",
  "#2b2726", "#443d3b", "#645a56", "#3a2212", "#59351c", "#7c4c2a", "#59361c", "#87532c", "#ae7242",
  "#7a4c28", "#ad713f", "#cfa068", "#2c2620", "#463d34", "#66594c", "#752c1d", "#b54931", "#da6b49",
  "#2c384a", "#475870", "#6c829e", "#1d4f44", "#2f7c6b", "#52ad96", "#472f1e", "#6d482f", "#946545",
  "#3b4244", "#586264", "#7b8789", "#784c12", "#c88a22", "#f5c44e", "#733920", "#b25932", "#de8152",
  "#202630", "#3a4454", "#66748a", "#6b1b24", "#a82b38", "#dc4c59", "#1a4d34", "#2b7a52", "#47a872",
  "#1e3666", "#3158a6", "#5983d4", "#8a5d14", "#cc8f24", "#f5be4c", "#9c8f78", "#dfd3b8", "#f7efe0",
  "#4a1f4d", "#75337a", "#a352a8", "#246082", "#3fa4cc", "#8ce2fa", "#2d1d12", "#473020", "#694932",
  "#7a5e22", "#ba943c", "#e6c35c", "#1d2c38", "#2d4558", "#4f7490", "#ffcf66", "#ff6b1a", "#2ee6b8",
  "#ffe066", "#4de0d0", "#12161c", "#f5f0e6",
];

function parseHexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const PALETTE_RGB = TOWN_PALETTE_HEX.map(parseHexRgb);
const NEAREST_CACHE = new Map();
const BASE_TO_HIGHLIGHT = new Map();
for (let i = 0; i + 2 < 105; i += 3) {
  const ba = PALETTE_RGB[i + 1];
  const hi = PALETTE_RGB[i + 2];
  BASE_TO_HIGHLIGHT.set((ba[0] << 16) | (ba[1] << 8) | ba[2], hi);
}

function isOpaqueAt(img, x, y) {
  if (x < 0 || x >= img.width || y < 0 || y >= img.height) return false;
  return img.rgba[(y * img.width + x) * 4 + 3] > 0;
}

function hasOpenAbove(img, x, y) {
  for (let d = 1; d <= 2; d++) {
    if (!isOpaqueAt(img, x, y - d)) return true;
  }
  return false;
}

function hasOpenUpperLeft(img, x, y) {
  for (let d = 1; d <= 2; d++) {
    if (!isOpaqueAt(img, x - d, y) && !isOpaqueAt(img, x - d, y - d)) return true;
  }
  return false;
}

function isTopLeftEdgePixel(img, x, y) {
  if (isOpaqueAt(img, x, y + 1) && hasOpenAbove(img, x, y)) return true;
  return isOpaqueAt(img, x + 1, y) && hasOpenUpperLeft(img, x, y);
}

/** Applies a 4px inner border highlight along top/upper-left normal-tone edges. */
export function applyTopLeftEdgeHighlight(img) {
  const out = new Uint8Array(img.rgba);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const p = (y * img.width + x) * 4;
      if (img.rgba[p + 3] === 0) continue;
      const hi = BASE_TO_HIGHLIGHT.get((img.rgba[p] << 16) | (img.rgba[p + 1] << 8) | img.rgba[p + 2]);
      if (!hi || !isTopLeftEdgePixel(img, x, y)) continue;
      out[p] = hi[0];
      out[p + 1] = hi[1];
      out[p + 2] = hi[2];
    }
  }
  return { width: img.width, height: img.height, rgba: out };
}

export function quantizeRgb(r, g, b) {
  const key = (r << 16) | (g << 8) | b;
  const hit = NEAREST_CACHE.get(key);
  if (hit) return hit;
  let best = PALETTE_RGB[0];
  let bestD = Infinity;
  for (const c of PALETTE_RGB) {
    const dr = r - c[0]; const dg = g - c[1]; const db = b - c[2];
    const d = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (d < bestD) { bestD = d; best = c; }
  }
  NEAREST_CACHE.set(key, best);
  return best;
}

function sampleBlock4x({ colorImg, depthImg, x, y }) {
  let r = 0;
  let g = 0;
  let b = 0;
  let d = 0;
  let count = 0;
  for (let sy = 0; sy < 4; sy++) {
    const rowOff = (y * 4 + sy) * colorImg.width + x * 4;
    for (let sx = 0; sx < 4; sx++) {
      const sp = (rowOff + sx) * 4;
      if (colorImg.rgba[sp + 3] < 128) continue;
      r += colorImg.rgba[sp];
      g += colorImg.rgba[sp + 1];
      b += colorImg.rgba[sp + 2];
      d += depthImg ? depthImg.rgba[sp] : 0;
      count++;
    }
  }
  return { r, g, b, d, count };
}

/** Downsamples 4x (192px/tile) RGBA + depth to 1x (48px/tile) using crisp alpha-majority sampling + palette lock. */
export function downsampleAndPost4xWithBounds(colorImg, depthImg) {
  const w = Math.floor(colorImg.width / 4);
  const h = Math.floor(colorImg.height / 4);
  const rgba = new Uint8Array(w * h * 4);
  const depthOut = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = sampleBlock4x({ colorImg, depthImg, x, y });
      if (s.count < 6) continue;
      const dp = (y * w + x) * 4;
      const [qr, qg, qb] = quantizeRgb(Math.round(s.r / s.count), Math.round(s.g / s.count), Math.round(s.b / s.count));
      rgba[dp] = qr; rgba[dp + 1] = qg; rgba[dp + 2] = qb; rgba[dp + 3] = 255;
      const dv = Math.round(s.d / s.count);
      depthOut[dp] = dv; depthOut[dp + 1] = dv; depthOut[dp + 2] = dv; depthOut[dp + 3] = 255;
    }
  }
  const clean = binarizeAndClean({ width: w, height: h, rgba }, 2);
  const creased = depthImg ? applyInternalDepthCreases(clean, { width: w, height: h, rgba: depthOut }, 12) : clean;
  const rimmed = applyTopLeftEdgeHighlight(creased);
  const outlined = applyOuterSelOut(rimmed, 1.5);
  const b = measureSpriteBounds(outlined);
  return { img: cropTight(outlined, 2), crop: { ...b, pad: 2 } };
}

export function downsampleAndPost4x(colorImg, depthImg) {
  return downsampleAndPost4xWithBounds(colorImg, depthImg).img;
}

function writeEmissivePixel({ out, emImg, src, dst }) {
  const s = sampleBlock4x({ colorImg: emImg, depthImg: null, x: src.x, y: src.y });
  if (s.count < 3) return;
  out[dst] = Math.min(255, Math.round(s.r / s.count));
  out[dst + 1] = Math.min(255, Math.round(s.g / s.count));
  out[dst + 2] = Math.min(255, Math.round(s.b / s.count));
  out[dst + 3] = 255;
}

export function downsampleEmissive4x(emissiveImg, bounds, pad = 2) {
  const fullW = Math.floor(emissiveImg.width / 4);
  const fullH = Math.floor(emissiveImg.height / 4);
  const cw = Math.max(4, bounds.contentWidth + pad * 2);
  const ch = Math.max(4, bounds.contentHeight + pad * 2);
  const out = new Uint8Array(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    const syBase = y + bounds.minY - pad;
    if (syBase < 0 || syBase >= fullH) continue;
    for (let x = 0; x < cw; x++) {
      const sxBase = x + bounds.minX - pad;
      if (sxBase >= 0 && sxBase < fullW) writeEmissivePixel({ out, emImg: emissiveImg, src: { x: sxBase, y: syBase }, dst: (y * cw + x) * 4 });
    }
  }
  return { width: cw, height: ch, rgba: out, contentWidth: bounds.contentWidth, contentHeight: bounds.contentHeight };
}

export function cropTight(img, pad = 2) {
  const b = measureSpriteBounds(img);
  if (b.contentWidth === 0 || b.contentHeight === 0) return img;
  const w = Math.max(4, b.contentWidth + pad * 2);
  const h = Math.max(4, b.contentHeight + pad * 2);
  const out = new Uint8Array(w * h * 4);
  for (let y = b.minY; y <= b.maxY; y++) {
    for (let x = b.minX; x <= b.maxX; x++) {
      const sp = (y * img.width + x) * 4;
      const dp = ((y - b.minY + pad) * w + (x - b.minX + pad)) * 4;
      out[dp] = img.rgba[sp]; out[dp + 1] = img.rgba[sp + 1]; out[dp + 2] = img.rgba[sp + 2]; out[dp + 3] = img.rgba[sp + 3];
    }
  }
  return { width: w, height: h, rgba: out, contentWidth: b.contentWidth, contentHeight: b.contentHeight };
}
