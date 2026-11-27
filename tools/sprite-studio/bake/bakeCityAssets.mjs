/** Headless Blender 3D Havenhold kit & building recipe baker (4x -> 48px/tile WebP + 4x cache) [REQ-P14-08][REQ-P14-09]. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { downsampleAndPost4xWithBounds, downsampleEmissive4x } from "./cityDownsample.mjs";
import { applyInternalDepthCreases, applyOuterSelOut, binarizeAndClean, measureSpriteBounds } from "./pixelPost.mjs";
import { decodePng, encodeLosslessWebp, encodePng } from "./pngCodec.mjs";

const BAKE_DIR = import.meta.dirname;
const STUDIO_DIR = path.resolve(BAKE_DIR, "..");
const ROOT_DIR = path.resolve(STUDIO_DIR, "../..");
const REPO_ASSETS = path.join(ROOT_DIR, "packages/client/public/assets");
const CITY_OUT = path.join(REPO_ASSETS, "city");
const KIT_WEBP_OUT = path.join(CITY_OUT, "kit");
const KIT_CACHE_PNG = path.join(STUDIO_DIR, ".city-cache");
const BUILDINGS_BLEND_DIR = path.join(STUDIO_DIR, "buildings");
const RECIPES_PATH = path.join(ROOT_DIR, "packages/content/src/city/buildings/havenholdRecipes.json");
const MANIFEST_PATH = path.join(REPO_ASSETS, "sprite-manifest.json");
const DEFAULT_SCALE = 0.3333;

const LEGACY_ENTRIES = [
  ["city-wall", 0.35, 0.90], ["city-wall-tower", 0.3333, 0.92], ["city-gate-tower", 0.3333, 0.92],
  ["building-wall", 0.3333, 0.90], ["cottage-roof", 0.3333, 0.88], ["facade-saloon", 0.3333, 0.92],
  ["facade-blacksmith", 0.3333, 0.92], ["facade-merchant", 0.3333, 0.92], ["facade-artisan", 0.3333, 0.92],
  ["facade-guild", 0.3333, 0.92], ["facade-cottage", 0.3333, 0.92], ["bar-counter", DEFAULT_SCALE, 0.88],
  ["tavern-table", DEFAULT_SCALE, 0.88], ["ale-barrel", DEFAULT_SCALE, 0.90], ["forge-hearth", DEFAULT_SCALE, 0.90],
  ["weapon-rack", DEFAULT_SCALE, 0.92], ["market-stall", DEFAULT_SCALE, 0.90], ["craft-rack", DEFAULT_SCALE, 0.90],
  ["crate-stack", DEFAULT_SCALE, 0.90], ["city-fountain", DEFAULT_SCALE, 0.86], ["city-lantern", DEFAULT_SCALE, 0.94],
  ["city-bench", DEFAULT_SCALE, 0.88], ["planter-box", DEFAULT_SCALE, 0.88], ["town-well", DEFAULT_SCALE, 0.90],
  ["cottage-bookshelf", DEFAULT_SCALE, 0.92], ["cottage-rug", DEFAULT_SCALE, 0.5], ["trophy-rack", DEFAULT_SCALE, 0.90],
  ["lore-pedestal", DEFAULT_SCALE, 0.90], ["archery-target", DEFAULT_SCALE, 0.92],
  ["interior-door", DEFAULT_SCALE, 0.82], ["cottage-for-sale", DEFAULT_SCALE, 0.92],
];
const CITY_ASSET_SPECS = LEGACY_ENTRIES.map(([id, scale, anchorY]) => ({ id, scale, anchorX: 0.5, anchorY }));

export function locateBlenderExecutable() {
  if (process.env.BLENDER_BIN && fs.existsSync(process.env.BLENDER_BIN)) return process.env.BLENDER_BIN;
  const roots = [process.env.ProgramFiles, process.env["ProgramW6432"]].filter(Boolean);
  for (const root of roots) {
    const bf = path.join(root, "Blender Foundation");
    if (!fs.existsSync(bf)) continue;
    const versions = fs.readdirSync(bf).sort().reverse();
    const exe = versions.map((v) => path.join(bf, v, "blender.exe")).find((p) => fs.existsSync(p));
    if (exe) return exe;
  }
  return "blender";
}

const VALUE_FLAGS = { "--only": "only", "--kit": "kit" };
const BOOL_FLAGS = {
  "--legacy": "legacy",
  "--buildings-only": "buildingsOnly",
  "--save-blend": "saveBlend",
  "--force-procedural": "forceProcedural",
  "--skip-render": "skipRender",
};

function parseCliArgs(argv) {
  const out = { only: "", kit: "", legacy: false, buildingsOnly: false, saveBlend: false, forceProcedural: false, skipRender: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (VALUE_FLAGS[arg] && argv[i + 1]) out[VALUE_FLAGS[arg]] = argv[++i];
    else if (BOOL_FLAGS[arg]) out[BOOL_FLAGS[arg]] = true;
  }
  return out;
}

function cropTightLegacy(img, pad = 2) {
  const b = measureSpriteBounds(img);
  if (b.contentWidth === 0 || b.contentHeight === 0) throw new Error("Empty city asset render");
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

const BLENDER_BG_FLAG = "--background";
const BLENDER_EXIT_FLAG = "--python-exit-code";
const DEPS_FILE_NAME = "building_deps.json";
const ANCHORS_FILE_NAME = "building_anchors.json";

function bakeLegacy(blenderExe) {
  const rawDir = path.join(os.tmpdir(), "dc2d-city-legacy");
  fs.rmSync(rawDir, { recursive: true, force: true });
  fs.mkdirSync(rawDir, { recursive: true });
  for (const sc of ["build_city_architecture.py", "build_city_props.py"]) {
    execFileSync(blenderExe, [BLENDER_BG_FLAG, BLENDER_EXIT_FLAG, "1", "--python", path.join(STUDIO_DIR, "blender/city", sc), "--", "--out", rawDir], { stdio: "inherit" });
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  for (const spec of CITY_ASSET_SPECS) {
    const colorImg = decodePng(fs.readFileSync(path.join(rawDir, `${spec.id}.png`)));
    const depthImg = decodePng(fs.readFileSync(path.join(rawDir, `${spec.id}_depth.png`)));
    const outlined = applyOuterSelOut(applyInternalDepthCreases(binarizeAndClean(colorImg, 4), depthImg, 14), 1.5);
    const img = cropTightLegacy(outlined, 2);
    fs.writeFileSync(path.join(CITY_OUT, `${spec.id}.webp`), encodeLosslessWebp(img.width, img.height, img.rgba));
    manifest.assets[spec.id] = {
      path: `/assets/city/${spec.id}.webp`, width: img.width, height: img.height,
      contentWidth: img.contentWidth, contentHeight: img.contentHeight,
      scale: spec.scale, anchorX: spec.anchorX, anchorY: spec.anchorY,
    };
  }
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}

function computeNormalizedAnchors(rawAnchor, crop, finalImg) {
  const pad = crop.pad ?? 2;
  const center1x = (rawAnchor.rawWidthPx * 0.5) / 4 - crop.minX + pad;
  const south1x = rawAnchor.southBaseRawY / 4 - crop.minY + pad;
  const anchorX = Math.max(0.25, Math.min(0.75, Number((center1x / Math.max(1, finalImg.width)).toFixed(4))));
  const anchorY = Math.max(0.50, Math.min(0.995, Number((south1x / Math.max(1, finalImg.height)).toFixed(4))));
  return { anchorX, anchorY };
}

function writeEmissiveOutput(opts) {
  const { id, rawDir, pngDir, webpDir, crop } = opts;
  const emissivePath = path.join(rawDir, `${id}_emissive.png`);
  if (!fs.existsSync(emissivePath)) return;
  const emRaw = decodePng(fs.readFileSync(emissivePath));
  const emImg = downsampleEmissive4x(emRaw, crop, crop.pad ?? 2);
  fs.writeFileSync(path.join(pngDir, `${id}_emissive.png`), encodePng(emImg.width, emImg.height, emImg.rgba));
  fs.writeFileSync(path.join(webpDir, `${id}_emissive.webp`), encodeLosslessWebp(emImg.width, emImg.height, emImg.rgba));
}

function postProcessKitDir({ rawDir, subDir, targetIds, rawAnchors = null }) {
  const webpDir = path.join(KIT_WEBP_OUT, subDir);
  const pngDir = path.join(KIT_CACHE_PNG, subDir);
  fs.mkdirSync(webpDir, { recursive: true });
  fs.mkdirSync(pngDir, { recursive: true });
  const computedAnchors = {};
  for (const id of targetIds) {
    const colorPath = path.join(rawDir, `${id}.png`);
    if (!fs.existsSync(colorPath)) continue;
    const depthPath = path.join(rawDir, `${id}_depth.png`);
    const colorImg = decodePng(fs.readFileSync(colorPath));
    const depthImg = fs.existsSync(depthPath) ? decodePng(fs.readFileSync(depthPath)) : null;
    const { img: finalImg, crop } = downsampleAndPost4xWithBounds(colorImg, depthImg);
    if (rawAnchors?.[id]) computedAnchors[id] = computeNormalizedAnchors(rawAnchors[id], crop, finalImg);
    fs.writeFileSync(path.join(pngDir, `${id}.png`), encodePng(finalImg.width, finalImg.height, finalImg.rgba));
    fs.writeFileSync(path.join(webpDir, `${id}.webp`), encodeLosslessWebp(finalImg.width, finalImg.height, finalImg.rgba));
    writeEmissiveOutput({ id, rawDir, pngDir, webpDir, crop });
  }
  return computedAnchors;
}

function renderSingleKit(cfg) {
  const outDir = path.join(cfg.rawRoot, cfg.kit.sub);
  const args = [
    BLENDER_BG_FLAG, BLENDER_EXIT_FLAG, "1", path.join(STUDIO_DIR, "blender/city/kit", cfg.kit.blend),
    "--python", cfg.renderScript, "--", "--out", outDir,
  ];
  if (cfg.opts.only) args.push("--only", cfg.opts.only);
  if (cfg.kit.turnaround && !cfg.opts.only) args.push("--scale-turnaround", cfg.playerBlend);
  execFileSync(cfg.blenderExe, args, { stdio: "inherit" });
  const idx = JSON.parse(fs.readFileSync(path.join(outDir, "index.json"), "utf8"));
  const ids = Object.keys(idx);
  if (cfg.kit.turnaround && fs.existsSync(path.join(outDir, "scale-turnaround.png"))) ids.push("scale-turnaround");
  postProcessKitDir({ rawDir: outDir, subDir: cfg.kit.sub, targetIds: ids });
  for (const [id, info] of Object.entries(idx)) cfg.meta.assets[id] = { sub: cfg.kit.sub, ...info };
}

function appendBuildingCliFlags(bArgs, opts) {
  bArgs.push("--blend-dir", BUILDINGS_BLEND_DIR);
  if (opts.only) bArgs.push("--only", opts.only);
  if (opts.kit) bArgs.push("--kit", opts.kit);
  if (opts.saveBlend) bArgs.push("--save-blend");
  if (opts.forceProcedural) bArgs.push("--force-procedural");
  if (opts.skipRender) bArgs.push("--skip-render");
}

function renderAssembledBuildings(blenderExe, rawRoot, opts) {
  const bOut = path.join(rawRoot, "buildings");
  const assembleScript = path.join(STUDIO_DIR, "blender/city/assemble_building.py");
  const bArgs = [BLENDER_BG_FLAG, BLENDER_EXIT_FLAG, "1", "--python", assembleScript, "--", "--recipes", RECIPES_PATH, "--out", bOut];
  appendBuildingCliFlags(bArgs, opts);
  execFileSync(blenderExe, bArgs, { stdio: "inherit" });
  if (opts.skipRender) {
    return fs.existsSync(BUILDINGS_BLEND_DIR) ? fs.readdirSync(BUILDINGS_BLEND_DIR).filter((f) => f.endsWith(".blend")).length : 0;
  }
  const rawAnchorsPath = path.join(bOut, ANCHORS_FILE_NAME);
  const rawAnchors = fs.existsSync(rawAnchorsPath) ? JSON.parse(fs.readFileSync(rawAnchorsPath, "utf8")) : null;
  const bIds = fs.readdirSync(bOut).filter((f) => f.endsWith(".png") && !f.endsWith("_depth.png") && !f.endsWith("_emissive.png")).map((f) => f.replace(/\.png$/, ""));
  const computedAnchors = postProcessKitDir({ rawDir: bOut, subDir: "buildings", targetIds: bIds, rawAnchors });
  const cacheAnchorsPath = path.join(KIT_CACHE_PNG, ANCHORS_FILE_NAME);
  const prevAnchors = fs.existsSync(cacheAnchorsPath) ? JSON.parse(fs.readFileSync(cacheAnchorsPath, "utf8")) : {};
  fs.writeFileSync(cacheAnchorsPath, `${JSON.stringify({ ...prevAnchors, ...computedAnchors }, null, 2)}\n`);
  const depsSrc = path.join(bOut, DEPS_FILE_NAME);
  if (fs.existsSync(depsSrc)) fs.copyFileSync(depsSrc, path.join(KIT_CACHE_PNG, DEPS_FILE_NAME));
  return bIds.length;
}

function readPngDimensions(pngPath) {
  if (!fs.existsSync(pngPath)) return { width: 48, height: 48 };
  const buf = fs.readFileSync(pngPath);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function resolveManifestAnchor(subDir, baseId, buildingAnchors) {
  if (subDir !== "buildings") return { anchorX: 0.5, anchorY: 0.9 };
  const rawAnchor = buildingAnchors[baseId];
  if (typeof rawAnchor === "number" && Number.isFinite(rawAnchor)) return { anchorX: 0.5, anchorY: rawAnchor };
  const ax = rawAnchor && Number.isFinite(rawAnchor.anchorX) ? rawAnchor.anchorX : 0.5;
  const ay = rawAnchor && Number.isFinite(rawAnchor.anchorY) ? rawAnchor.anchorY : 0.9;
  return { anchorX: ax, anchorY: ay };
}

function registerSubKitManifest(manifest, subDir, buildingAnchors) {
  const webpDir = path.join(KIT_WEBP_OUT, subDir);
  if (!fs.existsSync(webpDir)) return;
  for (const file of fs.readdirSync(webpDir).filter((f) => f.endsWith(".webp"))) {
    const id = file.slice(0, -5);
    const baseId = id.replace(/_emissive$/, "");
    const { anchorX, anchorY } = resolveManifestAnchor(subDir, baseId, buildingAnchors);
    const { width, height } = readPngDimensions(path.join(KIT_CACHE_PNG, subDir, `${id}.png`));
    manifest.assets[`kit/${subDir}/${id}`] = {
      path: `/assets/city/kit/${subDir}/${file}`,
      width, height, contentWidth: width, contentHeight: height,
      scale: DEFAULT_SCALE, anchorX, anchorY,
    };
  }
}

export function syncKitSpriteManifest() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const anchorsPath = path.join(KIT_CACHE_PNG, ANCHORS_FILE_NAME);
  const buildingAnchors = fs.existsSync(anchorsPath) ? JSON.parse(fs.readFileSync(anchorsPath, "utf8")) : {};
  for (const subDir of ["arch", "props", "foliage", "buildings"]) registerSubKitManifest(manifest, subDir, buildingAnchors);
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
}

export function bakeKitsAndBuildings(opts = {}) {
  const blenderExe = locateBlenderExecutable();
  const rawRoot = path.join(os.tmpdir(), "dc2d-city-kit-4x");
  fs.rmSync(rawRoot, { recursive: true, force: true });
  fs.mkdirSync(rawRoot, { recursive: true });
  fs.mkdirSync(KIT_CACHE_PNG, { recursive: true });
  fs.mkdirSync(KIT_WEBP_OUT, { recursive: true });
  const renderScript = path.join(STUDIO_DIR, "blender/city/render_city_asset.py");
  const playerBlend = path.join(STUDIO_DIR, "player.blend");
  const kits = [
    { sub: "arch", blend: "kit_architecture.blend", turnaround: true },
    { sub: "props", blend: "kit_props.blend", turnaround: false },
    { sub: "foliage", blend: "kit_foliage.blend", turnaround: false },
  ];
  const meta = { assets: {} };
  if (!opts.kit && !opts.buildingsOnly) for (const kit of kits) renderSingleKit({ blenderExe, rawRoot, kit, renderScript, playerBlend, opts, meta });
  const bCount = renderAssembledBuildings(blenderExe, rawRoot, opts);
  if (opts.skipRender) {
    console.log(`[city:bake] exported ${bCount} building .blend files -> ${BUILDINGS_BLEND_DIR}`);
    return;
  }
  const existingIdxPath = path.join(KIT_CACHE_PNG, "kit_index.json");
  const prev = fs.existsSync(existingIdxPath) ? JSON.parse(fs.readFileSync(existingIdxPath, "utf8")) : { assets: {} };
  fs.writeFileSync(existingIdxPath, `${JSON.stringify({ assets: { ...prev.assets, ...meta.assets } }, null, 2)}\n`);
  syncKitSpriteManifest();
  console.log(`[city:bake] downsampled ${Object.keys(meta.assets).length} kit pieces + ${bCount} buildings at 48 px/tile`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.legacy) bakeLegacy(locateBlenderExecutable());
  else bakeKitsAndBuildings(cli);
}
