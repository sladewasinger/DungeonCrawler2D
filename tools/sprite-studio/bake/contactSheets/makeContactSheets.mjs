/** Composes all Gate G2 Kit Contact Sheets with 1x + zoom, labels, forest ref, and palette strip [REQ-P14-09]. */
import fs from "node:fs";
import path from "node:path";
import { bakeKitsAndBuildings } from "../bakeCityAssets.mjs";
import { decodePng, encodePng } from "../pngCodec.mjs";
import {
  blitNearest, blitScaledNearest, createCanvasRgb, drawSheetHeader, drawText, fillRect, trimSpriteAlpha,
} from "./sheetCompositor.mjs";
import { G2_GRID_SHEETS, loadForestRef, loadPlayerRef } from "./sheetRefs.mjs";

const STUDIO_DIR = path.resolve(import.meta.dirname, "../..");
const ROOT_DIR = path.resolve(STUDIO_DIR, "../..");
const KIT_CACHE = path.join(STUDIO_DIR, ".city-cache");
const G2_OUT = path.join(ROOT_DIR, "artifacts/town-gates/G2");
const EMPTY_SPRITE = { width: 1, height: 1, rgba: new Uint8ClampedArray(4) };

function loadCachedSprite(sub, id) {
  const p = path.join(KIT_CACHE, sub, `${id}.png`);
  return fs.existsSync(p) ? decodePng(fs.readFileSync(p)) : null;
}

function drawZoomedPreview({ canvas, sp, cx, cy, cellW, cellH, lW, zoom }) {
  const zxStart = cx + 20 + Math.min(130, lW) + 10;
  const maxW = Math.max(48, cx + cellW - 20 - zxStart);
  const maxH = cellH - 68;
  let z = zoom;
  while (z > 1 && (sp.width * z > maxW || sp.height * z > maxH)) z--;
  const dScale = sp.width > maxW || sp.height > maxH ? Math.min(maxW / sp.width, maxH / sp.height) : z;
  const zx = zxStart + Math.floor((maxW - Math.round(sp.width * dScale)) * 0.5);
  const zy = cy + 22 + Math.floor((maxH - Math.round(sp.height * dScale)) * 0.5);
  blitScaledNearest(canvas, sp, { x: zx, y: zy, scale: dScale });
  const tag = dScale < 1 ? `${dScale.toFixed(2)}X` : `${Math.round(dScale)}X`;
  drawText(canvas, `${tag} (${sp.width}X${sp.height})`, { x: zxStart, y: cy + 10, scale: 1, hex: "#cfd6e0" });
}

function drawGridCell({ canvas, item, col, row, zoom }) {
  const cellW = 330;
  const cellH = zoom >= 3 ? 260 : 225;
  const cx = 20 + col * cellW;
  const cy = 212 + row * cellH;
  fillRect(canvas, { x: cx, y: cy, w: cellW - 12, h: cellH - 12 }, "#252b36");
  fillRect(canvas, { x: cx + 6, y: cy + cellH - 36, w: cellW - 24, h: 18 }, "#141820");
  drawText(canvas, item.id.slice(0, 26), { x: cx + 10, y: cy + cellH - 32, scale: 1, hex: "#e8ddc6" });
  const sp = loadCachedSprite(item.sub, item.id);
  if (!sp) return drawText(canvas, "MISSING", { x: cx + 20, y: cy + 80, scale: 2, hex: "#dc4c59" });

  const lScale = sp.width > 125 ? 0.5 : 1;
  const lW = Math.round(sp.width * lScale);
  const f1y = cy + Math.max(24, Math.floor((cellH - 64 - Math.round(sp.height * lScale)) * 0.5) + 12);
  fillRect(canvas, { x: cx + 12, y: cy + 20, w: Math.min(lW + 4, 130), h: 3 }, "#3a4454");
  blitScaledNearest(canvas, sp, { x: cx + 12, y: f1y, scale: lScale });
  drawText(canvas, lScale < 1 ? "0.5X" : "1X", { x: cx + 12, y: cy + 10, scale: 1, hex: "#8ce2fa" });
  drawZoomedPreview({ canvas, sp, cx, cy, cellW, cellH, lW, zoom });
}

