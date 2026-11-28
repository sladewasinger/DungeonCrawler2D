/** Live PixiJS v8 WebGL2 town viewport reusing exact game ChunkRenderer, shaders, lighting, and manifest assets. */
import { QUALITY_PRESETS, type LayoutPoint } from "@dc2d/content";
import {
  CHUNK_SIZE, TILE_PX, WorldChunkCache, sampleDayNight,
} from "@dc2d/engine";
import { Application, type Container } from "pixi.js";
import { CastShadowLayer } from "../../render/shaders/castShadows.js";
import { FoliageWindEffect } from "../../render/shaders/foliageWindFilter.js";
import { LightingSystem } from "../../render/shaders/lightingSystem.js";
import { WaterSurfaceEffect } from "../../render/shaders/waterFilter.js";
import { createPropTextureSet } from "../../render/textures/propTextures.js";
import { getLoadedSpriteAsset, preloadSpriteManifest } from "../../render/textures/spriteManifest.js";
import { createTerrainTileAtlas, type TerrainTileAtlas } from "../../render/textures/terrainTextures.js";
import { ChunkRenderer } from "../../render/world/chunkRenderer.js";
import {
  buildSceneCameraRig, projectScreenToWorldTile, syncWorldCameraContainers, updateWorldSceneShaders,
} from "../../render/world/sceneCamera.js";
import { OverlayRenderer, type OverlayRenderState } from "./overlayRenderer.js";

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 8.0;

export class TownViewport {
  readonly cache = new WorldChunkCache(1337, { zoneId: "overworld", floorNumber: 1, maxCachedChunks: 64 });
  readonly overlays = new OverlayRenderer();
  private readonly cameras: readonly Container[];
  private readonly filterHosts: readonly Container[];
  private readonly waterEffect = new WaterSurfaceEffect();
  private readonly grassWind = new FoliageWindEffect();
  private readonly canopyWind = new FoliageWindEffect();
  private readonly castShadows = new CastShadowLayer();
  private readonly lighting: LightingSystem;
  private readonly terrainAtlasData = createTerrainTileAtlas();
  private readonly chunks: ChunkRenderer;
  private camX = -4;
  private camY = -8;
  private zoom = 1.6;
  private dayPhase = 0.5;
  private rect = { left: 0, top: 0, width: 1, height: 1 };
  private readonly resizeObserver: ResizeObserver;
  private rafId = 0;
  private framesPending = 2;
  private ghostTimeSec = 0;
  private ghostLastMs = performance.now();
  private readonly pendingInvalidChunks: [number, number][] = [];
  private disposed = false;

  private constructor(private readonly app: Application, private readonly host: HTMLElement) {
    this.lighting = new LightingSystem(app.screen.width, app.screen.height);
    const rig = buildSceneCameraRig({
      app,
      waterFilter: this.waterEffect.filter,
      grassFilter: this.grassWind.filter,
      canopyFilter: this.canopyWind.filter,
      lightFilter: this.lighting.filter,
      grassWindStrength: 0,
    });
    this.waterEffect.filter.enabled = false;
    this.grassWind.filter.enabled = false;
    this.canopyWind.filter.enabled = false;
    this.cameras = rig.cameras;
    this.filterHosts = [rig.sceneRoot];
    for (const h of rig.filterHosts) if (h !== rig.sceneRoot) h.filters = null;
    rig.cameras[2]!.addChild(this.castShadows.container);
    rig.emissiveCam.addChild(this.overlays.root);
    this.chunks = new ChunkRenderer(rig.layers, { terrain: this.terrainAtlasData, props: createPropTextureSet() });
    this.syncRect();
    window.addEventListener("resize", this.syncRect);
    this.resizeObserver = new ResizeObserver(this.syncRect);
    this.resizeObserver.observe(this.host);
  }

  static async mount(host: HTMLElement): Promise<TownViewport> {
    await preloadSpriteManifest({ includePlayer: false });
    const app = new Application();
    await app.init({
      resizeTo: host,
      preference: "webgl",
      antialias: false,
      roundPixels: true,
      autoStart: false,
      backgroundColor: 0x0b1118,
      resolution: Math.min(1.5, window.devicePixelRatio || 1),
      autoDensity: true,
    });
    host.appendChild(app.canvas);
    return new TownViewport(app, host);
  }

  canvas(): HTMLCanvasElement { return this.app.canvas; }
  terrainAtlas(): TerrainTileAtlas { return this.terrainAtlasData; }
  isClientPointInCanvas(clientX: number, clientY: number): boolean {
    const r = this.app.canvas.getBoundingClientRect();
    return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  }
  currentZoom(): number { return this.zoom; }
  currentDayPhase(): number { return this.dayPhase; }
  requestRender(frames = 1): void { this.framesPending = Math.max(this.framesPending, frames); }
  setDayPhase(phase: number): void { this.dayPhase = Math.max(0, Math.min(1, phase)); this.requestRender(); }
  invalidateChunks(coords: readonly (readonly [number, number])[]): void {
    for (const [cx, cy] of coords) this.pendingInvalidChunks.push([cx, cy]);
    this.requestRender(2);
  }
  invalidateAllTownChunks(): void {
    const all: [number, number][] = [];
    for (let cy = -2; cy <= 1; cy++) for (let cx = -2; cx <= 1; cx++) all.push([cx, cy]);
    this.invalidateChunks(all);
  }

