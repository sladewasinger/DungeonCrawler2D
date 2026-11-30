/** Top-level PixiJS v8 overworld scene coordinating shaders, camera, and quality scaling. */
import { QUALITY_PRESETS, type QualityPresetId } from "@dc2d/content";
import {
  TILE_PX, WorldChunkCache, sampleDayNight, sampleMacroBiome,
  type CityNpcSnapshot, type CityProgressSnapshot, type FloorClockSnapshot, type GroundLootSnapshot, type PlayerSnapshot, type ProjectileSnapshot,
  type WorldChestSnapshot, type WorldEntitySnapshot, type WorldEvent, type WorldWebSnapshot,
} from "@dc2d/engine";
import { Application, Container } from "pixi.js";
import { normalizeViewportZoomToPref, resolveScreenZoomSpec, sanitizeCameraZoom, scalePrefZoomToViewport, stepViewportZoom } from "../../ui/settings/cameraZoom.js";
import { defaultQualityPreset } from "../../ui/settings/settingsPrefs.js";
import { CombatVfxLayer } from "../combat/combatVfx.js";
import type { CritterAudioSpecies } from "../../audio/creatures/synthAnimalSfx.js";
import { CritterFxLayer } from "./effects/critterFxLayer.js";
import { InteractionFxLayer } from "./effects/interactionFxLayer.js";
import { PLAYER_LEAVE_SMOKE_DURATION_SEC } from "../combat/combatVisualTuning.js";
import { HitboxDebugLayer } from "../combat/hitboxDebugLayer.js";
import type { GoreLevel } from "../combat/gore/gorePrefs.js";
import { GoreSystem } from "../combat/gore/goreSystem.js";
import { WebLayer } from "../combat/webs/webRenderer.js";
import { WorldPickupsRenderer } from "../combat/pickups/worldPickups.js";
import { CollapseStormLayer } from "./effects/collapseStormLayer.js";
import { HarvestFxLayer } from "../survival/harvestFxLayer.js";
import { PlacementGhostLayer, type PlacementGhostTarget } from "../survival/placementGhostLayer.js";
import { AmbientParticleLayer } from "../shaders/ambientParticles.js";
import { CastShadowLayer } from "../shaders/castShadows.js";
import { FoliageWindEffect } from "../shaders/foliageWindFilter.js";
import { LightingSystem } from "../shaders/lightingSystem.js";
import { WaterSurfaceEffect } from "../shaders/waterFilter.js";
import { createPropTextureSet } from "../textures/propTextures.js";
import { createTerrainTileAtlas } from "../textures/terrainTextures.js";
import { ChunkRenderer } from "./chunkRenderer.js";
import { AmbientTownsfolkLayer } from "./city/ambientTownsfolk.js";
import { warmTownChunksAndGpu, uploadCharacterTexturesGpu } from "./city/townWarmup.js";
import { ELEVATION_LIFT_PX } from "./cliffStrips.js";
import { CityNpcRenderer } from "./npcs/cityNpcRenderer.js";
import { HubNpcOverlay } from "./npcs/hubNpcOverlay.js";
import {
  ZoneTransitionCurtain, buildSceneCameraRig, initSceneRendererScale, projectScreenToWorldTile, projectWorldTileToScreen,
  reportWorldSceneShaders, resolveEffectiveResolution, resolveEffectiveScenePreset, shouldRunLightingComposite,
  shouldSnapCamera, stepCameraFollow, syncWorldCameraContainers, updateWorldSceneShaders,
} from "./sceneCamera.js";
import {
  applyWorldEventsBatch, bindSceneContextAndViewport, buildSceneFxSinks, collectActorParticleEmitters,
  collectWaterActors, estimateManagedTextureStats, nearestCampfireDist, nearestWaterDist, visibleCityNpcsForFrame, type SceneAudioDistances,
} from "./sceneHelpers.js";
export type { SceneAudioDistances } from "./sceneHelpers.js";
export interface SceneFrameInput {
  readonly dt: number; readonly timeSec: number; readonly dayPhase: number; readonly cache: WorldChunkCache;
  readonly players: readonly PlayerSnapshot[]; readonly localPlayerId: string;
  readonly projectiles?: readonly ProjectileSnapshot[]; readonly entities?: readonly WorldEntitySnapshot[];
  readonly chests?: readonly WorldChestSnapshot[]; readonly groundLoot?: readonly GroundLootSnapshot[];
  readonly webs?: WorldWebSnapshot | undefined; readonly events?: readonly WorldEvent[];
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined; readonly cityProgress?: CityProgressSnapshot | undefined;
  readonly cursorClient?: { readonly x: number; readonly y: number } | null | undefined;
  readonly ghostEnabled?: boolean | undefined; readonly floorState?: FloorClockSnapshot | undefined;
}

