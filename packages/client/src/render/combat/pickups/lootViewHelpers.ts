/** Ground loot visuals: crisp angled recoverable arrows, item icon sprites, and prompt target bounds. */
import type { GroundLootSnapshot, PlayerSnapshot, WorldChestSnapshot } from "@dc2d/engine";
import { AI_TUNING } from "@dc2d/engine";
import { Container, Graphics, Sprite, type Text } from "pixi.js";
import type { WorldPromptKind, WorldPromptResult } from "../../../ui/discovery/poiPromptHelper.js";
import { getItemHeldTexture } from "../../../ui/icons/itemIcons.js";
import { ELEVATION_LIFT_PX } from "../../world/cliffStrips.js";
import { createCrispWorldText } from "../../world/crispWorldText.js";

const PROMPT_HEAD_LIFT_TILES: Readonly<Record<string, number>> = {
  "city-npc": 1.35, "enter-door": 1.15, "knock-door": 1.15, "exit-interior": 1.05,
  poi: 1.02, "bounty-board": 1.02, housing: 1.02, stash: 1.02, guide: 1.02, merchant: 1.02, blacksmith: 1.02,
  workbench: 0.95, campfire: 0.85, bed: 0.85, "seal-pedestal": 1.05, "descend-stairwell": 1.05, "stairwell-sealed": 1.05,
  readable: 0.92, chest: 0.72, forage: 0.72, secret: 0.65, loot: 0.48, critter: 0.48,
};

export function promptHeadOffsetTiles(kind: WorldPromptKind): number { return PROMPT_HEAD_LIFT_TILES[kind] ?? 0.85; }

export function isWorldPointOnPromptTarget(
  world: { readonly x: number; readonly y: number },
  prompt: Pick<WorldPromptResult, "kind" | "worldPos">,
): boolean {
  const wp = prompt.worldPos;
  if (!wp) return false;
  const footY = wp.y - (wp.elevation ?? 0) * 0.625;
  const topY = footY - promptHeadOffsetTiles(prompt.kind) - 0.25;
  return Math.abs(world.x - wp.x) <= 0.95 && world.y >= topY && world.y <= footY + 0.55;
}

function findTapChestAt(opts: {
  readonly chests: readonly WorldChestSnapshot[]; readonly world: { readonly x: number; readonly y: number }; readonly me: PlayerSnapshot;
}): WorldChestSnapshot | undefined {
  return opts.chests.find((c) => {
    const cy = c.y - c.elevation * 0.625 - 0.25;
    return Math.hypot(opts.world.x - c.x, opts.world.y - cy) <= 1.25 && Math.hypot(c.x - opts.me.x, c.y - opts.me.y) <= AI_TUNING.chestInteractRadiusTiles + 0.45;
  });
}

function findTapManualLootAt(opts: {
  readonly groundLoot: readonly GroundLootSnapshot[]; readonly world: { readonly x: number; readonly y: number }; readonly me: PlayerSnapshot;
}): GroundLootSnapshot | undefined {
  return opts.groundLoot.find((g) => {
    const gy = g.y - g.elevation * 0.625;
    return Math.hypot(opts.world.x - g.x, opts.world.y - gy) <= 0.95 && Math.hypot(g.x - opts.me.x, g.y - opts.me.y) <= 1.3;
  });
}

export interface LootView {
  readonly root: Container;
  readonly body: Container;
  readonly shadow: Graphics;
  readonly highlight: Graphics;
  lastHighlighted: boolean;
}

export function drawUnifiedArrowGraphic(g: Graphics, opts?: { readonly charge?: number | undefined }): void {
  g.clear();
  if ((opts?.charge ?? 0) >= 0.7) {
    g.moveTo(-11, 0).lineTo(-5, 0).stroke({ color: 0xfef08a, width: 1.1, alpha: 0.7 });
  }
  g.moveTo(-5.5, 0).lineTo(4.0, 0).stroke({ color: 0x0f172a, width: 2.4, cap: "round" });
  g.poly([2.2, -2.3, 7.2, 0, 2.2, 2.3], true).fill(0x0f172a);
  g.poly([-6.6, -2.0, -3.2, -0.7, -3.2, 0.7, -6.6, 2.0, -5.2, 0], true).fill(0x0f172a);
  g.moveTo(-5.0, 0).lineTo(3.4, 0).stroke({ color: 0xb45309, width: 1.1 });
  g.poly([2.8, -1.6, 6.4, 0, 2.8, 1.6], true).fill(0xe2e8f0);
  g.poly([-5.9, -1.4, -3.5, -0.4, -4.6, 0], true).fill(0xf8fafc);
  g.poly([-5.9, 1.4, -3.5, 0.4, -4.6, 0], true).fill(0xe2e8f0);
}

