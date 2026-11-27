/** Coordinates DCC Floor Countdown HUD, Boss HP Bar, Progression XP Badge, and [P] Milestone Perk Modal. */
import type { BossHudSnapshot, FloorClockSnapshot, PlayerProgressionSnapshot } from "@dc2d/engine";
import { BossHealthBar } from "../hud/boss/bossHealthBar.js";
import { CollapseTimerHud } from "../hud/collapseTimerHud.js";
import { PerkDraftModal } from "./perkDraftModal.js";
import { ProgressionBadge } from "./progressionBadge.js";

export interface ProgressionHudState {
  readonly floorState?: FloorClockSnapshot | undefined;
  readonly selfProgression?: PlayerProgressionSnapshot | undefined;
  readonly bossHud?: BossHudSnapshot | undefined;
}

export class ProgressionHudController {
  private readonly timerHud: CollapseTimerHud;
  private readonly bossHud: BossHealthBar;
  private readonly badge: ProgressionBadge;
  private readonly modal: PerkDraftModal;
  private hasPendingDraft = false;

  constructor(opts: { readonly host: HTMLElement; readonly onPickPerk: (perkId: string) => void; readonly onOpenChange?: (open: boolean) => void }) {
    this.timerHud = new CollapseTimerHud(opts.host);
    this.bossHud = new BossHealthBar(opts.host);
    this.modal = new PerkDraftModal(opts.host, (perkId) => opts.onPickPerk(perkId));
    this.badge = new ProgressionBadge(opts.host, () => {
      if (!this.hasPendingDraft) return;
      const next = !this.modal.isOpen();
      if (next) opts.onOpenChange?.(true);
      this.modal.setOpen(next);
    });
    window.addEventListener("keydown", (ev) => this.handleKeyDown(ev, opts.onOpenChange));
  }

  private toggleDraft(onOpenChange?: (open: boolean) => void): void {
    const next = !this.modal.isOpen();
    if (next) onOpenChange?.(true);
    this.modal.setOpen(next);
  }

  private handleKeyDown(ev: KeyboardEvent, onOpenChange?: (open: boolean) => void): void {
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (ev.code === "KeyP" && this.hasPendingDraft) { this.toggleDraft(onOpenChange); return; }
    if (!this.modal.isOpen()) return;
    const idx = ["1", "2", "3"].indexOf(ev.key);
    if (idx >= 0) this.modal.pickIndex(idx);
  }

  badgeEl(): HTMLDivElement { return this.badge.el; }
  isOpen(): boolean { return this.modal.isOpen(); }
  setOpen(open: boolean): void { this.modal.setOpen(open); }

  sync(view: ProgressionHudState): void {
    this.hasPendingDraft = Boolean(view.selfProgression?.pendingDraftChoices?.length);
    this.timerHud.sync(view.floorState);
    this.bossHud.sync(view.bossHud);
    this.badge.sync(view.selfProgression);
    this.modal.sync(view.selfProgression);
  }
}
