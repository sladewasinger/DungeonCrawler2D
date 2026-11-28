/** Timed press-and-hold controller & floating progress pill for consumables (zero accidental 1-click waste). */
import { getItemDef } from "@dc2d/content";
import type { ConsumableCueKind } from "../../audio/synthInteractionSfx.js";
import { getItemIconUrl } from "../icons/itemIcons.js";
import { domNode } from "./slotRenderer.js";

export interface ItemUseSpec {
  readonly itemId: string;
  readonly name: string;
  readonly durationSec: number;
  readonly verb: string;
  readonly kind: ConsumableCueKind;
  readonly accent: string;
}

export interface ItemUseHoldStepResult {
  readonly slot: number;
  readonly progress: number;
  readonly kind: ConsumableCueKind | null;
  readonly completedSlot: number | null;
  readonly cueDue: ConsumableCueKind | null;
}

const BANDAGE_RE = /bandage|salve/;
const DRINK_RE = /tea|potion|elixir|ale|brew/;

const isBandageLike = (id: string, cures: boolean | undefined, hotSec: number | undefined): boolean =>
  BANDAGE_RE.test(id) || Boolean(cures) || (hotSec ?? 0) > 0;

const isHoldConsumable = (def: ReturnType<typeof getItemDef>): def is NonNullable<ReturnType<typeof getItemDef>> =>
  Boolean(def && def.category === "consumable" && !def.weaponArchetype);

export function resolveItemUseSpec(itemId: string | null | undefined): ItemUseSpec | null {
  if (!itemId) return null;
  const def = getItemDef(itemId);
  if (!isHoldConsumable(def)) return null;
  const id = itemId.toLowerCase();
  if (isBandageLike(id, def.curesStatuses, def.hotDurationSec)) {
    return { itemId, name: def.name, durationSec: 0.5, verb: "Bandaging", kind: "bandage", accent: "#5cd68d" };
  }
  if (DRINK_RE.test(id)) {
    return { itemId, name: def.name, durationSec: 0.85, verb: "Drinking", kind: "drink", accent: "#6bc5e8" };
  }
  return { itemId, name: def.name, durationSec: 1.0, verb: "Eating", kind: "eat", accent: "#e2a84b" };
}

export class ItemUseHoldController {
  private readonly pill: HTMLDivElement;
  private readonly icon: HTMLImageElement;
  private readonly label: HTMLSpanElement;
  private readonly fill: HTMLDivElement;
  private active: {
    readonly slot: number;
    readonly spec: ItemUseSpec;
    elapsedSec: number;
    nextCueSec: number;
  } | null = null;

  constructor(host: HTMLElement) {
    this.pill = domNode("div", "ow-use-progress");
    this.pill.hidden = true;
    this.icon = domNode("img", "ow-use-progress-icon");
    this.icon.alt = "";
    this.label = domNode("span", "ow-use-progress-lbl");
    const track = domNode("div", "ow-use-progress-track");
    this.fill = domNode("div", "ow-use-progress-fill");
    track.append(this.fill);
    const body = domNode("div", "ow-use-progress-body");
    body.append(this.label, track);
    this.pill.append(this.icon, body);
    host.append(this.pill);
  }

  isHolding(): boolean { return this.active !== null; }

  start(slot: number, itemId: string | null | undefined): ConsumableCueKind | null {
    const spec = resolveItemUseSpec(itemId);
    if (!spec) return null;
    if (this.active && this.active.slot === slot && this.active.spec.itemId === spec.itemId) return null;
    this.active = { slot, spec, elapsedSec: 0, nextCueSec: 0.34 };
    this.icon.src = getItemIconUrl(spec.itemId);
    this.fill.style.background = spec.accent;
    this.syncDom(0);
    return spec.kind;
  }

  cancel(): void {
    if (!this.active) return;
    this.active = null;
    this.pill.hidden = true;
  }

  step(dt: number, ctx: {
    readonly currentSlot: number;
    readonly currentItemId: string | null | undefined;
    readonly modalOpen: boolean;
  }): ItemUseHoldStepResult {
    const cur = this.active;
    if (!cur) return { slot: -1, progress: 0, kind: null, completedSlot: null, cueDue: null };
    if (ctx.modalOpen || ctx.currentSlot !== cur.slot || ctx.currentItemId !== cur.spec.itemId) {
      this.cancel();
      return { slot: -1, progress: 0, kind: null, completedSlot: null, cueDue: null };
    }
    cur.elapsedSec += dt;
    const progress = Math.min(1, cur.elapsedSec / cur.spec.durationSec);
    let cueDue: ConsumableCueKind | null = null;
    if (progress < 1 && cur.elapsedSec >= cur.nextCueSec) {
      cueDue = cur.spec.kind;
      cur.nextCueSec += 0.34;
    }
    if (progress >= 1) {
      const doneSlot = cur.slot;
      const doneKind = cur.spec.kind;
      this.cancel();
      return { slot: doneSlot, progress: 1, kind: doneKind, completedSlot: doneSlot, cueDue: null };
    }
    this.syncDom(progress);
    return { slot: cur.slot, progress, kind: cur.spec.kind, completedSlot: null, cueDue };
  }

  private syncDom(progress: number): void {
    if (!this.active) return;
    const rem = Math.max(0.1, this.active.spec.durationSec * (1 - progress));
    this.pill.hidden = false;
    this.label.textContent = `${this.active.spec.verb} ${this.active.spec.name}… ${rem.toFixed(1)}s`;
    this.fill.style.width = `${Math.round(progress * 100)}%`;
  }
}
