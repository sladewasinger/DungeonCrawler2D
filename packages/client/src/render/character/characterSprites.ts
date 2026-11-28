/** Cached 32x32 / 3D hero character sprite builder with 32-entry LRU GPU atlas cache. */
import type { ArmorEquipment, CharacterAppearance } from "@dc2d/engine";
import { Texture, type TextureSource } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas, drawRects, stampDarkOutline } from "../textures/pixelCanvas.js";
import { armCanvasSize, buildArmRects } from "./armRig.js";
import { buildArmorRects } from "./layers/characterArmorLayers.js";
import { buildBodyRects } from "./layers/characterBodyLayers.js";
import { buildHairRects } from "./layers/characterHairLayers.js";
import {
  FALL_POSES, FRAME_SIZE, IDLE_POSES, JUMP_POSES, OUTLINE_RGB, RUN_POSES, WALK_POSES,
  type CharacterPose, type CharacterSpriteSet, type DirectionAnim, type FacingDir,
} from "./characterTypes.js";
import { isPlayer3dReady } from "./playerAssets.js";
import { build3dCharacterPortraitUrl, build3dCharacterSpriteSet } from "./playerCompositor.js";

export type { CharacterSpriteSet, DirectionAnim, FacingDir } from "./characterTypes.js";
export { CHARACTER_WORLD_SCALE, resolveFacingDir, resolveFacingDir8 } from "./characterTypes.js";

const MAX_CACHED_SETS = 96;
const MAX_CACHED_PORTRAITS = 256;
const spriteCache = new Map<string, CharacterSpriteSet>();
const spriteRefCounts = new Map<string, number>();
const portraitCache = new Map<string, string>();
let cacheRevision = 0;
let nudityCensorEnabled = true;

export function isNudityCensorEnabled(): boolean {
  return nudityCensorEnabled;
}

export function setNudityCensorEnabled(enabled: boolean): void {
  if (nudityCensorEnabled === enabled) return;
  nudityCensorEnabled = enabled;
  for (const set of spriteCache.values()) destroySpriteSet(set);
  spriteCache.clear();
  spriteRefCounts.clear();
  portraitCache.clear();
  cacheRevision += 1;
}

export function getCharacterCacheRevision(): number {
  return cacheRevision;
}

export function invalidateCharacterCacheKey(key: string): void {
  const evicted = spriteCache.get(key);
  if (evicted) {
    spriteCache.delete(key);
    destroySpriteSet(evicted);
  }
  portraitCache.delete(key);
  cacheRevision += 1;
}

export function characterCacheKey(appearance: CharacterAppearance, armor: ArmorEquipment): string {
  return [
    appearance.body, appearance.skin, appearance.eyeColor, appearance.hairStyle, appearance.hairColor,
    armor.head ?? "-", armor.chest ?? "-", armor.legs ?? "-", armor.feet ?? "-",
    nudityCensorEnabled ? "c1" : "c0",
  ].join("|");
}

function renderPoseCanvas(input: {
  readonly appearance: CharacterAppearance;
  readonly armor: ArmorEquipment;
  readonly dir: FacingDir;
  readonly pose: CharacterPose;
  readonly includeArms?: boolean | undefined;
}): HTMLCanvasElement {
  const { canvas, ctx } = createPixelCanvas(FRAME_SIZE.w, FRAME_SIZE.h);
  const { appearance, armor, dir, pose, includeArms } = input;
  const rects = [
    ...buildBodyRects({ appearance, dir, pose, includeArms }),
    ...buildArmorRects({ appearance, armor, dir, pose, includeArms }),
    ...buildHairRects({ appearance, dir, pose, hooded: Boolean(armor.head) }),
  ];
  drawRects(ctx, rects);
  stampDarkOutline(ctx, FRAME_SIZE, OUTLINE_RGB);
  return canvas;
}

function renderPoseFrame(input: {
  readonly appearance: CharacterAppearance;
  readonly armor: ArmorEquipment;
  readonly dir: FacingDir;
  readonly pose: CharacterPose;
  readonly includeArms?: boolean | undefined;
}): { readonly canvas: HTMLCanvasElement; readonly texture: DirectionAnim["idle"][number] } {
  const canvas = renderPoseCanvas(input);
  return { canvas, texture: canvasToNearestTexture(canvas) };
}

function buildArmTexture(appearance: CharacterAppearance, armor: ArmorEquipment, shaded: boolean): Texture {
  const size = armCanvasSize(appearance.body === "female");
  const { canvas, ctx } = createPixelCanvas(size.w, size.h);
  drawRects(ctx, buildArmRects({ appearance, armor, shaded }));
  stampDarkOutline(ctx, size, OUTLINE_RGB);
  return canvasToNearestTexture(canvas);
}

