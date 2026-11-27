/** Merges baked Blender Footprint_Guide / Door / Chimney metadata, manifest & sprite bounds into buildingCatalog.json. */
import fs from "node:fs";
import path from "node:path";

const DEFAULT_SCALE = 0.3333;
const ANCHORS_FILE = "building_anchors.json";
const SUBDIRS = ["arch", "props", "foliage", "buildings"];

function titleFromSlug(slug) {
  return slug.split("-").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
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

function registerSubKitManifest({ manifest, webpOut, cachePng, subDir, buildingAnchors }) {
  const webpDir = path.join(webpOut, subDir);
  if (!fs.existsSync(webpDir)) return;
  for (const file of fs.readdirSync(webpDir).filter((f) => f.endsWith(".webp"))) {
    const id = file.slice(0, -5);
    const { anchorX, anchorY } = resolveManifestAnchor(subDir, id.replace(/_emissive$/, ""), buildingAnchors);
    const { width, height } = readPngDimensions(path.join(cachePng, subDir, `${id}.png`));
    manifest.assets[`kit/${subDir}/${id}`] = {
      path: `/assets/city/kit/${subDir}/${file}`,
      width, height, contentWidth: width, contentHeight: height,
      scale: DEFAULT_SCALE, anchorX, anchorY,
    };
  }
}

export function syncKitSpriteManifestFromDirs({ webpOut, cachePng, manifestPath }) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const anchorsPath = path.join(cachePng, ANCHORS_FILE);
  const buildingAnchors = fs.existsSync(anchorsPath) ? JSON.parse(fs.readFileSync(anchorsPath, "utf8")) : {};
  for (const subDir of SUBDIRS) registerSubKitManifest({ manifest, webpOut, cachePng, subDir, buildingAnchors });
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

function computeNorthOverhang(sp, depth) {
  const northReach = sp ? (sp.height * sp.scale * sp.anchorY) / 16 : depth + 2;
  return Math.max(0, Number((northReach - depth).toFixed(2)));
}

function resolveAssetPolygon(patch, prev) {
  if (patch.localPolygon?.length >= 3) return patch.localPolygon;
  return prev?.localPolygon ?? [[-2, -2], [2, -2], [2, 0], [-2, 0]];
}

function pickDefined(a, b, fallback) {
  if (a !== undefined && a !== null && a !== 0) return a;
  return b ?? fallback;
}

function resolveAssetDimensions(patch, prev) {
  return {
    widthTiles: pickDefined(patch.widthTiles, prev?.widthTiles, 4),
    depthTiles: pickDefined(patch.depthTiles, prev?.depthTiles, 4),
    floors: pickDefined(patch.floors, prev?.floors, 1),
  };
}

function resolveOptionalAssetMeta({ id, patch, prev, manifestAssets, blendDir }) {
  const spriteKey = `kit/buildings/${id}`;
  const emissiveKey = `${spriteKey}_emissive`;
  const chimneys = patch.chimneys?.length ? patch.chimneys : prev?.chimneys;
  const blendRel = `tools/sprite-studio/buildings/${id}.blend`;
  return {
    ...(fs.existsSync(path.join(blendDir, `${id}.blend`)) ? { blendFile: blendRel } : {}),
    ...(manifestAssets[emissiveKey] ? { emissiveKey } : {}),
    ...(chimneys ? { chimneys } : {}),
  };
}

function resolveDoors(patch, prev) {
  if (patch.doors?.length) return patch.doors;
  return prev?.doors ?? [{ dx: 0, dy: 0, facing: "south" }];
}

function buildUpdatedAssetEntry(opts) {
  const { id, patch, prev, manifestAssets } = opts;
  const spriteKey = `kit/buildings/${id}`;
  const dims = resolveAssetDimensions(patch, prev);
  return {
    assetId: id,
    label: prev?.label ?? titleFromSlug(id),
    spriteKey,
    ...dims,
    localPolygon: resolveAssetPolygon(patch, prev),
    doors: resolveDoors(patch, prev),
    ...resolveOptionalAssetMeta(opts),
    lightSchedule: prev?.lightSchedule ?? "shop-evening",
    roofColor: prev?.roofColor ?? "#b54931",
    northOverhangTiles: computeNorthOverhang(manifestAssets[spriteKey], dims.depthTiles),
  };
}

export function syncBuildingCatalogFromBake({ rootDir, patchPath, blendDir, manifestPath }) {
  if (!fs.existsSync(patchPath)) return 0;
  const catalogPath = path.join(rootDir, "packages/content/src/maps/buildingCatalog.json");
  const catalog = fs.existsSync(catalogPath)
    ? JSON.parse(fs.readFileSync(catalogPath, "utf8"))
    : { version: 1, assets: {} };
  const patches = JSON.parse(fs.readFileSync(patchPath, "utf8"));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  let count = 0;
  for (const [id, patch] of Object.entries(patches)) {
    catalog.assets[id] = buildUpdatedAssetEntry({
      id, patch, prev: catalog.assets[id], manifestAssets: manifest.assets ?? {}, blendDir,
    });
    count++;
  }
  fs.writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  return count;
}
