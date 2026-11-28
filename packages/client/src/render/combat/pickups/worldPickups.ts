/** Renders POI chests, floating Open/Pickup/POI prompts, and ground loot/arrow views. */
import { AI_TUNING, TILE_PX, type CityNpcSnapshot, type CityProgressSnapshot, type GroundLootSnapshot, type PlayerSnapshot, type WorldChestSnapshot, type WorldChunkCache } from "@dc2d/engine";
import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import { isTouchInputActive } from "../../../input/inputMode.js";
import { resolveWorldInteractPrompt, type WorldPromptResult } from "../../../ui/discovery/poiPromptHelper.js";
import { HD_PROP_SCALE } from "../../textures/propTextures.js";
import { getLoadedSpriteAsset } from "../../textures/spriteManifest.js";
import { ELEVATION_LIFT_PX } from "../../world/cliffStrips.js";
import {
  createGroundLootView, isWorldPointOnPromptTarget, promptHeadOffsetTiles, syncGroundLootView, type LootView,
} from "./lootViewHelpers.js";

export { isWorldPointOnPromptTarget, promptHeadOffsetTiles };

const PROMPT_CSS = `
.ow-chest-prompt {
  position: fixed; left: 50%; top: auto; transform: translateX(-50%);
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size, 44px) + 64px);
  z-index: 41; padding: 5px 12px; border-radius: 999px;
  background: rgba(15, 23, 42, 0.94); color: #fde047;
  border: 2px solid rgba(250, 204, 21, 0.72); font-size: clamp(11px, 1.55dvh, 13px); font-weight: 800;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55); cursor: pointer; touch-action: manipulation; white-space: nowrap;
}
.ow-chest-prompt.ow-world-anchored::after {
  content: ""; position: absolute; left: 50%; bottom: -6px; transform: translateX(-50%);
  border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 6px solid rgba(250, 204, 21, 0.78);
}
.ow-chest-prompt[hidden] { display: none; }
`;

function drawChestGraphic(g: Graphics, c: WorldChestSnapshot, nearAndClosed: boolean): void {
  const stone = c.poiKind === "ancient-ruins";
  const body = stone ? 0x475569 : 0x78350f;
  const trim = stone ? 0x94a3b8 : 0xb45309;
  const lock = c.opened ? 0x334155 : 0xfacc15;
  g.clear();
  g.ellipse(0, 1, 8, 3).fill({ color: 0x090d14, alpha: 0.35 });
  g.rect(-7, -9, 14, 9).fill(0x0f172a);
  g.rect(-6, -8, 12, 7).fill(body);
  g.rect(-6, c.opened ? -10 : -8, 12, 3).fill(trim);
  g.rect(-1, -6, 2, 3).fill(lock);
  if (nearAndClosed) g.rect(-8, -11, 16, 12).stroke({ color: 0xfde047, width: 1 });
}

interface ChestView {
  readonly root: Container;
  readonly shadow: Graphics;
  readonly highlight: Graphics;
  readonly sprite: Sprite | null;
  readonly fallback: Graphics | null;
  lastKey: string;
  lastHighlight: boolean;
}

function chestSpriteKey(c: WorldChestSnapshot): string {
  const stone = c.poiKind === "ancient-ruins" || c.poiKind === "brazier-vault" || Boolean(c.sealed);
  return `${stone ? "chest-stone" : "chest-wood"}-${c.opened ? "open" : "closed"}`;
}

function syncChestHighlight(view: ChestView, highlighted: boolean, sealed: boolean): void {
  if (view.lastHighlight === highlighted && view.lastKey.endsWith(String(sealed))) return;
  view.highlight.clear();
  if (sealed) view.highlight.ellipse(0, -2, 12, 5).stroke({ color: 0xf97316, width: 1.8 });
  else if (highlighted) view.highlight.ellipse(0, -1, 11, 4.5).stroke({ color: 0xfde047, width: 1.5 });
}

function resolveChestTextureAndScale(c: WorldChestSnapshot, hdWood?: { readonly closed: Texture; readonly open: Texture }) {
  if (c.poiKind === "player-chest" && hdWood) {
    return { texture: c.opened ? hdWood.open : hdWood.closed, scale: HD_PROP_SCALE, anchorX: 0.5, anchorY: 0.9 };
  }
  return getLoadedSpriteAsset(chestSpriteKey(c));
}

function syncChestViewVisual(opts: {
  readonly view: ChestView; readonly c: WorldChestSnapshot;
  readonly highlighted: boolean; readonly hdWood?: { readonly closed: Texture; readonly open: Texture } | undefined;
}): void {
  const { view, c, highlighted, hdWood } = opts;
  const sealed = Boolean(c.sealed);
  const key = `${chestSpriteKey(c)}:${sealed}`;
  if (view.sprite) {
    const asset = view.lastKey.split(":")[0] !== key.split(":")[0] ? resolveChestTextureAndScale(c, hdWood) : null;
    if (asset) { view.sprite.texture = asset.texture; view.sprite.scale.set(asset.scale); view.sprite.anchor.set(asset.anchorX, asset.anchorY); }
    syncChestHighlight(view, highlighted, sealed);
  } else if (view.fallback && (view.lastKey !== key || view.lastHighlight !== highlighted)) {
    drawChestGraphic(view.fallback, c, highlighted || sealed);
  }
  view.lastKey = key;
  view.lastHighlight = highlighted;
}

