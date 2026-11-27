/** Dense Blender kit furniture & flickering hearth lighting for Pocket Interiors. */
import type { InteriorId } from "@dc2d/contracts";
import { TILE_PX } from "@dc2d/engine";
import { Sprite } from "pixi.js";
import { getLoadedSpriteAsset } from "../../textures/spriteManifest.js";
import type { WorldLayers } from "../chunkProps.js";
import {
  RUG_CRIMSON, RUG_EMERALD, RUG_SLATE, getCeilingChainTex, getCeilingDofBlur, getWovenRugTexture, warmAuraTexture,
} from "./interiorRugTexture.js";

interface FurnPlacement {
  readonly path: string;
  readonly x: number;
  readonly y: number;
  readonly layer?: "ground" | "ysort" | "ceiling";
  readonly glow?: boolean;
  readonly scaleMult?: number;
}

const CHANDELIER = "kit/props/furn-chandelier-brass";
const LAYER_CEILING = "ceiling" as const;

const f = (opts: { readonly slug: string; readonly x: number; readonly y: number; readonly layer?: "ground" | "ysort"; readonly glow?: boolean }): FurnPlacement =>
  ({ path: `kit/props/furn-${opts.slug}`, x: opts.x, y: opts.y, ...(opts.layer ? { layer: opts.layer } : {}), ...(opts.glow ? { glow: opts.glow } : {}) });

const p = (slug: string, x: number, y: number): FurnPlacement =>
  ({ path: `kit/props/prop-${slug}`, x, y });

const CHAIR_WOOD = "kit/props/furn-chair-wood";
const STOOL_BAR = "kit/props/furn-stool-bar";
const PAINTING = "kit/props/furn-painting-landscape";
const HEARTH = "kit/props/furn-hearth-stone";
const CLOCK = "kit/props/furn-clock-pendulum";
const ARMOR_STAND = "armor-stand";
const CHAIR_CUSHION = "chair-cushion";
const BOOK_STACK = "book-stack";
const DESK_SCRIBE = "desk-scribe";
const TINKER_BENCH = "tinkering-bench";
const BOOKSHELF_TALL = "bookshelf-tall";
const BARREL_OAK = "barrel-oak";
const DISPLAY_CASE = "display-case";
const LAYER_GROUND = "ground" as const;

