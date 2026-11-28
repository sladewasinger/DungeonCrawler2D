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
  flex: 1 1 0; min-height: 0; align-content: stretch;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr);
  gap: clamp(4px, 1.2dvh, 8px) clamp(6px, 1.4dvw, 10px); padding: clamp(6px, 1.2dvh, 10px) clamp(8px, 1.8dvw, 14px); overflow: hidden;
}
.ow-pager-bar {
  flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: clamp(4px, 1dvh, 8px) clamp(8px, 1.8dvw, 14px); border-top: 1px solid rgba(184, 139, 61, 0.25);
}
.ow-pager-btn {
  min-width: clamp(72px, 14dvw, 96px); min-height: clamp(26px, 6.2dvh, 40px);
  padding: clamp(3px, 0.8dvh, 7px) clamp(8px, 1.4dvw, 14px); border-radius: 6px;
  border: 1.5px solid #a17c38; background: linear-gradient(180deg, #4b3520, #2c1e12);
  color: #fde68a; font-size: clamp(11px, 2.3dvh, 14px); font-weight: 800; cursor: pointer; touch-action: manipulation;
}
.ow-pager-btn:hover:not(:disabled) { border-color: #fde047; color: #fef9c3; }
.ow-pager-btn:disabled { opacity: 0.35; cursor: default; }
.ow-pager-info { font-size: clamp(11px, 2.2dvh, 13px); font-weight: 700; color: #e7c67e; font-variant-numeric: tabular-nums; }
@media (max-width: 560px) {
  .ow-paged-grid { grid-template-columns: 1fr; padding: 6px 8px; gap: 5px; }
}
`;

function ensurePagedGridStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-paged-grid-css")) return;
  const style = document.createElement("style");
  style.id = "ow-paged-grid-css";
  style.textContent = PAGED_CSS;
  document.head.appendChild(style);
}

export function isCompactPaginationViewport(): boolean {
  return typeof window !== "undefined" && (window.innerWidth <= 680 || window.innerHeight <= 560);
}

function clampPage(page: number, totalItems: number, pageSize: number): {
  readonly safePage: number; readonly pageCount: number; readonly start: number; readonly end: number;
} {
  const safeSize = Math.max(1, pageSize);
  const pageCount = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.max(0, Math.min(pageCount - 1, page));
  const start = safePage * safeSize;
  return { safePage, pageCount, start, end: Math.min(totalItems, start + safeSize) };
}

function buildPagerBar(opts: {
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