function pruneChestViews(views: Map<string, ChestView>, items: readonly { readonly id: string }[]): void {
  const active = new Set(items.map((item) => item.id));
  for (const [id, view] of views) {
    if (!active.has(id)) { view.root.destroy({ children: true }); views.delete(id); }
  }
}

export class WorldPickupsRenderer {
  readonly container = new Container();
  readonly targetHighlight = new Graphics();
  private readonly chestViews = new Map<string, ChestView>();
  private readonly lootViews = new Map<string, LootView>();
  private readonly promptBtn: HTMLButtonElement;
  private nearLootId: string | undefined;
  private hoveringPrompt = false;
  private activePrompt: WorldPromptResult | null = null;
  private hdWoodChests: { readonly closed: Texture; readonly open: Texture } | undefined;

  constructor(host: HTMLElement, onInteract: (lootId?: string) => void) {
    this.container.sortableChildren = true;
    this.targetHighlight.visible = false;
    this.ensurePromptStyle();
    this.promptBtn = document.createElement("button");
    this.promptBtn.type = "button";
    this.promptBtn.className = "ow-chest-prompt";
    this.promptBtn.textContent = "[E] Open Chest";
    this.promptBtn.hidden = true;
    this.promptBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.promptBtn.addEventListener("click", (e) => { e.stopPropagation(); onInteract(this.nearLootId); });
    host.append(this.promptBtn);
  }

  hasActivePrompt(): boolean { return !this.promptBtn.hidden; }
  isHoveringInteractable(): boolean { return this.hoveringPrompt; }
  activeInteractPrompt(): WorldPromptResult | null { return this.activePrompt; }
  hitsActivePromptTarget(world: { readonly x: number; readonly y: number } | undefined): boolean {
    return Boolean(world && this.activePrompt && isWorldPointOnPromptTarget(world, this.activePrompt));
  }
  setHdWoodChests(tex: { readonly closed: Texture; readonly open: Texture }): void { this.hdWoodChests = tex; }

  private ensurePromptStyle(): void {
    if (document.getElementById("ow-chest-prompt-css")) return;
    const style = document.createElement("style");
    style.id = "ow-chest-prompt-css";
    style.textContent = PROMPT_CSS;
    document.head.append(style);
  }

  sync(opts: {
    readonly chests: readonly WorldChestSnapshot[];
    readonly groundLoot: readonly GroundLootSnapshot[];
    readonly local: PlayerSnapshot | undefined;
    readonly cache?: WorldChunkCache | undefined;
    readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
    readonly cityProgress?: CityProgressSnapshot | undefined;
    readonly projectWorld?: ((wx: number, wy: number, elev?: number) => { readonly x: number; readonly y: number }) | undefined;
    readonly cursorWorld?: { readonly x: number; readonly y: number } | undefined;
    readonly suppressPrompt?: boolean | undefined;
    readonly timeSec: number;
  }): void {
    const nearChest = this.syncChests(opts.chests, opts.local);
    const nearLoot = this.syncGroundLoot(opts.groundLoot, opts.local, opts.timeSec);
    this.nearLootId = nearChest ? undefined : nearLoot?.id;
    const prompt = opts.suppressPrompt ? null : resolveWorldInteractPrompt({
      nearestChest: nearChest, nearestLoot: nearLoot, local: opts.local, cache: opts.cache,
      cityNpcs: opts.cityNpcs, cityProgress: opts.cityProgress, touch: isTouchInputActive(), timeSec: opts.timeSec,
    });
    this.activePrompt = prompt;
    this.hoveringPrompt = Boolean(opts.cursorWorld && this.hitsActivePromptTarget(opts.cursorWorld));
    this.syncPromptOverlay(prompt, opts.projectWorld, opts.timeSec);
  }

  private syncPromptOverlay(
    prompt: ReturnType<typeof resolveWorldInteractPrompt>,
    projectWorld: ((wx: number, wy: number, elev?: number) => { readonly x: number; readonly y: number }) | undefined,
    timeSec: number,
  ): void {
    this.promptBtn.hidden = !prompt;
    this.targetHighlight.visible = Boolean(prompt?.worldPos);
    if (!prompt) { this.promptBtn.textContent = ""; delete this.promptBtn.dataset.kind; return; }
    this.promptBtn.dataset.kind = prompt.kind;
    this.promptBtn.textContent = prompt.label;
    this.promptBtn.style.borderColor = prompt.locked ? "rgba(249, 115, 22, 0.85)" : "rgba(250, 204, 21, 0.72)";
    this.promptBtn.style.color = prompt.locked ? "#fdba74" : "#fde047";
    if (!prompt.worldPos) { this.resetPromptFallbackPos(); return; }
    this.drawTargetRing(prompt.worldPos, prompt.locked, timeSec);
    if (!projectWorld) { this.resetPromptFallbackPos(); return; }
    const pt = projectWorld(prompt.worldPos.x, prompt.worldPos.y - promptHeadOffsetTiles(prompt.kind), prompt.worldPos.elevation ?? 0);
    const left = Math.max(88, Math.min(window.innerWidth - 88, pt.x));
    const top = Math.max(46, Math.min(window.innerHeight - 104, pt.y - 3));
    this.promptBtn.classList.add("ow-world-anchored");
    this.promptBtn.style.left = `${Math.round(left)}px`;
    this.promptBtn.style.top = `${Math.round(top)}px`;
    this.promptBtn.style.bottom = "auto";
    this.promptBtn.style.transform = "translate(-50%, -100%)";
  }

