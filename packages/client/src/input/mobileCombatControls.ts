/** Touch-only right-hand 2-row combat cluster with contextual primary Interact/Use/Attack button. */
import { getItemDef, isBowItem, resolveBlockMode } from "@dc2d/content";
import type { WorldPromptResult } from "../ui/discovery/poiPromptHelper.js";

export interface MobileCombatState {
  readonly attack: boolean;
  readonly attackHold: boolean;
  readonly bowDraw: boolean;
  readonly bowRelease: boolean;
  readonly block: boolean;
  readonly dodge: boolean;
  readonly crouch: boolean;
  readonly aim: { readonly x: number; readonly y: number } | undefined;
}

export interface MobileCombatHandlers {
  readonly onMapTap?: () => void;
  readonly onJump?: () => void;
  readonly onRotateGhost?: () => void;
  readonly onDismantle?: () => void;
  readonly onPlaceGhost?: () => boolean;
  readonly onInteract?: () => void;
  readonly onUseHeldStart?: () => boolean;
  readonly onUseHeldEnd?: () => void;
}

const ITEM_ACTION_LABELS: Readonly<Record<string, string>> = {
  bow: "BOW",
  bandage: "HEAL",
  "healing-salve": "HEAL",
  "cooked-meat": "EAT",
  "raw-meat": "EAT",
  berry: "EAT",
  "herb-tea": "EAT",
  axe: "CHOP",
  pickaxe: "MINE",
  stone: "TOSS",
};

const PROMPT_ACTION_LABELS: Readonly<Record<string, string>> = {
  "city-npc": "TALK",
  guide: "TALK",
  merchant: "TRADE",
  blacksmith: "FORGE",
  "bounty-board": "BOARD",
  chest: "OPEN",
  stash: "OPEN",
  loot: "TAKE",
  "enter-door": "ENTER",
  "exit-interior": "EXIT",
  "knock-door": "KNOCK",
  critter: "PET",
  forage: "FORAGE",
  readable: "READ",
  secret: "READ",
  workbench: "CRAFT",
  campfire: "CRAFT",
  bed: "SLEEP",
  housing: "DEED",
  "descend-stairwell": "DESCEND",
  "seal-pedestal": "SEAL",
};

const COMBAT_INTERACT_GRACE_MS = 700;
const HEAL_OR_EAT_ITEMS = new Set(["bandage", "healing-salve", "cooked-meat", "raw-meat", "berry", "herb-tea"]);
const ARCHETYPE_ACTION_LABELS: Readonly<Record<string, string>> = { axe: "CHOP", pickaxe: "MINE" };

export function mobileActionLabelForPrompt(prompt: Pick<WorldPromptResult, "kind">): string {
  return PROMPT_ACTION_LABELS[prompt.kind] ?? "USE";
}

function labelFromItemDef(def: NonNullable<ReturnType<typeof getItemDef>>): string {
  if (def.placeStructure) return "PLACE";
  if (def.weaponArchetype) return ARCHETYPE_ACTION_LABELS[def.weaponArchetype] ?? "ATK";
  return def.healHp || def.buffEffect || def.curesStatuses ? "USE" : "ATK";
}

function actionLabelForHeldItem(heldItem: string | null): string {
  if (!heldItem) return "ATK";
  if (isBowItem(heldItem)) return "BOW";
  const mapped = ITEM_ACTION_LABELS[heldItem];
  if (mapped) return mapped;
  const def = getItemDef(heldItem);
  return def ? labelFromItemDef(def) : "ATK";
}

function makeCombatBtn(cls: string, label: string, aria: string): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `ow-touch-btn ${cls}`;
  btn.textContent = label;
  btn.setAttribute("aria-label", aria);
  return btn;
}

export class MobileCombatControls {
  private readonly atkBtn: HTMLButtonElement;
  private readonly jumpBtn: HTMLButtonElement;
  private readonly rollBtn: HTMLButtonElement;
  private readonly sneakBtn: HTMLButtonElement;
  private readonly blockBtn: HTMLButtonElement;
  private readonly rotBtn: HTMLButtonElement;
  private readonly dismantleBtn: HTMLButtonElement;
  private readonly handlers: MobileCombatHandlers;
  private heldItem: string | null = null;
  private hasPlaceable = false;
  private isBowHeld = false;
  private activeInteract: Pick<WorldPromptResult, "kind" | "label"> | null = null;
  private lastCombatMs = -Infinity;
  private atkPointerId: number | null = null;
  private usingHeldItem = false;
  private pendingInteractTap = false;
  private atkOrigin = { x: 0, y: 0 };
  private atkDragAim: { x: number; y: number } | undefined;
  private attackQueued = false;
  private bowReleaseQueued = false;
  private dodgeQueued = false;
  private blockHeld = false;
  private crouching = false;

