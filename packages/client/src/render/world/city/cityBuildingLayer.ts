/** Mounts Golden Block Blender building sprites with contact shadows, night window glow, and occlusion [REQ-P14-10][REQ-P14-35][REQ-P14-36]. */
import { getBuildingRecipe, type LightScheduleId } from "@dc2d/content";
import { CHUNK_SIZE, TILE_PX, getGoldenBlockBuildings, getHavenholdElevationAt, type GoldenBuildingBounds } from "@dc2d/engine";
import { Graphics, Sprite, Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";
import { getLoadedSpriteAsset } from "../../textures/spriteManifest.js";
import type { WorldLayers } from "../chunkProps.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";
import { isActorBehindBuilding, stepOcclusionAlpha } from "./buildingOcclusion.js";
import { mountRoofFadeShopInterior, type InteriorFurnishingsMount } from "./interiorFurnishingLayer.js";
import { computeWindowGlowAlpha } from "./windowLightSchedule.js";

const ROOF_FADE_SHOP_IDS = new Set(["sera-bakery", "greenleaf-apothecary", "posy-florist"]);

export interface MountedGoldenBuilding {
  readonly id: string;
  readonly bounds: GoldenBuildingBounds;
  readonly scheduleId: LightScheduleId;
  readonly sprite: Sprite;
  readonly shadow: Graphics;
  readonly glow: Sprite | null;
  readonly smoke: Sprite | null;
  readonly smokeOriginY: number;
  readonly shopInterior: InteriorFurnishingsMount | null;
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
  readonly hasChimney: boolean; readonly baseZ: number; readonly layers: WorldLayers;
}): { readonly glow: Sprite | null; readonly smoke: Sprite | null; readonly smokeOriginY: number } {
  const { b, cx, elev, hasChimney, baseZ, layers } = opts;
  const emAsset = getLoadedSpriteAsset(`kit/buildings/${b.id}_emissive`);
  let glow: Sprite | null = null;
  if (emAsset) {
    glow = new Sprite(emAsset.texture); glow.anchor.set(emAsset.anchorX, emAsset.anchorY); glow.scale.set(emAsset.scale);
    glow.position.set(cx * TILE_PX, b.maxY * TILE_PX - elev * ELEVATION_LIFT_PX);
    glow.blendMode = "add"; glow.zIndex = baseZ + 1; glow.alpha = 0; layers.ysort.addChild(glow);
  }
  const smokeOriginY = (b.minY + 0.4) * TILE_PX - (b.floors * 28 + elev * ELEVATION_LIFT_PX);
  let smoke: Sprite | null = null;
  if (hasChimney) {
    smoke = new Sprite(getSmokeWispTexture()); smoke.anchor.set(0.5, 0.5);
    smoke.position.set((cx - (b.maxX - b.minX) * 0.28) * TILE_PX, smokeOriginY);
    smoke.zIndex = baseZ + 2; layers.canopy.addChild(smoke);
  }
  return { glow, smoke, smokeOriginY };
}

function mountSingleBuilding(b: GoldenBuildingBounds, layers: WorldLayers): MountedGoldenBuilding | null {
  const asset = getLoadedSpriteAsset(`kit/buildings/${b.id}`);
  if (!asset) return null;
  const recipe = getBuildingRecipe(b.id);
  const cx = (b.minX + b.maxX) * 0.5;
  const cy = (b.minY + b.maxY) * 0.5;
  const elev = getHavenholdElevationAt(cx, b.maxY);

  const shadow = buildPolygonShadow({ b, footprint: recipe?.footprint, cx, cy, elev });
  layers.ground.addChild(shadow);

  const sprite = new Sprite(asset.texture);
  sprite.anchor.set(asset.anchorX, asset.anchorY); sprite.scale.set(asset.scale);
  sprite.position.set(cx * TILE_PX, b.maxY * TILE_PX - elev * ELEVATION_LIFT_PX);
  sprite.zIndex = Math.round(b.maxY * TILE_PX) + elev * 2;
  layers.ysort.addChild(sprite);

  const fx = mountBuildingEffects({ b, cx, elev, hasChimney: Boolean(recipe?.chimneys.length), baseZ: sprite.zIndex, layers });
  const scheduleId = recipe?.emissiveWindows[0]?.scheduleId ?? "shop-evening";
  const shopInterior = ROOF_FADE_SHOP_IDS.has(b.id) ? mountRoofFadeShopInterior(b.id, layers) : null;
  return { id: b.id, bounds: b, scheduleId, sprite, shadow, ...fx, shopInterior, alpha: 1 };
}