function composeGridSheet({ outName, title, subtitle, items, cols = 6, zoom = 3, forestImg, playerSprite }) {
  const cellW = 330;
  const cellH = zoom >= 3 ? 260 : 225;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const canvas = createCanvasRgb(Math.max(1400, cols * cellW + 40), 196 + rows * cellH + 30, "#1e222a");
  drawSheetHeader({ canvas, title, subtitle, forestImg, playerSprite });
  for (let i = 0; i < items.length; i++) {
    drawGridCell({ canvas, item: items[i], col: i % cols, row: Math.floor(i / cols), zoom });
  }
  const outPath = path.join(G2_OUT, outName);
  fs.writeFileSync(outPath, encodePng(canvas.width, canvas.height, canvas.rgba));
  console.log(`[city:sheets] wrote ${outPath} (${canvas.width}x${canvas.height}, ${items.length} items)`);
}

function drawBuildingCell({ canvas, item, col, row }) {
  const cellW = 420;
  const cellH = 310;
  const cx = 20 + col * cellW;
  const cy = 212 + row * cellH;
  fillRect(canvas, { x: cx, y: cy, w: cellW - 14, h: cellH - 14 }, "#252b36");
  fillRect(canvas, { x: cx + 6, y: cy + cellH - 40, w: cellW - 26, h: 20 }, "#141820");
  drawText(canvas, item.id.slice(0, 44), { x: cx + 12, y: cy + cellH - 35, scale: 1, hex: "#f5c44e" });
  const raw = loadCachedSprite(item.sub, item.id);
  if (!raw) return drawText(canvas, "MISSING", { x: cx + 24, y: cy + 110, scale: 2, hex: "#dc4c59" });

  const sp = trimSpriteAlpha(raw);
  const maxW = cellW - 36;
  const maxH = cellH - 72;
  const fit = Math.min(1, maxW / sp.width, maxH / sp.height);
  const dx = cx + 11 + Math.floor((maxW - Math.round(sp.width * fit)) * 0.5);
  const dy = cy + 24 + Math.floor((maxH - Math.round(sp.height * fit)) * 0.5);
  drawText(canvas, `SCALE ${fit.toFixed(2)}X (${raw.width}X${raw.height})`, { x: cx + 12, y: cy + 10, scale: 1, hex: "#8ce2fa" });
  blitScaledNearest(canvas, sp, { x: dx, y: dy, scale: fit });
}

function composeBuildingsSheet({ outName, title, subtitle, items, cols = 5, forestImg, playerSprite }) {
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const canvas = createCanvasRgb(cols * 420 + 40, 196 + rows * 310 + 30, "#1e222a");
  drawSheetHeader({ canvas, title, subtitle, forestImg, playerSprite });
  for (let i = 0; i < items.length; i++) {
    drawBuildingCell({ canvas, item: items[i], col: i % cols, row: Math.floor(i / cols) });
  }
  const outPath = path.join(G2_OUT, outName);
  fs.writeFileSync(outPath, encodePng(canvas.width, canvas.height, canvas.rgba));
  console.log(`[city:sheets] wrote ${outPath} (${canvas.width}x${canvas.height}, ${items.length} buildings)`);
}

function drawBaselineRow({ canvas, items, baseY, scale, hex }) {
  fillRect(canvas, { x: 28, y: baseY, w: 1440, h: 2 }, hex);
  let xCursor = 40;
  for (const item of items) {
    if (!item.sp || item.sp.height <= 1) continue;
    blitNearest(canvas, item.sp, { x: xCursor, y: baseY - item.sp.height * scale, scale });
    drawText(canvas, item.label, { x: xCursor, y: baseY + 10, scale: 1, hex: "#e8ddc6" });
    drawText(canvas, `${item.sp.width}X${item.sp.height} PX`, { x: xCursor, y: baseY + 24, scale: 1, hex: "#f5c44e" });
    xCursor += Math.round(Math.max(150 * scale * 0.65, item.sp.width * scale + 56));
  }
}

