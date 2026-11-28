/** Mounts Blender building sprites with contact shadows, night window glow, flipX mirroring & occlusion [REQ-P14-10][REQ-P14-35][REQ-P14-36]. */
import {
  getActiveTownMap, getBuildingAsset, getBuildingRecipe, resolvePlacedBuildingPolygon,
  type BuildingAssetEntry, type BuildingRecipe, type LightScheduleId, type PlacedTownBuilding,
} from "@dc2d/content";
import { CHUNK_SIZE, TILE_PX, getGoldenBlockBuildings, getHavenholdElevationAt, type GoldenBuildingBounds } from "@dc2d/engine";
import { Graphics, Sprite, Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";
import { getLoadedSpriteAsset } from "../../textures/spriteManifest.js";
import type { WorldLayers } from "../chunkProps.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";
import { actorPolygonFrontSortY, isActorBehindBuilding, stepOcclusionAlpha } from "./buildingOcclusion.js";
import { computeWindowGlowAlpha } from "./windowLightSchedule.js";

export interface MountedGoldenBuilding {
  readonly id: string;
  readonly bounds: GoldenBuildingBounds;
  readonly footprint?: readonly (readonly [number, number])[] | undefined;
  readonly elev: number;
  readonly scheduleId: LightScheduleId;
  readonly sprite: Sprite;
  readonly shadow: Graphics;
  readonly glow: Sprite | null;
  readonly smoke: Sprite | null;
  readonly smokeOriginY: number;
  alpha: number;
}

let cachedSmokeTex: Texture | null = null;

function getSmokeWispTexture(): Texture {
  if (cachedSmokeTex) return cachedSmokeTex;
  const { canvas, ctx } = createPixelCanvas(16, 16);
  const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 7);
  g.addColorStop(0, "rgba(235, 232, 224, 0.55)");
  g.addColorStop(1, "rgba(210, 214, 224, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 16);
  cachedSmokeTex = canvasToNearestTexture(canvas);
  return cachedSmokeTex;
}

function buildPolygonShadow(opts: {
  readonly b: GoldenBuildingBounds;
  readonly footprint: readonly (readonly [number, number])[] | undefined;
  readonly cx: number;
  readonly cy: number;
  readonly elev: number;
}): Graphics {
  const g = new Graphics();
  const poly = opts.footprint && opts.footprint.length >= 3
    ? opts.footprint
    : [[opts.b.minX, opts.b.minY], [opts.b.maxX, opts.b.minY], [opts.b.maxX, opts.b.maxY], [opts.b.minX, opts.b.maxY]] as const;
  const pts: number[] = [];
  for (const [vx, vy] of poly) {
    const sx = (vx - opts.cx);
    const sy = (vy - opts.cy);
    const mag = Math.hypot(sx, sy) || 1;
    pts.push((vx + (sx / mag) * 0.14) * TILE_PX + 2, (vy + (sy / mag) * 0.14) * TILE_PX + 3 - opts.elev * ELEVATION_LIFT_PX);
  }
  g.poly(pts).fill({ color: 0x0c1016, alpha: 0.34 });
  g.zIndex = -950;
  return g;
}

function mountBuildingEffects(opts: {
  readonly b: GoldenBuildingBounds; readonly cx: number; readonly elev: number;
  readonly emissiveKey: string; readonly flipX: boolean;
  readonly chimneyPos: readonly [number, number] | undefined; readonly baseZ: number; readonly layers: WorldLayers;
}): { readonly glow: Sprite | null; readonly smoke: Sprite | null; readonly smokeOriginY: number } {
  const { b, cx, elev, emissiveKey, flipX, chimneyPos, baseZ, layers } = opts;
  const emAsset = getLoadedSpriteAsset(emissiveKey);
  let glow: Sprite | null = null;
  if (emAsset) {
    glow = new Sprite(emAsset.texture);
    glow.anchor.set(emAsset.anchorX, emAsset.anchorY);
    glow.scale.set(flipX ? -emAsset.scale : emAsset.scale, emAsset.scale);
    glow.position.set(cx * TILE_PX, b.maxY * TILE_PX - elev * ELEVATION_LIFT_PX);
    glow.blendMode = "add"; glow.zIndex = baseZ + 1; glow.alpha = 0; layers.ysort.addChild(glow);
  }
  const chY = chimneyPos ? (b.maxY + chimneyPos[1]) : b.minY + 0.4;
  const smokeOriginY = chY * TILE_PX - (b.floors * 28 + elev * ELEVATION_LIFT_PX);
  let smoke: Sprite | null = null;
  if (chimneyPos) {
    smoke = new Sprite(getSmokeWispTexture()); smoke.anchor.set(0.5, 0.5);
    const chX = flipX ? -chimneyPos[0] : chimneyPos[0];
    smoke.position.set((cx + chX) * TILE_PX, smokeOriginY);
    smoke.zIndex = baseZ + 2; layers.canopy.addChild(smoke);
  }
  return { glow, smoke, smokeOriginY };
}

function resolveChimneyOffset(
  b: GoldenBuildingBounds,
  catalogCh: readonly (readonly [number, number])[] | undefined,
  recipeChCount: number,
): readonly [number, number] | undefined {
  if (catalogCh?.length) return catalogCh[0];
  return recipeChCount > 0 ? [-(b.maxX - b.minX) * 0.28, b.minY - b.maxY + 0.4] : undefined;
}

function resolveBuildingKeys(bId: string, asset: BuildingAssetEntry | undefined) {
  const spriteKey = asset?.spriteKey ?? `kit/buildings/${bId}`;
  return { spriteKey, emissiveKey: asset?.emissiveKey ?? `${spriteKey}_emissive` };
}

function resolveLightSchedule(asset: BuildingAssetEntry | undefined, recipe: BuildingRecipe | undefined) {
  if (asset?.lightSchedule) return asset.lightSchedule;
  return recipe?.emissiveWindows[0]?.scheduleId ?? "shop-evening";
}

function resolveMountMeta(b: GoldenBuildingBounds, placed: PlacedTownBuilding | undefined) {
  const catalogAsset = placed ? getBuildingAsset(placed.assetId) : undefined;
  const recipe = getBuildingRecipe(b.id);
  const { spriteKey, emissiveKey } = resolveBuildingKeys(b.id, catalogAsset);
  const footprint = placed ? resolvePlacedBuildingPolygon(placed, catalogAsset) : recipe?.footprint;
  const chimneyPos = resolveChimneyOffset(b, catalogAsset?.chimneys, recipe?.chimneys.length ?? 0);
  return { spriteKey, emissiveKey, flipX: Boolean(placed?.flipX), footprint, chimneyPos, scheduleId: resolveLightSchedule(catalogAsset, recipe) };
}

function mountSingleBuilding(b: GoldenBuildingBounds, placed: PlacedTownBuilding | undefined, layers: WorldLayers): MountedGoldenBuilding | null {
  const meta = resolveMountMeta(b, placed);
  const asset = getLoadedSpriteAsset(meta.spriteKey);
  if (!asset) return null;
  const cx = placed ? placed.x : (b.minX + b.maxX) * 0.5;
  const cy = (b.minY + b.maxY) * 0.5;
  const elev = getHavenholdElevationAt(cx, b.maxY - 0.5);

  const shadow = buildPolygonShadow({ b, footprint: meta.footprint, cx, cy, elev });
  layers.ground.addChild(shadow);

  const sprite = new Sprite(asset.texture);
  sprite.anchor.set(asset.anchorX, asset.anchorY);
  sprite.scale.set(meta.flipX ? -asset.scale : asset.scale, asset.scale);
  sprite.position.set(cx * TILE_PX, b.maxY * TILE_PX - elev * ELEVATION_LIFT_PX);
  sprite.zIndex = Math.round(b.maxY * TILE_PX) + elev * 2;
  layers.ysort.addChild(sprite);

  const fx = mountBuildingEffects({
    b, cx, elev, emissiveKey: meta.emissiveKey, flipX: meta.flipX,
    chimneyPos: meta.chimneyPos, baseZ: sprite.zIndex, layers,
  });
  return { id: b.id, bounds: b, footprint: meta.footprint, elev, scheduleId: meta.scheduleId, sprite, shadow, ...fx, alpha: 1 };
}

export function mountChunkGoldenBuildings(
  cx: number, cy: number, layers: WorldLayers,
): readonly MountedGoldenBuilding[] {
  const minX = cx * CHUNK_SIZE;
  const minY = cy * CHUNK_SIZE;
  const placedById = new Map(getActiveTownMap().buildings.map((p) => [p.id, p]));
  const out: MountedGoldenBuilding[] = [];
  for (const b of getGoldenBlockBuildings()) {
    const midX = (b.minX + b.maxX) * 0.5;
    const midY = (b.minY + b.maxY) * 0.5;
    if (midX < minX || midX >= minX + CHUNK_SIZE || midY < minY || midY >= minY + CHUNK_SIZE) continue;
    const mounted = mountSingleBuilding(b, placedById.get(b.id), layers);
    if (mounted) out.push(mounted);
  }
  return out;
}

function stepSmokeWisp(m: MountedGoldenBuilding, timeSec: number | undefined): void {
  if (!m.smoke || timeSec === undefined) return;
  const cycle = (timeSec * 0.35 + (m.bounds.minX * 0.13)) % 1;
  m.smoke.y = m.smokeOriginY - cycle * 22;
  m.smoke.alpha = Math.sin(cycle * Math.PI) * 0.55;
  m.smoke.scale.set(0.75 + cycle * 0.9);
}

function stepWindowGlow(m: MountedGoldenBuilding, dayPhase: number): void {
  if (!m.glow) return;
  const gAlpha = computeWindowGlowAlpha(m.scheduleId, dayPhase) * (m.alpha * m.alpha);
  m.glow.alpha = gAlpha;
  m.glow.visible = gAlpha > 0.02;
}

function boostPlayerFrontSort(opts: {
  readonly m: MountedGoldenBuilding;
  readonly player: { readonly x: number; readonly y: number } | undefined;
  readonly playerRoot?: { zIndex: number } | undefined;
}): void {
  if (!opts.player || !opts.playerRoot) return;
  const frontY = actorPolygonFrontSortY(opts.player, { ...opts.m.bounds, footprint: opts.m.footprint });
  if (frontY === null) return;
  opts.playerRoot.zIndex = Math.max(opts.playerRoot.zIndex, Math.round(frontY * TILE_PX) + opts.m.elev * 2 + 2);
}

function stepSingleGoldenBuilding(m: MountedGoldenBuilding, opts: {
  readonly player: { readonly x: number; readonly y: number } | undefined;
  readonly playerRoot?: { zIndex: number } | undefined;
  readonly dayPhase: number;
  readonly dt: number;
  readonly timeSec?: number;
}): void {
  boostPlayerFrontSort({ m, player: opts.player, playerRoot: opts.playerRoot });
  const behind = opts.player ? isActorBehindBuilding(opts.player, { ...m.bounds, footprint: m.footprint }) : false;
  m.alpha = stepOcclusionAlpha(m.alpha, behind, opts.dt);
  m.sprite.alpha = m.alpha;
  stepSmokeWisp(m, opts.timeSec);
  stepWindowGlow(m, opts.dayPhase);
}

export function stepGoldenBuildings(opts: {
  readonly mounts: readonly MountedGoldenBuilding[];
  readonly player: { readonly x: number; readonly y: number } | undefined;
  readonly playerRoot?: { zIndex: number } | undefined;
  readonly dayPhase: number;
  readonly dt: number;
  readonly timeSec?: number;
}): void {
  for (const m of opts.mounts) stepSingleGoldenBuilding(m, opts);
}

export function setGoldenBuildingsVisible(mounts: readonly MountedGoldenBuilding[], visible: boolean): void {
  for (const m of mounts) {
    m.sprite.visible = visible;
    m.shadow.visible = visible;
    if (m.smoke) m.smoke.visible = visible;
    if (m.glow) m.glow.visible = visible && m.glow.alpha > 0.02;
  }
}

export function destroyGoldenBuildings(mounts: readonly MountedGoldenBuilding[]): void {
  for (const m of mounts) {
    m.sprite.destroy();
    m.shadow.destroy();
    m.smoke?.destroy();
    m.glow?.destroy();
  }
}
