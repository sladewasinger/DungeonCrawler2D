/** Camera rig setup, shader parameter updates, and follow/shake math extracted cleanly from WorldScene. */
import { QUALITY_PRESETS, type QualityPresetId } from "@dc2d/content";
import { TILE_PX, sampleDayNight, type PlayerSnapshot } from "@dc2d/engine";
import { Application, Container, Graphics, Rectangle } from "pixi.js";
import type { FoliageWindEffect } from "../shaders/foliageWindFilter.js";
import { getTilemapGlProgram } from "../shaders/tilemapMesh.js";
import { reportShaderDiagnostics } from "../shaders/shaderDiag.js";
import type { LightingSystem } from "../shaders/lightingSystem.js";
import type { WaterSurfaceEffect } from "../shaders/waterFilter.js";

const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|software|mesa offscreen/i;

export function isSoftwareRendererName(name: string): boolean {
  return SOFTWARE_RENDERER_RE.test(name);
}

function readUnmaskedRenderer(gl: WebGLRenderingContext): string {
  const dbg = gl.getExtension?.("WEBGL_debug_renderer_info") as { readonly UNMASKED_RENDERER_WEBGL: number } | null;
  return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "") : "";
}

export function isSoftwareWebGlRenderer(app: Application): boolean {
  const gl = (app.renderer as { readonly gl?: WebGLRenderingContext | undefined })?.gl;
  if (!gl || typeof gl.getParameter !== "function") return false;
  const renderer = String(gl.getParameter(gl.RENDERER) ?? "");
  return isSoftwareRendererName(renderer) || isSoftwareRendererName(readUnmaskedRenderer(gl));
}

export function resolveEffectiveScenePreset(software: boolean, qualityId: QualityPresetId): (typeof QUALITY_PRESETS)[QualityPresetId] {
  return software ? QUALITY_PRESETS.performance : QUALITY_PRESETS[qualityId];
}

export function resolveEffectiveResolution(software: boolean, maxDpr: number): number {
  if (software) return 0.5;
  return Math.min(maxDpr, typeof window !== "undefined" ? (window.devicePixelRatio || 1) : 1);
}

export function shouldRunLightingComposite(software: boolean, nightFactor: number): boolean {
  return !software || nightFactor > 0.08;
}

export function initSceneRendererScale(app: Application): boolean {
  const software = isSoftwareWebGlRenderer(app);
  if (software) {
    app.renderer.resolution = resolveEffectiveResolution(true, 1);
    app.resize();
  }
  return software;
}

export interface SceneCameraRig {
  readonly sceneRoot: Container;
  readonly cameras: readonly Container[];
  readonly filterHosts: readonly Container[];
  readonly layers: { readonly ground: Container; readonly water: Container; readonly grass: Container; readonly ysort: Container; readonly canopy: Container; readonly ceiling: Container };
  readonly emissiveCam: Container;
}

export function buildSceneCameraRig(opts: {
  readonly app: Application;
  readonly waterFilter: WaterSurfaceEffect["filter"];
  readonly grassFilter: FoliageWindEffect["filter"];
  readonly canopyFilter: FoliageWindEffect["filter"];
  readonly lightFilter: LightingSystem["filter"];
  readonly grassWindStrength: number;
}): SceneCameraRig {
  const [groundCam, waterCam, shadowCam, goreCam, grassCam, ysortCam, canopyCam, ceilingCam, emissiveCam] =
    Array.from({ length: 9 }, () => new Container());
  groundCam!.sortableChildren = true;
  ysortCam!.sortableChildren = true;
  ceilingCam!.sortableChildren = true;
  const cameras = [groundCam!, waterCam!, shadowCam!, goreCam!, grassCam!, ysortCam!, canopyCam!, ceilingCam!, emissiveCam!];
  const [waterHost, grassHost, canopyHost] = [new Container(), new Container(), new Container()];
  const sceneRoot = new Container();
  const filterHosts = opts.grassWindStrength > 0 ? [sceneRoot, waterHost, grassHost, canopyHost] : [sceneRoot, waterHost, canopyHost];
  waterHost.addChild(waterCam!); grassHost.addChild(grassCam!); canopyHost.addChild(canopyCam!);
  waterHost.filters = [opts.waterFilter];
  if (opts.grassWindStrength > 0) grassHost.filters = [opts.grassFilter];
  canopyHost.filters = [opts.canopyFilter];
  sceneRoot.filters = [opts.lightFilter];
  sceneRoot.addChild(groundCam!, waterHost, shadowCam!, goreCam!, grassHost, ysortCam!, canopyHost, ceilingCam!);
  opts.app.stage.addChild(sceneRoot, emissiveCam!);
  return {
    sceneRoot, cameras, filterHosts,
    layers: { ground: groundCam!, water: waterCam!, grass: grassCam!, ysort: ysortCam!, canopy: canopyCam!, ceiling: ceilingCam! },
    emissiveCam: emissiveCam!,
  };
}

