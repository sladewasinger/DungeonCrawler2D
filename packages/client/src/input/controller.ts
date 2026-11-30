/** Touch joystick + combat buttons, world tap, desktop WASD/Arrow Kid Mode, keyboard & Gamepad shortcuts. */
import { isBowItem, resolveBlockMode } from "@dc2d/content";
import { COMBAT_TUNING } from "@dc2d/engine";
import {
  applyControllerKeyboardAction, applyPriorityKeyboardAction, assembleCombatFrame, computeTouchStickVector,
  createJoystickDom, isEditingText, isGuardedBrowserCombo, isUiTarget, nextCrouchState,
  type CombatInputsFrame, type InputCallbacks,
} from "./inputHelpers.js";
import {
  activeInputMode, isTouchInputActive, setActiveInputMode, shouldSwitchToDesktopOnMouseMove, syncInputModeFromPointerDown,
} from "./inputMode.js";
import { dispatchPadActions, EMPTY_PAD, KidAndGamepadTracker, type GamepadPollResult } from "./kidAndGamepadInput.js";
import { MobileCombatControls } from "./mobileCombatControls.js";
import type { WorldPromptResult } from "../ui/discovery/poiPromptHelper.js";

export type { CombatInputsFrame, InputCallbacks } from "./inputHelpers.js";
const KID_BOW_RELEASE_CODES = new Set(["ControlLeft", "ControlRight", "MetaLeft", "MetaRight"]);

export class InputController {
  private readonly keys = new Set<string>();
  private pointerId: number | null = null;
  private origin = { x: 0, y: 0 };
  private touchVector = { x: 0, y: 0 };
  private mouseClient: { x: number; y: number } | null = null;
  private lastMouseMove: { x: number; y: number } | null = null;
  private mouseMovedAtMs = 0;
  private lastTouchAtMs = -1000;
  private touchStartMs = 0;
  private touchMaxDist = 0;
  private jumpQueued = false;
  private dodgeQueued = false;
  private dodgeDir: { readonly x: number; readonly y: number } | undefined;
  private crouching = false;
  private crouchMode: "toggle" | "hold" = "toggle";
  private throwPebbleQueued = false;
  private interactQueued = false;
  private attackQueued = false;
  private bowReleaseQueued = false;
  private leftMouseDown = false;
  private rightMouseDown = false;
  private kidBowDrawing = false;
  private isBowHeld = false;
  private canBlock = false;
  private hasPlaceable = false;
  private selectedSlot = 0;
  private eHoldTimer: number | null = null;
  private eHoldFired = false;
  private enabled = true;
  private readonly kidPad = new KidAndGamepadTracker();
  private lastPad: GamepadPollResult | null = null;
  private readonly callbacks: InputCallbacks;
  private readonly stickEl: HTMLDivElement;
  private readonly knobEl: HTMLDivElement;
  private readonly mobileCombat: MobileCombatControls;

  constructor(host: HTMLElement, callbacks: InputCallbacks) {
    this.callbacks = callbacks;
    const { ring, knob } = createJoystickDom();
    this.stickEl = ring; this.knobEl = knob; host.append(ring);
    this.mobileCombat = new MobileCombatControls(host, {
      onMapTap: () => callbacks.onToggleMap?.(),
      onJump: () => { this.jumpQueued = true; this.syncCrouch(false); },
      onRotateGhost: () => callbacks.onRotateGhost?.(),
      onDismantle: () => callbacks.onDismantle?.(),
      onPlaceGhost: () => callbacks.onPlaceGhost?.() ?? false,
      onInteract: () => callbacks.onInteract?.(),
      onUseHeldStart: () => callbacks.onUseHeldStart?.() ?? false,
      onUseHeldEnd: () => callbacks.onUseHeldEnd?.(),
    });
    this.bindKeyboard(callbacks);
    this.bindPointer(host, callbacks);
    activeInputMode();
  }