const INTERIOR_FURNISHINGS: Readonly<Record<InteriorId, readonly FurnPlacement[]>> = {
  "interior:tavern": [
    { path: RUG_CRIMSON, x: 8.0, y: 7.5, layer: LAYER_GROUND },
    { path: HEARTH, x: 13.4, y: 3.45, glow: true },
    f({ slug: "bottle-shelf", x: 5.5, y: 3.55 }), f({ slug: "bottle-shelf", x: 9.8, y: 3.55 }), { path: PAINTING, x: 4.5, y: 2.2 },
    f({ slug: "bar-taps", x: 7.1, y: 4.5 }), f({ slug: "bar-taps", x: 9.1, y: 4.5 }),
    { path: STOOL_BAR, x: 5.8, y: 5.9 }, { path: STOOL_BAR, x: 7.5, y: 5.9 },
    { path: STOOL_BAR, x: 9.2, y: 5.9 }, { path: STOOL_BAR, x: 10.6, y: 5.9 },
    f({ slug: "bottle-cluster", x: 3.5, y: 7.35 }), f({ slug: "bottle-cluster", x: 12.5, y: 7.35 }),
    { path: CHAIR_WOOD, x: 2.4, y: 7.8 }, { path: CHAIR_WOOD, x: 4.6, y: 7.8 },
    { path: CHAIR_WOOD, x: 11.4, y: 7.8 }, { path: CHAIR_WOOD, x: 13.6, y: 7.8 },
    { path: CHAIR_WOOD, x: 2.4, y: 9.8 }, { path: CHAIR_WOOD, x: 4.6, y: 9.8 },
    { path: CHANDELIER, x: 8.0, y: 6.2, layer: LAYER_CEILING, glow: true },
  ],
  "interior:blacksmith": [
    { path: RUG_SLATE, x: 7.0, y: 7.2, layer: LAYER_GROUND },
    f({ slug: "weapon-rack", x: 2.0, y: 4.2 }), f({ slug: "weapon-rack", x: 12.0, y: 4.2 }),
    f({ slug: ARMOR_STAND, x: 2.4, y: 6.4 }), f({ slug: ARMOR_STAND, x: 11.6, y: 6.4 }),
    f({ slug: TINKER_BENCH, x: 7.0, y: 3.7 }),
    p("anvil-iron", 5.8, 5.4), p("barrel-ironbound", 12.0, 8.6), p(BARREL_OAK, 2.0, 8.6),
  ],
  "interior:merchant": [
    { path: RUG_EMERALD, x: 7.0, y: 7.0, layer: LAYER_GROUND },
    { path: CLOCK, x: 2.0, y: 3.6 }, { path: PAINTING, x: 5.0, y: 2.2 },
    f({ slug: DISPLAY_CASE, x: 4.5, y: 3.8 }), f({ slug: DISPLAY_CASE, x: 7.5, y: 3.8 }),
    f({ slug: "cabinet-curio", x: 11.4, y: 3.7 }), f({ slug: BOOK_STACK, x: 4.6, y: 6.4 }),
    { path: CHAIR_WOOD, x: 2.6, y: 7.8 }, p(BARREL_OAK, 11.8, 7.6),
    { path: CHANDELIER, x: 7.0, y: 6.0, layer: LAYER_CEILING, glow: true },
  ],
  "interior:artisan": [
    { path: RUG_EMERALD, x: 7.0, y: 6.8, layer: LAYER_GROUND },
    f({ slug: TINKER_BENCH, x: 7.0, y: 3.8, glow: true }), f({ slug: DESK_SCRIBE, x: 11.2, y: 3.8 }),
    f({ slug: BOOKSHELF_TALL, x: 2.2, y: 3.7 }), f({ slug: "mannequin", x: 11.4, y: 7.6 }), f({ slug: CHAIR_CUSHION, x: 5.4, y: 7.4 }),
  ],
  "interior:guild": [
    { path: RUG_CRIMSON, x: 8.0, y: 7.2, layer: LAYER_GROUND },
    f({ slug: "banner-interior", x: 4.7, y: 2.2 }), f({ slug: "banner-interior", x: 8.7, y: 2.2 }),
    f({ slug: BOOKSHELF_TALL, x: 6.2, y: 3.7 }), f({ slug: BOOKSHELF_TALL, x: 9.8, y: 3.7 }),
    { path: HEARTH, x: 2.1, y: 3.45, glow: true }, { path: CLOCK, x: 14.0, y: 3.6 },
    f({ slug: DESK_SCRIBE, x: 8.0, y: 4.6 }), f({ slug: "tavern-table", x: 8.0, y: 7.4 }), f({ slug: BOOK_STACK, x: 7.8, y: 7.1 }),
    f({ slug: ARMOR_STAND, x: 2.2, y: 7.2 }), f({ slug: ARMOR_STAND, x: 13.8, y: 7.2 }),
    f({ slug: CHAIR_CUSHION, x: 5.8, y: 7.6 }), f({ slug: CHAIR_CUSHION, x: 10.2, y: 7.6 }),
    f({ slug: CHAIR_CUSHION, x: 5.8, y: 9.4 }), f({ slug: CHAIR_CUSHION, x: 10.2, y: 9.4 }),
    { path: CHANDELIER, x: 8.0, y: 6.0, layer: LAYER_CEILING, glow: true },
  ],
  "interior:player-cottage": [
    { path: RUG_CRIMSON, x: 6.0, y: 5.8, layer: LAYER_GROUND },
    { path: HEARTH, x: 6.0, y: 3.45, glow: true },
    f({ slug: "bed-double", x: 9.4, y: 3.9 }), f({ slug: "tea-table", x: 3.4, y: 5.6 }),
    f({ slug: CHAIR_CUSHION, x: 2.2, y: 5.8 }), f({ slug: "tea-kettle", x: 3.4, y: 5.35 }),
    { path: PAINTING, x: 4.7, y: 2.2 }, f({ slug: "stash-chest", x: 9.6, y: 6.4 }),
    { path: CHANDELIER, x: 6.0, y: 5.0, layer: LAYER_CEILING, glow: true },
  ],
};

