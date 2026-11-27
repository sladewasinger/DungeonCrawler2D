/** Dense Blender kit furniture & flickering hearth lighting for Pocket Interiors and 3 Roof-Fade Shops. */
import type { InteriorId } from "@dc2d/contracts";
import { TILE_PX, getHavenholdElevationAt } from "@dc2d/engine";
import { Sprite } from "pixi.js";
import { getLoadedSpriteAsset } from "../../textures/spriteManifest.js";
import type { WorldLayers } from "../chunkProps.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";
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
const HERB_BUNDLES = "herb-bundles";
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

const ROOF_FADE_SHOP_PROPS: readonly { readonly id: string; readonly floorY: number; readonly items: readonly FurnPlacement[] }[] = [
  {
    id: "sera-bakery",
    floorY: -9,
    items: [
      { path: RUG_CRIMSON, x: -17.5, y: -6.2, layer: LAYER_GROUND },
      f({ slug: "oven-bakery", x: -19.8, y: -7.1, glow: true }),
      f({ slug: "counter-shop", x: -17.4, y: -7.2 }),
      f({ slug: DISPLAY_CASE, x: -15.3, y: -7.0 }),
      p(BARREL_OAK, -21.6, -6.5),
    ],
  },
  {
    id: "greenleaf-apothecary",
    floorY: -47,
    items: [
      { path: RUG_EMERALD, x: 8.8, y: -44.0, layer: LAYER_GROUND },
      f({ slug: "cabinet-apothecary", x: 9.8, y: -45.4 }),
      f({ slug: "alembic-still", x: 7.8, y: -45.3, glow: true }),
      f({ slug: HERB_BUNDLES, x: 10.0, y: -43.5 }),
    ],
  },
  {
    id: "posy-florist",
    floorY: 1,
    items: [
      { path: RUG_EMERALD, x: -17.5, y: 4.1, layer: LAYER_GROUND },
      f({ slug: "counter-shop", x: -17.5, y: 5.3 }),
      { path: "kit/foliage/foliage-planter-flowers", x: -19.4, y: 3.4 },
      { path: "kit/foliage/foliage-pot-terracotta-fern", x: -15.6, y: 3.6 },
    ],
  },
];

export interface InteriorFurnishingsMount {
  readonly sprites: readonly Sprite[];
  readonly glows: readonly { readonly sprite: Sprite; readonly phase: number }[];
  setVisible(visible: boolean): void;
  step(timeSec: number): void;
  destroy(): void;
}

function addWarmGlowAura(opts: {
  readonly item: FurnPlacement; readonly yPx: number; readonly zIndex: number;
  readonly layers: WorldLayers; readonly out: { sprites: Sprite[]; glows: { sprite: Sprite; phase: number }[] };
}): void {
  const gl = new Sprite(warmAuraTexture());
  gl.anchor.set(0.5, 0.5); gl.scale.set(1.9); gl.blendMode = "add";
  gl.position.set(opts.item.x * TILE_PX, opts.yPx - 0.35 * TILE_PX);
  gl.zIndex = opts.zIndex + 1;
  opts.layers.ysort.addChild(gl);
  opts.out.sprites.push(gl);
  opts.out.glows.push({ sprite: gl, phase: (opts.item.x * 1.7 + opts.item.y * 2.3) % 6.28 });
}

function computePlacementPose(item: FurnPlacement, shopFloorY?: number) {
  const elev = shopFloorY !== undefined ? getHavenholdElevationAt(item.x, item.y) : 0;
  const yPx = item.y * TILE_PX - elev * ELEVATION_LIFT_PX;
  const isRug = item.layer === LAYER_GROUND;
  const rugZ = shopFloorY !== undefined ? Math.round(shopFloorY * TILE_PX) - 40 : -800;
  return {
    yPx,
    isRug,
    zIndex: isRug ? rugZ : Math.round(item.y * TILE_PX) + elev * 2,
    useGroundParent: isRug && shopFloorY === undefined,
  };
}

