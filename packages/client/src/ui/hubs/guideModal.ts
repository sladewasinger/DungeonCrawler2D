/** Floor Guide Mentor Side-Quest Dialogue & Turn-in Modal [REQ-P9-13]. */
import type { ActiveQuestState } from "@dc2d/engine";
import { buildHubModalChrome } from "../dom/modalNotice.js";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";

export interface GuideModalActions {
  readonly onAccept: (questId: string) => void;
  readonly onClaim: (questId: string) => void;
  readonly onClose: () => void;
}

function buildQuestAction(q: ActiveQuestState, actions: GuideModalActions): HTMLButtonElement | HTMLSpanElement {
  if (q.claimed) {
    const done = domNode("span", "ow-hub-sub"); done.textContent = "Complete ✓";
    return done;
  }
  if (!q.accepted) {
    const btn = domNode("button", "ow-hub-btn"); btn.type = "button";
    btn.dataset.acceptQuest = q.id; btn.textContent = "Accept Quest";
    btn.addEventListener("click", () => actions.onAccept(q.id));
    return btn;
  }
  const btn = domNode("button", "ow-hub-btn"); btn.type = "button";
  btn.dataset.claimQuest = q.id;
  btn.textContent = q.progress >= q.required ? `Turn In (+${q.rewardGold}g)` : `${q.progress}/${q.required}`;
  btn.addEventListener("click", () => actions.onClaim(q.id));
  return btn;
}

export class GuideModal {
  readonly el: HTMLElement;
  private readonly bodyEl: HTMLDivElement;
  readonly showNotice: (text: string) => void;
  private page = 0;
  private lastFp = "";
  private lastQuests: readonly ActiveQuestState[] = [];

  constructor(host: HTMLElement, private readonly actions: GuideModalActions) {
    const chrome = buildHubModalChrome({
      host, className: "ow-modal ow-hub-modal ow-guide-modal", title: "Wayfarer Guide",
      withNotice: true, onClose: () => this.actions.onClose(),
    });
    this.el = chrome.el; this.bodyEl = chrome.bodyEl; this.showNotice = chrome.showNotice;
  }

  sync(opts: { readonly open: boolean; readonly quests: readonly ActiveQuestState[] }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.lastQuests = opts.quests;
    const fp = `${this.page}|${opts.quests.map((q) => `${q.id}:${q.accepted}:${q.claimed}:${q.progress}`).join("|")}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    this.page = renderPagedSection({
      container: this.bodyEl, items: opts.quests, page: this.page,
      pageSize: isCompactPaginationViewport() ? 3 : 4,
      emptyText: "No Wayfarer tasks right now.",
      renderItem: (q) => {
        const row = domNode("div", "ow-hub-row");
        const txt = domNode("div", "ow-hub-text");
        const title = domNode("span", "ow-hub-title"); title.textContent = `${q.title} (${q.progress}/${q.required})`;
        const sub = domNode("span", "ow-hub-sub"); sub.textContent = `"${q.dialogue}" — ${q.hintText}`;
        txt.append(title, sub);
        row.append(txt, buildQuestAction(q, this.actions));
        return row;
      },
      onPageChange: (next) => { this.page = next; this.lastFp = ""; this.sync({ open: true, quests: this.lastQuests }); },
    });
  }
}
