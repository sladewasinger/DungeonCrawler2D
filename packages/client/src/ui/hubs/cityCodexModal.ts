/** Adventurer's Journal [J] tracking Quests, Bounties, Mysteries, and Secrets with zero-scrollbar pagination. */
import { CITY_MYSTERIES, CITY_SECRETS } from "@dc2d/content";
import type { ActiveBountyState, ActiveQuestState, CityProgressSnapshot } from "@dc2d/engine";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";

type JournalTab = "quests" | "bounties" | "mysteries" | "secrets";

export interface JournalSyncState {
  readonly open: boolean;
  readonly progress?: CityProgressSnapshot | undefined;
  readonly quests?: readonly ActiveQuestState[] | undefined;
  readonly bounties?: readonly ActiveBountyState[] | undefined;
}

export class CityCodexModal {
  readonly el: HTMLElement;
  private readonly tabsEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private tab: JournalTab = "quests";
  private page = 0;
  private lastFp = "";
  private lastState: JournalSyncState | null = null;

  constructor(host: HTMLElement, onClose: () => void) {
    this.el = domNode("section", "ow-modal ow-hub-modal ow-codex-modal ow-journal-modal");
    this.el.hidden = true;
    const head = domNode("div", "ow-modal-head");
    const title = domNode("span"); title.textContent = "Adventurer's Journal [J]";
    const close = domNode("button", "ow-pill"); close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", onClose);
    head.append(title, close);
    this.tabsEl = domNode("div", "ow-hub-tabs");
    this.bodyEl = domNode("div", "ow-hub-scroll");
    this.el.append(head, this.tabsEl, this.bodyEl);
    host.append(this.el);
  }

  private buildFingerprint(opts: JournalSyncState): string {
    const qKey = (opts.quests ?? []).map((q) => `${q.id}:${q.progress}:${q.claimed}`).join(",");
    const bKey = (opts.bounties ?? []).map((b) => `${b.id}:${b.progress}:${b.claimed}`).join(",");
    const secrets = (opts.progress?.discoveredSecrets ?? []).join(",");
    return `${this.tab}:${this.page}:${qKey}:${bKey}:${JSON.stringify(opts.progress?.mysteries ?? {})}:${secrets}`;
  }

  sync(state: JournalSyncState | boolean, progressArg?: CityProgressSnapshot | undefined): void {
    const opts: JournalSyncState = typeof state === "boolean" ? { open: state, progress: progressArg } : state;
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.lastState = opts;
    const fp = this.buildFingerprint(opts);
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    this.rebuildTabs(opts);
    this.page = renderPagedSection({
      container: this.bodyEl, items: this.collectRows(opts), page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      emptyText: "Speak with Havenhold Townsfolk or inspect Waystones to record journal notes.",
      renderItem: (el) => el,
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastState) this.sync(this.lastState); },
    });
  }

  private rebuildTabs(opts: JournalSyncState): void {
    const items: readonly [JournalTab, string][] = [
      ["quests", `Quests (${opts.quests?.length ?? 0})`],
      ["bounties", `Bounties (${opts.bounties?.length ?? 0})`],
      ["mysteries", `Mysteries (${CITY_MYSTERIES.length})`],
      ["secrets", `Secrets (${CITY_SECRETS.length})`],
    ];
    this.tabsEl.replaceChildren(...items.map(([id, label]) => {
      const btn = domNode("button", "ow-pill ow-hub-tab"); btn.type = "button";
      btn.textContent = label; btn.dataset.active = String(this.tab === id);
      btn.addEventListener("click", () => {
        this.tab = id; this.page = 0; this.lastFp = "";
        if (this.lastState) this.sync(this.lastState);
      });
      return btn;
    }));
  }

  private collectRows(opts: JournalSyncState): HTMLElement[] {
    if (this.tab === "quests") return (opts.quests ?? []).map((q) => makeCodexRow(`${q.title} · ${q.claimed ? "Complete ✓" : `${q.progress}/${q.required}`}`, q.hintText));
    if (this.tab === "bounties") return (opts.bounties ?? []).map((b) => makeCodexRow(`${b.title} · ${b.claimed ? "Claimed ✓" : `${b.progress}/${b.required}`}`, `${b.description} · +${b.rewardGold}g`));
    if (this.tab === "mysteries") return CITY_MYSTERIES.map((m) => formatMysteryRow(m, opts.progress));
    const found = new Set(opts.progress?.discoveredSecrets ?? []);
    return CITY_SECRETS.map((s) => {
      const ok = found.has(s.id);
      return makeCodexRow(ok ? `${s.title} ✓` : "Undiscovered Secret / Curio", ok ? s.loreText : `Explore ${s.zoneId} near (${Math.round(s.x)}, ${Math.round(s.y)})`);
    });
  }
}

function formatMysteryHint(m: (typeof CITY_MYSTERIES)[number], st: { readonly stage: number; readonly completed: boolean }): string {
  if (st.completed) return `Solved · +${m.rewardGold}g — ${m.summary}`;
  if (st.stage > 0) return m.stages[st.stage - 1]?.prompt ?? m.summary;
  return m.summary;
}

function formatMysteryRow(m: (typeof CITY_MYSTERIES)[number], progress?: CityProgressSnapshot | undefined): HTMLElement {
  const st = progress?.mysteries[m.id] ?? { stage: 0, completed: false };
  const status = st.completed ? "Solved ✓" : st.stage > 0 ? `Stage ${st.stage}/${m.stages.length}` : "Lead Open";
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
