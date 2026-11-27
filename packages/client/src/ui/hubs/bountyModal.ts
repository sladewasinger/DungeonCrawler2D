/** Full-screen illustrated AAA Guild Bounty & Contract Board Modal [REQ-P9-12][REQ-P14-48]. */
import { getItemDef } from "@dc2d/content";
import type { ActiveBountyState } from "@dc2d/engine";
import { parseStaticSvg } from "../dom/staticSvg.js";
import { domNode } from "../hud/slotRenderer.js";

export interface BountyModalActions {
  readonly onAccept: (bountyId: string) => void;
  readonly onClaim: (bountyId: string) => void;
  readonly onClose: () => void;
}

const CREST_SWORDS = `<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#2a1c11" stroke="#d4a74a" stroke-width="1.6"/><path d="M7 17L17 7M14 7h3v3M7 7l10 10M7 10V7h3" stroke="#fde68a" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const CREST_CROWN = `<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#2a1c11" stroke="#d4a74a" stroke-width="1.6"/><path d="M6 16l1-7 5 3 5-3 1 7H6z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.2"/></svg>`;

function crestSvgForBounty(b: ActiveBountyState): string {
  return b.id.includes("hunt") || b.id.includes("slay") ? CREST_SWORDS : CREST_CROWN;
}

function buildBountyAction(b: ActiveBountyState, actions: BountyModalActions): HTMLButtonElement | HTMLSpanElement {
  if (b.claimed) {
    const done = domNode("span", "ow-bounty-claimed-badge");
    done.textContent = "✓ Contract Completed";
    return done;
  }
  if (!b.accepted) {
    const btn = domNode("button", "ow-bounty-action-btn ow-bounty-accept");
    btn.type = "button";
    btn.dataset.acceptBounty = b.id;
    btn.textContent = "Accept Contract";
    btn.addEventListener("click", () => actions.onAccept(b.id));
    return btn;
  }
  const btn = domNode("button", "ow-bounty-action-btn ow-bounty-claim");
  btn.type = "button";
  btn.dataset.claimBounty = b.id;
  btn.textContent = b.progress >= b.required ? `Claim Reward (+${b.rewardGold}g)` : `Active · ${b.progress} / ${b.required}`;
  btn.disabled = b.progress < b.required;
  btn.addEventListener("click", () => actions.onClaim(b.id));
  return btn;
}

function bountyStatusText(b: ActiveBountyState): string {
  if (b.claimed) return "Completed";
  return b.accepted ? `In Progress (${b.progress}/${b.required})` : "Available Contract";
}

function buildBountyRewardsRow(b: ActiveBountyState): HTMLDivElement {
  const rewardRow = domNode("div", "ow-bounty-rewards");
  const goldPill = domNode("span", "ow-bounty-reward-pill");
  goldPill.textContent = `+${b.rewardGold} Gold`;
  rewardRow.append(goldPill);
  if (b.rewardItemId) {
    const itemName = getItemDef(b.rewardItemId)?.name ?? b.rewardItemId;
    const itemPill = domNode("span", "ow-bounty-reward-pill");
    itemPill.textContent = `+${b.rewardCount ?? 1}× ${itemName}`;
    rewardRow.append(itemPill);
  }
  return rewardRow;
}

function buildBountyCard(b: ActiveBountyState, actions: BountyModalActions): HTMLElement {
  const card = domNode("article", `ow-bounty-card${b.accepted ? " is-accepted" : ""}${b.claimed ? " is-claimed" : ""}`);
  const top = domNode("div", "ow-bounty-card-top");
  const crest = domNode("div", "ow-bounty-crest");
  crest.append(parseStaticSvg(crestSvgForBounty(b)));
  const titleWrap = domNode("div", "ow-bounty-title-wrap");
  const title = domNode("h3", "ow-bounty-title"); title.textContent = b.title;
  const status = domNode("span", "ow-bounty-status"); status.textContent = bountyStatusText(b);
  titleWrap.append(title, status); top.append(crest, titleWrap);

  const objBox = domNode("div", "ow-bounty-objectives");
  const objLabel = domNode("div", "ow-bounty-section-label"); objLabel.textContent = "Objectives";
  const objText = domNode("p", "ow-bounty-desc"); objText.textContent = `${b.description} (${b.progress} / ${b.required})`;
  objBox.append(objLabel, objText);

  const footer = domNode("div", "ow-bounty-card-footer");
  footer.append(buildBountyRewardsRow(b), buildBountyAction(b, actions));
  card.append(top, objBox, footer);
  return card;
}

export class BountyModal {
  readonly el: HTMLElement;
  private readonly noticeEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private noticeTimer: number | null = null;
  private lastFp = "";

  constructor(host: HTMLElement, private readonly actions: BountyModalActions) {
    this.el = domNode("section", "ow-bounty-backdrop");
    this.el.hidden = true;
    const panel = domNode("div", "ow-bounty-board");
    const head = domNode("header", "ow-bounty-board-head");
    const headText = domNode("div", "ow-bounty-board-heading");
    const kicker = domNode("div", "ow-bounty-kicker");
    kicker.textContent = "Newbury Adventurers' Guild";
    const title = domNode("h2", "ow-bounty-board-title");
    title.textContent = "Guild Bounty & Contract Board";
    headText.append(kicker, title);
    const close = domNode("button", "ow-bounty-close-btn");
    close.type = "button";
    close.textContent = "✕ Close [Esc]";
    close.addEventListener("click", () => this.actions.onClose());
    head.append(headText, close);

    this.noticeEl = domNode("div", "ow-hub-notice");
    this.noticeEl.hidden = true;
    this.bodyEl = domNode("div", "ow-bounty-grid");
    panel.append(head, this.noticeEl, this.bodyEl);
    this.el.append(panel);
    this.el.addEventListener("click", (ev) => { if (ev.target === this.el) this.actions.onClose(); });
    host.append(this.el);
  }

  showNotice(text: string): void {
    this.noticeEl.textContent = text;
    this.noticeEl.hidden = false;
    if (this.noticeTimer !== null) window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => { this.noticeEl.hidden = true; }, 2600);
  }

  sync(opts: { readonly open: boolean; readonly bounties: readonly ActiveBountyState[] }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    const fp = opts.bounties.map((b) => `${b.id}:${b.accepted}:${b.claimed}:${b.progress}`).join("|");
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    if (opts.bounties.length === 0) {
      const empty = domNode("div", "ow-hub-sub");
      empty.textContent = "No guild contracts posted today.";
      this.bodyEl.replaceChildren(empty);
      return;
    }
    this.bodyEl.replaceChildren(...opts.bounties.map((b) => buildBountyCard(b, this.actions)));
  }
}
