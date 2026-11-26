/** Player City Cottage Deed Purchase, Entry, and Interior Furniture Decorator Modal [REQ-P9-34]. */
import { COTTAGE_DEED_COST, COTTAGE_FURNITURE_CATALOG, getCottageFurnitureDef } from "@dc2d/content";
import type { PlacedFurnitureRecord } from "@dc2d/engine";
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
  private readonly noticeEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private noticeTimer: number | null = null;
  private lastFp = "";

  constructor(host: HTMLElement, private readonly actions: HousingModalActions) {
    this.el = domNode("section", "ow-modal ow-hub-modal ow-housing-modal");
    this.el.hidden = true;
    const head = domNode("div", "ow-modal-head");
    const title = domNode("span"); title.textContent = "Havenhold Cottage & Estate";
    const right = domNode("div"); right.style.display = "flex"; right.style.gap = "6px"; right.style.alignItems = "center";
    this.goldEl = domNode("span", "ow-gold-badge");
    const close = domNode("button", "ow-pill"); close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", () => this.actions.onClose());
    right.append(this.goldEl, close);
    head.append(title, right);
    this.noticeEl = domNode("div", "ow-hub-notice"); this.noticeEl.hidden = true;
    this.bodyEl = domNode("div", "ow-hub-scroll");
    this.el.append(head, this.noticeEl, this.bodyEl);
    host.append(this.el);
  }

  showNotice(text: string): void {
    this.noticeEl.textContent = text; this.noticeEl.hidden = false;
    if (this.noticeTimer !== null) window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => { this.noticeEl.hidden = true; }, 2600);
  }

  sync(opts: {
    readonly open: boolean; readonly gold: number; readonly ownsCottage: boolean;
    readonly inCottage: boolean; readonly furniture: readonly PlacedFurnitureRecord[];
  }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.goldEl.textContent = `${opts.gold} Gold`;
    const fp = `${opts.gold}:${opts.ownsCottage ? 1 : 0}:${opts.inCottage ? 1 : 0}:${opts.furniture.map((f) => f.instanceId).join(",")}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    const rows: HTMLElement[] = [this.makeDeedRow(opts)];
    if (opts.ownsCottage) {
      for (const f of opts.furniture) rows.push(this.makePlacedRow(f));
      COTTAGE_FURNITURE_CATALOG.forEach((def, idx) => rows.push(this.makeCatalogRow(def, idx)));
    }
    this.bodyEl.replaceChildren(...rows);
  }

  private makeDeedRow(opts: { readonly ownsCottage: boolean; readonly inCottage: boolean }): HTMLElement {
    const row = domNode("div", CLS_ROW);
    const text = domNode("div", CLS_TEXT);
    const t = domNode("div", CLS_TITLE); t.textContent = opts.ownsCottage ? "Deed Owned — West Cottage Row" : "Havenhold Cottage Freehold Deed";
    const s = domNode("div", CLS_SUB); s.textContent = opts.ownsCottage ? "Place custom hearth, bed, vault stash, and oak decor inside." : "Own a permanent private Pocket Interior cottage in West Row.";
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
