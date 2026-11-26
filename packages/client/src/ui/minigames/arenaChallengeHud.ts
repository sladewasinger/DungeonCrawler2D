/** Compact HUD banner tracking live East Garrison Archery Range & Arena Sparring challenges [REQ-P9-30]. */
import type { CityProgressSnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";

export class ArenaChallengeHud {
  readonly el: HTMLElement;
  private readonly labelEl: HTMLElement;
  private readonly cancelBtn: HTMLButtonElement;

  constructor(host: HTMLElement, onCancel: (game: "archery" | "sparring") => void) {
    this.el = domNode("div", "ow-bounty-hud ow-arena-hud");
    this.el.hidden = true;
    const head = domNode("div", "ow-bounty-hud-head");
    const title = domNode("span"); title.textContent = "Arena Challenge";
    this.cancelBtn = domNode("button", "ow-pill"); this.cancelBtn.type = "button"; this.cancelBtn.textContent = "Cash Out / End";
    this.cancelBtn.addEventListener("click", () => {
      const game = this.el.dataset.game === "sparring" ? "sparring" : "archery";
      onCancel(game);
    });
    head.append(title, this.cancelBtn);
    this.labelEl = domNode("div", "ow-bounty-hud-line");
    this.el.append(head, this.labelEl);
    host.append(this.el);
  }

  sync(progress?: CityProgressSnapshot | undefined): void {
    const mg = progress?.activeMinigame;
    const active = Boolean(mg?.active && (mg.kind === "archery" || mg.kind === "sparring"));
    this.el.hidden = !active;
    if (!active || !mg) return;
    this.el.dataset.game = mg.kind;
    this.labelEl.textContent = formatArenaStatus(mg);
  }
}

function formatArenaStatus(mg: NonNullable<CityProgressSnapshot["activeMinigame"]>): string {
  const timer = mg.remainingSec !== undefined ? `${Math.ceil(mg.remainingSec)}s` : "";
  return mg.kind === "archery" ? `Archery Targets Hit: ${mg.hits ?? 0} · ${timer}` : `Arena Sparring Duel · ${timer}`;
}
