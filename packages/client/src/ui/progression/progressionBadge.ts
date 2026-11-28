/** Compact Crawler Level / XP badge and pulsing Perk Ready [P] button [REQ-P10-03]. */
import type { PlayerProgressionSnapshot } from "@dc2d/engine";

const CSS_ID = "dc2d-prog-badge-css";

function ensureStyles(): void {
  if (document.getElementById(CSS_ID)) return;
  const s = document.createElement("style");
  s.id = CSS_ID;
  s.textContent = `
    .ow-prog-badge { display: flex; align-items: center; gap: 8px; padding: 6px 11px; border-radius: 10px; background: rgba(12,18,26,.86); border: 1px solid rgba(148,163,184,.32); color: #f8fafc; font: 700 12px/1.1 system-ui,sans-serif; pointer-events: auto; backdrop-filter: blur(8px); }
    .ow-prog-badge.ow-prog-floating { position: fixed; left: max(76px, calc(env(safe-area-inset-left) + 70px)); top: max(12px, env(safe-area-inset-top)); z-index: 41; }
    .ow-xp-track { width: 72px; height: 7px; border-radius: 999px; background: rgba(30,41,59,.95); overflow: hidden; }
    .ow-xp-fill { height: 100%; background: linear-gradient(90deg,#38bdf8,#818cf8); transition: width 120ms ease; }
    .ow-perk-ready-btn { cursor: pointer; padding: 4px 9px; border-radius: 999px; border: 1px solid #fbbf24; background: rgba(120,53,15,.92); color: #fef08a; font: 800 10px/1.1 system-ui,sans-serif; animation: owPerkGlow 1.1s ease-in-out infinite; }
    @keyframes owPerkGlow { 0%,100% { box-shadow: 0 0 6px rgba(251,191,36,.4); } 50% { box-shadow: 0 0 14px rgba(251,191,36,.85); } }
    @media (max-width: 520px) { .ow-xp-track { width: 46px; } }
  `;
  document.head.append(s);
}

export class ProgressionBadge {
  readonly el: HTMLDivElement;
  private readonly lvEl: HTMLSpanElement;
  private readonly fillEl: HTMLDivElement;
  private readonly perkBtn: HTMLButtonElement;

  constructor(host: HTMLElement, onOpenPerkDraft: () => void) {
    ensureStyles();
    this.el = document.createElement("div");
    this.el.className = "ow-prog-badge ow-prog-floating";
    this.el.dataset.testid = "progression-badge";
    this.el.hidden = true;
    this.lvEl = document.createElement("span");
    const track = document.createElement("div"); track.className = "ow-xp-track";
    this.fillEl = document.createElement("div"); this.fillEl.className = "ow-xp-fill";
    track.append(this.fillEl);
    this.perkBtn = document.createElement("button");
    this.perkBtn.type = "button";
    this.perkBtn.className = "ow-perk-ready-btn";
    this.perkBtn.dataset.testid = "perk-draft-banner";
    this.perkBtn.textContent = "PERK READY [P]";
    this.perkBtn.hidden = true;
    this.perkBtn.addEventListener("click", onOpenPerkDraft);
    this.el.append(this.lvEl, track, this.perkBtn);
    host.append(this.el);
  }

  sync(prog?: PlayerProgressionSnapshot | undefined): void {
    if (!prog) { this.el.hidden = true; return; }
    this.el.hidden = false;
    this.lvEl.textContent = `LV ${prog.level}`;
    const pct = prog.xpToNext > 0 ? Math.min(100, Math.round((prog.xp / prog.xpToNext) * 100)) : 100;
    this.fillEl.style.width = `${pct}%`;
    this.perkBtn.hidden = !(prog.pendingDraftChoices && prog.pendingDraftChoices.length > 0);
  }
}