  syncRect = (): void => {
    if (this.disposed) return;
    if (this.host.clientWidth > 0 && this.host.clientHeight > 0) {
      this.app.resize();
    }
    const r = this.app.canvas.getBoundingClientRect();
    this.rect = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
    this.requestRender();
  };

  screenToWorld(clientX: number, clientY: number): LayoutPoint {
    const r = this.app.canvas.getBoundingClientRect();
    this.rect = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
    const p = projectScreenToWorldTile(
      { screenW: this.app.screen.width, screenH: this.app.screen.height, rect: this.rect, camX: this.camX, camY: this.camY, zoom: this.zoom },
      { x: clientX, y: clientY },
    );
    return [p.x, p.y];
  }

  panByScreenDelta(dxPx: number, dyPx: number): void {
    const scale = (this.app.screen.width / this.rect.width) / (this.zoom * TILE_PX);
    this.camX -= dxPx * scale;
    this.camY -= dyPx * scale;
    this.requestRender();
  }

  zoomAtClientPoint(clientX: number, clientY: number, factor: number): void {
    const before = this.screenToWorld(clientX, clientY);
    this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this.zoom * factor));
    const after = this.screenToWorld(clientX, clientY);
    this.camX += before[0] - after[0];
    this.camY += before[1] - after[1];
    this.requestRender();
  }

  focusWorld(wx: number, wy: number, nextZoom?: number): void {
    this.camX = wx;
    this.camY = wy;
    if (nextZoom !== undefined) this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    this.requestRender();
  }

  startLoop(getOverlayState: () => OverlayRenderState, isAnimating?: () => boolean): void {
    const tick = (nowMs: number): void => {
      if (this.disposed) return;
      const animating = Boolean(isAnimating?.());
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.ghostLastMs) / 1000));
      this.ghostLastMs = nowMs;
      if (animating) this.ghostTimeSec += dt;
      if (animating || this.framesPending > 0 || this.pendingInvalidChunks.length > 0) {
        if (this.pendingInvalidChunks.length > 0) {
          this.cache.invalidateChunks(this.pendingInvalidChunks.splice(0, this.pendingInvalidChunks.length));
        }
        this.framesPending = Math.max(0, this.framesPending - 1);
        this.renderOnce(0, 0, getOverlayState());
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  renderOnce(timeSec: number, dt: number, overlayState: OverlayRenderState): void {
    syncWorldCameraContainers({
      app: this.app, filterHosts: this.filterHosts, cameras: this.cameras,
      camX: this.camX, camY: this.camY, zoom: this.zoom, shakeMag: 0, shakeTime: 0,
    });
    const halfX = (this.app.screen.width * 0.5) / (this.zoom * TILE_PX);
    const halfY = (this.app.screen.height * 0.5) / (this.zoom * TILE_PX);
    const chunkRadius = Math.min(3, Math.max(2, Math.ceil(Math.max(halfX, halfY) / CHUNK_SIZE) + 1));
    this.chunks.syncVisibleChunks(this.cache, { x: this.camX, y: this.camY, radius: chunkRadius, immediate: true });
    const viewBounds = { minX: this.camX - halfX, maxX: this.camX + halfX, minY: this.camY - halfY, maxY: this.camY + halfY };
    const { lights, casters } = this.chunks.syncPlayersAndAtmosphere({
      cache: this.cache, players: [], viewBounds, timeSec, dayPhase: this.dayPhase, dt,
      camPx: { x: this.camX * TILE_PX, y: this.camY * TILE_PX },
    });
    const dayNight = sampleDayNight(this.dayPhase);
    const preset = { ...QUALITY_PRESETS.high, lightmapScale: 0.25, waterShader: false, windShader: false };
    this.castShadows.update(casters, dayNight);
    updateWorldSceneShaders({
      app: this.app, camX: this.camX, camY: this.camY, zoom: this.zoom,
      timeSec: 0, dayNight, preset,
      waterEffect: this.waterEffect, grassWind: this.grassWind, canopyWind: this.canopyWind,
      grassWindStrength: 0, canopyWindStrength: 0,
    });
    this.lighting.renderPass({
      renderer: this.app.renderer, width: this.app.screen.width, height: this.app.screen.height,
      lightmapScale: preset.lightmapScale, timeSec: 0, dayNight,
      camera: { x: this.camX, y: this.camY, zoom: this.zoom }, lights, godRaysEnabled: false,
    });
    this.overlays.sync(overlayState, this.ghostTimeSec);
    this.app.render();
  }

  manifestLookup = (key: string) => getLoadedSpriteAsset(key);

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    window.removeEventListener("resize", this.syncRect);
    this.app.destroy(true);
    this.host.replaceChildren();
  }
}