function buildDirectionAnim(input: {
  readonly appearance: CharacterAppearance;
  readonly armor: ArmorEquipment;
  readonly dir: FacingDir;
}): DirectionAnim {
  return {
    idle: IDLE_POSES.map((pose) => renderPoseFrame({ ...input, pose }).texture),
    walk: WALK_POSES.map((pose) => renderPoseFrame({ ...input, pose }).texture),
    run: RUN_POSES.map((pose) => renderPoseFrame({ ...input, pose }).texture),
    jump: JUMP_POSES.map((pose) => renderPoseFrame({ ...input, pose }).texture),
    fall: FALL_POSES.map((pose) => renderPoseFrame({ ...input, pose }).texture),
  };
}

function collectDirTextures(dirAnim: DirectionAnim | undefined, unique: Set<Texture>): void {
  if (!dirAnim) return;
  for (const track of Object.values(dirAnim) as readonly (readonly Texture[] | undefined)[]) {
    if (track) for (const tex of track) unique.add(tex);
  }
}

function collectSpriteTextures(set: CharacterSpriteSet): Set<Texture> {
  const unique = new Set<Texture>([set.frontArm, set.backArm]);
  for (const dirAnim of [set.south, set.se, set.north, set.ne, set.side]) collectDirTextures(dirAnim, unique);
  unique.delete(Texture.EMPTY);
  return unique;
}

function destroySpriteSet(set: CharacterSpriteSet | undefined): void {
  if (!set) return;
  const sources = new Set<TextureSource>();
  for (const tex of collectSpriteTextures(set)) {
    sources.add(tex.source);
    tex.destroy(false);
  }
  for (const source of sources) {
    if (source !== Texture.EMPTY.source) source.destroy();
  }
}

function findEvictableCacheKey(): string | undefined {
  for (const key of spriteCache.keys()) {
    if ((spriteRefCounts.get(key) ?? 0) === 0) return key;
  }
  return undefined;
}

function evictOldestIfFull(): void {
  if (spriteCache.size < MAX_CACHED_SETS) return;
  const oldestKey = findEvictableCacheKey();
  if (!oldestKey) return;
  const evicted = spriteCache.get(oldestKey);
  spriteCache.delete(oldestKey);
  destroySpriteSet(evicted);
  cacheRevision += 1;
}

function buildFallbackSpriteSet(appearance: CharacterAppearance, armor: ArmorEquipment): CharacterSpriteSet {
  return {
    south: buildDirectionAnim({ appearance, armor, dir: "south" }),
    north: buildDirectionAnim({ appearance, armor, dir: "north" }),
    side: buildDirectionAnim({ appearance, armor, dir: "side" }),
    frontArm: buildArmTexture(appearance, armor, false),
    backArm: buildArmTexture(appearance, armor, true),
  };
}

function storePortraitLru(key: string, url: string): string {
  portraitCache.delete(key);
  portraitCache.set(key, url);
  while (portraitCache.size > MAX_CACHED_PORTRAITS) {
    const oldest = portraitCache.keys().next().value;
    if (oldest !== undefined) portraitCache.delete(oldest);
  }
  return url;
}

export function getCharacterPortraitUrl(appearance: CharacterAppearance, armor: ArmorEquipment): string {
  const key = characterCacheKey(appearance, armor);
  const cached = portraitCache.get(key);
  if (cached) return storePortraitLru(key, cached);
  const full = spriteCache.get(key);
  if (full?.previewUrl) return storePortraitLru(key, full.previewUrl);
  const url = (isPlayer3dReady() ? build3dCharacterPortraitUrl(appearance, armor) : null)
    ?? renderPoseCanvas({ appearance, armor, dir: "south", pose: IDLE_POSES[0]!, includeArms: true }).toDataURL();
  return storePortraitLru(key, url);
}

export function acquireCharacterSpriteSet(appearance: CharacterAppearance, armor: ArmorEquipment): {
  readonly key: string; readonly sprites: CharacterSpriteSet;
} {
  const key = characterCacheKey(appearance, armor);
  const sprites = getCharacterSpriteSet(appearance, armor);
  spriteRefCounts.set(key, (spriteRefCounts.get(key) ?? 0) + 1);
  return { key, sprites };
}

export function releaseCharacterSpriteSet(key: string): void {
  if (!key) return;
  const count = spriteRefCounts.get(key) ?? 0;
  if (count <= 1) spriteRefCounts.delete(key);
  else spriteRefCounts.set(key, count - 1);
}

export function getAllCachedCharacterTextures(): Texture[] {
  const unique = new Map<number, Texture>();
  for (const set of spriteCache.values()) {
    for (const tex of collectSpriteTextures(set)) {
      if (tex.source) unique.set(tex.source.uid, tex);
    }
  }
  return [...unique.values()];
}

export function getCharacterSpriteSet(appearance: CharacterAppearance, armor: ArmorEquipment): CharacterSpriteSet {
  const key = characterCacheKey(appearance, armor);
  const existing = spriteCache.get(key);
  if (existing) {
    spriteCache.delete(key);
    spriteCache.set(key, existing);
    return existing;
  }
  evictOldestIfFull();
  const created =
    (isPlayer3dReady() ? build3dCharacterSpriteSet(appearance, armor, () => invalidateCharacterCacheKey(key)) : null)
    ?? buildFallbackSpriteSet(appearance, armor);
  spriteCache.set(key, created);
  return created;
}
