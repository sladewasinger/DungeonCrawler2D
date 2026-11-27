/** Nearly full-screen closeable parchment/stone reader dialog for plaques, signs, letters & notice boards. */
import type { TownReadableDef } from "@dc2d/content";
import { domNode } from "../hud/slotRenderer.js";
import { ensureDiscoveryStyles } from "./discoveryStyles.js";

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  "statue-plaque": "Monument Plaque",
  notice: "Town Notice Board",
  "shop-menu": "Merchant Chalkboard",
  signpost: "Road Signpost",
  "sump-graffiti": "Wall Inscription",
  "mailbox-letter": "Sealed Letter",
};

export class ReadableModal {
  readonly backdropEl: HTMLDivElement;
  private readonly modalEl: HTMLElement;
  private readonly catEl: HTMLDivElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly bodyEl: HTMLParagraphElement;

  constructor(host: HTMLElement, onClose?: () => void) {
    ensureDiscoveryStyles();
    this.backdropEl = domNode("div", "ow-readable-backdrop");
    this.backdropEl.hidden = true;
    this.modalEl = domNode("section", "ow-modal ow-readable-modal");
    this.modalEl.setAttribute("role", "dialog");
    this.modalEl.setAttribute("aria-modal", "true");

    const head = domNode("div", "ow-readable-head");
    const meta = domNode("div", "ow-readable-meta");
    this.catEl = domNode("div", "ow-readable-cat");
    this.titleEl = document.createElement("h2");
    this.titleEl.className = "ow-readable-title";
    meta.append(this.catEl, this.titleEl);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "ow-readable-close";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", () => { this.close(); onClose?.(); });

    head.append(meta, closeBtn);
    this.bodyEl = document.createElement("p");
    this.bodyEl.className = "ow-readable-body";

    const hint = domNode("div", "ow-readable-hint");
    hint.textContent = "Click outside or press [✕] / Esc to close";

    this.modalEl.append(head, this.bodyEl, hint);
    this.backdropEl.append(this.modalEl);
    this.backdropEl.addEventListener("click", (ev) => {
      if (ev.target === this.backdropEl) { this.close(); onClose?.(); }
    });
    host.append(this.backdropEl);
  }

  isOpen(): boolean {
    return !this.backdropEl.hidden;
  }

  open(readable: Pick<TownReadableDef, "title" | "body" | "category">): void {
    this.catEl.textContent = CATEGORY_LABELS[readable.category] ?? "Town Inscription";
    this.titleEl.textContent = readable.title;
    this.bodyEl.textContent = readable.body;
    this.backdropEl.hidden = false;
  }

  close(): void {
    this.backdropEl.hidden = true;
  }
}