  constructor(host: HTMLElement, handlers: MobileCombatHandlers = {}) {
    this.handlers = handlers;
    const cluster = document.createElement("div");
    cluster.className = "ow-combat-cluster";
    this.atkBtn = makeCombatBtn("ow-atk-btn", "ATK", "Interact, use held item, or attack");
    this.jumpBtn = makeCombatBtn("ow-jump-btn", "JUMP", "Jump");
    this.rollBtn = makeCombatBtn("ow-roll-btn", "ROLL", "Dodge roll");
    this.sneakBtn = makeCombatBtn("ow-roll-btn ow-sneak-btn", "SNEAK", "Toggle crouch sneak");
    this.blockBtn = makeCombatBtn("ow-block-btn", "BLOCK", "Raise shield block");
    this.blockBtn.hidden = true;
    this.rotBtn = makeCombatBtn("ow-roll-btn ow-rot-btn", "ROT", "Rotate placement");
    this.rotBtn.hidden = true;
    this.dismantleBtn = makeCombatBtn("ow-roll-btn ow-dismantle-btn", "DISMANTLE", "Dismantle nearby structure");
    this.dismantleBtn.hidden = true;
    const primaryRow = document.createElement("div");
    primaryRow.className = "ow-combat-row ow-combat-row-primary";
    primaryRow.append(this.blockBtn, this.atkBtn, this.jumpBtn);
    const utilityRow = document.createElement("div");
    utilityRow.className = "ow-combat-row ow-combat-row-utility";
    utilityRow.append(this.rotBtn, this.dismantleBtn, this.sneakBtn, this.rollBtn);
    cluster.append(primaryRow, utilityRow);
    host.append(cluster);
    this.bindAtk();
    this.bindRollAndBlock();
  }

  setBuildContext(opts: { readonly hasPlaceable: boolean; readonly nearDismantle: boolean }): void {
    this.hasPlaceable = opts.hasPlaceable;
    this.rotBtn.hidden = !opts.hasPlaceable;
    this.dismantleBtn.hidden = !opts.nearDismantle;
  }

  setInteractPrompt(prompt: Pick<WorldPromptResult, "kind" | "label"> | null, hostileNearby: boolean): void {
    const now = performance.now();
    if (hostileNearby) this.lastCombatMs = now;
    const suppressForCombat = hostileNearby || now - this.lastCombatMs < COMBAT_INTERACT_GRACE_MS;
    this.activeInteract = prompt && !suppressForCombat ? prompt : null;
    this.syncPrimaryBtn();
  }

  setCrouching(next: boolean): void { this.crouching = next; this.sneakBtn.dataset.active = String(next); }

  resetHeldInputs(): void {
    if (this.usingHeldItem) this.handlers.onUseHeldEnd?.();
    this.usingHeldItem = false; this.pendingInteractTap = false; this.atkPointerId = null; this.atkDragAim = undefined;
    this.atkBtn.dataset.active = "false"; this.attackQueued = false; this.bowReleaseQueued = false; this.dodgeQueued = false;
    this.setBlockHeld(false);
  }

  private syncPrimaryBtn(): void {
    if (this.activeInteract) {
      this.atkBtn.textContent = mobileActionLabelForPrompt(this.activeInteract);
      this.atkBtn.dataset.role = "interact";
      return;
    }
    this.atkBtn.textContent = actionLabelForHeldItem(this.heldItem);
    this.atkBtn.dataset.role = this.heldItem && HEAL_OR_EAT_ITEMS.has(this.heldItem) ? "heal" : (this.heldItem ?? "none");
  }

