/** Havenhold City Codex UI [J] tracking 5 Mysteries, 12 Hidden Secrets, and 22 Citizen Affinities [REQ-P9-35]. */
import { CITY_MYSTERIES, CITY_NPC_ROSTER, CITY_SECRETS, getAffinityTier } from "@dc2d/content";
import type { CityProgressSnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";

type CodexTab = "mysteries" | "secrets" | "citizens";

export class CityCodexModal {
  readonly el: HTMLElement;
  private readonly tabsEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private tab: CodexTab = "mysteries";
  private lastFp = "";

  constructor(host: HTMLElement, onClose: () => void) {
    this.el = domNode("section", "ow-modal ow-hub-modal ow-codex-modal");
    this.el.hidden = true;
    const head = domNode("div", "ow-modal-head");
    const title = domNode("span"); title.textContent = "Havenhold City Codex [J]";
    const close = domNode("button", "ow-pill"); close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", onClose);
    head.append(title, close);
    this.tabsEl = domNode("div", "ow-hub-tabs");
    this.bodyEl = domNode("div", "ow-hub-scroll");
    this.el.append(head, this.tabsEl, this.bodyEl);
    host.append(this.el);
  }

  sync(open: boolean, progress?: CityProgressSnapshot | undefined): void {
    this.el.hidden = !open;
    if (!open) return;
    const fp = `${this.tab}:${JSON.stringify(progress ?? {})}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    this.rebuildTabs();
    const rows = this.tab === "mysteries"
      ? this.renderMysteries(progress)
      : this.tab === "secrets" ? this.renderSecrets(progress) : this.renderCitizens(progress);
    this.bodyEl.replaceChildren(...rows);
  }

  private rebuildTabs(): void {
    const items: readonly [CodexTab, string][] = [["mysteries", "Mysteries (5)"], ["secrets", "Secrets (12)"], ["citizens", "Citizens (22)"]];
    this.tabsEl.replaceChildren(...items.map(([id, label]) => {
      const btn = domNode("button", "ow-pill ow-hub-tab"); btn.type = "button";
      btn.textContent = label; btn.dataset.active = String(this.tab === id);
      btn.addEventListener("click", () => { this.tab = id; this.lastFp = ""; });
      return btn;
    }));
  }

  private renderMysteries(progress?: CityProgressSnapshot | undefined): HTMLElement[] {
    return CITY_MYSTERIES.map((m) => formatMysteryRow(m, progress));
  }

  private renderSecrets(progress?: CityProgressSnapshot | undefined): HTMLElement[] {
    const found = new Set(progress?.discoveredSecrets ?? []);
    return CITY_SECRETS.map((s) => {
      const discovered = found.has(s.id);
      return makeCodexRow(discovered ? `${s.title} ✓` : "Undiscovered Ledger / Curio", discovered ? s.loreText : `Explore ${s.zoneId} near (${Math.round(s.x)}, ${Math.round(s.y)})`);
    });
  }

  private renderCitizens(progress?: CityProgressSnapshot | undefined): HTMLElement[] {
    return CITY_NPC_ROSTER.map((n) => {
      const score = progress?.affinities[n.id] ?? 0;
      return makeCodexRow(`${n.name} (${n.title})`, `${getAffinityTier(score)} · Affinity ${score}/100 · Likes: ${n.favoriteGifts.join(", ")}`);
    });
  }
}

function formatMysteryHint(m: (typeof CITY_MYSTERIES)[number], st: { readonly stage: number; readonly completed: boolean }): string {
  if (st.completed) return `Rewarded +${m.rewardGold}g`;
  if (st.stage > 0) return m.stages[st.stage - 1]?.prompt ?? m.summary;
  return m.summary;
}

function formatMysteryRow(m: (typeof CITY_MYSTERIES)[number], progress?: CityProgressSnapshot | undefined): HTMLElement {
  const st = progress?.mysteries[m.id] ?? { stage: 0, completed: false };
  const status = st.completed ? "Solved ✓" : st.stage > 0 ? `Stage ${st.stage}/${m.stages.length}` : "Undiscovered";
  return makeCodexRow(`${m.title} · ${status}`, formatMysteryHint(m, st));
}

function makeCodexRow(titleText: string, subText: string): HTMLElement {
  const row = domNode("div", "ow-hub-row");
  const text = domNode("div", "ow-hub-text");
  const t = domNode("div", "ow-hub-title"); t.textContent = titleText;
  const s = domNode("div", "ow-hub-sub"); s.textContent = subText;
  text.append(t, s);
  row.append(text);
  return row;
}