function createArrowView(item: GroundLootSnapshot): LootView {
  const root = new Container();
  const body = new Container();
  const shadow = new Graphics();
  shadow.ellipse(0, 1, 5, 1.8).fill({ color: 0x090d14, alpha: 0.35 });
  const highlight = new Graphics();
  const shaft = new Graphics();
  drawUnifiedArrowGraphic(shaft);
  shaft.position.set(0, item.stuck ? -6 : -1);
  shaft.rotation = item.angle ?? 0.35;
  body.addChild(shaft);
  root.addChild(shadow, highlight, body);
  return { root, body, shadow, highlight, lastHighlighted: false };
}

function createCountBadge(count: number): Text {
  const txt = createCrispWorldText({ text: String(count), fill: 0xfef08a, worldSizePx: 6.72, strokeColor: 0x0f172a, anchorX: 1, anchorY: 1 });
  txt.position.set(7, 2);
  return txt;
}

function createIconLootView(item: GroundLootSnapshot): LootView {
  const root = new Container();
  const shadow = new Graphics();
  shadow.ellipse(0, 1, 6, 2.2).fill({ color: 0x090d14, alpha: 0.36 });
  const highlight = new Graphics();
  const body = new Container();
  const tex = getItemHeldTexture(item.itemId);
  if (tex) {
    const sprite = new Sprite(tex);
    sprite.anchor.set(0.5, 0.85);
    sprite.scale.set(0.38);
    body.addChild(sprite);
  } else {
    const fallback = new Graphics();
    fallback.circle(0, -4, 3).fill(0x93c5fd);
    body.addChild(fallback);
  }
  if (item.count > 1) body.addChild(createCountBadge(item.count));
  root.addChild(shadow, highlight, body);
  return { root, body, shadow, highlight, lastHighlighted: false };
}

export function findManualLootInReach(groundLoot: readonly GroundLootSnapshot[], me: PlayerSnapshot): GroundLootSnapshot | undefined {
  return groundLoot.find((g) => g.manualPickup && Math.hypot(g.x - me.x, g.y - me.y) <= 1.3);
}

export function resolveTapInteractTarget(opts: {
  readonly chests: readonly WorldChestSnapshot[]; readonly groundLoot: readonly GroundLootSnapshot[];
  readonly world: { readonly x: number; readonly y: number }; readonly me: PlayerSnapshot | undefined;
}): { readonly kind: "chest" | "loot"; readonly id: string } | null {
  if (!opts.me) return null;
  const chest = findTapChestAt({ chests: opts.chests, world: opts.world, me: opts.me });
  if (chest) return { kind: "chest", id: chest.id };
  const loot = findTapManualLootAt({ groundLoot: opts.groundLoot, world: opts.world, me: opts.me });
  return loot ? { kind: "loot", id: loot.id } : null;
}

export function createGroundLootView(item: GroundLootSnapshot): LootView {
  return item.itemId === "arrow" && item.manualPickup ? createArrowView(item) : createIconLootView(item);
}

export function syncGroundLootView(view: LootView, opts: {
  readonly item: GroundLootSnapshot; readonly tilePx: number; readonly timeSec: number; readonly highlighted: boolean;
}): void {
  const { item, tilePx, timeSec, highlighted } = opts;
  const bob = item.manualPickup ? (highlighted ? Math.sin(timeSec * 5) * 0.6 : 0) : Math.sin(timeSec * 6 + item.x * 2) * 1.5;
  view.body.position.set(0, bob);
  const lift = item.elevation * ELEVATION_LIFT_PX;
  view.root.position.set(item.x * tilePx, item.y * tilePx - lift);
  view.root.zIndex = Math.round(item.y * tilePx) + item.elevation * 2 + 1;
  if (view.lastHighlighted === highlighted) return;
  view.highlight.clear();
  if (highlighted) view.highlight.ellipse(0, -1, 7.5, 3.6).stroke({ color: 0xfde047, width: 1.2 });
  view.lastHighlighted = highlighted;
}
