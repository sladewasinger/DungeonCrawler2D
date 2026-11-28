/** Forest/Player visual scale reference loaders and Gate G2 sheet descriptors [REQ-P14-09]. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { decodePng } from "../pngCodec.mjs";
import { trimSpriteAlpha } from "./sheetCompositor.mjs";

const FOREST_SCREENSHOT = "C:/Users/Austin/.gemini/antigravity/brain/9c04ee36-b86e-421c-b0c4-bf93afea18fe/.user_uploaded/media_1795748819277_ee14c9e2.jpg";

export function loadForestRef() {
  try {
    if (!fs.existsSync(FOREST_SCREENSHOT)) return null;
    const tmp = path.join(os.tmpdir(), "dc2d-forest-ref.png");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", FOREST_SCREENSHOT, "-vf", "crop=520:280:160:40,scale=286:154:flags=neighbor", tmp]);
    return decodePng(fs.readFileSync(tmp));
  } catch {
    return null;
  }
}

function remapDyeChannel(rgba, idx) {
  if (rgba[idx + 3] < 8) return;
  const r = rgba[idx];
  const g = rgba[idx + 1];
  const b = rgba[idx + 2];
  if (r > 130 && b > 90 && g < r * 0.5) {
    const lum = (r * 0.65 + b * 0.35) / 255;
    rgba[idx] = Math.min(255, Math.round(235 * lum));
    rgba[idx + 1] = Math.min(255, Math.round(176 * lum));
    rgba[idx + 2] = Math.min(255, Math.round(138 * lum));
    return;
  }
  if (g > 110 && g > r * 1.3 && g > b * 1.4) {
    const lum = g / 255;
    rgba[idx] = Math.min(255, Math.round(126 * lum));
    rgba[idx + 1] = Math.min(255, Math.round(82 * lum));
    rgba[idx + 2] = Math.min(255, Math.round(52 * lum));
  }
}

function buildPlayerFfmpegArgs(pDir, rig, layers) {
  const ratio = (rig.scale ?? 0.2) * 3;
  const inputs = layers.flatMap((p) => ["-i", p]);
  const filters = layers.map((_, idx) => `[${idx}:v]crop=${rig.frameWidth}:${rig.frameHeight}:0:0[l${idx}]`);
  let prev = "l0";
  for (let i = 1; i < layers.length; i++) {
    filters.push(`[${prev}][l${i}]overlay=0:0[m${i}]`);
    prev = `m${i}`;
  }
  const w = Math.max(16, Math.round(rig.frameWidth * ratio));
  const h = Math.max(16, Math.round(rig.frameHeight * ratio));
  filters.push(`[${prev}]scale=${w}:${h}:flags=lanczos[out]`);
  const tmp = path.join(os.tmpdir(), "dc2d-player-ref.png");
  return { args: ["-y", "-loglevel", "error", ...inputs, "-filter_complex", filters.join(";"), "-map", "[out]", tmp], tmp, pDir };
}

export function loadPlayerRef(rootDir) {
  try {
    const pDir = path.join(rootDir, "packages/client/public/assets/player");
    const rig = JSON.parse(fs.readFileSync(path.join(pDir, "player-rig.json"), "utf8"));
    const layers = [
      "body-male.webp", "armor-legs-leather-leggings-male.webp", "armor-feet-leather-boots.webp",
      "armor-chest-leather-tunic-male.webp", "hair-short.webp",
    ].map((f) => path.join(pDir, f)).filter((p) => fs.existsSync(p));
    if (layers.length === 0) return null;
    const cmd = buildPlayerFfmpegArgs(pDir, rig, layers);
    execFileSync("ffmpeg", cmd.args);
    const trimmed = trimSpriteAlpha(decodePng(fs.readFileSync(cmd.tmp)));
    for (let i = 0; i < trimmed.rgba.length; i += 4) remapDyeChannel(trimmed.rgba, i);
    return trimmed;
  } catch {
    return null;
  }
}

export const G2_GRID_SHEETS = [
  {
    outName: "architecture-walls-roofs.png",
    title: "KIT ARCHITECTURE: WALLS & ROOFS",
    subtitle: "6 MATERIALS X 6 WALL PIECES + 7 ROOF STYLES X 5 MATERIALS (71 ASSETS)",
    sub: "arch",
    match: (v) => v.category === "wall" || v.category === "roof",
  },
  {
    outName: "architecture-openings-details.png",
    title: "KIT ARCH: DOORS, WINDOWS, BALCONIES, AWNINGS",
    subtitle: "14 WINDOWS + 12 DOORS + 8 BALCONIES + 10 AWNINGS + 6 CHIMNEYS + 32 DETAILS",
    sub: "arch",
    match: (v) => v.category !== "wall" && v.category !== "roof",
  },
  {
    outName: "props-street-market.png",
    title: "KIT PROPS: STREET & MARKET",
    subtitle: "28 STREET FURNITURE + 27 MARKET STALLS, CARTS, PRODUCE & BUNTING (55 ASSETS)",
    sub: "props",
    match: (v) => v.category === "prop-street" || v.category === "prop-market",
  },
  {
    outName: "props-workshop-canal-sump-civic.png",
    title: "KIT PROPS: WORKSHOP, CANAL, SUMP & CIVIC",
    subtitle: "16 WORKSHOP + 16 CANAL + 25 SUMP + 15 CIVIC GARDEN PROPS (72 ASSETS)",
    sub: "props",
    match: (v) => ["prop-workshop", "prop-canal", "prop-sump", "prop-civic"].includes(v.category),
  },
  {
    outName: "props-interiors.png",
    title: "KIT PROPS: INTERIORS & SHOP CLUTTER",
    subtitle: "42 TAVERN, FORGE, BAKERY, APOTHECARY, LIBRARY, TAILOR & COTTAGE PROPS",
    sub: "props",
    match: (v) => v.category === "furniture",
  },
  {
    outName: "foliage.png",
    title: "KIT FOLIAGE: TREES, SHRUBS, VINES & FLOWERS",
    subtitle: "7 SPECIES X 2 SIZES + 6 SHRUBS + 4 VINES + 8 FLOWERS + 8 POTS + 4 TUFTS",
    sub: "foliage",
    match: () => true,
  },
];
