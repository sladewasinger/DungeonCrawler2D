/** Hard anti-programmer-art quantitative audit for Havenhold building sprites, vines, emissive masks & viewpoints. */
import fs from "node:fs";
import path from "node:path";
import { decodePng } from "../../tools/sprite-studio/bake/pngCodec.mjs";

const ROOT = process.cwd();
const RECIPES_PATH = path.join(ROOT, "packages/content/src/city/buildings/havenholdRecipes.json");
const MANIFEST_PATH = path.join(ROOT, "packages/client/public/assets/sprite-manifest.json");
const WEBP_DIR = path.join(ROOT, "packages/client/public/assets/city/kit/buildings");
const CACHE_PNG_DIR = path.join(ROOT, "tools/sprite-studio/.city-cache/buildings");
const VP_DIR = path.join(ROOT, "artifacts/headed-qa/viewpoints");
const MOTION_REPORT = path.join(ROOT, "artifacts/headed-qa/motion-report.json");

const FOLIAGE_COLORS = new Set([
  0x244d21, 0x3e7832, 0x65a846, 0x2d5c2a, 0x4a8c3c, 0x74bd54, 0x1c3f28, 0x2d643e, 0x468956,
  0x9e3156, 0xe45e8e, 0xfba7c8, 0x4d2e75, 0x7c4eb5, 0xb282e6, 0x3c4e29, 0x607a42, 0x8ba665,
  0x2a4a24, 0x447335, 0x6aa14d,
]);

function advanceRun(state, sameColor) {
  if (sameColor) { state.runLen += 1; return; }
  if (state.runLen > 14) state.longRuns += state.runLen;
  state.runLen = 1;
}

function scanRowMetrics(img, y, state) {
  state.prevRgb = -1;
  state.runLen = 0;
  for (let x = 0; x < img.width; x++) {
    const p = (y * img.width + x) * 4;
    if (img.rgba[p + 3] < 128) {
      if (state.runLen > 14) state.longRuns += state.runLen;
      state.prevRgb = -1; state.runLen = 0; continue;
    }
    state.opaque += 1;
    const rgb = (img.rgba[p] << 16) | (img.rgba[p + 1] << 8) | img.rgba[p + 2];
    state.colors.add(rgb);
    if (FOLIAGE_COLORS.has(rgb)) state.foliagePx += 1;
    advanceRun(state, rgb === state.prevRgb);
    state.prevRgb = rgb;
  }
  if (state.runLen > 14) state.longRuns += state.runLen;
}

function inspectBuildingPng(pngPath) {
  const img = decodePng(fs.readFileSync(pngPath));
  const state = { colors: new Set(), opaque: 0, longRuns: 0, foliagePx: 0, prevRgb: -1, runLen: 0 };
  for (let y = 0; y < img.height; y++) scanRowMetrics(img, y, state);
  const flatPct = state.opaque > 0 ? (state.longRuns / state.opaque) * 100 : 100;
  return { opaque: state.opaque, colorCount: state.colors.size, flatPct, foliagePx: state.foliagePx };
}

function hasEmissiveMask(id, manifest) {
  return fs.existsSync(path.join(WEBP_DIR, `${id}_emissive.webp`)) && Boolean(manifest.assets[`kit/buildings/${id}_emissive`]);
}

function checkRecipeEntry(r, manifest, failures) {
  const id = r.id;
  const webp = path.join(WEBP_DIR, `${id}.webp`);
  const png = path.join(CACHE_PNG_DIR, `${id}.png`);
  if (!fs.existsSync(webp) || !fs.existsSync(png)) { failures.push(`${id}: missing baked sprite`); return false; }
  const stats = inspectBuildingPng(png);
  if (stats.colorCount < 20) failures.push(`${id}: low palette count (${stats.colorCount} < 20)`);
  if (stats.flatPct > 18) failures.push(`${id}: flat horizontal runs (${stats.flatPct.toFixed(1)}% > 18%)`);
  if (r.emissiveWindows?.length > 0 && !hasEmissiveMask(id, manifest)) failures.push(`${id}: missing emissive mask`);
  return stats.foliagePx >= 35;
}

function auditBuildings() {
  const recipes = JSON.parse(fs.readFileSync(RECIPES_PATH, "utf8"));
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const failures = [];
  let vineCount = 0;
  for (const r of recipes) {
    if (checkRecipeEntry(r, manifest, failures)) vineCount += 1;
  }
  const vinePct = (vineCount / Math.max(1, recipes.length)) * 100;
  if (vinePct < 60) failures.push(`Foliage gate: only ${vinePct.toFixed(1)}% (${vineCount}/${recipes.length}) buildings have >=35 vine/blossom px`);
  return { total: recipes.length, vineCount, vinePct, failures };
}

function lumaAt(img, x, y) {
  const p = (y * img.width + x) * 4;
  return img.rgba[p] * 0.299 + img.rgba[p + 1] * 0.587 + img.rgba[p + 2] * 0.114;
}

function checkTileSeams(noonImg, code, failures) {
  let longSeamLines = 0;
  for (let y = 128; y < noonImg.height - 128; y += 32) {
    let run = 0;
    for (let x = 128; x < noonImg.width - 128; x += 2) {
      const d = Math.abs(lumaAt(noonImg, x, y) - lumaAt(noonImg, x, y - 1));
      run = d > 26 ? run + 2 : (run >= 64 && (longSeamLines += 1), 0);
    }
    if (run >= 64) longSeamLines += 1;
  }
  if (longSeamLines > 14) failures.push(`${code}: detected ${longSeamLines} long horizontal axis-aligned tile seam bands`);
}

function meanInteriorLuma(img) {
  let sum = 0;
  let samples = 0;
  for (let y = 100; y < img.height - 100; y += 16) {
    for (let x = 100; x < img.width - 100; x += 16) { sum += lumaAt(img, x, y); samples += 1; }
  }
  return samples > 0 ? sum / samples : 0;
}

function checkViewpointPair(code, failures) {
  const noonP = path.join(VP_DIR, `${code}-noon.png`);
  const nightP = path.join(VP_DIR, `${code}-night.png`);
  if (!fs.existsSync(noonP) || !fs.existsSync(nightP)) { failures.push(`${code}: missing noon or night capture`); return; }
  const noon = decodePng(fs.readFileSync(noonP));
  const night = decodePng(fs.readFileSync(nightP));
  checkTileSeams(noon, code, failures);
  if (meanInteriorLuma(noon) <= meanInteriorLuma(night) + 8) failures.push(`${code}: night luminance not darker than noon`);
}

function checkNightAndMotion(failures) {
  if (!fs.existsSync(VP_DIR)) return;
  for (let i = 1; i <= 12; i++) checkViewpointPair(`V${String(i).padStart(2, "0")}`, failures);
  if (!fs.existsSync(MOTION_REPORT)) return;
  const rep = JSON.parse(fs.readFileSync(MOTION_REPORT, "utf8"));
  for (const m of rep.motionResults ?? []) {
    if (m.pct < 0.05) failures.push(`Motion gate: ${m.id} only changed ${m.pct}% over 450ms`);
  }
}

const bRes = auditBuildings();
checkNightAndMotion(bRes.failures);
console.log(`[qa:art-audit] buildings=${bRes.total} vines=${bRes.vineCount} (${bRes.vinePct.toFixed(1)}%) failures=${bRes.failures.length}`);
for (const f of bRes.failures.slice(0, 30)) console.error(`  FAIL: ${f}`);
if (bRes.failures.length > 0) process.exit(1);