function composeTurnaroundSheet(forestImg, playerSprite) {
  const canvas = createCanvasRgb(1520, 960, "#1e222a");
  drawSheetHeader({
    canvas,
    title: "SCALE TURNAROUND: HERO VS DOORS & WALLS",
    subtitle: "48 PX/TILE FOREST SCALE / SHARED FOOT BASELINE CHECK",
    forestImg,
    playerSprite,
  });
  const trimKit = (id) => trimSpriteAlpha(loadCachedSprite("arch", id) ?? EMPTY_SPRITE);
  const sampleDefs = [
    { label: "HERO (IDLE-S)", sp: playerSprite },
    { label: "DOOR ARCHED", sp: trimKit("door-arched") },
    { label: "DOOR SHOP GLASS", sp: trimKit("door-shop-glass") },
    { label: "DOOR CIVIC DBL", sp: trimKit("door-double-civic") },
    { label: "WALL PLASTER", sp: trimKit("wall-plaster-timber-straight") },
    { label: "WIN ARCHED", sp: trimKit("window-arched-timber") },
  ];
  drawText(canvas, "1X ACTUAL GAME SCALE (48PX/TILE BASELINE):", { x: 30, y: 214, scale: 2, hex: "#8ce2fa" });
  drawBaselineRow({ canvas, items: sampleDefs, baseY: 345, scale: 1, hex: "#8ce2fa" });
  drawText(canvas, "3X NEAREST-NEIGHBOR BASELINE COMPARISON:", { x: 30, y: 410, scale: 2, hex: "#f5c44e" });
  drawBaselineRow({ canvas, items: sampleDefs.slice(0, 4), baseY: 740, scale: 3, hex: "#f5c44e" });

  const spBlend = loadCachedSprite("arch", "scale-turnaround");
  if (spBlend) {
    drawText(canvas, "BLENDER STUDIO LINEUP (38 DEG ORTHO):", { x: 1060, y: 410, scale: 1, hex: "#8ce2fa" });
    const fitB = Math.min(2, 420 / spBlend.width, 300 / spBlend.height);
    blitScaledNearest(canvas, spBlend, { x: 1060, y: 440, scale: fitB });
  }
  const outPath = path.join(G2_OUT, "scale-turnaround.png");
  fs.writeFileSync(outPath, encodePng(canvas.width, canvas.height, canvas.rgba));
  console.log(`[city:sheets] wrote ${outPath}`);
}

function run() {
  if (!fs.existsSync(path.join(KIT_CACHE, "kit_index.json"))) bakeKitsAndBuildings({});
  fs.mkdirSync(G2_OUT, { recursive: true });
  const idx = JSON.parse(fs.readFileSync(path.join(KIT_CACHE, "kit_index.json"), "utf8")).assets;
  const byFilter = (sub, pred) => Object.entries(idx)
    .filter(([, v]) => v.sub === sub && pred(v))
    .map(([id]) => ({ sub, id }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const forestImg = loadForestRef();
  const playerSprite = loadPlayerRef(ROOT_DIR);
  for (const s of G2_GRID_SHEETS) {
    composeGridSheet({ ...s, items: byFilter(s.sub, s.match), cols: 6, zoom: 3, forestImg, playerSprite });
  }
  const bIds = fs.readdirSync(path.join(KIT_CACHE, "buildings"))
    .filter((f) => f.endsWith(".png"))
    .map((f) => ({ sub: "buildings", id: f.replace(/\.png$/, "") }))
    .sort((a, b) => a.id.localeCompare(b.id));

  composeBuildingsSheet({
    outName: "buildings-recipes.png",
    title: "ASSEMBLED BUILDING RECIPES (ALL 105)",
    subtitle: "BLENDER KIT ASSEMBLY AT 48 PX/TILE (NO ADJACENT REPEATS <= 3 TILES)",
    items: bIds,
    cols: 5,
    forestImg,
    playerSprite,
  });
  composeTurnaroundSheet(forestImg, playerSprite);
}

run();
