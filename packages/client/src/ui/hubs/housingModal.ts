/** Player City Cottage Deed Purchase, Entry, and Interior Furniture Decorator Modal [REQ-P9-34]. */
import { COTTAGE_DEED_COST, COTTAGE_FURNITURE_CATALOG, getCottageFurnitureDef } from "@dc2d/content";
import type { PlacedFurnitureRecord } from "@dc2d/engine";
import { buildHubModalChrome } from "../dom/modalNotice.js";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";

const CLS_ROW = "ow-hub-row";
const CLS_TEXT = "ow-hub-text";
const CLS_TITLE = "ow-hub-title";
const CLS_SUB = "ow-hub-sub";
const CLS_BTN = "ow-hub-btn";

export interface HousingModalActions {
  readonly onBuyDeed: () => void;
  readonly onEnterCottage: () => void;
  readonly onPlaceDecor: (decorId: string, x: number, y: number) => void;
  readonly onRemoveDecor: (instanceId: string) => void;
  readonly onClose: () => void;
}

export class HousingModal {
  readonly el: HTMLElement;
  private readonly goldEl: HTMLSpanElement;
  private readonly bodyEl: HTMLDivElement;
  readonly showNotice: (text: string) => void;
  private readonly cottageTabBtn: HTMLButtonElement;
  private readonly catalogTabBtn: HTMLButtonElement;
  private tab: "cottage" | "catalog" = "cottage";
  private page = 0;
  private lastFp = "";
  private lastOpts: {
    readonly gold: number; readonly ownsCottage: boolean;
    readonly inCottage: boolean; readonly furniture: readonly PlacedFurnitureRecord[];
  } | null = null;

  constructor(host: HTMLElement, private readonly actions: HousingModalActions) {
    const chrome = buildHubModalChrome({
      host, className: "ow-modal ow-hub-modal ow-housing-modal", title: "Newbury Cottage & Estate",
      withGold: true, withTabs: true, withNotice: true, onClose: () => this.actions.onClose(),
    });
    this.el = chrome.el; this.goldEl = chrome.goldEl; this.bodyEl = chrome.bodyEl; this.showNotice = chrome.showNotice;
    this.cottageTabBtn = this.makeTabBtn("My Cottage", "cottage");
    this.catalogTabBtn = this.makeTabBtn("Furnish Catalog", "catalog");
    chrome.tabsEl.append(this.cottageTabBtn, this.catalogTabBtn);
  }

  private makeTabBtn(label: string, target: "cottage" | "catalog"): HTMLButtonElement {
    const b = domNode("button", "ow-pill ow-hub-tab");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", () => {
      this.tab = target;
      this.page = 0;
      this.lastFp = "";
      if (this.lastOpts) this.sync({ open: true, ...this.lastOpts });
    });
    return b;
  }

  private collectRows(opts: {
    readonly ownsCottage: boolean; readonly inCottage: boolean; readonly furniture: readonly PlacedFurnitureRecord[];
  }): HTMLElement[] {
    if (this.tab !== "cottage" && opts.ownsCottage) {
      return COTTAGE_FURNITURE_CATALOG.map((def, idx) => this.makeCatalogRow(def, idx));
    }
    const placed = opts.ownsCottage ? opts.furniture.map((f) => this.makePlacedRow(f)) : [];
    return [this.makeDeedRow(opts), ...placed];
  }

  sync(opts: {
    readonly open: boolean; readonly gold: number; readonly ownsCottage: boolean;
    readonly inCottage: boolean; readonly furniture: readonly PlacedFurnitureRecord[];
  }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.lastOpts = opts;
    this.goldEl.textContent = `${opts.gold} Gold`;
    this.cottageTabBtn.dataset.active = String(this.tab === "cottage");
    this.catalogTabBtn.dataset.active = String(this.tab === "catalog");
    this.catalogTabBtn.hidden = !opts.ownsCottage;
    const fp = `${this.tab}:${this.page}:${opts.gold}:${opts.ownsCottage ? 1 : 0}:${opts.inCottage ? 1 : 0}:${opts.furniture.map((f) => f.instanceId).join(",")}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    this.page = renderPagedSection({
      container: this.bodyEl, items: this.collectRows(opts), page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      renderItem: (row) => row,
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastOpts) this.sync({ open: true, ...this.lastOpts }); },
    });
  }

  private makeDeedRow(opts: { readonly ownsCottage: boolean; readonly inCottage: boolean }): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const text = domNode("div", CLS_TEXT);
    const t = domNode("div", CLS_TITLE); t.textContent = opts.ownsCottage ? "Deed Owned — Hearthstone Row" : "Newbury Cottage Freehold Deed";
    const s = domNode("div", CLS_SUB); s.textContent = opts.ownsCottage ? "Place custom hearth, bed, vault stash, and oak decor inside." : "Own a permanent private Pocket Interior cottage on Hearthstone Row.";
    text.append(t, s);
    const btn = domNode("button", CLS_BTN); btn.type = "button";
    if (!opts.ownsCottage) {
      btn.textContent = `Buy Deed (${COTTAGE_DEED_COST}g)`;
      btn.addEventListener("click", () => this.actions.onBuyDeed());
    } else if (!opts.inCottage) {
      btn.textContent = "Step Inside Cottage";
      btn.addEventListener("click", () => this.actions.onEnterCottage());
    } else {
      btn.textContent = "Inside Cottage"; btn.disabled = true;
    }
    row.append(text, btn);
    return row;
  }

  private makePlacedRow(item: PlacedFurnitureRecord): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const def = getCottageFurnitureDef(item.decorId);
    const text = domNode("div", CLS_TEXT);
    const t = domNode("div", CLS_TITLE); t.textContent = `Placed: ${def?.name ?? item.decorId}`;
    const s = domNode("div", CLS_SUB); s.textContent = `Position (${item.x.toFixed(1)}, ${item.y.toFixed(1)})`;
    text.append(t, s);
    const btn = domNode("button", CLS_BTN); btn.type = "button"; btn.textContent = "Remove & Refund";
    btn.addEventListener("click", () => this.actions.onRemoveDecor(item.instanceId));
    row.append(text, btn);
    return row;
  }

  private makeCatalogRow(def: (typeof COTTAGE_FURNITURE_CATALOG)[number], idx: number): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const text = domNode("div", CLS_TEXT);
    const t = domNode("div", CLS_TITLE); t.textContent = def.name;
    const s = domNode("div", CLS_SUB); s.textContent = def.description;
    text.append(t, s);
    const btn = domNode("button", CLS_BTN); btn.type = "button"; btn.textContent = `Place (${def.goldCost}g)`;
    const px = 4 + (idx % 4) * 3;
    const py = 4 + Math.floor(idx / 4) * 3;
    btn.addEventListener("click", () => this.actions.onPlaceDecor(def.id, px, py));
    row.append(text, btn);
    return row;
  }
}