export function reportWorldSceneShaders(opts: {
  readonly renderer: Application["renderer"];
  readonly water: WaterSurfaceEffect["filter"];
  readonly wind: FoliageWindEffect["filter"];
  readonly lighting: LightingSystem["filter"];
}): readonly string[] {
  return reportShaderDiagnostics(opts.renderer, [
    { name: "tilemap", glProgram: getTilemapGlProgram() },
    { name: "water", filter: opts.water },
    { name: "wind", filter: opts.wind },
    { name: "lighting", filter: opts.lighting },
  ]);
}

export function shouldSnapCamera(opts: {
  readonly initialized: boolean;
  readonly prevZoneId: string | null;
  readonly nextZoneId: string | undefined;
  readonly camX: number;
  readonly camY: number;
  readonly targetX: number;
  readonly targetY: number;
}): boolean {
  if (!opts.initialized || opts.prevZoneId !== (opts.nextZoneId ?? null)) return true;
  return Math.hypot(opts.targetX - opts.camX, opts.targetY - opts.camY) > 10;
}

export function stepCameraFollow(opts: {
  readonly local: PlayerSnapshot | undefined; readonly dt: number;
  readonly camX: number; readonly camY: number; readonly shakeMag: number; readonly shakeTime: number;
  readonly followLerpRate: number;
  readonly dialogueFocus?: { readonly x: number; readonly y: number } | null | undefined;
}): { readonly camX: number; readonly camY: number; readonly shakeMag: number; readonly shakeTime: number } {
  let { camX, camY, shakeMag, shakeTime } = opts;
  shakeTime += opts.dt;
  shakeMag *= Math.exp(-16 * opts.dt);
  if (shakeMag < 0.08) shakeMag = 0;
  const focus = opts.dialogueFocus && opts.local
    ? { x: (opts.local.x + opts.dialogueFocus.x) * 0.5, y: (opts.local.y + opts.dialogueFocus.y) * 0.5 + 0.95, elevation: opts.local.elevation }
    : opts.local;
  if (focus) {
    const follow = Math.min(1, opts.dt * opts.followLerpRate);
    camX += (focus.x - camX) * follow;
    camY += (focus.y - focus.elevation * 0.625 - camY) * follow;
  }
  return { camX, camY, shakeMag, shakeTime };
}

export interface ViewportProjectionInput {
  readonly screenW: number; readonly screenH: number;
  readonly rect: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
  readonly camX: number; readonly camY: number; readonly zoom: number;
}

export function projectScreenToWorldTile(opts: ViewportProjectionInput, client: { readonly x: number; readonly y: number }) {
  const sx = ((client.x - opts.rect.left) * opts.screenW) / Math.max(1, opts.rect.width);
  const sy = ((client.y - opts.rect.top) * opts.screenH) / Math.max(1, opts.rect.height);
  return { x: ((sx - opts.screenW * 0.5) / opts.zoom + opts.camX * TILE_PX) / TILE_PX, y: ((sy - opts.screenH * 0.5) / opts.zoom + opts.camY * TILE_PX) / TILE_PX };
}

