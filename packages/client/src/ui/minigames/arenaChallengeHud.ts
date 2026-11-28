/** Live HUD banner shown during Garrison Archery or Sparring Duel challenges. */
import type { CityProgressSnapshot, MinigameStateSnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";

export class ArenaChallengeHud {
  readonly el: HTMLElement;
  private readonly labelEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly cancelBtn: HTMLButtonElement;
  private activeKind: "archery" | "sparring" = "archery";

  constructor(host: HTMLElement, onCancel: (kind: "archery" | "sparring") => void) {
    this.el = domNode("div", "ow-bounty-hud ow-arena-hud");
    this.el.style.left = "50%";
    this.el.style.right = "auto";
    this.el.style.transform = "translateX(-50%)";
    this.el.style.top = "56px";
    this.el.style.maxWidth = "440px";
    this.el.style.zIndex = "43";
    this.el.style.pointerEvents = "auto";
    this.el.hidden = true;
    const head = domNode("div", "ow-bounty-hud-head");
    const title = domNode("span"); title.textContent = "Arena Challenge";
    this.cancelBtn = domNode("button", "ow-hub-btn"); this.cancelBtn.type = "button"; this.cancelBtn.textContent = "Cash Out / End";
    this.cancelBtn.addEventListener("click", () => onCancel(this.activeKind));
    head.append(title, this.cancelBtn);
    this.labelEl = domNode("div", "ow-hub-title");
    this.hintEl = domNode("div", "ow-hub-sub");
    this.el.append(head, this.labelEl, this.hintEl);
    host.appendChild(this.el);
  }

  sync(progress: CityProgressSnapshot | undefined): void {
    const mg = progress?.activeMinigame;
    if (!mg?.active || mg.kind === "dice") { this.el.hidden = true; return; }
    this.el.hidden = false;
    this.activeKind = mg.kind;
    this.labelEl.textContent = formatArenaStatus(mg);
    this.hintEl.textContent = mg.kind === "archery"
      ? "Aim cursor at the 3 straw targets right of the wall & shoot (Loaned Bow equipped)"
      : "Strike Captain Bram or the Sparring Dummy in the courtyard!";
  }
}

function formatArenaStatus(mg: MinigameStateSnapshot): string {
  const sec = Math.max(0, Math.ceil(mg.remainingSec ?? 0));
  if (mg.kind === "archery") return `Archery Range: ${mg.hits ?? 0} bullseyes · ${sec}s left`;
  return `Sparring Bout: ${mg.hits ?? 0} hits · ${sec}s left`;
}
