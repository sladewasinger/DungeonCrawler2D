/** 1-of-3 Milestone Perk Draft overlay modal with keyboard [1][2][3] and responsive cards [REQ-P10-03]. */
import { getPerkDef } from "@dc2d/content";
import type { PlayerProgressionSnapshot } from "@dc2d/engine";

const CSS_ID = "dc2d-perk-modal-css";

function ensureStyles(): void {
  if (document.getElementById(CSS_ID)) return;
  const s = document.createElement("style");
  s.id = CSS_ID;
  s.textContent = `
    .ow-perk-backdrop { position: fixed; inset: 0; z-index: 62; display: flex; align-items: center; justify-content: center; background: rgba(2,6,23,.72); backdrop-filter: blur(4px); padding: clamp(4px, 1.5dvh, 16px); }
    .ow-perk-backdrop[hidden] { display: none; }
    .ow-perk-dialog { width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh; box-sizing: border-box; overflow: hidden; display: grid; grid-template-rows: auto minmax(0, 1fr); padding: clamp(10px, 2dvh, 18px) clamp(12px, 2.2dvw, 20px); border-radius: 16px; background: rgba(15,23,42,.96); border: 1px solid rgba(251,191,36,.45); color: #f8fafc; font-family: system-ui,sans-serif; box-shadow: 0 20px 50px rgba(0,0,0,.65); gap: clamp(6px, 1.5dvh, 12px); }
    .ow-perk-head { display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: clamp(13px, 2.5dvh, 16px); color: #fde68a; }
    .ow-perk-grid { min-height: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: clamp(6px, 1.4dvw, 12px); }
    .ow-perk-card { cursor: pointer; text-align: left; min-height: 0; height: 100%; display: flex; flex-direction: column; justify-content: center; padding: clamp(8px, 1.6dvh, 14px); border-radius: 12px; background: rgba(30,41,59,.9); border: 1px solid rgba(148,163,184,.32); color: #f8fafc; transition: border-color 120ms, transform 120ms; overflow: hidden; box-sizing: border-box; }
    .ow-perk-card:hover { border-color: #fbbf24; transform: translateY(-2px); }
    .ow-perk-cat { font-size: clamp(9px, 1.7dvh, 11px); text-transform: uppercase; color: #38bdf8; font-weight: 800; letter-spacing: .06em; }
    .ow-perk-name { font-size: clamp(12px, 2.5dvh, 15px); font-weight: 800; margin: 3px 0; color: #fef08a; }
    .ow-perk-desc { font-size: clamp(10px, 2dvh, 12px); color: #cbd5e1; line-height: 1.35; }
    @media (max-width: 560px) { .ow-perk-grid { grid-template-columns: 1fr; grid-template-rows: repeat(3, minmax(0, 1fr)); } }
  `;
  document.head.append(s);
}

export class PerkDraftModal {
  readonly el: HTMLDivElement;
  private readonly gridEl: HTMLDivElement;
  private readonly closeBtn: HTMLButtonElement;
  private open = false;
  private currentIds: readonly string[] = [];

  constructor(host: HTMLElement, private readonly onPick: (perkId: string) => void) {
    ensureStyles();
    this.el = document.createElement("div");
    this.el.className = "ow-perk-backdrop";
    this.el.dataset.testid = "perk-draft-modal";
    this.el.hidden = true;
    const dialog = document.createElement("div"); dialog.className = "ow-perk-dialog";
    const head = document.createElement("div"); head.className = "ow-perk-head";
    const title = document.createElement("span"); title.textContent = "Milestone Perk Draft — Choose 1";
    this.closeBtn = document.createElement("button");
    this.closeBtn.type = "button"; this.closeBtn.className = "ow-pill"; this.closeBtn.textContent = "Later [Esc]";
    this.closeBtn.addEventListener("click", () => this.setOpen(false));
    head.append(title, this.closeBtn);
    this.gridEl = document.createElement("div"); this.gridEl.className = "ow-perk-grid";
    dialog.append(head, this.gridEl);
    this.el.append(dialog);
    host.append(this.el);
  }

  isOpen(): boolean { return this.open; }
  setOpen(next: boolean): void { this.open = next; this.el.hidden = !next; }
  pickIndex(idx: number): boolean {
    const id = this.currentIds[idx];
    if (!id || !this.open) return false;
    this.onPick(id);
    this.setOpen(false);
    return true;
  }

  sync(prog?: PlayerProgressionSnapshot | undefined): void {
    const choices = prog?.pendingDraftChoices ?? [];
    if (choices.length === 0) { this.currentIds = []; this.setOpen(false); return; }
    const sig = choices.join(",");
    if (sig === this.currentIds.join(",")) return;
    this.currentIds = choices;
    this.gridEl.replaceChildren();
    choices.forEach((id, idx) => {
      const def = getPerkDef(id);
      if (!def) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ow-perk-card";
      btn.dataset.testid = `perk-card-${id}`;
      const cat = document.createElement("div"); cat.className = "ow-perk-cat"; cat.textContent = `[${idx + 1}] ${def.category}`;
      const nm = document.createElement("div"); nm.className = "ow-perk-name"; nm.textContent = def.name;
      const desc = document.createElement("div"); desc.className = "ow-perk-desc"; desc.textContent = def.description;
      btn.append(cat, nm, desc);
      btn.addEventListener("click", () => { this.onPick(id); this.setOpen(false); });
      this.gridEl.append(btn);
    });
  }
}
