/** Reusable zero-scrollbar pagination bar & responsive touch-friendly card grid builder. */
import { domNode } from "../hud/slotRenderer.js";

export interface PagedGridOptions<T> {
  readonly container: HTMLElement;
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly renderItem: (item: T, absoluteIndex: number) => HTMLElement;
  readonly onPageChange: (nextPage: number) => void;
  readonly emptyText?: string;
}

const PAGED_CSS = `
.ow-paged-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px; padding: 10px 14px; overflow: hidden;
}
.ow-pager-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 6px 14px 12px; border-top: 1px solid rgba(184, 139, 61, 0.25);
}
.ow-pager-btn {
  min-width: 96px; min-height: 44px; padding: 8px 14px; border-radius: 6px;
  border: 1.5px solid #a17c38; background: linear-gradient(180deg, #4b3520, #2c1e12);
  color: #fde68a; font-size: 14px; font-weight: 800; cursor: pointer; touch-action: manipulation;
}
.ow-pager-btn:hover:not(:disabled) { border-color: #fde047; color: #fef9c3; }
.ow-pager-btn:disabled { opacity: 0.35; cursor: default; }
.ow-pager-info { font-size: 13px; font-weight: 700; color: #e7c67e; font-variant-numeric: tabular-nums; }
@media (max-width: 680px) {
  .ow-paged-grid { grid-template-columns: 1fr; padding: 8px 10px; gap: 6px; }
  .ow-pager-bar { padding: 6px 10px 10px; }
  .ow-pager-btn { min-width: 82px; min-height: 42px; font-size: 13px; }
}
`;

export function ensurePagedGridStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-paged-grid-css")) return;
  const style = document.createElement("style");
  style.id = "ow-paged-grid-css";
  style.textContent = PAGED_CSS;
  document.head.appendChild(style);
}

export function isCompactPaginationViewport(): boolean {
  return typeof window !== "undefined" && (window.innerWidth <= 680 || window.innerHeight <= 760);
}

export function clampPage(page: number, totalItems: number, pageSize: number): {
  readonly safePage: number; readonly pageCount: number; readonly start: number; readonly end: number;
} {
  const safeSize = Math.max(1, pageSize);
  const pageCount = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.max(0, Math.min(pageCount - 1, page));
  const start = safePage * safeSize;
  return { safePage, pageCount, start, end: Math.min(totalItems, start + safeSize) };
}

export function buildPagerBar(opts: {
  readonly safePage: number; readonly pageCount: number; readonly onPageChange: (nextPage: number) => void;
}): HTMLDivElement {
  const bar = domNode("div", "ow-pager-bar");
  const prev = domNode("button", "ow-pager-btn"); prev.type = "button"; prev.textContent = "‹ Prev";
  prev.disabled = opts.safePage <= 0;
  prev.addEventListener("click", () => opts.onPageChange(opts.safePage - 1));
  const info = domNode("span", "ow-pager-info");
  info.textContent = `Page ${opts.safePage + 1} / ${opts.pageCount}`;
  const next = domNode("button", "ow-pager-btn"); next.type = "button"; next.textContent = "Next ›";
  next.disabled = opts.safePage >= opts.pageCount - 1;
  next.addEventListener("click", () => opts.onPageChange(opts.safePage + 1));
  bar.append(prev, info, next);
  return bar;
}

export function renderPagedSection<T>(opts: PagedGridOptions<T>): number {
  ensurePagedGridStyles();
  const { safePage, pageCount, start, end } = clampPage(opts.page, opts.items.length, opts.pageSize);
  const grid = domNode("div", "ow-paged-grid");
  if (opts.items.length === 0) {
    const empty = domNode("div", "ow-hub-sub");
    empty.textContent = opts.emptyText ?? "Nothing here yet.";
    grid.append(empty);
  } else {
    for (let i = start; i < end; i++) grid.append(opts.renderItem(opts.items[i]!, i));
  }
  const nodes: HTMLElement[] = [grid];
  if (pageCount > 1) nodes.push(buildPagerBar({ safePage, pageCount, onPageChange: opts.onPageChange }));
  opts.container.replaceChildren(...nodes);
  return safePage;
}
