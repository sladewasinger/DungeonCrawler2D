/** Pure PNG bitmap font renderer, header/palette/forest strip, and 1x+4x contact sheet compositor. */
import { TOWN_PALETTE_HEX } from "../cityDownsample.mjs";

const GLYPHS = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [28, 18, 17, 17, 17, 18, 28], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14], "1": [4, 12, 4, 4, 4, 4, 14], "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [30, 1, 1, 14, 1, 1, 30], "4": [2, 6, 10, 18, 31, 2, 2], "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [14, 16, 30, 17, 17, 17, 14], "7": [31, 1, 2, 4, 8, 8, 8], "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 1, 14], "-": [0, 0, 0, 14, 0, 0, 0], "_": [0, 0, 0, 0, 0, 0, 31],
  ".": [0, 0, 0, 0, 0, 12, 12], ":": [0, 12, 12, 0, 12, 12, 0], "/": [1, 1, 2, 4, 8, 16, 16],
  "(": [2, 4, 8, 8, 8, 4, 2], ")": [8, 4, 2, 2, 2, 4, 8], "+": [0, 4, 4, 31, 4, 4, 0],
  " ": [0, 0, 0, 0, 0, 0, 0],
};

export function createCanvasRgb(width, height, bgHex = "#1e222a") {
  const rgba = new Uint8Array(width * height * 4);
  const n = parseInt(bgHex.slice(1), 16);
  const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  for (let i = 0; i < width * height; i++) {
    const p = i * 4;
    rgba[p] = r; rgba[p + 1] = g; rgba[p + 2] = b; rgba[p + 3] = 255;
  }
  return { width, height, rgba };
}

function parseHexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function fillRect(dst, rect, hex) {
  const [r, g, b] = parseHexRgb(hex);
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(dst.width, Math.floor(rect.x + rect.w));
  const y1 = Math.min(dst.height, Math.floor(rect.y + rect.h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const p = (yy * dst.width + xx) * 4;
      dst.rgba[p] = r; dst.rgba[p + 1] = g; dst.rgba[p + 2] = b; dst.rgba[p + 3] = 255;
    }
  }
}

function writeSolidBlock(dst, block, rgb) {
  const bx = Math.floor(block.x);
  const by = Math.floor(block.y);
  for (let ry = 0; ry < block.size; ry++) {
    const ty = by + ry;
    if (ty < 0 || ty >= dst.height) continue;
    for (let rx = 0; rx < block.size; rx++) {
      const tx = bx + rx;
      if (tx < 0 || tx >= dst.width) continue;
      const dp = (ty * dst.width + tx) * 4;
      dst.rgba[dp] = rgb[0]; dst.rgba[dp + 1] = rgb[1]; dst.rgba[dp + 2] = rgb[2]; dst.rgba[dp + 3] = 255;
    }
  }
}

export function blitNearest(dst, src, pos) {
  const scale = pos.scale ?? 1;
  for (let sy = 0; sy < src.height; sy++) {
    for (let sx = 0; sx < src.width; sx++) {
      const sp = (sy * src.width + sx) * 4;
      if (src.rgba[sp + 3] < 16) continue;
      const rgb = [src.rgba[sp], src.rgba[sp + 1], src.rgba[sp + 2]];
      writeSolidBlock(dst, { x: pos.x + sx * scale, y: pos.y + sy * scale, size: scale }, rgb);
    }
  }
}

function drawGlyph(dst, ch, opts) {
  const rows = GLYPHS[ch] ?? GLYPHS[" "];
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 5; c++) {
      if ((rows[r] >> (4 - c)) & 1) {
        fillRect(dst, { x: opts.x + c * opts.scale, y: opts.y + r * opts.scale, w: opts.scale, h: opts.scale }, opts.hex);
      }
    }
  }
}

export function drawText(dst, text, opts) {
  const scale = opts.scale ?? 2;
  const hex = opts.hex ?? "#f5f0e6";
  const up = text.toUpperCase();
  let cx = opts.x;
  for (const ch of up) {
    drawGlyph(dst, ch, { x: cx, y: opts.y, scale, hex });
    cx += 6 * scale;
  }
}

Object.assign(GLYPHS, {
  "+": ["000", "010", "111", "010", "000"],
  ",": ["000", "000", "000", "010", "100"],
  "&": ["010", "101", "010", "101", "011"],
  "'": ["010", "010", "000", "000", "000"],
  "!": ["010", "010", "010", "000", "010"],
  "<": ["001", "010", "100", "010", "001"],
  "=": ["000", "111", "000", "111", "000"],
  ">": ["100", "010", "001", "010", "100"],
});

