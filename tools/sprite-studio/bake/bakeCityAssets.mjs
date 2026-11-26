/** Headless Blender 3D Havenhold architecture & prop baker -> lossless WebP & sprite-manifest.json. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { applyInternalDepthCreases, applyOuterSelOut, binarizeAndClean, measureSpriteBounds } from "./pixelPost.mjs";
import { decodePng, encodeLosslessWebp } from "./pngCodec.mjs";

const BAKE_DIR = import.meta.dirname;
const STUDIO_DIR = path.resolve(BAKE_DIR, "..");
const REPO_ASSETS = path.resolve(STUDIO_DIR, "../../packages/client/public/assets");
const CITY_OUT = path.join(REPO_ASSETS, "city");
const MANIFEST_PATH = path.join(REPO_ASSETS, "sprite-manifest.json");
const DEFAULT_SCALE = 0.3333;

const CITY_ASSET_SPECS = [
  { id: "city-wall", scale: 0.35, anchorX: 0.5, anchorY: 0.90 },
  { id: "city-wall-tower", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "city-gate-tower", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "building-wall", scale: 0.3333, anchorX: 0.5, anchorY: 0.90 },
  { id: "cottage-roof", scale: 0.3333, anchorX: 0.5, anchorY: 0.88 },
  { id: "facade-saloon", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "facade-blacksmith", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "facade-merchant", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "facade-artisan", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "facade-guild", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "facade-cottage", scale: 0.3333, anchorX: 0.5, anchorY: 0.92 },
  { id: "bar-counter", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.88 },
  { id: "tavern-table", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.88 },
  { id: "ale-barrel", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "forge-hearth", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "weapon-rack", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.92 },
  { id: "market-stall", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "craft-rack", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "crate-stack", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "city-fountain", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.86 },
  { id: "city-lantern", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.94 },
  { id: "city-bench", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.88 },
  { id: "planter-box", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.88 },
  { id: "town-well", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "cottage-bookshelf", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.92 },
  { id: "cottage-rug", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.5 },
  { id: "trophy-rack", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "lore-pedestal", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.90 },
  { id: "archery-target", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.92 },
  { id: "interior-door", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.82 },
  { id: "cottage-for-sale", scale: DEFAULT_SCALE, anchorX: 0.5, anchorY: 0.92 },
];

function findBlenderInRoot(root) {
  const bf = path.join(root, "Blender Foundation");
  if (!fs.existsSync(bf)) return null;
  const versions = fs.readdirSync(bf).sort().reverse();
  const exe = versions.map((v) => path.join(bf, v, "blender.exe")).find((p) => fs.existsSync(p));
  return exe ?? null;
}

function locateBlenderExecutable() {
  if (process.env.BLENDER_BIN && fs.existsSync(process.env.BLENDER_BIN)) return process.env.BLENDER_BIN;
  const roots = [process.env.ProgramFiles, process.env["ProgramW6432"]].filter(Boolean);
  for (const root of roots) {
    const found = findBlenderInRoot(root);
    if (found) return found;
  }
  return "blender";
}

function copyCroppedPixel({ src, out, b, w, pad }) {
  for (let y = b.minY; y <= b.maxY; y++) {
    for (let x = b.minX; x <= b.maxX; x++) {
      const sp = (y * src.width + x) * 4;
      const dp = ((y - b.minY + pad) * w + (x - b.minX + pad)) * 4;
      out[dp] = src.rgba[sp];
      out[dp + 1] = src.rgba[sp + 1];
      out[dp + 2] = src.rgba[sp + 2];
      out[dp + 3] = src.rgba[sp + 3];
    }
  }
}

function cropTight(img, pad = 2) {
  const b = measureSpriteBounds(img);
  if (b.contentWidth === 0 || b.contentHeight === 0) throw new Error("Empty city asset render");
  const w = Math.max(4, b.contentWidth + pad * 2);
  const h = Math.max(4, b.contentHeight + pad * 2);
  const out = new Uint8Array(w * h * 4);
  copyCroppedPixel({ src: img, out, b, w, pad });
  return { width: w, height: h, rgba: out, contentWidth: b.contentWidth, contentHeight: b.contentHeight };
}

function processCityFrame(rawDir, id) {
  const colorImg = decodePng(fs.readFileSync(path.join(rawDir, `${id}.png`)));
  const depthImg = decodePng(fs.readFileSync(path.join(rawDir, `${id}_depth.png`)));
  const clean = binarizeAndClean(colorImg, 4);
  const creased = applyInternalDepthCreases(clean, depthImg, 14);
  const outlined = applyOuterSelOut(creased, 2.0);
  return cropTight(outlined, 2);
}

function runBlenderGenerator(blenderExe, scriptName, rawDir) {
  const scriptPath = path.join(STUDIO_DIR, "blender", "city", scriptName);
  execFileSync(
    blenderExe,
    ["--background", "--python-exit-code", "1", "--python", scriptPath, "--", "--out", rawDir],
    { stdio: "inherit" },
  );
}

function bakeAllSpecs(rawDir) {
  fs.mkdirSync(CITY_OUT, { recursive: true });
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  for (const spec of CITY_ASSET_SPECS) {
    const img = processCityFrame(rawDir, spec.id);
    const outPath = path.join(CITY_OUT, `${spec.id}.webp`);
    fs.writeFileSync(outPath, encodeLosslessWebp(img.width, img.height, img.rgba));
    manifest.assets[spec.id] = {
      path: `/assets/city/${spec.id}.webp`,
      width: img.width,
      height: img.height,
      contentWidth: img.contentWidth,
      contentHeight: img.contentHeight,
      scale: spec.scale,
      anchorX: spec.anchorX,
      anchorY: spec.anchorY,
    };
  }
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}

function run() {
  const rawDir = path.join(os.tmpdir(), "dc2d-city-bake");
  fs.rmSync(rawDir, { recursive: true, force: true });
  fs.mkdirSync(rawDir, { recursive: true });
  const blenderExe = locateBlenderExecutable();
  runBlenderGenerator(blenderExe, "build_city_architecture.py", rawDir);
  runBlenderGenerator(blenderExe, "build_city_props.py", rawDir);
  bakeAllSpecs(rawDir);
  console.log(`Baked ${CITY_ASSET_SPECS.length} 3D Havenhold city assets into ${CITY_OUT}`);
}

run();