const CAMERA_TUNING = { defaultZoom: 4.0, minZoom: 2.0, maxZoom: 8.0, followLerpRate: 9, hitstopTimeScale: 0.12, grassWindStrength: 0, canopyWindStrength: 0.9 } as const;

export class WorldScene {
  private readonly cameras: readonly Container[];
  private readonly filterHosts: readonly Container[];
  private readonly ysortLayer: Container;
  private readonly waterEffect = new WaterSurfaceEffect();
  private readonly grassWind = new FoliageWindEffect();
  private readonly canopyWind = new FoliageWindEffect();
  private readonly castShadows = new CastShadowLayer();
  private readonly particles = new AmbientParticleLayer();
  private readonly gore = new GoreSystem();
  private readonly webLayer = new WebLayer();
  private readonly stormLayer = new CollapseStormLayer();
  private readonly pickups: WorldPickupsRenderer;
  private readonly vfx = new CombatVfxLayer();
  private readonly critterFx = new CritterFxLayer();
  private readonly interactionFx = new InteractionFxLayer();
  private readonly harvestFx = new HarvestFxLayer();
  private readonly hubNpcs = new HubNpcOverlay();
  private readonly cityNpcs = new CityNpcRenderer();
  private readonly ambientLife = new AmbientTownsfolkLayer();
  private readonly zoneCurtain: ZoneTransitionCurtain;
  private readonly placementGhost: PlacementGhostLayer;
  private readonly hitboxDebug = new HitboxDebugLayer();
  private readonly lighting: LightingSystem;
  private readonly chunks: ChunkRenderer;
  private readonly shaderErrors: readonly string[];
  private webglContextLost = false;
  private interactHandler: ((lootId?: string) => void) | null = null;
  private qualityId: QualityPresetId = defaultQualityPreset();
  private readonly softwareRenderer: boolean;
  private camX = 0.5; private camY = 0.5;
  private cameraInitialized = false; private lastCameraZoneId: string | null = null;
  private shakeMag = 0; private shakeTime = 0;
  private zoomPref: number = 4.0; private dialogueFocus: { readonly x: number; readonly y: number } | null = null;
  private dialogueZoomMult = 1;
  private canvasRect = { left: 0, top: 0, width: 1, height: 1 };
  private readonly unbindViewportSync: () => void;

  private constructor(private readonly app: Application, host: HTMLElement) {
    this.softwareRenderer = initSceneRendererScale(app);
    this.lighting = new LightingSystem(app.screen.width, app.screen.height, resolveEffectiveResolution(this.softwareRenderer, 1));
    const rig = buildSceneCameraRig({
      app, waterFilter: this.waterEffect.filter, grassFilter: this.grassWind.filter,
      canopyFilter: this.canopyWind.filter, lightFilter: this.lighting.filter, grassWindStrength: CAMERA_TUNING.grassWindStrength,
    });
    this.cameras = rig.cameras; this.filterHosts = rig.filterHosts; this.ysortLayer = rig.layers.ysort;
    this.zoneCurtain = new ZoneTransitionCurtain(app.stage);
    rig.cameras[2]!.addChild(this.castShadows.container);
    this.pickups = new WorldPickupsRenderer(host, (lootId) => this.interactHandler?.(lootId));
    rig.cameras[3]!.addChild(this.gore.decalLayer, this.webLayer.container, this.stormLayer.root);
    this.placementGhost = new PlacementGhostLayer(host);
    this.configureGoreLayers(rig.layers.ysort);
    rig.emissiveCam.addChild(this.particles.container, this.vfx.container, this.harvestFx.container, this.hubNpcs.container, this.placementGhost.container, this.gore.sparkLayer, this.hitboxDebug.container, this.critterFx.container, this.interactionFx.container);
    const props = createPropTextureSet();
    this.pickups.setHdWoodChests({ closed: props.woodChestClosed, open: props.woodChestOpen });
    this.chunks = new ChunkRenderer(rig.layers, { terrain: createTerrainTileAtlas(), props });
    this.harvestFx.setPropLookup((id) => this.chunks.findMountedProp(id));
    this.harvestFx.setTreeLandHandler((o) => this.interactionFx.spawnTreeLandDust(o.x, o.y, o.elev));
    this.shaderErrors = reportWorldSceneShaders({ renderer: app.renderer, water: this.waterEffect.filter, wind: this.canopyWind.filter, lighting: this.lighting.filter });
    this.unbindViewportSync = bindSceneContextAndViewport({
      canvas: app.canvas, onContextLoss: (lost) => { this.webglContextLost = lost; }, onRectSync: () => { const r = this.app.canvas.getBoundingClientRect(); this.canvasRect = { left: r.left, top: r.top, width: r.width, height: r.height }; },
    });
  }

