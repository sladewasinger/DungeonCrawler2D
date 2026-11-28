/** Blacksmith Reforge & +1..+3 Gear Upgrade Modal [REQ-P9-10][REQ-P9-11]. */
import {
  computeReforgeCost, computeUpgradeCost, isItemReforgeableOrUpgradeable, resolveItemInstance,
} from "@dc2d/content";
import type { InventorySnapshot, SlotItem } from "@dc2d/engine";
import { buildHubModalChrome } from "../dom/modalNotice.js";
import { isCompactPaginationViewport, renderPagedSection } from "../dom/pagedGrid.js";
import { domNode } from "../hud/slotRenderer.js";
import { getItemIconUrl } from "../icons/itemIcons.js";

export interface BlacksmithModalActions {
  readonly onReforge: (slotIndex: number) => void;
  readonly onUpgrade: (slotIndex: number) => void;
  readonly onClose: () => void;
}

function buildGearRow(opts: {
  readonly slotIndex: number; readonly item: SlotItem;
  readonly onReforge: (slot: number) => void; readonly onUpgrade: (slot: number) => void;
}): HTMLDivElement {
  const { slotIndex, item } = opts;
  const resolved = resolveItemInstance(item.itemId, item.prefixId);
  const lv = item.upgradeLevel ?? 0;
  const rfCost = computeReforgeCost({ itemId: item.itemId, prefixId: item.prefixId });
  const upCost = computeUpgradeCost(lv);

  const row = domNode("div", "ow-hub-row");
  const meta = domNode("div", "ow-hub-meta");
  const icon = domNode("img", "ow-hub-icon"); icon.src = getItemIconUrl(item.itemId); icon.alt = resolved.displayName;
  const txt = domNode("div", "ow-hub-text");
  const title = domNode("span", "ow-hub-title"); title.textContent = `${resolved.displayName}${lv > 0 ? ` +${lv}` : ""}`;
  const sub = domNode("span", "ow-hub-sub");
  sub.textContent = upCost
    ? `Reforge: ${rfCost.gold}g+1 ${rfCost.material.itemId} · +${upCost.nextLevel}: ${upCost.gold}g+${upCost.material.count} ${upCost.material.itemId}`
    : `Reforge: ${rfCost.gold}g+1 ${rfCost.material.itemId} · Max Level (+3)`;
  txt.append(title, sub); meta.append(icon, txt);

  const reforgeBtn = domNode("button", "ow-hub-btn"); reforgeBtn.type = "button";
  reforgeBtn.dataset.reforgeSlot = String(slotIndex);
  reforgeBtn.textContent = "Reforge";
  reforgeBtn.addEventListener("click", () => opts.onReforge(slotIndex));

  const upBtn = domNode("button", "ow-hub-btn"); upBtn.type = "button";
  upBtn.dataset.upgradeSlot = String(slotIndex);
  upBtn.textContent = upCost ? `Upgrade +${upCost.nextLevel}` : "Max +3";
  upBtn.addEventListener("click", () => opts.onUpgrade(slotIndex));

  row.append(meta, reforgeBtn, upBtn);
  return row;
}

export class BlacksmithModal {
  readonly el: HTMLElement;
  private readonly goldEl: HTMLSpanElement;
  private readonly bodyEl: HTMLDivElement;
  readonly showNotice: (text: string) => void;
  private page = 0;
  private lastFp = "";
  private lastOpts: { readonly gold: number; readonly inv: InventorySnapshot } | null = null;

  constructor(host: HTMLElement, private readonly actions: BlacksmithModalActions) {
    const chrome = buildHubModalChrome({
      host, className: "ow-modal ow-hub-modal ow-blacksmith-modal", title: "Sanctuary Blacksmith",
      withGold: true, withNotice: true, onClose: () => this.actions.onClose(),
    });
    this.el = chrome.el; this.goldEl = chrome.goldEl; this.bodyEl = chrome.bodyEl; this.showNotice = chrome.showNotice;
  }

  sync(opts: { readonly open: boolean; readonly gold: number; readonly inv: InventorySnapshot }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.lastOpts = { gold: opts.gold, inv: opts.inv };
    this.goldEl.textContent = `${opts.gold} Gold`;
    const fp = `${this.page}|${opts.gold}|${opts.inv.slots.map((s) => (s ? `${s.itemId}:${s.prefixId ?? ""}:${s.upgradeLevel ?? 0}:${s.count}` : "-")).join(",")}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;

    const gear: { readonly slotIndex: number; readonly item: SlotItem }[] = [];
    opts.inv.slots.forEach((item, idx) => {
      if (item && isItemReforgeableOrUpgradeable(item.itemId)) gear.push({ slotIndex: idx, item });
    });
    this.page = renderPagedSection({
      container: this.bodyEl, items: gear, page: this.page,
      pageSize: isCompactPaginationViewport() ? 4 : 6,
      emptyText: "Unequip or carry a weapon, tool, or armor piece in your bag to reforge or upgrade.",
      renderItem: ({ slotIndex, item }) => buildGearRow({ slotIndex, item, onReforge: this.actions.onReforge, onUpgrade: this.actions.onUpgrade }),
      onPageChange: (next) => { this.page = next; this.lastFp = ""; if (this.lastOpts) this.sync({ open: true, ...this.lastOpts }); },
    });
  }
}