  isKidModeActive(): boolean { return this.kidPad.isKidModeActive(); }
  gamepadAim(): { readonly x: number; readonly y: number } | undefined { return this.lastPad?.aim; }
  setCrouchMode(mode: "toggle" | "hold"): void { this.crouchMode = mode; }
  setInteractPrompt(prompt: WorldPromptResult | null, hostileNearby: boolean): void { this.mobileCombat.setInteractPrompt(prompt, hostileNearby); }
  setBuildContext(opts: { readonly hasPlaceable: boolean; readonly nearDismantle: boolean }): void { this.hasPlaceable = opts.hasPlaceable; this.mobileCombat.setBuildContext(opts); }
  setGearState(gear: { readonly heldItem: string | null; readonly offhandItem?: string | null | undefined; readonly hasShield: boolean; readonly selectedSlot?: number | undefined }): void {
    this.isBowHeld = isBowItem(gear.heldItem);
    if (gear.selectedSlot !== undefined) this.selectedSlot = gear.selectedSlot;
    const offhand = gear.offhandItem !== undefined ? gear.offhandItem : (gear.hasShield ? "wooden-shield" : null);
    this.canBlock = resolveBlockMode(gear.heldItem, offhand) !== "none";
    this.mobileCombat.setGear(gear);
  }
  setEnabled(enabled: boolean): void { if (this.enabled !== enabled) { this.enabled = enabled; if (!enabled) this.resetHeldInputs(); } }
  queueInteract(): void { this.interactQueued = true; }
  consumeJump(): boolean { const fired = this.jumpQueued; this.jumpQueued = false; return fired; }
  private mergedCombatInputs(mob: ReturnType<MobileCombatControls["consumeState"]>): { readonly dodge: boolean; readonly attack: boolean; readonly hold: boolean } {
    const pad = this.lastPad ?? EMPTY_PAD;
    dispatchPadActions({ pad, callbacks: this.callbacks, selectedSlot: this.selectedSlot });
    return { dodge: this.dodgeQueued || mob.dodge || pad.dodge, attack: this.attackQueued || mob.attack || pad.attack, hold: this.leftMouseDown || this.kidBowDrawing || pad.attackHold };
  }
  consumeCombat(): CombatInputsFrame {
    const mob = this.mobileCombat.consumeState(); const m = this.mergedCombatInputs(mob);
    if (m.dodge || m.attack || this.down("ShiftLeft", "ShiftRight")) this.syncCrouch(false);
    const out = assembleCombatFrame({
      attack: m.attack, dodge: m.dodge, attackQueued: this.attackQueued, bowReleaseQueued: this.bowReleaseQueued,
      leftMouseDown: m.hold, rightMouseDown: this.rightMouseDown, isBowHeld: this.isBowHeld, hasShield: this.canBlock,
      crouching: this.crouching, throwPebble: this.throwPebbleQueued, interact: this.interactQueued, dodgeDir: this.dodgeQueued ? this.dodgeDir : undefined, mob,
    });
    this.clearQueuedCombat(); return out;
  }
  private syncCrouch(next: boolean): void { this.crouching = next; this.mobileCombat.setCrouching(next); }
  private keyboardAxis(pos: readonly [string, string], neg: readonly [string, string]): number { return (this.down(...pos) ? 1 : 0) - (this.down(...neg) ? 1 : 0); }

