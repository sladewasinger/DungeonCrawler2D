/** Per-tick player aim resolution across Gamepad, mobile auto-aim, Kid Mode cone, and desktop mouse. */
import { isBowItem } from "@dc2d/content";
import { ELEVATION_LIFT_TILES, type PlayerSnapshot, type WorldEntitySnapshot } from "@dc2d/engine";
import {
  EntityVelocityTracker, isTouchViewport, resolveMobileBowAutoAim, resolveMobileMeleeAutoAim,
} from "./autoAim.js";
import type { CombatInputsFrame, InputController } from "./controller.js";
import { resolveKidConeAutoAim } from "./kidAndGamepadInput.js";

function resolveMouseAim(opts: {
  readonly input: InputController;
  readonly nowMs: number;
  readonly localPose: () => { readonly x: number; readonly y: number; readonly elevation: number };
  readonly screenToWorldTile: (sx: number, sy: number) => { readonly x: number; readonly y: number };
}): { readonly x: number; readonly y: number } | undefined {
  const mouse = opts.input.mouseAim(opts.nowMs);
  if (!mouse) return undefined;
  const me = opts.localPose();
  const target = opts.screenToWorldTile(mouse.x, mouse.y);
  const dx = target.x - me.x;
  const dy = target.y - (me.y - me.elevation * ELEVATION_LIFT_TILES - 0.52);
  const mag = Math.hypot(dx, dy);
  return mag > 0.05 ? { x: dx / mag, y: dy / mag } : undefined;
}

const hasPlayerCombatPose = (local?: PlayerSnapshot): boolean =>
  Boolean(local && ((local.swingProgress ?? 0) > 0 || (local.heavyCharge ?? 0) > 0 || (local.bowCharge ?? 0) > 0.001));

const wantsCombatAim = (combat: CombatInputsFrame, local?: PlayerSnapshot): boolean =>
  combat.attack || combat.attackHold || combat.bowDraw || combat.bowRelease || hasPlayerCombatPose(local);

function resolveTouchMeleeSnap(opts: {
  readonly combat: CombatInputsFrame; readonly move: { readonly x: number; readonly y: number };
  readonly local?: PlayerSnapshot | undefined; readonly entities: readonly WorldEntitySnapshot[];
}): { readonly x: number; readonly y: number } | undefined {
  if (!opts.local || !opts.combat.attack || isBowItem(opts.local.heldItem) || !isTouchViewport()) return undefined;
  const facing = Math.hypot(opts.move.x, opts.move.y) > 0.05 ? opts.move : { x: opts.local.facingX, y: opts.local.facingY };
  return resolveMobileMeleeAutoAim({ local: opts.local, entities: opts.entities, facing });
}

export interface TickAimContext {
  readonly input: InputController;
  readonly nowMs: number;
  readonly autoAimEnabled: boolean;
  readonly velTracker: EntityVelocityTracker;
  readonly localPose: () => { readonly x: number; readonly y: number; readonly elevation: number };
  readonly screenToWorldTile: (sx: number, sy: number) => { readonly x: number; readonly y: number };
  readonly combat: CombatInputsFrame;
  readonly move: { readonly x: number; readonly y: number };
  readonly local?: PlayerSnapshot | undefined;
  readonly entities: readonly WorldEntitySnapshot[];
}

function resolveDesktopOrKidAim(opts: TickAimContext): { readonly x: number; readonly y: number } | undefined {
  if (opts.input.isKidModeActive() && opts.local) {
    const facing = Math.hypot(opts.move.x, opts.move.y) > 0.05 ? opts.move : { x: opts.local.facingX, y: opts.local.facingY };
    return resolveKidConeAutoAim({ local: opts.local, entities: opts.entities, facing, isBowHeld: isBowItem(opts.local.heldItem) });
  }
  const stationary = Math.hypot(opts.move.x, opts.move.y) <= 0.05;
  return stationary || wantsCombatAim(opts.combat, opts.local) ? resolveMouseAim(opts) : undefined;
}

export function resolveAimForTick(opts: TickAimContext): { readonly x: number; readonly y: number } | undefined {
  const padAim = opts.input.gamepadAim();
  if (padAim) return padAim;
  if (opts.combat.mobileAim) {
    return opts.autoAimEnabled && opts.local
      ? resolveMobileBowAutoAim({ aim: opts.combat.mobileAim, local: opts.local, entities: opts.entities, tracker: opts.velTracker })
      : opts.combat.mobileAim;
  }
  if (isTouchViewport()) return opts.autoAimEnabled ? resolveTouchMeleeSnap(opts) : undefined;
  return resolveDesktopOrKidAim(opts);
}