  private resetPromptFallbackPos(): void {
    this.promptBtn.classList.remove("ow-world-anchored");
    this.promptBtn.style.left = "50%";
    this.promptBtn.style.top = "auto";
    this.promptBtn.style.bottom = "";
    this.promptBtn.style.transform = "translateX(-50%)";
  }

  private drawTargetRing(pos: { readonly x: number; readonly y: number; readonly elevation?: number | undefined }, locked: boolean, timeSec: number): void {
    const elev = pos.elevation ?? 0;
    const pulse = 1 + Math.sin(timeSec * 6.5) * 0.08;
    this.targetHighlight.position.set(pos.x * TILE_PX, pos.y * TILE_PX - elev * ELEVATION_LIFT_PX);
    this.targetHighlight.zIndex = Math.round(pos.y * TILE_PX) + elev * 2 - 1;
    this.targetHighlight.clear();
    const color = locked ? 0xf97316 : 0xfde047;
    this.targetHighlight.ellipse(0, 1, 8.5 * pulse, 4.0 * pulse)
      .fill({ color, alpha: 0.12 })
      .stroke({ color, width: 1.25, alpha: 0.85 });
  }

  private syncChests(chests: readonly WorldChestSnapshot[], local: PlayerSnapshot | undefined): WorldChestSnapshot | undefined {
    pruneChestViews(this.chestViews, chests);
    let nearestOpenable: WorldChestSnapshot | undefined;
    let bestDist: number = AI_TUNING.chestInteractRadiusTiles;
    for (const c of chests) {
      const dist = local ? Math.hypot(c.x - local.x, c.y - local.y) : 99;
      if (dist <= bestDist) { bestDist = dist; nearestOpenable = c; }
      const view = this.chestViews.get(c.id) ?? this.createChestView(c);
      syncChestViewVisual({ view, c, highlighted: c.id === nearestOpenable?.id, hdWood: this.hdWoodChests });
      view.root.position.set(c.x * TILE_PX, c.y * TILE_PX - c.elevation * ELEVATION_LIFT_PX);
      view.root.zIndex = Math.round(c.y * TILE_PX) + c.elevation * 2;
    }
    return nearestOpenable;
  }

  private createChestView(c: WorldChestSnapshot): ChestView {
    const root = new Container();
    const shadow = new Graphics();
    shadow.ellipse(0, 1, 9, 3).fill({ color: 0x090d14, alpha: 0.35 });
    const highlight = new Graphics();
    const asset = resolveChestTextureAndScale(c, this.hdWoodChests);
    const sprite = asset ? new Sprite(asset.texture) : null;
    const fallback = asset ? null : new Graphics();
    if (sprite && asset) { sprite.anchor.set(asset.anchorX, asset.anchorY); sprite.scale.set(asset.scale); }
    root.addChild(shadow, highlight, sprite ?? fallback!);
    this.container.addChild(root);
    const view: ChestView = { root, shadow, highlight, sprite, fallback, lastKey: "", lastHighlight: false };
    this.chestViews.set(c.id, view);
    return view;
  }

  private findNearestManualLoot(list: readonly GroundLootSnapshot[], local: PlayerSnapshot | undefined): GroundLootSnapshot | undefined {
    if (!local) return undefined;
    let best: GroundLootSnapshot | undefined;
    let bestDist = 2.25;
    for (const item of list) {
      if (!item.manualPickup) continue;
      const d = Math.hypot(item.x - local.x, item.y - local.y);
      if (d <= bestDist) { bestDist = d; best = item; }
    }
    return best;
  }

  private syncGroundLoot(list: readonly GroundLootSnapshot[], local: PlayerSnapshot | undefined, timeSec: number): GroundLootSnapshot | undefined {
    const active = new Set(list.map((g) => g.id));
    for (const [id, view] of this.lootViews) {
      if (!active.has(id)) { view.root.destroy({ children: true }); this.lootViews.delete(id); }
    }
    const nearItem = this.findNearestManualLoot(list, local);
    for (const item of list) {
      let view = this.lootViews.get(item.id);
      if (!view) { view = createGroundLootView(item); this.lootViews.set(item.id, view); this.container.addChild(view.root); }
      syncGroundLootView(view, { item, tilePx: TILE_PX, timeSec, highlighted: item.id === nearItem?.id });
    }
    return nearItem;
  }
}