export function projectWorldTileToScreen(opts: ViewportProjectionInput, world: { readonly wx: number; readonly wy: number; readonly elevPx: number }) {
  const sx = (world.wx * TILE_PX - opts.camX * TILE_PX) * opts.zoom + opts.screenW * 0.5;
  const sy = (world.wy * TILE_PX - world.elevPx - opts.camY * TILE_PX) * opts.zoom + opts.screenH * 0.5;
  return { x: opts.rect.left + (sx * opts.rect.width) / Math.max(1, opts.screenW), y: opts.rect.top + (sy * opts.rect.height) / Math.max(1, opts.screenH) };
}

export function syncWorldCameraContainers(opts: {
  readonly app: Application; readonly filterHosts: readonly Container[]; readonly cameras: readonly Container[];
  readonly camX: number; readonly camY: number; readonly zoom: number; readonly shakeMag: number; readonly shakeTime: number;
}): void {
  const sw = opts.app.screen.width;
  const sh = opts.app.screen.height;
  const sx = opts.shakeMag > 0 ? Math.sin(opts.shakeTime * 71) * opts.shakeMag : 0;
  const sy = opts.shakeMag > 0 ? Math.cos(opts.shakeTime * 59) * opts.shakeMag : 0;
  for (const host of opts.filterHosts) host.filterArea = (host.filterArea ?? new Rectangle()).copyFrom(opts.app.screen);
  for (const cam of opts.cameras) {
    cam.position.set(sw * 0.5 + sx, sh * 0.5 + sy);
    cam.pivot.set(opts.camX * TILE_PX, opts.camY * TILE_PX);
    cam.scale.set(opts.zoom);
  }
}

export function updateWorldSceneShaders(opts: {
  readonly app: Application; readonly camX: number; readonly camY: number; readonly zoom: number;
  readonly timeSec: number; readonly dayNight: ReturnType<typeof sampleDayNight>;
  readonly preset: (typeof QUALITY_PRESETS)[QualityPresetId];
  readonly waterEffect: WaterSurfaceEffect; readonly grassWind: FoliageWindEffect; readonly canopyWind: FoliageWindEffect;
  readonly grassWindStrength: number; readonly canopyWindStrength: number;
}): void {
  const worldOriginX = opts.camX * TILE_PX - (opts.app.screen.width * 0.5) / opts.zoom;
  const worldOriginY = opts.camY * TILE_PX - (opts.app.screen.height * 0.5) / opts.zoom;
  opts.waterEffect.update({ timeSec: opts.timeSec, enabled: opts.preset.waterShader, worldOriginX, worldOriginY, zoom: opts.zoom, dayNight: opts.dayNight });
  if (opts.grassWindStrength > 0) {
    opts.grassWind.update({ timeSec: opts.timeSec, windStrength: opts.preset.windShader ? opts.grassWindStrength : 0, worldOriginX, worldOriginY, zoom: opts.zoom });
  }
  opts.canopyWind.update({ timeSec: opts.timeSec, windStrength: opts.preset.windShader ? opts.canopyWindStrength : 0, worldOriginX, worldOriginY, zoom: opts.zoom });
}

export class ZoneTransitionCurtain {
  private readonly gfx = new Graphics();
  private lastZoneKey = "";
  private alpha = 0;

  constructor(stage: Container) {
    this.gfx.visible = false;
    stage.addChild(this.gfx);
  }

  step(opts: { readonly zoneKey: string; readonly w: number; readonly h: number; readonly dt: number }): void {
    if (this.lastZoneKey && this.lastZoneKey !== opts.zoneKey) this.alpha = 1;
    this.lastZoneKey = opts.zoneKey;
    if (this.alpha <= 0.01) { this.alpha = 0; this.gfx.visible = false; return; }
    this.alpha = Math.max(0, this.alpha - opts.dt * 4.5);
    this.gfx.visible = true;
    this.gfx.clear().rect(0, 0, opts.w, opts.h).fill({ color: 0x06080d, alpha: this.alpha });
  }
}