export function mountChunkGoldenBuildings(
  cx: number, cy: number, layers: WorldLayers,
): readonly MountedGoldenBuilding[] {
  const minX = cx * CHUNK_SIZE;
  const minY = cy * CHUNK_SIZE;
  const out: MountedGoldenBuilding[] = [];
  for (const b of getGoldenBlockBuildings()) {
    const midX = (b.minX + b.maxX) * 0.5;
    const midY = (b.minY + b.maxY) * 0.5;
    if (midX < minX || midX >= minX + CHUNK_SIZE || midY < minY || midY >= minY + CHUNK_SIZE) continue;
    const mounted = mountSingleBuilding(b, layers);
    if (mounted) out.push(mounted);
  }
  return out;
}

function isInsideRoofFadeShop(actor: { readonly x: number; readonly y: number }, b: GoldenBuildingBounds, id: string): boolean {
  if (!ROOF_FADE_SHOP_IDS.has(id)) return false;
  return actor.x >= b.minX + 0.15 && actor.x <= b.maxX - 0.15 && actor.y >= b.minY + 0.15 && actor.y <= b.maxY + 0.15;
}

function stepSmokeWisp(m: MountedGoldenBuilding, timeSec: number | undefined): void {
  if (!m.smoke || timeSec === undefined) return;
  const cycle = (timeSec * 0.35 + (m.bounds.minX * 0.13)) % 1;
  m.smoke.y = m.smokeOriginY - cycle * 22;
  m.smoke.alpha = Math.sin(cycle * Math.PI) * 0.55;
  m.smoke.scale.set(0.75 + cycle * 0.9);
}

function stepWindowGlow(m: MountedGoldenBuilding, inShop: boolean, dayPhase: number): void {
  if (!m.glow) return;
  const gAlpha = inShop ? 0 : computeWindowGlowAlpha(m.scheduleId, dayPhase) * (m.alpha * m.alpha);
  m.glow.alpha = gAlpha;
  m.glow.visible = gAlpha > 0.02;
}

function stepSingleGoldenBuilding(m: MountedGoldenBuilding, opts: {
  readonly player: { readonly x: number; readonly y: number } | undefined;
  readonly dayPhase: number;
  readonly dt: number;
  readonly timeSec?: number;
}): void {
  const inShop = opts.player ? isInsideRoofFadeShop(opts.player, m.bounds, m.id) : false;
  const behind = inShop || (opts.player ? isActorBehindBuilding(opts.player, m.bounds) : false);
  m.alpha = stepOcclusionAlpha(m.alpha, behind, opts.dt);
  m.sprite.alpha = inShop ? Math.min(m.alpha, 0.06) : m.alpha;
  m.shadow.visible = !inShop;
  if (m.shopInterior && opts.timeSec !== undefined) m.shopInterior.step(opts.timeSec);
  stepSmokeWisp(m, opts.timeSec);
  stepWindowGlow(m, inShop, opts.dayPhase);
}

export function stepGoldenBuildings(opts: {
  readonly mounts: readonly MountedGoldenBuilding[];
  readonly player: { readonly x: number; readonly y: number } | undefined;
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
    m.shopInterior?.setVisible(visible);
    if (m.glow) m.glow.visible = visible && m.glow.alpha > 0.02;
  }
}

export function destroyGoldenBuildings(mounts: readonly MountedGoldenBuilding[]): void {
  for (const m of mounts) {
    m.sprite.destroy();
    m.shadow.destroy();
    m.smoke?.destroy();
    m.shopInterior?.destroy();
    m.glow?.destroy();
  }
}
