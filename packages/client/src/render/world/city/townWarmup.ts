/** Boot-time GPU texture upload & Floor 1 Newbury chunk pre-warming to eliminate first-visit town frame hitches. */
import type { InteriorId } from "@dc2d/contracts";
import { CHUNK_SIZE, chunkKey, isHavenholdCityChunk, type PointLightSpec, type WorldChunkCache } from "@dc2d/engine";
import { Texture, type Application } from "pixi.js";
import type { ShadowCaster } from "../../shaders/castShadows.js";
import { getAllCachedCharacterTextures } from "../../character/characterSprites.js";
import { getAllLoadedSpriteAssets, type LoadedSpriteAnimations } from "../../textures/spriteManifest.js";
import type { TerrainTileAtlas } from "../../textures/terrainTextures.js";
import type { MountedChunk, WorldLayers } from "../chunkProps.js";
import type { ChunkRenderer } from "../chunkRenderer.js";
import { bakeElevatedChunkRowSlice, type ElevatedRowStrip } from "../cliffStrips.js";
import { destroyGoldenBuildings, mountChunkGoldenBuildings, setGoldenBuildingsVisible } from "./cityBuildingLayer.js";
import { destroyChunkGoldenDressing, mountChunkGoldenDressing, setChunkGoldenDressingVisible } from "./cityDressingLayer.js";
import { mountInteriorFurnishings } from "./interiorFurnishingLayer.js";
import { mountInteriorShell } from "./interiorShellLayer.js";

export interface TileBounds { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }

const CHUNK_VISUAL_CULL_PAD_TILES = 14;

const overlapsBounds = (q: { readonly x: number; readonly y: number; readonly b: TileBounds; readonly pad: number }): boolean =>
  q.x >= q.b.minX - q.pad && q.x <= q.b.maxX + q.pad && q.y >= q.b.minY - q.pad && q.y <= q.b.maxY + q.pad;

function chunkOverlapsBounds(q: { readonly cx: number; readonly cy: number; readonly b: TileBounds; readonly pad: number }): boolean {
  const minTx = q.cx * CHUNK_SIZE;
  const minTy = q.cy * CHUNK_SIZE;
  return minTx + CHUNK_SIZE >= q.b.minX - q.pad && minTx <= q.b.maxX + q.pad
    && minTy + CHUNK_SIZE >= q.b.minY - q.pad && minTy <= q.b.maxY + q.pad;
}

export function isChunkInVisualBounds(cx: number, cy: number, vb: TileBounds | undefined): boolean {
  return !vb || chunkOverlapsBounds({ cx, cy, b: vb, pad: CHUNK_VISUAL_CULL_PAD_TILES });
}

export function appendVisibleChunkLights(chunk: MountedChunk, vb: TileBounds | undefined, out: { readonly lights: PointLightSpec[]; readonly campfires: PointLightSpec[] }): void {
  if (vb && !chunkOverlapsBounds({ cx: chunk.cx, cy: chunk.cy, b: vb, pad: 10 })) return;
  for (const light of chunk.lights) {
    out.lights.push(light);
    if (light.kind === "campfire") out.campfires.push(light);
  }
}

export function appendVisibleChunkCasters(chunk: MountedChunk, vb: TileBounds | undefined, casters: ShadowCaster[]): void {
  for (const c of chunk.casters) {
    if (!vb || overlapsBounds({ x: c.x, y: c.y, b: vb, pad: 3 })) casters.push(c);
  }
}

export function setChunkExtrasVisible(chunk: MountedChunk, visible: boolean): void {
  if (chunk.goldenBuildings) setGoldenBuildingsVisible(chunk.goldenBuildings, visible);
  if (chunk.goldenDressing) setChunkGoldenDressingVisible(chunk.goldenDressing, visible);
  if (chunk.interiorShell) chunk.interiorShell.sprite.visible = visible;
  for (const fx of chunk.fountainFx ?? []) fx.gfx.visible = visible;
  chunk.interiorFurnishings?.setVisible(visible);
}

export function destroyChunkExtras(entry: MountedChunk): void {
  if (entry.goldenBuildings) destroyGoldenBuildings(entry.goldenBuildings);
  if (entry.goldenDressing) destroyChunkGoldenDressing(entry.goldenDressing);
  for (const fx of entry.fountainFx ?? []) fx.gfx.destroy();
  entry.interiorShell?.destroy();
  entry.interiorFurnishings?.destroy();
}

