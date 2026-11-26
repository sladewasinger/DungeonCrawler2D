/** Floor Boss top-of-screen health bar with Phase I/II badge for The Ironbound Warden [REQ-P10-10]. */
import type { BossHudSnapshot } from "@dc2d/engine";

const CSS_ID = "dc2d-boss-hud-css";

function ensureStyles(): void {
  if (document.getElementById(CSS_ID)) return;
  const s = document.createElement("style");
  s.id = CSS_ID;
  s.textContent = `
    .ow-boss-bar { position: fixed; top: 52px; left: 50%; transform: translateX(-50%); z-index: 43; width: clamp(240px, 44vw, 440px); padding: 7px 12px 9px; border-radius: 12px; background: rgba(15,10,14,.9); border: 1px solid rgba(239,68,68,.55); box-shadow: 0 8px 24px rgba(0,0,0,.6); pointer-events: none; color: #f8fafc; font: 700 12px/1.2 system-ui,sans-serif; }
    .ow-boss-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; }
    .ow-boss-phase { padding: 1px 6px; border-radius: 999px; font-size: 10px; background: #7f1d1d; color: #fecaca; border: 1px solid rgba(248,113,113,.4); }
    .ow-boss-track { position: relative; height: 11px; border-radius: 999px; background: rgba(30,41,59,.95); overflow: hidden; border: 1px solid rgba(248,113,113,.3); }
    .ow-boss-fill { height: 100%; background: linear-gradient(90deg,#991b1b,#ef4444); transition: width 100ms linear; }
    .ow-boss-hp { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 9px; text-shadow: 0 1px 2px #000; }
    @media (max-width: 520px) { .ow-boss-bar { top: 78px; width: calc(100vw - 32px); } }
  `;
  document.head.append(s);
}

export class BossHealthBar {
  readonly el: HTMLDivElement;
  private readonly titleEl: HTMLSpanElement;
  private readonly phaseEl: HTMLSpanElement;
  private readonly fillEl: HTMLDivElement;
  private readonly hpEl: HTMLSpanElement;

  constructor(host: HTMLElement) {
    ensureStyles();
    this.el = document.createElement("div");
    this.el.className = "ow-boss-bar";
    this.el.dataset.testid = "boss-health-bar";
    this.el.hidden = true;
    const head = document.createElement("div"); head.className = "ow-boss-head";
    this.titleEl = document.createElement("span");
    this.phaseEl = document.createElement("span"); this.phaseEl.className = "ow-boss-phase";
    head.append(this.titleEl, this.phaseEl);
    const track = document.createElement("div"); track.className = "ow-boss-track";
    this.fillEl = document.createElement("div"); this.fillEl.className = "ow-boss-fill";
    this.hpEl = document.createElement("span"); this.hpEl.className = "ow-boss-hp";
    track.append(this.fillEl, this.hpEl);
    this.el.append(head, track);
    host.append(this.el);
  }

  sync(boss?: BossHudSnapshot | undefined): void {
    if (!boss || boss.hp <= 0) { this.el.hidden = true; return; }
    this.el.hidden = false;
    this.titleEl.textContent = boss.name;
    this.phaseEl.textContent = boss.phase === 2 ? "PHASE II" : "PHASE I";
    this.fillEl.style.width = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)).toFixed(1)}%`;
    this.hpEl.textContent = `${boss.hp} / ${boss.maxHp}`;
  }
}
