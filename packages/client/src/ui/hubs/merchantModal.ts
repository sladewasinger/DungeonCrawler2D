/** Merchant Supply Buy & Bag Sell Modal [REQ-P9-08][REQ-P9-09]. */
import { computeSellPrice, getItemDef, resolveItemInstance, resolveMerchantCatalog } from "@dc2d/content";
import type { InventorySnapshot, SlotItem } from "@dc2d/engine";
import { buildHubModalChrome } from "../dom/modalNotice.js";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";
import { getItemIconUrl } from "../icons/itemIcons.js";

const CLS_SUB = "ow-hub-sub";

export interface MerchantModalActions {
  readonly onBuy: (offerId: string, count: number) => void;
  readonly onSell: (slotIndex: number) => void;
  readonly onClose: () => void;
}

export class MerchantModal {
  readonly el: HTMLElement;
  private readonly goldEl: HTMLSpanElement;
  private readonly buyBtn: HTMLButtonElement;
  private readonly sellBtn: HTMLButtonElement;
  private readonly bodyEl: HTMLDivElement;
  readonly showNotice: (text: string) => void;
  private tab: "buy" | "sell" = "buy";
  private page = 0;
  private lastFp = "";
  private lastSyncOpts: { readonly gold: number; readonly inv: InventorySnapshot; readonly worldSeed: number } | null = null;

  constructor(host: HTMLElement, private readonly actions: MerchantModalActions) {
    const chrome = buildHubModalChrome({
      host, className: "ow-modal ow-hub-modal ow-merchant-modal", title: "Quartermaster Merchant",
      withGold: true, withTabs: true, withNotice: true, onClose: () => this.actions.onClose(),
    });
    this.el = chrome.el; this.goldEl = chrome.goldEl; this.bodyEl = chrome.bodyEl; this.showNotice = chrome.showNotice;
    this.buyBtn = domNode("button", "ow-pill ow-hub-tab"); this.buyBtn.type = "button"; this.buyBtn.textContent = "Buy";
    this.sellBtn = domNode("button", "ow-pill ow-hub-tab"); this.sellBtn.type = "button"; this.sellBtn.textContent = "Sell Bag";
    this.buyBtn.addEventListener("click", () => { this.tab = "buy"; this.page = 0; this.lastFp = ""; });
    this.sellBtn.addEventListener("click", () => { this.tab = "sell"; this.page = 0; this.lastFp = ""; });
    chrome.tabsEl.append(this.buyBtn, this.sellBtn);
  }

  sync(opts: { readonly open: boolean; readonly gold: number; readonly inv: InventorySnapshot; readonly worldSeed: number }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.lastSyncOpts = opts;
    this.goldEl.textContent = `${opts.gold} Gold`;
    this.buyBtn.dataset.active = String(this.tab === "buy");
    this.sellBtn.dataset.active = String(this.tab === "sell");
    const bagFp = opts.inv.slots.map((s) => (s ? `${s.itemId}:${s.count}:${s.upgradeLevel ?? 0}` : "-")).join("|");
    const fp = `${this.tab}:${this.page}:${opts.gold}:${opts.worldSeed}:${bagFp}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    if (this.tab === "buy") this.renderBuyList(opts.worldSeed);
    else this.renderSellList(opts.inv);
  }

  private renderBuyList(worldSeed: number): void {
    const offers = resolveMerchantCatalog(worldSeed);
    this.page = renderPagedSection({
      container: this.bodyEl, items: offers, page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      renderItem: (offer) => this.buildBuyRow(offer),
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastSyncOpts) this.sync({ open: true, ...this.lastSyncOpts }); },
    });
  }

  private buildBuyRow(offer: ReturnType<typeof resolveMerchantCatalog>[number]): HTMLElement {
    const def = getItemDef(offer.itemId);
    const row = domNode("div", "ow-hub-row");
    const meta = domNode("div", "ow-hub-meta");
    const icon = domNode("img", "ow-hub-icon"); icon.src = getItemIconUrl(offer.itemId); icon.alt = def?.name ?? offer.itemId;
    const txt = domNode("div", "ow-hub-text");
    const title = domNode("span", "ow-hub-title"); title.textContent = `${def?.name ?? offer.itemId}${offer.quantity > 1 ? ` ×${offer.quantity}` : ""}`;
    const sub = domNode("span", CLS_SUB); sub.textContent = `${offer.goldCost} Gold${offer.rotating ? " · Rotating Curio" : ""}`;
    txt.append(title, sub); meta.append(icon, txt);
    const btn = domNode("button", "ow-hub-btn"); btn.type = "button"; btn.dataset.offerId = offer.id;
    btn.textContent = `Buy (${offer.goldCost}g)`;
    btn.addEventListener("click", () => this.actions.onBuy(offer.id, 1));
    row.append(meta, btn);
    return row;
  }

  private renderSellList(inv: InventorySnapshot): void {
    const entries = inv.slots.map((slot, idx) => (slot ? { slot, idx } : null)).filter((e): e is { slot: SlotItem; idx: number } => Boolean(e));
    this.page = renderPagedSection({
      container: this.bodyEl, items: entries, page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      emptyText: "Your bag is empty.",
      renderItem: ({ slot, idx }) => this.buildSellRow(slot, idx),
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastSyncOpts) this.sync({ open: true, ...this.lastSyncOpts }); },
    });
  }

  private buildSellRow(slot: SlotItem, idx: number): HTMLElement {
    const resolved = resolveItemInstance(slot.itemId, slot.prefixId);
    const total = computeSellPrice(slot) * slot.count;
    const row = domNode("div", "ow-hub-row");
    const meta = domNode("div", "ow-hub-meta");
    const icon = domNode("img", "ow-hub-icon"); icon.src = getItemIconUrl(slot.itemId); icon.alt = resolved.displayName;
    const txt = domNode("div", "ow-hub-text");
    const upg = slot.upgradeLevel ? ` +${slot.upgradeLevel}` : "";
    const title = domNode("span", "ow-hub-title"); title.textContent = `${resolved.displayName}${upg}${slot.count > 1 ? ` ×${slot.count}` : ""}`;
    const sub = domNode("span", CLS_SUB); sub.textContent = `Sells for ${total} Gold`;
    txt.append(title, sub); meta.append(icon, txt);
    const btn = domNode("button", "ow-hub-btn"); btn.type = "button"; btn.dataset.sellSlot = String(idx);
    btn.textContent = `Sell (+${total}g)`;
    btn.addEventListener("click", () => this.actions.onSell(idx));
    row.append(meta, btn);
    return row;
  }
}