export interface CeilingFixtureEntry {
  readonly fixture: Sprite;
  readonly chain: Sprite;
  readonly baseX: number;
  readonly baseY: number;
  readonly phase: number;
}

export interface CeilingParallaxPose {
  readonly fixtureX: number; readonly fixtureY: number;
  readonly chainX: number; readonly chainY: number;
  readonly rotation: number;
}

/** Projects closer-to-camera ceiling parallax and gentle side-to-side sway without stretch/ripple [REQ-P14-65]. */
export function computeCeilingParallaxPose(opts: {
  readonly baseX: number; readonly baseY: number;
  readonly camX: number; readonly camY: number;
  readonly timeSec: number; readonly phase: number;
}): CeilingParallaxPose {
  const dx = opts.baseX - opts.camX;
  const dy = opts.baseY - opts.camY;
  const swing = Math.sin(opts.timeSec * 0.9 + opts.phase);
  const swayX = swing * 1.4;
  return {
    fixtureX: opts.baseX + dx * 0.22 + swayX,
    fixtureY: opts.baseY + dy * 0.22,
    chainX: opts.baseX + dx * 0.27 + swayX * 0.45,
    chainY: opts.baseY - 8 + dy * 0.27,
    rotation: swing * 0.022,
  };
}

export interface InteriorFurnishingsMount {
  readonly sprites: readonly Sprite[];
  readonly glows: readonly { readonly sprite: Sprite; readonly phase: number }[];
  setVisible(visible: boolean): void;
  step(timeSec: number, camPx?: { readonly x: number; readonly y: number }): void;
  destroy(): void;
}

interface FurnOutBucket {
  sprites: Sprite[];
  glows: { sprite: Sprite; phase: number }[];
  ceilings: CeilingFixtureEntry[];
}

function addWarmGlowAura(opts: {
  readonly item: FurnPlacement; readonly yPx: number; readonly zIndex: number;
  readonly layers: WorldLayers; readonly out: FurnOutBucket;
}): void {
  const gl = new Sprite(warmAuraTexture());
  gl.anchor.set(0.5, 0.5); gl.scale.set(1.9); gl.blendMode = "add";
  gl.position.set(opts.item.x * TILE_PX, opts.yPx - 0.35 * TILE_PX);
  gl.zIndex = opts.zIndex + 1;
  opts.layers.ysort.addChild(gl);
  opts.out.sprites.push(gl);
  opts.out.glows.push({ sprite: gl, phase: (opts.item.x * 1.7 + opts.item.y * 2.3) % 6.28 });
}

function computePlacementPose(item: FurnPlacement) {
  const yPx = item.y * TILE_PX;
  const isRug = item.layer === LAYER_GROUND;
  return {
    yPx,
    isRug,
    zIndex: isRug ? -800 : Math.round(item.y * TILE_PX),
    useGroundParent: isRug,
  };
}

function addCeilingFixture(opts: {
  readonly item: FurnPlacement; readonly layers: WorldLayers; readonly out: FurnOutBucket;
}): void {
  const { item, layers, out } = opts;
  const asset = getLoadedSpriteAsset(item.path);
  if (!asset) return;
  const blur = getCeilingDofBlur();
  const baseX = item.x * TILE_PX;
  const baseY = item.y * TILE_PX - 26;
  const ceilingParent = layers.ceiling ?? layers.canopy;
  const chain = new Sprite(getCeilingChainTex());
  chain.anchor.set(0.5, 1);
  chain.position.set(baseX, baseY - 8);
  chain.alpha = 0.72; chain.zIndex = 8999; chain.filters = [blur];
  ceilingParent.addChild(chain); out.sprites.push(chain);

  const sp = new Sprite(asset.texture);
  sp.scale.set(asset.scale * (item.scaleMult ?? 1.65));
  sp.anchor.set(0.5, 0.5);
  sp.position.set(baseX, baseY);
  sp.alpha = 0.88; sp.zIndex = 9000; sp.filters = [blur];
  ceilingParent.addChild(sp); out.sprites.push(sp);
  out.ceilings.push({ fixture: sp, chain, baseX, baseY, phase: (item.x * 0.9 + item.y * 1.3) % 6.28 });
  if (item.glow) addWarmGlowAura({ item, yPx: item.y * TILE_PX, zIndex: 500, layers, out });
}

