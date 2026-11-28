/** Mounts & animates Havenhold kit dressing props, foliage, boats, lamps, and wear decals [REQ-P14-08][REQ-P14-14][REQ-P14-26]. */
import { getActiveTownLayout, pointInPolygon } from "@dc2d/content";
import {
  TILE_PX, generateChunkGroundDecals, generateChunkKitDressing,
  type DecalKind, type KitPlacement, type PointLightSpec,
} from "@dc2d/engine";
import { Sprite, Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";
import { getLoadedSpriteAsset } from "../../textures/spriteManifest.js";
import type { WorldLayers } from "../chunkProps.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";
import {
  mountAnchoredBunting, mountPlanterForPavedTree, redrawAnchoredBunting, type AnchoredBuntingEntry,
} from "./buntingRenderer.js";

export interface AnimatedKitEntry {
  readonly sprite: Sprite;
  readonly spec: KitPlacement;
  readonly baseX: number;
  readonly baseY: number;
  readonly phase: number;
  readonly fxKind?: "shimmer" | "steam";
}

export interface ChunkDressingMount {
  readonly sprites: readonly Sprite[];
  readonly animated: readonly AnimatedKitEntry[];
  readonly buntings: readonly AnchoredBuntingEntry[];
  readonly nightLights: readonly PointLightSpec[];
}

let cachedReflectionTex: Texture | null = null;
let cachedSteamTex: Texture | null = null;

function getWaterReflectionTex(): Texture {
  if (cachedReflectionTex) return cachedReflectionTex;
  const { canvas, ctx } = createPixelCanvas(12, 20);
  const g = ctx.createLinearGradient(0, 0, 0, 20);
  g.addColorStop(0, "rgba(255, 212, 118, 0.50)");
  g.addColorStop(0.5, "rgba(255, 184, 88, 0.25)");
  g.addColorStop(1, "rgba(255, 184, 88, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(3, 1, 6, 18);
  cachedReflectionTex = canvasToNearestTexture(canvas);
  return cachedReflectionTex;
}

function getSumpSteamTex(): Texture {
  if (cachedSteamTex) return cachedSteamTex;
  const { canvas, ctx } = createPixelCanvas(16, 16);
  const g = ctx.createRadialGradient(8, 8, 1, 8, 8, 7);
  g.addColorStop(0, "rgba(74, 224, 192, 0.40)");
  g.addColorStop(1, "rgba(74, 224, 192, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 16);
  cachedSteamTex = canvasToNearestTexture(canvas);
  return cachedSteamTex;
}

const DECAL_COLORS: Readonly<Record<DecalKind, readonly [string, string]>> = {
  moss: ["#4e7c38", "#355a27"],
  petal: ["#e45e8e", "#fba7c8"],
  leaf: ["#9e5f2e", "#c98a42"],
  puddle: ["rgba(62, 132, 168, 0.55)", "rgba(128, 206, 238, 0.45)"],
  crack: ["#3a3d45", "#5a5e68"],
  rut: ["rgba(62, 46, 32, 0.45)", "rgba(86, 66, 46, 0.35)"],
};

const decalTexCache = new Map<string, Texture>();

function paintDecalPixels(opts: { readonly ctx: CanvasRenderingContext2D; readonly kind: DecalKind; readonly variant: number; readonly c: readonly [string, string] }): void {
  const { ctx, kind, variant, c } = opts;
  const ox = (variant % 3) * 2;
  ctx.fillStyle = c[0];
  if (kind === "puddle") {
    ctx.fillRect(3, 5, 10, 5); ctx.fillRect(5, 4, 6, 7);
    ctx.fillStyle = c[1]; ctx.fillRect(5, 5, 4, 2);
  } else if (kind === "crack" || kind === "rut") {
    ctx.fillRect(1 + ox, 3, 8, 1); ctx.fillRect(5 + ox, 4, 1, 4);
    ctx.fillStyle = c[1]; ctx.fillRect(2, 9, 9, 1);
  } else {
    ctx.fillRect(3 + ox, 4, 2, 2); ctx.fillRect(9, 8, 2, 2); ctx.fillRect(6, 11, 2, 2);
    ctx.fillStyle = c[1]; ctx.fillRect(5, 6, 2, 1); ctx.fillRect(10, 5, 1, 2);
  }
}

function getDecalTexture(kind: DecalKind, variant: number): Texture {
  const key = `${kind}:${variant % 4}`;
  const hit = decalTexCache.get(key);
  if (hit) return hit;
  const { canvas, ctx } = createPixelCanvas(16, 16);
  paintDecalPixels({ ctx, kind, variant, c: DECAL_COLORS[kind] });
  const tex = canvasToNearestTexture(canvas);
  decalTexCache.set(key, tex);
  return tex;
}

function kitParentLayer(layer: KitPlacement["layer"], layers: WorldLayers) {
  if (layer === "canopy") return layers.canopy;
  return layer === "ground" ? layers.ground : layers.ysort;
}

function mountKitSprite(p: KitPlacement, layers: WorldLayers): { readonly sprite: Sprite; readonly anim?: AnimatedKitEntry } | null {
  const asset = getLoadedSpriteAsset(p.kitPath);
  if (!asset) return null;
  const sp = new Sprite(asset.texture);
  const centeredAnchor = p.kitPath.includes("prop-boat-") || p.kitPath.includes("bunting");
  const liftY = p.kitPath.includes("bunting") ? 26 : 0;
  sp.anchor.set(0.5, centeredAnchor ? 0.5 : 0.88);
  sp.scale.set(asset.scale);
  const bx = p.x * TILE_PX;
  const by = p.y * TILE_PX - p.elevation * ELEVATION_LIFT_PX - liftY;
  sp.position.set(bx, by);
  const baseZ = Math.round(p.y * TILE_PX);
  sp.zIndex = p.layer === "canopy" ? baseZ + 42 : baseZ + p.elevation * 2;
  kitParentLayer(p.layer, layers).addChild(sp);
  if (!p.anim) return { sprite: sp };
  const phase = (Math.abs(Math.round(p.x * 13 + p.y * 7)) % 17) * 0.37;
  return { sprite: sp, anim: { sprite: sp, spec: p, baseX: bx, baseY: by, phase } };
}

function isPointInTownDistrict(x: number, y: number, districtId: string): boolean {
  return getActiveTownLayout().zones.some(
    (z) => z.kind === "district" && z.district === districtId && pointInPolygon(x, y, z.polygon),
  );
}

const isCanalLamp = (p: KitPlacement): boolean =>
  Boolean(p.light) && isPointInTownDistrict(p.x, p.y, "canalside");

const isSumpVent = (p: KitPlacement): boolean =>
  isPointInTownDistrict(p.x, p.y, "the-sump") && (p.kitPath.includes("grate") || p.kitPath.includes("sump"));

function mountCanalOrSumpEffect(p: KitPlacement, layers: WorldLayers, out: { sprites: Sprite[]; animated: AnimatedKitEntry[] }): void {
  const phase = (Math.abs(Math.round(p.x * 13 + p.y * 7)) % 17) * 0.37;
  if (isCanalLamp(p)) {
    const sh = new Sprite(getWaterReflectionTex());
    sh.anchor.set(0.5, 0); sh.blendMode = "add"; sh.zIndex = -960;
    const sx = p.x * TILE_PX; const sy = (p.y + 0.35) * TILE_PX - p.elevation * ELEVATION_LIFT_PX;
    sh.position.set(sx, sy); layers.ground.addChild(sh);
    out.sprites.push(sh); out.animated.push({ sprite: sh, spec: p, baseX: sx, baseY: sy, phase, fxKind: "shimmer" });
  }
  if (isSumpVent(p)) {
    const st = new Sprite(getSumpSteamTex());
    st.anchor.set(0.5, 0.5); st.zIndex = Math.round(p.y * TILE_PX) + 12;
    const sx = p.x * TILE_PX; const sy = (p.y - 0.3) * TILE_PX - p.elevation * ELEVATION_LIFT_PX;
    st.position.set(sx, sy); layers.canopy.addChild(st);
    out.sprites.push(st); out.animated.push({ sprite: st, spec: p, baseX: sx, baseY: sy, phase, fxKind: "steam" });
  }
}

function mountDressingPlacement(opts: {
  readonly p: KitPlacement; readonly layers: WorldLayers;
  readonly sprites: Sprite[]; readonly animated: AnimatedKitEntry[];
  readonly buntings: AnchoredBuntingEntry[]; readonly nightLights: PointLightSpec[];
}): void {
  const { p, layers, sprites, animated, buntings, nightLights } = opts;
  if (p.span) {
    const span = mountAnchoredBunting(p, layers, sprites);
    if (span) buntings.push(span);
    return;
  }
  const mounted = mountKitSprite(p, layers);
  if (!mounted) return;
  const pot = mountPlanterForPavedTree(p, layers, mounted.sprite.zIndex);
  if (pot) sprites.push(pot);
  sprites.push(mounted.sprite);
  if (mounted.anim) animated.push(mounted.anim);
  mountCanalOrSumpEffect(p, layers, { sprites, animated });
  if (p.light) {
    nightLights.push({
      id: `lamp:${p.id}`, kind: "torch", x: p.x, y: p.y - 0.8 - p.elevation * 0.625,
      color: p.light.color, radiusPx: p.light.radiusPx, intensity: p.light.intensity,
    });
  }
}

export function mountChunkGoldenDressing(cx: number, cy: number, layers: WorldLayers): ChunkDressingMount {
  const sprites: Sprite[] = [];
  const animated: AnimatedKitEntry[] = [];
  const buntings: AnchoredBuntingEntry[] = [];
  const nightLights: PointLightSpec[] = [];

  for (const p of generateChunkKitDressing(cx, cy, { goldenBlockOnly: true })) {
    mountDressingPlacement({ p, layers, sprites, animated, buntings, nightLights });
  }
  for (const d of generateChunkGroundDecals(cx, cy, { goldenBlockOnly: true })) {
    const sp = new Sprite(getDecalTexture(d.kind, d.variant));
    sp.anchor.set(0.5, 0.5);
    sp.scale.set(0.5);
    sp.position.set(d.x * TILE_PX, d.y * TILE_PX - d.elevation * ELEVATION_LIFT_PX);
    sp.zIndex = -975;
    layers.ground.addChild(sp);
    sprites.push(sp);
  }
  return { sprites, animated, buntings, nightLights };
}

function stepSingleKitEntry(a: AnimatedKitEntry, timeSec: number): void {
  if (a.fxKind === "shimmer") {
    a.sprite.alpha = 0.45 + Math.sin(timeSec * 3.4 + a.phase) * 0.25;
    a.sprite.scale.x = 0.85 + Math.sin(timeSec * 2.1 + a.phase) * 0.25;
    return;
  }
  if (a.fxKind === "steam") {
    const cyc = (timeSec * 0.42 + a.phase) % 1;
    a.sprite.y = a.baseY - cyc * 16;
    a.sprite.alpha = Math.sin(cyc * Math.PI) * 0.48;
    return;
  }
  if (a.spec.anim === "sway") { a.sprite.rotation = Math.sin(timeSec * 1.4 + a.phase) * 0.035; return; }
  if (a.spec.anim === "bob") { a.sprite.y = a.baseY + Math.sin(timeSec * 1.9 + a.phase) * 1.4; return; }
  if (a.spec.anim === "drift") {
    const dx = Math.sin(timeSec * 0.28 + a.phase) * 28;
    a.sprite.x = a.baseX + dx;
    a.sprite.y = a.baseY + Math.cos(timeSec * 1.6 + a.phase) * 1.2;
    a.sprite.scale.x = (Math.cos(timeSec * 0.28 + a.phase) >= 0 ? 1 : -1) * Math.abs(a.sprite.scale.x);
  }
}

export function stepChunkGoldenDressing(mount: ChunkDressingMount, timeSec: number): void {
  for (const a of mount.animated) stepSingleKitEntry(a, timeSec);
  for (const b of mount.buntings) redrawAnchoredBunting(b, timeSec);
}

interface Bounds2D { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }

const inLightView = (l: PointLightSpec, vb?: Bounds2D | undefined): boolean =>
  !vb || (l.x >= vb.minX - 6 && l.x <= vb.maxX + 6 && l.y >= vb.minY - 6 && l.y <= vb.maxY + 6);

export function collectDressingNightLights(opts: {
  readonly mount: ChunkDressingMount;
  readonly dayPhase: number;
  readonly viewBounds?: Bounds2D | undefined;
  readonly lights: PointLightSpec[];
}): void {
  if (!(opts.dayPhase > 0.44 || opts.dayPhase < 0.04)) return;
  for (const l of opts.mount.nightLights) {
    if (opts.lights.length >= 24) return;
    if (inLightView(l, opts.viewBounds)) opts.lights.push(l);
  }
}

export function setChunkGoldenDressingVisible(mount: ChunkDressingMount, visible: boolean): void {
  for (const sp of mount.sprites) sp.visible = visible;
}

export function destroyChunkGoldenDressing(mount: ChunkDressingMount): void {
  for (const sp of mount.sprites) sp.destroy();
}