  setGear(gear: { readonly heldItem: string | null; readonly offhandItem?: string | null | undefined; readonly hasShield: boolean }): void {
    this.heldItem = gear.heldItem;
    this.isBowHeld = isBowItem(gear.heldItem);
    this.syncPrimaryBtn();
    const offhand = gear.offhandItem !== undefined ? gear.offhandItem : (gear.hasShield ? "wooden-shield" : null);
    const blockMode = resolveBlockMode(gear.heldItem, offhand);
    this.blockBtn.hidden = blockMode === "none";
    this.blockBtn.textContent = blockMode === "twoHanded" ? "PARRY" : "BLOCK";
    if (blockMode === "none") this.setBlockHeld(false);
  }

  consumeState(): MobileCombatState {
    const attack = this.attackQueued; const bowRelease = this.bowReleaseQueued; const dodge = this.dodgeQueued;
    this.attackQueued = false; this.bowReleaseQueued = false; this.dodgeQueued = false;
    const held = this.atkPointerId !== null && !this.usingHeldItem && !this.pendingInteractTap;
    return {
      attack, attackHold: !this.isBowHeld && held,
      bowDraw: this.isBowHeld && held, bowRelease,
      block: this.blockHeld, dodge, crouch: this.crouching,
      aim: this.isBowHeld && held ? this.atkDragAim : undefined,
    };
  }

  private handlePrimaryPress(e: PointerEvent): void {
    if (this.activeInteract) { this.pendingInteractTap = true; return; }
    if (this.hasPlaceable && this.handlers.onPlaceGhost?.()) { this.atkPointerId = null; this.atkBtn.dataset.active = "false"; return; }
    if (this.handlers.onUseHeldStart?.()) { this.usingHeldItem = true; return; }
    if (!this.isBowHeld) { this.attackQueued = true; this.lastCombatMs = performance.now(); return; }
    this.atkOrigin = { x: e.clientX, y: e.clientY };
    this.atkDragAim = undefined;
  }

  private finishAtkPointer(e: PointerEvent, completed: boolean): void {
    if (e.pointerId !== this.atkPointerId) return;
    const wasInteract = this.pendingInteractTap;
    this.pendingInteractTap = false; this.atkPointerId = null; this.atkBtn.dataset.active = "false";
    if (wasInteract) {
      if (completed) { e.preventDefault(); e.stopPropagation(); this.handlers.onInteract?.(); }
      return;
    }
    if (this.usingHeldItem) { this.usingHeldItem = false; this.handlers.onUseHeldEnd?.(); }
    else if (this.isBowHeld) this.bowReleaseQueued = true;
  }

  private bindAtk(): void {
    this.atkBtn.addEventListener("pointerdown", (e) => {
      e.stopPropagation(); this.atkBtn.setPointerCapture?.(e.pointerId);
      this.atkPointerId = e.pointerId; this.atkBtn.dataset.active = "true";
      this.handlePrimaryPress(e);
    });
    this.atkBtn.addEventListener("pointermove", (e) => this.updateBowDrag(e));
    this.atkBtn.addEventListener("pointerup", (e) => this.finishAtkPointer(e, true));
    this.atkBtn.addEventListener("pointercancel", (e) => this.finishAtkPointer(e, false));
    this.atkBtn.addEventListener("click", (e) => e.stopPropagation());
  }

  private updateBowDrag(e: PointerEvent): void {
    if (!this.isBowHeld || e.pointerId !== this.atkPointerId) return;
    const dx = e.clientX - this.atkOrigin.x;
    const dy = e.clientY - this.atkOrigin.y;
    const mag = Math.hypot(dx, dy);
    if (mag > 8) this.atkDragAim = { x: dx / mag, y: dy / mag };
  }

  private bindRollAndBlock(): void {
    this.jumpBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.handlers.onJump?.(); });
    this.rollBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.dodgeQueued = true; });
    this.sneakBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.setCrouching(!this.crouching); });
    this.rotBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.handlers.onRotateGhost?.(); });
    this.dismantleBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.handlers.onDismantle?.(); });
    this.blockBtn.addEventListener("pointerdown", (e) => { e.stopPropagation(); this.blockBtn.setPointerCapture?.(e.pointerId); this.setBlockHeld(true); });
    const endBlock = (): void => this.setBlockHeld(false);
    this.blockBtn.addEventListener("pointerup", endBlock);
    this.blockBtn.addEventListener("pointercancel", endBlock);
  }

  private setBlockHeld(next: boolean): void { this.blockHeld = next; this.blockBtn.dataset.active = String(next); }
}