function findAlphaBounds(img) {
  let minX = img.width;
  let minY = img.height;
  let maxX = -1;
  let maxY = -1;
  const total = img.width * img.height;
  for (let i = 0; i < total; i++) {
    if (img.rgba[i * 4 + 3] <= 8) continue;
    const x = i % img.width;
    const y = (i - x) / img.width;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

export function trimSpriteAlpha(img) {
  const { minX, minY, maxX, maxY } = findAlphaBounds(img);
  if (maxX < minX || maxY < minY) return img;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcOff = ((minY + y) * img.width + minX) * 4;
    out.set(img.rgba.subarray(srcOff, srcOff + w * 4), y * w * 4);
  }
  return { width: w, height: h, rgba: out };
}

function blendPixel(canvas, src, pair) {
  const sa = src.rgba[pair.src + 3] / 255;
  if (sa <= 0) return;
  const inv = 1 - sa;
  const di = pair.dst;
  const si = pair.src;
  canvas.rgba[di] = Math.round(src.rgba[si] * sa + canvas.rgba[di] * inv);
  canvas.rgba[di + 1] = Math.round(src.rgba[si + 1] * sa + canvas.rgba[di + 1] * inv);
  canvas.rgba[di + 2] = Math.round(src.rgba[si + 2] * sa + canvas.rgba[di + 2] * inv);
  canvas.rgba[di + 3] = 255;
}

export function blitScaledNearest(canvas, sprite, opts) {
  const dstW = Math.max(1, Math.round(sprite.width * opts.scale));
  const dstH = Math.max(1, Math.round(sprite.height * opts.scale));
  for (let py = 0; py < dstH; py++) {
    const ty = opts.y + py;
    if (ty < 0 || ty >= canvas.height) continue;
    const sy = Math.min(sprite.height - 1, Math.floor(py / opts.scale));
    for (let px = 0; px < dstW; px++) {
      const tx = opts.x + px;
      if (tx < 0 || tx >= canvas.width) continue;
      const sx = Math.min(sprite.width - 1, Math.floor(px / opts.scale));
      blendPixel(canvas, sprite, { dst: (ty * canvas.width + tx) * 4, src: (sy * sprite.width + sx) * 4 });
    }
  }
  return { width: dstW, height: dstH };
}

export function drawSheetHeader({ canvas, title, subtitle, forestImg, playerSprite }) {
  fillRect(canvas, { x: 0, y: 0, w: canvas.width, h: 196 }, "#151922");
  fillRect(canvas, { x: 0, y: 194, w: canvas.width, h: 2 }, "#c88a22");
  const titleMaxChars = Math.max(24, Math.floor((canvas.width - 520) / 12));
  const subMaxChars = Math.max(36, Math.floor((canvas.width - 520) / 8));
  drawText(canvas, title.slice(0, titleMaxChars), { x: 20, y: 16, scale: 3, hex: "#f5c44e" });
  drawText(canvas, subtitle.slice(0, subMaxChars), { x: 20, y: 48, scale: 2, hex: "#cfd6e0" });
  drawText(canvas, "TOWN PALETTE:", { x: 20, y: 76, scale: 1, hex: "#9aa5b5" });
  const maxSw = Math.min(TOWN_PALETTE_HEX.length, Math.floor((canvas.width - 520) / 14));
  for (let i = 0; i < maxSw; i++) {
    fillRect(canvas, { x: 20 + i * 14, y: 90, w: 12, h: 20 }, TOWN_PALETTE_HEX[i]);
  }
  const rx = canvas.width - 470;
  fillRect(canvas, { x: rx - 4, y: 12, w: 456, h: 172 }, "#242b38");
  drawText(canvas, "FOREST REF (48PX/TILE SCALE)", { x: rx + 4, y: 16, scale: 1, hex: "#8ce2fa" });
  if (forestImg) blitNearest(canvas, forestImg, { x: rx + 4, y: 30, scale: 1 });
  if (playerSprite) {
    drawText(canvas, `HERO ${playerSprite.width}X${playerSprite.height}`, { x: rx + 300, y: 16, scale: 1, hex: "#f5c44e" });
    const heroGround = 176;
    blitNearest(canvas, playerSprite, { x: rx + 306, y: heroGround - playerSprite.height, scale: 1 });
    const hz = playerSprite.height * 2 <= 140 ? 2 : 1;
    blitNearest(canvas, playerSprite, { x: rx + 362, y: heroGround - playerSprite.height * hz, scale: hz });
  }
}
