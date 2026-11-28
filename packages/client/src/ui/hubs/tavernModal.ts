/** The Rusty Flagon Saloon bar menu, Hearth Rest, Frontier Rumors, and Tavern Dice launcher [REQ-P9-28][REQ-P9-29]. */
import { FRONTIER_RUMORS, TAVERN_MENU, TAVERN_REST_COST, applyAffinityDiscount } from "@dc2d/content";
import { buildHubModalChrome } from "../dom/modalNotice.js";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";
import { getItemIconUrl } from "../icons/itemIcons.js";

const CLS_ROW = "ow-hub-row";
const CLS_SUB = "ow-hub-sub";
const CLS_BTN = "ow-hub-btn";

export interface TavernModalActions {
  readonly onBuy: (offerId: string, count: number) => void;
  readonly onRest: () => void;
  readonly onPlayDice: () => void;
  readonly onClose: () => void;
}

export class TavernModal {
  readonly el: HTMLElement;
  private readonly goldEl: HTMLSpanElement;
  private readonly bodyEl: HTMLDivElement;
  readonly showNotice: (text: string) => void;
  private page = 0;
  private lastFp = "";
  private lastState: { readonly gold: number; readonly barnabyAffinity: number } | null = null;

  constructor(host: HTMLElement, private readonly actions: TavernModalActions) {
    const chrome = buildHubModalChrome({
      host, className: "ow-modal ow-hub-modal ow-tavern-modal", title: "The Rusty Flagon Saloon",
      withGold: true, withNotice: true, onClose: () => this.actions.onClose(),
    });
    this.el = chrome.el; this.goldEl = chrome.goldEl; this.bodyEl = chrome.bodyEl; this.showNotice = chrome.showNotice;
  }

  sync(opts: { readonly open: boolean; readonly gold: number; readonly barnabyAffinity: number }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.lastState = { gold: opts.gold, barnabyAffinity: opts.barnabyAffinity };
    this.goldEl.textContent = `${opts.gold} Gold`;
    const fp = `${this.page}:${opts.gold}:${opts.barnabyAffinity}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    const rows: HTMLElement[] = [this.makeServicesRow(), this.makeRumorRow()];
    for (const offer of TAVERN_MENU) rows.push(this.makeOfferRow(offer, opts.barnabyAffinity));
    this.page = renderPagedSection({
      container: this.bodyEl, items: rows, page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      renderItem: (el) => el,
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastState) this.sync({ open: true, ...this.lastState }); },
    });
  }

  private makeServicesRow(): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const meta = domNode("div", "ow-hub-text");
    const t = domNode("div", "ow-hub-title"); t.textContent = "Saloon Hearth & Gaming Table";
    const s = domNode("div", CLS_SUB); s.textContent = "Restore full HP/Stamina + Rested, or wager Gold at Tavern Dice.";
    meta.append(t, s);
    const btns = domNode("div"); btns.style.display = "flex"; btns.style.gap = "6px";
    const restBtn = domNode("button", CLS_BTN); restBtn.type = "button"; restBtn.textContent = `Hearth Rest (${TAVERN_REST_COST}g)`;
    restBtn.addEventListener("click", () => this.actions.onRest());
    const diceBtn = domNode("button", CLS_BTN); diceBtn.type = "button"; diceBtn.textContent = "Play Tavern Dice";
    diceBtn.addEventListener("click", () => this.actions.onPlayDice());
    btns.append(restBtn, diceBtn);
    row.append(meta, btns);
    return row;
  }

  private makeRumorRow(): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const s = domNode("div", CLS_SUB);
    s.textContent = `Rumor: "${FRONTIER_RUMORS[0]}"`;
    row.append(s);
    return row;
  }

  private makeOfferRow(offer: (typeof TAVERN_MENU)[number], aff: number): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const meta = domNode("div", "ow-hub-meta");
    const img = document.createElement("img"); img.className = "ow-hub-icon"; img.src = getItemIconUrl(offer.itemId); img.alt = offer.label;
    const text = domNode("div", "ow-hub-text");
    const t = domNode("div", "ow-hub-title"); t.textContent = `${offer.label} (×${offer.quantity})`;
    const s = domNode("div", CLS_SUB); s.textContent = offer.flavor;
    text.append(t, s);
    meta.append(img, text);
    const price = applyAffinityDiscount(offer.goldCost, aff);
    const btn = domNode("button", CLS_BTN); btn.type = "button"; btn.textContent = `${price} Gold`;
    btn.addEventListener("click", () => this.actions.onBuy(offer.id, 1));
    row.append(meta, btn);
    return row;
  }
}
