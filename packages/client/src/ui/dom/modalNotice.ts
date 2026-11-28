/** Shared modal notice timer & header/tab/body DOM chrome builders for hub & chest modals. */
import { domNode } from "../hud/slotRenderer.js";

export function createTimedNotice(noticeEl: HTMLElement, durationMs = 2600): (text: string) => void {
  let timer: number | null = null;
  return (text: string): void => {
    noticeEl.textContent = text;
    noticeEl.hidden = false;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => { noticeEl.hidden = true; timer = null; }, durationMs);
  };
}

export interface HubModalChrome {
  readonly el: HTMLElement;
  readonly goldEl: HTMLSpanElement;
  readonly tabsEl: HTMLDivElement;
  readonly noticeEl: HTMLDivElement;
  readonly bodyEl: HTMLDivElement;
  readonly showNotice: (text: string) => void;
}

function buildChromeHeader(title: string, goldEl: HTMLSpanElement, opts: { readonly withGold?: boolean | undefined; readonly onClose: () => void }): HTMLDivElement {
  const head = domNode("div", "ow-modal-head");
  const titleEl = domNode("span");
  titleEl.textContent = title;
  const close = domNode("button", "ow-pill");
  close.type = "button"; close.textContent = "Close";
  close.addEventListener("click", opts.onClose);
  if (!opts.withGold) { head.append(titleEl, close); return head; }
  const right = domNode("div");
  right.style.display = "flex"; right.style.gap = "6px"; right.style.alignItems = "center";
  right.append(goldEl, close);
  head.append(titleEl, right);
  return head;
}

export function buildHubModalChrome(opts: {
  readonly host: HTMLElement;
  readonly className: string;
  readonly title: string;
  readonly withGold?: boolean | undefined;
  readonly withTabs?: boolean | undefined;
  readonly withNotice?: boolean | undefined;
  readonly onClose: () => void;
}): HubModalChrome {
  const el = domNode("section", opts.className);
  el.hidden = true;
  const goldEl = domNode("span", "ow-gold-badge");
  const tabsEl = domNode("div", "ow-hub-tabs");
  const noticeEl = domNode("div", "ow-hub-notice");
  noticeEl.hidden = true;
  const bodyEl = domNode("div", "ow-hub-scroll");
  const nodes: HTMLElement[] = [buildChromeHeader(opts.title, goldEl, opts)];
  if (opts.withTabs) nodes.push(tabsEl);
  if (opts.withNotice) nodes.push(noticeEl);
  nodes.push(bodyEl);
  el.append(...nodes);
  opts.host.append(el);
  return { el, goldEl, tabsEl, noticeEl, bodyEl, showNotice: createTimedNotice(noticeEl) };
}