  private configureGoreLayers(ysortCam: Container): void {
    this.gore.attachElevatedLayer(ysortCam); this.gore.particleLayer.zIndex = 100_000;
    ysortCam.addChild(this.pickups.targetHighlight, this.pickups.container, this.gore.particleLayer);
    const preset = resolveEffectiveScenePreset(this.softwareRenderer, this.qualityId);
    this.gore.setQualityBudget({ maxDecals: preset.maxGoreDecals, maxGoreParticles: preset.maxGoreParticles });
  }
  static async mount(host: HTMLElement): Promise<WorldScene> {
    const app = new Application(); const initPreset = QUALITY_PRESETS[defaultQualityPreset()];
    await app.init({ resizeTo: host, preference: "webgl", antialias: false, roundPixels: true, autoStart: false, backgroundColor: 0x0d131a, resolution: Math.min(initPreset.maxDpr, window.devicePixelRatio || 1), autoDensity: true });
    host.appendChild(app.canvas); return new WorldScene(app, host);
  }
  cyclePlacementRotation(): number { return this.placementGhost.cycleRotation(); }
  currentPlacementTarget(): PlacementGhostTarget | null { return this.placementGhost.currentTarget(); }
  setInteractHandler(cb: (lootId?: string) => void): void { this.interactHandler = cb; }
  setGoreLevel(level: GoreLevel): void { this.gore.setGoreLevel(level); }
  setShowHitboxes(enabled: boolean): void { this.hitboxDebug.setEnabled(enabled); }
  setQualityPreset(presetId: QualityPresetId): void {
    this.qualityId = presetId; const preset = resolveEffectiveScenePreset(this.softwareRenderer, presetId);
    this.app.renderer.resolution = resolveEffectiveResolution(this.softwareRenderer, preset.maxDpr); this.app.resize();
    this.gore.setQualityBudget({ maxDecals: preset.maxGoreDecals, maxGoreParticles: preset.maxGoreParticles });
  }
  qualityPreset(): QualityPresetId { return this.qualityId; }
  currentZoom(): number { return scalePrefZoomToViewport(this.zoomPref, resolveScreenZoomSpec(this.app.screen.width, this.app.screen.height)); }
  getDiagnosticState() {
    const tex = estimateManagedTextureStats("managedTextures" in this.app.renderer.texture ? this.app.renderer.texture : {});
    return { canvasWidth: this.app.screen.width, canvasHeight: this.app.screen.height, chunkCount: this.chunks.mountedCount(), shaderErrors: this.shaderErrors, webglContextLost: this.webglContextLost, ...tex };
  }
  isZoomLocked(): boolean { return this.dialogueFocus !== null; }
  hasActivePrompt(): boolean { return this.pickups.hasActivePrompt(); }
  activeInteractPrompt() { return this.pickups.activeInteractPrompt(); }
  hitsActivePromptTarget(world: { readonly x: number; readonly y: number }): boolean { return this.pickups.hitsActivePromptTarget(world); }
  triggerCritterReaction(opts: { readonly species: CritterAudioSpecies; readonly x: number; readonly y: number; readonly elevation: number }): void { this.critterFx.spawnReaction(opts); }
  triggerDoorKnockFx(opts: { readonly x: number; readonly y: number; readonly elevation: number }): void { this.interactionFx.spawnDoorKnock(opts.x, opts.y, opts.elevation); }
  triggerDoorTransitionFx(opts: { readonly x: number; readonly y: number; readonly elevation: number }): void { this.interactionFx.spawnDoorPuff(opts.x, opts.y, opts.elevation); }
  triggerRelicRevealFx(opts: { readonly playerId: string; readonly x: number; readonly y: number; readonly elevation: number }): void {
    this.interactionFx.spawnRelicReveal(opts); this.chunks.findPlayerView(opts.playerId)?.triggerRelicLift(performance.now() / 1000);
  }
  triggerUseCompleteFx(opts: { readonly x: number; readonly y: number; readonly elevation: number; readonly accent?: number }): void { this.interactionFx.spawnUseComplete(opts); }
  setLocalItemUseAnim(playerId: string, anim: { readonly kind: "bandage" | "eat" | "drink"; readonly progress: number } | null): void { this.chunks.findPlayerView(playerId)?.setItemUsePose(anim); }
  zoomBaseline(): number { return resolveScreenZoomSpec(this.app.screen.width, this.app.screen.height).baseline; }
  normalizedZoomPref(): number { return this.zoomPref; }
  setZoom(zoom: number): void { if (!this.dialogueFocus) this.zoomPref = sanitizeCameraZoom(zoom); }
  adjustZoom(factor: number): void { if (this.dialogueFocus) return; const spec = resolveScreenZoomSpec(this.app.screen.width, this.app.screen.height); this.zoomPref = normalizeViewportZoomToPref(stepViewportZoom(this.currentZoom(), factor, spec), spec); }
  setDialogueFocus(target: { readonly x: number; readonly y: number } | null): void { this.dialogueFocus = target; }
  screenToWorldTile(clientX: number, clientY: number) { return projectScreenToWorldTile({ screenW: this.app.screen.width, screenH: this.app.screen.height, rect: this.canvasRect, camX: this.camX, camY: this.camY, zoom: this.currentZoom() * this.dialogueZoomMult }, { x: clientX, y: clientY }); }
  worldTileToScreen(wx: number, wy: number, elev = 0) { return projectWorldTileToScreen({ screenW: this.app.screen.width, screenH: this.app.screen.height, rect: this.canvasRect, camX: this.camX, camY: this.camY, zoom: this.currentZoom() * this.dialogueZoomMult }, { wx, wy, elevPx: elev * ELEVATION_LIFT_PX }); }
  dispose(): void { this.unbindViewportSync(); }
  warmTownAndGpu(cache: WorldChunkCache, onProgress?: (ratio: number) => void): Promise<boolean> { return warmTownChunksAndGpu({ app: this.app, chunks: this.chunks, cache, onProgress }); }
  uploadCharacterTextures(): Promise<void> { return uploadCharacterTexturesGpu(this.app); }