function addRugPlacement(opts: {
  readonly item: FurnPlacement; readonly pose: ReturnType<typeof computePlacementPose>;
  readonly layers: WorldLayers; readonly out: FurnOutBucket;
}): void {
  const sp = new Sprite(getWovenRugTexture(opts.item.path));
  sp.scale.set(1 / 3); sp.anchor.set(0.5, 0.5); sp.position.set(opts.item.x * TILE_PX, opts.pose.yPx); sp.zIndex = opts.pose.zIndex;
  (opts.pose.useGroundParent ? opts.layers.ground : opts.layers.ysort).addChild(sp);
  opts.out.sprites.push(sp);
}

function addFurnPlacement(opts: {
  readonly item: FurnPlacement; readonly layers: WorldLayers; readonly out: FurnOutBucket;
}): void {
  const { item, layers, out } = opts;
  if (item.layer === LAYER_CEILING) { addCeilingFixture({ item, layers, out }); return; }
  const pose = computePlacementPose(item);
  if (item.path.startsWith("rug:")) { addRugPlacement({ item, pose, layers, out }); return; }
  const asset = getLoadedSpriteAsset(item.path);
  if (!asset) return;
  const sp = new Sprite(asset.texture);
  sp.scale.set(asset.scale * (item.scaleMult ?? 1));
  sp.anchor.set(asset.anchorX, pose.isRug ? 0.5 : asset.anchorY);
  sp.position.set(item.x * TILE_PX, pose.yPx);
  sp.zIndex = pose.zIndex;
  (pose.useGroundParent ? layers.ground : layers.ysort).addChild(sp);
  out.sprites.push(sp);
  if (item.glow) addWarmGlowAura({ item, yPx: pose.yPx, zIndex: pose.zIndex, layers, out });
}

function stepCeilings(ceilings: readonly CeilingFixtureEntry[], timeSec: number, camPx?: { readonly x: number; readonly y: number }): void {
  for (const c of ceilings) {
    const pose = computeCeilingParallaxPose({
      baseX: c.baseX, baseY: c.baseY, camX: camPx?.x ?? c.baseX, camY: camPx?.y ?? c.baseY, timeSec, phase: c.phase,
    });
    c.fixture.position.set(pose.fixtureX, pose.fixtureY);
    c.fixture.rotation = pose.rotation;
    c.chain.position.set(pose.chainX, pose.chainY);
  }
}

function buildMountHandle(out: FurnOutBucket): InteriorFurnishingsMount {
  return {
    sprites: out.sprites,
    glows: out.glows,
    setVisible: (v) => { for (const sp of out.sprites) sp.visible = v; },
    step: (t, camPx) => {
      for (const g of out.glows) g.sprite.alpha = 0.55 + Math.sin(t * 7.5 + g.phase) * 0.14;
      stepCeilings(out.ceilings, t, camPx);
    },
    destroy: () => { for (const sp of out.sprites) sp.destroy(); },
  };
}

export function mountInteriorFurnishings(interiorId: InteriorId, layers: WorldLayers): InteriorFurnishingsMount {
  const out: FurnOutBucket = { sprites: [], glows: [], ceilings: [] };
  for (const item of INTERIOR_FURNISHINGS[interiorId]) addFurnPlacement({ item, layers, out });
  return buildMountHandle(out);
}
