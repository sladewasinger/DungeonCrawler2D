/** Arrow-Key Kid Mode (auto-run, 150-deg cone auto-aim, [Ctrl]/[Cmd] action) and Web Gamepad polling. */
import type { PlayerSnapshot, WorldEntitySnapshot } from "@dc2d/engine";
import type { InputCallbacks } from "./inputHelpers.js";

const KID_CONE_COS = Math.cos((75 * Math.PI) / 180);
const STICK_DEADZONE = 0.22;
const ARROW_CODES = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
const WASD_CODES = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

export interface GamepadPollResult {
  readonly move: { readonly x: number; readonly y: number };
  readonly aim?: { readonly x: number; readonly y: number } | undefined;
  readonly attack: boolean;
  readonly attackHold: boolean;
  readonly interact: boolean;
  readonly dodge: boolean;
  readonly useHeld: boolean;
  readonly torch: boolean;
  readonly map: boolean;
  readonly settings: boolean;
  readonly hotbarStep: -1 | 0 | 1;
}

export const EMPTY_PAD: GamepadPollResult = {
  move: { x: 0, y: 0 }, attack: false, attackHold: false, interact: false,
  dodge: false, useHeld: false, torch: false, map: false, settings: false, hotbarStep: 0,
};

function readAxisPair(axes: readonly number[], ix: number, iy: number): { readonly x: number; readonly y: number; readonly mag: number } {
  const rx = axes[ix] ?? 0;
  const ry = axes[iy] ?? 0;
  const rawMag = Math.hypot(rx, ry);
  if (rawMag < STICK_DEADZONE) return { x: 0, y: 0, mag: 0 };
  const clamped = Math.min(1, rawMag);
  return { x: (rx / rawMag) * clamped, y: (ry / rawMag) * clamped, mag: clamped };
}

function btnDown(buttons: readonly GamepadButton[], idx: number): number {
  return buttons[idx]?.pressed ? 1 : 0;
}

function readDpadMove(buttons: readonly GamepadButton[]): { readonly x: number; readonly y: number } {
  const dx = btnDown(buttons, 15) - btnDown(buttons, 14);
  const dy = btnDown(buttons, 13) - btnDown(buttons, 12);
  const mag = Math.hypot(dx, dy);
  return mag > 0 ? { x: dx / mag, y: dy / mag } : { x: 0, y: 0 };
}

export class KidAndGamepadTracker {
  private arrowKidMode = false;
  private prevPressed: boolean[] = [];

  isKidModeActive(): boolean { return this.arrowKidMode; }
  clearKidModeOnMouse(): void { this.arrowKidMode = false; }

  recordKeyDown(code: string): void {
    if (ARROW_CODES.has(code)) this.arrowKidMode = true;
    else if (WASD_CODES.has(code)) this.arrowKidMode = false;
  }

  private edge(buttons: readonly GamepadButton[], idx: number): boolean {
    const down = Boolean(buttons[idx]?.pressed);
    const was = this.prevPressed[idx] ?? false;
    this.prevPressed[idx] = down;
    return down && !was;
  }

  private anyPressed(b: readonly GamepadButton[], indices: readonly number[]): boolean {
    return indices.some((i) => b[i]?.pressed);
  }

  private readPadButtons(b: readonly GamepadButton[]): Omit<GamepadPollResult, "move" | "aim"> {
    const step: -1 | 0 | 1 = this.edge(b, 15) ? 1 : this.edge(b, 14) ? -1 : 0;
    return {
      attack: this.edge(b, 2) || this.edge(b, 7),
      attackHold: this.anyPressed(b, [2, 7, 5]),
      interact: this.edge(b, 0), dodge: this.edge(b, 1), useHeld: this.edge(b, 3),
      torch: this.edge(b, 4), map: this.edge(b, 8), settings: this.edge(b, 9), hotbarStep: step,
    };
  }

  pollGamepad(): GamepadPollResult {
    const pads = typeof navigator !== "undefined" ? navigator.getGamepads?.() : null;
    const pad = pads ? Array.from(pads).find((p): p is Gamepad => Boolean(p && p.connected)) : undefined;
    if (!pad) { this.prevPressed = []; return EMPTY_PAD; }
    const left = readAxisPair(pad.axes, 0, 1);
    const move = left.mag > 0 ? { x: left.x, y: left.y } : readDpadMove(pad.buttons);
    const right = readAxisPair(pad.axes, 2, 3);
    return {
      move, ...(right.mag > 0 ? { aim: { x: right.x / right.mag, y: right.y / right.mag } } : {}),
      ...this.readPadButtons(pad.buttons),
    };
  }
}

function dispatchPadHudToggles(pad: GamepadPollResult, callbacks: InputCallbacks, selectedSlot: number): void {
  if (pad.map) callbacks.onToggleMap?.();
  if (pad.settings) callbacks.onClosePanels();
  if (pad.hotbarStep !== 0) {
    const base = selectedSlot < 0 ? 0 : selectedSlot;
    callbacks.onSelectHotbar((base + pad.hotbarStep + 9) % 9);
  }
}

export function dispatchPadActions(opts: {
  readonly pad: GamepadPollResult; readonly callbacks: InputCallbacks; readonly selectedSlot: number;
}): void {
  const { pad, callbacks, selectedSlot } = opts;
  if (pad.interact) callbacks.onInteract?.();
  if (pad.useHeld) callbacks.onUseHeldItem?.();
  if (pad.torch) callbacks.onToggleTorch();
  dispatchPadHudToggles(pad, callbacks, selectedSlot);
}

export function resolveKidConeAutoAim(opts: {
  readonly local: PlayerSnapshot;
  readonly entities: readonly WorldEntitySnapshot[];
  readonly facing: { readonly x: number; readonly y: number };
  readonly isBowHeld: boolean;
}): { readonly x: number; readonly y: number } {
  const fMag = Math.max(0.01, Math.hypot(opts.facing.x, opts.facing.y));
  const fx = opts.facing.x / fMag;
  const fy = opts.facing.y / fMag;
  let bestDist = opts.isBowHeld ? 15.0 : 4.2;
  let bestDir: { readonly x: number; readonly y: number } = { x: fx, y: fy };
  for (const e of opts.entities) {
    if (e.corpse || e.hp <= 0) continue;
    const dx = e.x - opts.local.x;
    const dy = e.y - opts.local.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.1 || d > bestDist || (dx / d) * fx + (dy / d) * fy < KID_CONE_COS) continue;
    bestDist = d;
    bestDir = { x: dx / d, y: dy / d };
  }
  return bestDir;
}