  renderFrame(input: SceneFrameInput): SceneAudioDistances {
    const preset = resolveEffectiveScenePreset(this.softwareRenderer, this.qualityId);
    const local = input.players.find((p) => p.id === input.localPlayerId) ?? input.players[0];
    this.syncEvents(input, local);
    const simDt = this.vfx.consumeHitstop(input.dt) ? input.dt * CAMERA_TUNING.hitstopTimeScale : input.dt;
    const targetDlgMult = this.dialogueFocus ? Math.max(1.85, 7.6 / Math.max(2, this.currentZoom())) : 1;
    this.dialogueZoomMult += (targetDlgMult - this.dialogueZoomMult) * Math.min(1, input.dt * 7.5);
    this.followTarget(local, input.dt, input.cache.zoneId);
    this.syncCameraContainers();
    this.chunks.syncVisibleChunks(input.cache, { x: this.camX, y: this.camY, radius: preset.chunkRadius });
    const z = this.currentZoom() * this.dialogueZoomMult;
    const halfX = (this.app.screen.width * 0.5) / (z * TILE_PX); const halfY = (this.app.screen.height * 0.5) / (z * TILE_PX);
    const viewBounds = { minX: this.camX - halfX, maxX: this.camX + halfX, minY: this.camY - halfY, maxY: this.camY + halfY };
    const { lights, campfires, casters } = this.chunks.syncPlayersAndAtmosphere({
      cache: input.cache, players: input.players, entities: input.entities ?? [], localPlayerId: input.localPlayerId,
      viewBounds, timeSec: input.timeSec, dayPhase: input.dayPhase, dt: input.dt,
      camPx: { x: this.camX * TILE_PX, y: this.camY * TILE_PX },
    });
    this.cityNpcs.sync({ ysortLayer: this.ysortLayer, cache: input.cache, npcs: visibleCityNpcsForFrame(input), timeSec: input.timeSec, viewBounds });
    this.ambientLife.sync({ ysortLayer: this.ysortLayer, cache: input.cache, localPlayer: local, timeSec: input.timeSec, inTown: input.cache.zoneId === "overworld" && input.cache.getFloorNumber() === 1 });
    this.renderEffectsAndLighting({ input, local, simDt, lights, campfires, casters, preset });
    this.zoneCurtain.step({ zoneKey: input.cache.zoneId ?? "overworld", w: this.app.screen.width, h: this.app.screen.height, dt: input.dt });
    this.app.render();
    return { campfireDist: nearestCampfireDist(campfires, local), waterDist: nearestWaterDist(input.cache, local) };
  }