export function mountChunkZoneExtras(opts: { readonly cache: WorldChunkCache; readonly cx: number; readonly cy: number; readonly layers: WorldLayers }) {
  if (isTownChunkPinned(opts.cache, opts.cx, opts.cy)) {
    return { goldenBuildings: mountChunkGoldenBuildings(opts.cx, opts.cy, opts.layers), goldenDressing: mountChunkGoldenDressing(opts.cx, opts.cy, opts.layers) };
  }
  const isInt = Boolean(opts.cache.zoneId?.startsWith("interior:")) && opts.cx === 0 && opts.cy === 0;
  if (!isInt) return {};
  const intId = opts.cache.zoneId as InteriorId;
  return { interiorShell: mountInteriorShell(intId, opts.layers), interiorFurnishings: mountInteriorFurnishings(intId, opts.layers) };
}

export interface PendingChunkMount {
  readonly key: string;
  readonly cx: number;
  readonly cy: number;
  readonly distSq: number;
}

export function planVisibleChunkWindow(opts: {
  readonly cache: WorldChunkCache;
  readonly centerCx: number;
  readonly centerCy: number;
  readonly radius: number;
  readonly isUpToDate: (key: string, cx: number, cy: number) => boolean;
}): { readonly needed: Set<string>; readonly pending: PendingChunkMount[] } {
  const needed = new Set<string>();
  const pending: PendingChunkMount[] = [];
  for (let dy = -opts.radius; dy <= opts.radius; dy++) {
    for (let dx = -opts.radius; dx <= opts.radius; dx++) {
      const cx = opts.centerCx + dx;
      const cy = opts.centerCy + dy;
      const key = chunkKey(cx, cy);
      needed.add(key);
      if (!opts.isUpToDate(key, cx, cy)) pending.push({ key, cx, cy, distSq: dx * dx + dy * dy });
    }
  }
  pending.sort((a, b) => a.distSq - b.distSq);
  return { needed, pending };
}

export function isTownChunkPinned(cache: WorldChunkCache, cx: number, cy: number): boolean {
  return cache.zoneId === "overworld" && cache.getFloorNumber() === 1 && isHavenholdCityChunk(cx, cy);
}

const GPU_UPLOAD_BATCH = 32;
const CHUNK_WARM_BATCH = 4;
const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|software|mesa offscreen/i;

export function isSoftwareRendererName(name: string): boolean {
  return SOFTWARE_RENDERER_RE.test(name);
}

function readUnmaskedRenderer(gl: WebGLRenderingContext): string {
  const dbg = gl.getExtension?.("WEBGL_debug_renderer_info") as { readonly UNMASKED_RENDERER_WEBGL: number } | null;
  return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "") : "";
}

function isSoftwareWebGlRenderer(app: Application): boolean {
  const gl = (app.renderer as { readonly gl?: WebGLRenderingContext | undefined })?.gl;
  if (!gl || typeof gl.getParameter !== "function") return false;
  const renderer = String(gl.getParameter(gl.RENDERER) ?? "");
  return isSoftwareRendererName(renderer) || isSoftwareRendererName(readUnmaskedRenderer(gl));
}