  movement(): { readonly x: number; readonly y: number } {
    this.lastPad = this.enabled ? this.kidPad.pollGamepad() : null;
    if (this.pointerId !== null) return this.touchVector;
    const rawX = this.keyboardAxis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]);
    const rawY = this.keyboardAxis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
    const mag = Math.hypot(rawX, rawY);
    if (mag < 0.01) return this.lastPad?.move ?? { x: 0, y: 0 };
    const ratio = this.kidPad.isKidModeActive() || this.down("ShiftLeft", "ShiftRight") ? 1 : COMBAT_TUNING.movement.walkSpeedRatio;
    return { x: (rawX / mag) * ratio, y: (rawY / mag) * ratio };
  }

  mouseAim(nowMs: number): { readonly x: number; readonly y: number; readonly recent: boolean } | null {
    if (isTouchInputActive() || !this.mouseClient) return null;
    return { x: this.mouseClient.x, y: this.mouseClient.y, recent: nowMs - this.mouseMovedAtMs < 1500 };
  }

  private clearQueuedCombat(): void {
    this.attackQueued = false; this.bowReleaseQueued = false;
    this.dodgeQueued = false; this.dodgeDir = undefined;
    this.throwPebbleQueued = false; this.interactQueued = false;
  }

  private down(...codes: readonly string[]): boolean { return codes.some((c) => this.keys.has(c)); }

  private bindKeyboard(callbacks: InputCallbacks): void {
    window.addEventListener("keydown", (e) => {
      const editing = isEditingText(e.target);
      if (this.enabled && isGuardedBrowserCombo(e, editing)) e.preventDefault();
      if (!this.enabled || editing) { if (this.enabled && e.code === "Escape") (e.target as HTMLElement).blur(); return; }
      setActiveInputMode("desktop"); this.kidPad.recordKeyDown(e.code); this.keys.add(e.code);
      if (!e.repeat) this.handleShortcut(e, callbacks);
    });
    window.addEventListener("keyup", (e) => this.handleKeyUp(e.code));
    window.addEventListener("blur", () => this.resetHeldInputs());
    window.addEventListener("pagehide", () => this.resetHeldInputs());
    if (typeof document !== "undefined") document.addEventListener?.("visibilitychange", () => { if (document.hidden) this.resetHeldInputs(); });
  }

  private handleKeyUp(code: string): void {
    this.keys.delete(code);
    if (code === "KeyE") this.finishInteractKeyUp();
    if (code === "KeyF") this.callbacks.onUseHeldEnd?.();
    if (code === "KeyC" && this.crouchMode === "hold") this.syncCrouch(nextCrouchState(this.crouchMode, this.crouching, "release"));
    if (this.kidBowDrawing && KID_BOW_RELEASE_CODES.has(code)) { this.kidBowDrawing = false; this.bowReleaseQueued = true; }
  }

  private clearInteractHold(): void { if (this.eHoldTimer !== null) { window.clearTimeout(this.eHoldTimer); this.eHoldTimer = null; } }

  private finishInteractKeyUp(): void {
    const fired = this.eHoldFired;
    this.eHoldFired = false;
    this.clearInteractHold();
    if (fired || !this.enabled) return;
    if (!this.callbacks.onInteract) this.interactQueued = true;
    this.callbacks.onInteract?.();
  }

  private resetHeldInputs(): void {
    this.clearInteractHold(); this.eHoldFired = false; this.kidBowDrawing = false;
    this.callbacks.onUseHeldEnd?.();
    this.keys.clear(); this.leftMouseDown = false; this.rightMouseDown = false;
    this.pointerId = null; this.touchVector = { x: 0, y: 0 }; this.stickEl.style.display = "none";
    this.mobileCombat.resetHeldInputs(); this.syncCrouch(nextCrouchState(this.crouchMode, this.crouching, "blur"));
  }

  private handleKidCtrlAction(): void {
    if (this.callbacks.onKidCtrlForage?.()) return;
    if (this.isBowHeld) { this.kidBowDrawing = true; return; }
    this.attackQueued = true;
  }

  private handleShortcut(e: KeyboardEvent, callbacks: InputCallbacks): void {
    const handledPriority = applyPriorityKeyboardAction({
      e, callbacks, onJump: () => { this.jumpQueued = true; this.syncCrouch(false); }, onDodge: () => { this.dodgeQueued = true; },
      kidMode: this.kidPad.isKidModeActive(), onKidAction: () => this.handleKidCtrlAction(),
    });
    if (handledPriority) return;
    applyControllerKeyboardAction({
      code: e.code, e, callbacks, crouch: { mode: this.crouchMode, value: this.crouching },
      onThrowPebble: () => { this.throwPebbleQueued = true; }, onSyncCrouch: (next) => this.syncCrouch(next),
      onInteractHoldStart: () => {
        this.clearInteractHold(); this.eHoldFired = false;
        this.eHoldTimer = window.setTimeout(() => { this.eHoldTimer = null; this.eHoldFired = true; callbacks.onDismantle?.(); }, 600);
      },
    });
  }

  private bindPointer(host: HTMLElement, callbacks: InputCallbacks): void {
    window.addEventListener("pointerdown", (e) => this.handleWindowPointerDown(e), { passive: true });
    host.addEventListener("contextmenu", (e) => { if (this.enabled && !isUiTarget(e.target)) e.preventDefault(); });
    host.addEventListener("pointerdown", (e) => { if (!this.enabled) return; this.startTouch(e); this.onMouseDown(e); });
    host.addEventListener("pointermove", (e) => { this.moveTouch(e); this.trackMouseAim(e); });
    window.addEventListener("pointerup", (e) => { this.endTouch(e, true, callbacks); this.onMouseUp(e); });
    window.addEventListener("pointercancel", (e) => { this.endTouch(e, false, callbacks); this.onMouseUp(e); });
  }

  private handleWindowPointerDown(e: PointerEvent): void {
    const now = performance.now();
    syncInputModeFromPointerDown(e.pointerType, now - this.lastTouchAtMs);
    if (e.pointerType !== "touch") return;
    this.lastTouchAtMs = now; this.mouseClient = null; this.lastMouseMove = null;
  }

  private tryBeginPrimaryAction(): boolean {
    return this.hasPlaceable && Boolean(this.callbacks.onPlaceGhost?.());
  }

  private onPrimaryMouseDown(): void {
    if (this.tryBeginPrimaryAction()) return;
    this.leftMouseDown = true;
    if (this.callbacks.onUseHeldStart?.()) return;
    if (!this.isBowHeld) this.attackQueued = true;
  }

  private onMouseDown(e: PointerEvent): void {
    if (e.pointerType !== "mouse" || isUiTarget(e.target) || performance.now() - this.lastTouchAtMs <= 500) return;
    this.kidPad.clearKidModeOnMouse();
    this.mouseClient = { x: e.clientX, y: e.clientY }; this.mouseMovedAtMs = performance.now();
    if (e.button === 2) { this.rightMouseDown = true; return; }
    if (e.button === 0) this.onPrimaryMouseDown();
  }

  private onMouseUp(e: PointerEvent): void {
    if (e.pointerType !== "mouse") return;
    if (e.button === 0) {
      this.callbacks.onUseHeldEnd?.();
      if (this.leftMouseDown && this.isBowHeld) this.bowReleaseQueued = true;
      this.leftMouseDown = false;
    } else if (e.button === 2) { this.rightMouseDown = false; }
  }

  private trackMouseAim(e: PointerEvent): void {
    if (e.pointerType !== "mouse" || (e.target as HTMLElement | null)?.closest(".ow-modal")) return;
    const msSinceTouch = performance.now() - this.lastTouchAtMs;
    if (msSinceTouch <= 500) return;
    if (isTouchInputActive()) {
      const prev = this.lastMouseMove; this.lastMouseMove = { x: e.clientX, y: e.clientY };
      if (!prev || !shouldSwitchToDesktopOnMouseMove({ dx: e.clientX - prev.x, dy: e.clientY - prev.y, msSinceTouch })) return;
      setActiveInputMode("desktop");
    }
    this.mouseClient = { x: e.clientX, y: e.clientY }; this.mouseMovedAtMs = performance.now();
  }

  private startTouch(e: PointerEvent): void {
    if (e.pointerType !== "touch" || this.pointerId !== null || isUiTarget(e.target)) return;
    this.pointerId = e.pointerId; this.origin = { x: e.clientX, y: e.clientY };
    this.touchStartMs = performance.now(); this.touchMaxDist = 0; this.touchVector = { x: 0, y: 0 };
    this.stickEl.style.left = `${e.clientX}px`; this.stickEl.style.top = `${e.clientY}px`;
    this.stickEl.style.display = "block"; this.knobEl.style.transform = "translate(-50%, -50%)";
  }

  private moveTouch(e: PointerEvent): void {
    if (e.pointerId !== this.pointerId) return;
    const step = computeTouchStickVector({ dx: e.clientX - this.origin.x, dy: e.clientY - this.origin.y, maxRadius: 46, deadzone: COMBAT_TUNING.movement.joystickDeadzone });
    this.touchMaxDist = Math.max(this.touchMaxDist, step.dist);
    this.knobEl.style.transform = `translate(calc(-50% + ${step.kx}px), calc(-50% + ${step.ky}px))`; this.touchVector = step.vector;
  }

  private endTouch(e: PointerEvent, completed: boolean, callbacks: InputCallbacks): void {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null; this.touchVector = { x: 0, y: 0 }; this.stickEl.style.display = "none";
    if (completed && this.enabled && this.touchMaxDist < 14 && performance.now() - this.touchStartMs < 260) {
      e.preventDefault();
      callbacks.onWorldTap?.(e.clientX, e.clientY);
    }
  }
}