  private renderEffectsAndLighting(opts: {
    readonly input: SceneFrameInput; readonly local: PlayerSnapshot | undefined; readonly simDt: number;
    readonly lights: ReturnType<ChunkRenderer["syncPlayersAndAtmosphere"]>["lights"]; readonly campfires: ReturnType<ChunkRenderer["syncPlayersAndAtmosphere"]>["campfires"];
    readonly casters: ReturnType<ChunkRenderer["syncPlayersAndAtmosphere"]>["casters"]; readonly preset: (typeof QUALITY_PRESETS)[QualityPresetId];
  }): void {
    const { input, local, simDt, lights, campfires, casters, preset } = opts;
    const z = this.currentZoom() * this.dialogueZoomMult;
    const cursorWorld = input.cursorClient ? this.screenToWorldTile(input.cursorClient.x, input.cursorClient.y) : undefined;
    this.pickups.sync({ chests: input.chests ?? [], groundLoot: input.groundLoot ?? [], local, cache: input.cache, cityNpcs: visibleCityNpcsForFrame(input), cityProgress: input.cityProgress, projectWorld: (wx, wy, elev) => this.worldTileToScreen(wx, wy, elev), cursorWorld, suppressPrompt: input.ghostEnabled === false, timeSec: input.timeSec });
    this.hubNpcs.sync(input.cache, local);
    this.placementGhost.sync({ heldItem: local?.heldItem, player: local, cache: input.cache, cursorWorld, visible: input.ghostEnabled !== false });
    const dayNight = sampleDayNight(input.dayPhase);
    this.castShadows.update(casters, dayNight);
    updateWorldSceneShaders({ app: this.app, camX: this.camX, camY: this.camY, zoom: z, timeSec: input.timeSec, dayNight, preset, waterEffect: this.waterEffect, grassWind: this.grassWind, canopyWind: this.canopyWind, grassWindStrength: CAMERA_TUNING.grassWindStrength, canopyWindStrength: CAMERA_TUNING.canopyWindStrength });
    this.stepSceneParticlesAndGore({ input, local, simDt, lights, campfires, dayNight, preset, entities: input.entities ?? [] });
    this.lighting.renderPass({ renderer: this.app.renderer, width: this.app.screen.width, height: this.app.screen.height, lightmapScale: preset.lightmapScale, timeSec: input.timeSec, dayNight, camera: { x: this.camX, y: this.camY, zoom: z }, lights, godRaysEnabled: preset.godRays, enabled: shouldRunLightingComposite(this.softwareRenderer, dayNight.nightFactor) });
  }
  private stepSceneParticlesAndGore(opts: {
    readonly input: SceneFrameInput; readonly local: PlayerSnapshot | undefined; readonly simDt: number;
    readonly lights: ReturnType<ChunkRenderer["syncPlayersAndAtmosphere"]>["lights"]; readonly campfires: ReturnType<ChunkRenderer["syncPlayersAndAtmosphere"]>["campfires"];
    readonly dayNight: ReturnType<typeof sampleDayNight>; readonly preset: (typeof QUALITY_PRESETS)[QualityPresetId]; readonly entities: readonly WorldEntitySnapshot[];
  }): void {
    const { input, local, simDt, lights, campfires, dayNight, preset, entities } = opts;
    this.gore.setTileSampler(input.cache); this.gore.stepBleedDrips(input.players, entities, simDt);
    this.gore.stepFootprints(input.players, entities); this.gore.step(simDt);
    this.webLayer.sync(input.webs, simDt, input.timeSec);
    this.stormLayer.sync({ clock: input.floorState, cameraX: this.camX, cameraY: this.camY, timeSec: input.timeSec });
    this.vfx.step({ dt: simDt, projectiles: input.projectiles ?? [], players: input.players, local });
    this.critterFx.step(simDt); this.interactionFx.step(simDt); this.harvestFx.step(simDt);
    this.hitboxDebug.render({ cache: input.cache, local, players: input.players, entities, projectiles: input.projectiles ?? [] });
    const emitters = collectActorParticleEmitters(input.players, entities);
    this.particles.step({ dt: simDt, timeSec: input.timeSec, dayNight, center: { x: this.camX, y: this.camY }, biome: sampleMacroBiome(input.cache.worldSeed, this.camX, this.camY), maxParticles: preset.maxParticles, campfires, torches: lights.filter((l) => l.kind === "torch"), waterActors: collectWaterActors(input.players, entities), ...emitters });
  }