function addCeilingFixture(opts: {
  readonly item: FurnPlacement; readonly layers: WorldLayers;
  readonly out: { sprites: Sprite[]; glows: { sprite: Sprite; phase: number }[] };
}): void {
  const { item, layers, out } = opts;
  const asset = getLoadedSpriteAsset(item.path);
  if (!asset) return;
  const blur = getCeilingDofBlur();
  const yPx = item.y * TILE_PX - 26;
  const chain = new Sprite(getCeilingChainTex());
  chain.anchor.set(0.5, 1);
  chain.position.set(item.x * TILE_PX, yPx - 8);
  chain.alpha = 0.72; chain.zIndex = 8999; chain.filters = [blur];
  layers.canopy.addChild(chain); out.sprites.push(chain);

  const sp = new Sprite(asset.texture);
  sp.scale.set(asset.scale * (item.scaleMult ?? 1));
  sp.anchor.set(0.5, 0.5);
  sp.position.set(item.x * TILE_PX, yPx);
  sp.alpha = 0.88; sp.zIndex = 9000; sp.filters = [blur];
  layers.canopy.addChild(sp); out.sprites.push(sp);
  if (item.glow) addWarmGlowAura({ item, yPx: item.y * TILE_PX, zIndex: 500, layers, out });
}

function addRugPlacement(opts: {
  readonly item: FurnPlacement; readonly pose: ReturnType<typeof computePlacementPose>;
  readonly layers: WorldLayers; readonly out: { sprites: Sprite[]; glows: { sprite: Sprite; phase: number }[] };
}): void {
  const sp = new Sprite(getWovenRugTexture(opts.item.path));
  sp.scale.set(1 / 3); sp.anchor.set(0.5, 0.5); sp.position.set(opts.item.x * TILE_PX, opts.pose.yPx); sp.zIndex = opts.pose.zIndex;
  (opts.pose.useGroundParent ? opts.layers.ground : opts.layers.ysort).addChild(sp);
  opts.out.sprites.push(sp);
}

function addFurnPlacement(opts: {
  readonly item: FurnPlacement;
  readonly layers: WorldLayers;
  readonly out: { sprites: Sprite[]; glows: { sprite: Sprite; phase: number }[] };
  readonly shopFloorY?: number;
}): void {
  const { item, layers, out, shopFloorY } = opts;
  if (item.layer === LAYER_CEILING) { addCeilingFixture({ item, layers, out }); return; }
  const pose = computePlacementPose(item, shopFloorY);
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

function buildMountHandle(out: { sprites: Sprite[]; glows: { sprite: Sprite; phase: number }[] }): InteriorFurnishingsMount {
  return {
    sprites: out.sprites,
    glows: out.glows,
    setVisible: (v) => { for (const sp of out.sprites) sp.visible = v; },
    step: (t) => { for (const g of out.glows) g.sprite.alpha = 0.55 + Math.sin(t * 7.5 + g.phase) * 0.14; },
    destroy: () => { for (const sp of out.sprites) sp.destroy(); },
  };
}

export function mountInteriorFurnishings(interiorId: InteriorId, layers: WorldLayers): InteriorFurnishingsMount {
  const out = { sprites: [] as Sprite[], glows: [] as { sprite: Sprite; phase: number }[] };
  for (const item of INTERIOR_FURNISHINGS[interiorId]) addFurnPlacement({ item, layers, out });
  return buildMountHandle(out);
}

export function mountRoofFadeShopInterior(shopId: string, layers: WorldLayers): InteriorFurnishingsMount | null {
  const spec = ROOF_FADE_SHOP_PROPS.find((s) => s.id === shopId);
  if (!spec) return null;
  const out = { sprites: [] as Sprite[], glows: [] as { sprite: Sprite; phase: number }[] };
  for (const item of spec.items) addFurnPlacement({ item, layers, out, shopFloorY: spec.floorY });
  return buildMountHandle(out);
}