function nextFrame(): Promise<void> {
  if (typeof requestAnimationFrame === "function") {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
  return Promise.resolve();
}

function collectTexturesFromBag(bag: unknown, addTex: (t: Texture | undefined) => void): void {
  if (!bag || typeof bag !== "object") return;
  if (bag instanceof Texture) { addTex(bag); return; }
  if (Array.isArray(bag)) { for (const item of bag) collectTexturesFromBag(item, addTex); return; }
  for (const val of Object.values(bag as Record<string, unknown>)) collectTexturesFromBag(val, addTex);
}

function collectAnimTextures(anims: LoadedSpriteAnimations | undefined, addTex: (t: Texture | undefined) => void): void {
  if (!anims) return;
  for (const dirClips of Object.values(anims.clips)) {
    for (const clip of Object.values(dirClips ?? {})) {
      for (const frame of clip?.frames ?? []) addTex(frame);
    }
  }
}

export interface PendingCliffJob {
  readonly key: string; readonly cx: number; readonly cy: number; readonly maxElev: number; nextLy: number;
}

export function stepCliffBakeQueue(opts: {
  readonly jobs: Map<string, PendingCliffJob>; readonly cache: WorldChunkCache; readonly atlas: TerrainTileAtlas;
  readonly maxRows: number; readonly getEntry: (key: string) => MountedChunk | undefined;
  readonly addStrip: (key: string, entry: MountedChunk, strip: ElevatedRowStrip) => void;
}): void {
  let left = opts.maxRows;
  for (const [key, job] of opts.jobs) {
    const entry = opts.getEntry(key);
    if (!entry || (entry.revision ?? 0) !== opts.cache.chunkRevision(job.cx, job.cy)) { opts.jobs.delete(key); continue; }
    const res = bakeElevatedChunkRowSlice({ cache: opts.cache, atlas: opts.atlas, cx: job.cx, cy: job.cy, startLy: job.nextLy, maxRows: left, maxElev: job.maxElev });
    for (const strip of res.strips) opts.addStrip(key, entry, strip);
    left -= res.nextLy - job.nextLy; job.nextLy = res.nextLy;
    if (res.done) opts.jobs.delete(key);
    if (left <= 0) break;
  }
}

function collectTownTextures(chunks: ChunkRenderer): Texture[] {
  const unique = new Map<number, Texture>();
  const addTex = (t: Texture | undefined): void => {
    if (t?.source) unique.set(t.source.uid, t);
  };
  addTex(chunks.terrainAtlas().gpuSheet);
  for (const asset of getAllLoadedSpriteAssets()) {
    addTex(asset.texture);
    collectAnimTextures(asset.loadedAnimations, addTex);
  }
  collectTexturesFromBag(chunks.propTextureSet(), addTex);
  for (const tex of chunks.collectMountedTextures()) addTex(tex);
  return [...unique.values()];
}

function newburyChunkCoords(): readonly (readonly [number, number])[] {
  const coords: (readonly [number, number])[] = [];
  for (let cy = -2; cy <= 1; cy++) {
    for (let cx = -2; cx <= 1; cx++) coords.push([cx, cy]);
  }
  coords.sort(([ax, ay], [bx, by]) => (ax * ax + (ay + 1) * (ay + 1)) - (bx * bx + (by + 1) * (by + 1)));
  return coords;
}

async function uploadTexturesInBatches(opts: {
  readonly app: Application;
  readonly textures: readonly Texture[];
  readonly onStep: (done: number, total: number) => void;
}): Promise<void> {
  const uploader = (opts.app.renderer as { readonly prepare?: { readonly upload?: (target: unknown) => Promise<void> | void } })?.prepare;
  if (!uploader?.upload || opts.textures.length === 0) return;
  for (let i = 0; i < opts.textures.length; i += GPU_UPLOAD_BATCH) {
    const batch = opts.textures.slice(i, i + GPU_UPLOAD_BATCH);
    try {
      await uploader.upload(batch);
    } catch {
      // Headless/mock WebGL renderers without prepare support skip pre-upload gracefully.
    }
    opts.onStep(Math.min(opts.textures.length, i + batch.length), opts.textures.length);
    await nextFrame();
  }
}

export async function uploadCharacterTexturesGpu(app: Application): Promise<void> {
  if (isSoftwareWebGlRenderer(app)) return;
  await uploadTexturesInBatches({ app, textures: getAllCachedCharacterTextures(), onStep: () => {} });
}

const collectWarmChunkCoords = (cache: WorldChunkCache): readonly (readonly [number, number])[] =>
  (cache.zoneId === "overworld" && cache.getFloorNumber() === 1 ? newburyChunkCoords() : []);

export async function warmTownChunksAndGpu(opts: {
  readonly app: Application;
  readonly chunks: ChunkRenderer;
  readonly cache: WorldChunkCache;
  readonly onProgress?: ((ratio: number) => void) | undefined;
}): Promise<boolean> {
  if (isSoftwareWebGlRenderer(opts.app)) { opts.onProgress?.(1); return true; }
  const coords = collectWarmChunkCoords(opts.cache);
  for (let i = 0; i < coords.length; i += CHUNK_WARM_BATCH) {
    const slice = coords.slice(i, i + CHUNK_WARM_BATCH);
    for (const [cx, cy] of slice) opts.chunks.warmChunk(opts.cache, cx, cy);
    opts.onProgress?.((Math.min(coords.length, i + slice.length) / Math.max(1, coords.length)) * 0.45);
    await nextFrame();
  }
  const textures = collectTownTextures(opts.chunks);
  await uploadTexturesInBatches({
    app: opts.app,
    textures,
    onStep: (done, total) => opts.onProgress?.(0.45 + (done / Math.max(1, total)) * 0.55),
  });
  opts.onProgress?.(1);
  return false;
}
