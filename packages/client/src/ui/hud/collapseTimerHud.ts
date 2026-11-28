/** Top-center DCC Floor Collapse Countdown HUD badge (Floor N | MM:SS + Warning/Storm/Collapsed/HC). */
import { formatFloorClock, isFloorCollapseDisabled, type FloorClockSnapshot } from "@dc2d/engine";

const CSS_ID = "dc2d-floor-timer-css";

function ensureStyles(): void {
  if (document.getElementById(CSS_ID)) return;
  const s = document.createElement("style");
  s.id = CSS_ID;
  s.textContent = `
    .ow-floor-timer { position: fixed; top: max(8px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); z-index: 44; display: flex; align-items: center; gap: 8px; padding: 5px 12px; border-radius: 999px; font: 700 12px/1.1 system-ui,sans-serif; letter-spacing: .04em; background: rgba(15,23,42,.88); border: 1px solid rgba(148,163,184,.38); color: #e2e8f0; box-shadow: 0 4px 16px rgba(0,0,0,.45); pointer-events: none; white-space: nowrap; }
    .ow-floor-timer[data-phase="warning"] { border-color: #f59e0b; color: #fde68a; background: rgba(69,26,3,.9); }
    .ow-floor-timer[data-phase="storm"], .ow-floor-timer[data-phase="collapsed"] { border-color: #ef4444; color: #fecaca; background: rgba(69,10,10,.92); animation: owPulseStorm 1s ease-in-out infinite; }
    .ow-floor-hc { padding: 2px 6px; border-radius: 999px; background: #991b1b; color: #fee2e2; font-size: 10px; }
    @keyframes owPulseStorm { 0%,100% { box-shadow: 0 0 8px rgba(239,68,68,.5); } 50% { box-shadow: 0 0 18px rgba(239,68,68,.9); } }
    @media (max-width: 520px) { .ow-floor-timer { top: 48px; left: auto; right: 10px; transform: none; font-size: 11px; padding: 4px 10px; } }
    @media (hover: none), (pointer: coarse), (max-width: 960px), (max-height: 520px) { .ow-floor-timer { display: none; } }
  `;
  document.head.append(s);
}

export class CollapseTimerHud {
  readonly el: HTMLDivElement;
  private readonly textEl: HTMLSpanElement;
  private readonly hcEl: HTMLSpanElement;
  private lastSig = "";

  constructor(host: HTMLElement) {
    ensureStyles();
    this.el = document.createElement("div");
    this.el.className = "ow-floor-timer";
    this.el.dataset.testid = "collapse-timer-hud";
    this.el.hidden = true;
    this.textEl = document.createElement("span");
    this.hcEl = document.createElement("span");
    this.hcEl.className = "ow-floor-hc";
    this.hcEl.textContent = "HC";
    this.hcEl.hidden = true;
    this.el.append(this.textEl, this.hcEl);
    host.append(this.el);
  }

  sync(clock?: FloorClockSnapshot | undefined): void {
    if (!clock) { this.el.hidden = true; return; }
    this.el.hidden = false;
    const collapseDisabled = isFloorCollapseDisabled(clock.floorNumber);
    const phase = collapseDisabled ? "active" : clock.phase;
    const isStorm = phase === "storm";
    const secText = phase === "collapsed" ? "COLLAPSED" : isStorm ? `STORM ${formatFloorClock(clock.stormRemainingSec)}` : formatFloorClock(clock.remainingSec);
    const label = collapseDisabled ? `FLOOR ${clock.floorNumber}` : `FLOOR ${clock.floorNumber} · ${secText}`;
    const sig = `${label}:${phase}:${clock.hardcore}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    this.el.dataset.phase = phase;
    this.textEl.textContent = label;
    this.hcEl.hidden = !clock.hardcore;
  }
}