  private dispatchForageArcEvents(events: readonly WorldEvent[], local: PlayerSnapshot | undefined): void {
    if (!local) return;
    for (const ev of events) if (ev.kind === "harvestBreak" && ev.comboStep === 3 && ev.subtitle) this.interactionFx.spawnForageArc({ fromX: ev.x, fromY: ev.y, toX: local.x, toY: local.y, elevation: local.elevation, itemId: ev.subtitle, label: ev.label });
  }

  private syncEvents(input: SceneFrameInput, local: PlayerSnapshot | undefined): void {
    const events = input.events ?? [];
    if (events.length === 0) return;
    this.dispatchForageArcEvents(events, local); this.vfx.handleEvents(events, input.localPlayerId, input.players);
    this.harvestFx.handleEvents(events, input.players, local?.elevation ?? 0);
    const sinks = buildSceneFxSinks({ particles: this.particles, gore: this.gore, cache: input.cache });
    const shake = applyWorldEventsBatch({ events, localId: input.localPlayerId, entities: input.entities, local, leaveSmokeDur: PLAYER_LEAVE_SMOKE_DURATION_SEC, sinks });
    if (shake > 0) this.shakeMag = Math.max(this.shakeMag, shake);
  }
  private followTarget(local: PlayerSnapshot | undefined, dt: number, zoneId?: string | undefined): void {
    const zId = zoneId ?? "overworld";
    if (local && shouldSnapCamera({ initialized: this.cameraInitialized, prevZoneId: this.lastCameraZoneId, nextZoneId: zId, camX: this.camX, camY: this.camY, targetX: local.x, targetY: local.y - local.elevation * 0.625 })) {
      this.camX = local.x; this.camY = local.y - local.elevation * 0.625;
      this.cameraInitialized = true; this.lastCameraZoneId = zId; return;
    }
    const next = stepCameraFollow({ local, dt, camX: this.camX, camY: this.camY, shakeMag: this.shakeMag, shakeTime: this.shakeTime, followLerpRate: CAMERA_TUNING.followLerpRate, dialogueFocus: this.dialogueFocus });
    this.camX = next.camX; this.camY = next.camY; this.shakeMag = next.shakeMag; this.shakeTime = next.shakeTime;
  }
  private syncCameraContainers(): void { syncWorldCameraContainers({ app: this.app, filterHosts: this.filterHosts, cameras: this.cameras, camX: this.camX, camY: this.camY, zoom: this.currentZoom() * this.dialogueZoomMult, shakeMag: this.shakeMag, shakeTime: this.shakeTime }); }
}
