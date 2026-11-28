/** Compact trigger + floating viewport-clamped swatch grid popover for color picking without layout bloat. */
import { domNode } from "../hud/slotRenderer.js";

export interface SwatchPaletteEntry {
  readonly base: string;
  readonly tip?: { readonly base: string } | undefined;
}

export interface ColorSwatchPickerOptions {
  readonly title: string;
  readonly keys: readonly string[];
  readonly palettes: Readonly<Record<string, SwatchPaletteEntry>>;
  readonly onSelect: (key: string) => void;
}

const COLOR_PICKER_CSS = `
.ow-color-picker { position: relative; display: inline-flex; align-items: center; flex: 1 1 auto; min-width: 0; }
.ow-color-trigger {
  display: inline-flex; align-items: center; justify-content: space-between; gap: clamp(6px, 1.5dvw, 10px);
  width: min(100%, 240px); min-height: clamp(32px, 5dvh, 40px); padding: 4px 10px;
  border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.92); color: #f8fafc;
  font-size: clamp(11px, 1.65dvh, 13px); font-weight: 700; cursor: pointer; touch-action: manipulation;
}
.ow-color-trigger:hover { border-color: #eab308; }
.ow-color-chip {
  width: clamp(16px, 2.5dvh, 20px); height: clamp(16px, 2.5dvh, 20px); flex: 0 0 auto;
  border-radius: 999px; border: 1.5px solid rgba(255, 255, 255, 0.45);
}
.ow-color-lbl { flex: 1; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ow-color-caret { font-size: 11px; color: #94a3b8; flex: 0 0 auto; }
.ow-color-popover {
  position: fixed; z-index: 95; width: clamp(208px, 66dvw, 272px); max-width: calc(90dvw - 16px); padding: clamp(8px, 1.5dvh, 12px);
  border-radius: 12px; background: rgba(12, 18, 26, 0.98);
  border: 2px solid rgba(234, 179, 8, 0.72);
  box-shadow: 0 18px 46px rgba(0, 0, 0, 0.86);
  display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: clamp(5px, 1.2dvw, 8px);
}
.ow-color-popover[hidden] { display: none; }
.ow-color-pop-swatch {
  width: 100%; aspect-ratio: 1; min-height: clamp(26px, 6.2dvw, 34px); border-radius: 999px; padding: 0;
  border: 2px solid rgba(148, 163, 184, 0.4); cursor: pointer; touch-action: manipulation;
}
.ow-color-pop-swatch[data-active="true"] { border-color: #fbbf24; box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.5); }
`;

const ATTR_EXPANDED = "aria-expanded";
const ATTR_ARIA_LABEL = "aria-label";
const CLS_HERO_LBL = "ow-hero-lbl";

function ensureColorSwatchPickerStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-color-picker-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-color-picker-styles";
  style.textContent = COLOR_PICKER_CSS;
  document.head.appendChild(style);
}

export interface HeroBtnEntry { readonly key: string; readonly btn: HTMLButtonElement }

export const HERO_APPEARANCE_FIELDS = ["body", "skin", "eyeColor", "hairStyle"] as const;
export type HeroButtonField = (typeof HERO_APPEARANCE_FIELDS)[number];

const HERO_OPTION_LABELS: Readonly<Record<string, string>> = {
  male: "Male", female: "Female", short: "Short", long: "Long", spiky: "Spiky", ponytail: "Ponytail", bald: "Bald",
};

function buildHeroBtnRow(opts: {
  readonly title: string; readonly keys: readonly string[]; readonly out: HeroBtnEntry[];
  readonly makeBtn: (key: string) => HTMLButtonElement;
}): HTMLDivElement {
  const row = domNode("div", "ow-hero-row");
  const lbl = domNode("span", CLS_HERO_LBL);
  lbl.textContent = opts.title;
  row.append(lbl);
  for (const key of opts.keys) {
    const btn = opts.makeBtn(key);
    opts.out.push({ key, btn });
    row.append(btn);
  }
  return row;
}

function buildHeroOptionRow(opts: {
  readonly title: string; readonly keys: readonly string[];
  readonly labels: Readonly<Record<string, string>>; readonly out: HeroBtnEntry[];
  readonly onSelect: (key: string) => void;
}): HTMLDivElement {
  return buildHeroBtnRow({
    ...opts,
    makeBtn: (key) => {
      const btn = domNode("button", "ow-pill");
      btn.type = "button";
      btn.textContent = opts.labels[key] ?? key;
      btn.addEventListener("click", () => opts.onSelect(key));
      return btn;
    },
  });
}

function buildHeroSwatchRow(opts: {
  readonly title: string; readonly keys: readonly string[];
  readonly palettes: Readonly<Record<string, SwatchPaletteEntry>>;
  readonly out: HeroBtnEntry[]; readonly onSelect: (key: string) => void;
}): HTMLDivElement {
  return buildHeroBtnRow({
    ...opts,
    makeBtn: (key) => {
      const btn = domNode("button", "ow-swatch");
      btn.type = "button";
      btn.setAttribute(ATTR_ARIA_LABEL, `${opts.title} ${key}`);
      btn.style.background = swatchCss(opts.palettes[key]);
      btn.addEventListener("click", () => opts.onSelect(key));
      return btn;
    },
  });
}

export function buildHeroFormRows(opts: {
  readonly bodyKeys: readonly string[]; readonly skinKeys: readonly string[];
  readonly eyeKeys: readonly string[]; readonly hairKeys: readonly string[];
  readonly skinPalettes: Readonly<Record<string, SwatchPaletteEntry>>;
  readonly eyePalettes: Readonly<Record<string, SwatchPaletteEntry>>;
  readonly groups: Record<HeroButtonField, HeroBtnEntry[]>;
  readonly hairColorEl: HTMLElement;
  readonly onSelect: (field: HeroButtonField, key: string) => void;
}): readonly HTMLDivElement[] {
  const [fBody, fSkin, fEye, fHair] = HERO_APPEARANCE_FIELDS;
  const colorRow = domNode("div", "ow-hero-row");
  const colorLbl = domNode("span", CLS_HERO_LBL);
  colorLbl.textContent = "Color";
  colorRow.append(colorLbl, opts.hairColorEl);
  return [
    buildHeroOptionRow({ title: "Body", keys: opts.bodyKeys, labels: HERO_OPTION_LABELS, out: opts.groups[fBody], onSelect: (k) => opts.onSelect(fBody, k) }),
    buildHeroSwatchRow({ title: "Skin", keys: opts.skinKeys, palettes: opts.skinPalettes, out: opts.groups[fSkin], onSelect: (k) => opts.onSelect(fSkin, k) }),
    buildHeroSwatchRow({ title: "Eyes", keys: opts.eyeKeys, palettes: opts.eyePalettes, out: opts.groups[fEye], onSelect: (k) => opts.onSelect(fEye, k) }),
    buildHeroOptionRow({ title: "Hair", keys: opts.hairKeys, labels: HERO_OPTION_LABELS, out: opts.groups[fHair], onSelect: (k) => opts.onSelect(fHair, k) }),
    colorRow,
  ];
}

function formatColorLabel(key: string): string {
  return key.split("-").map((part) => (part[0] ? `${part[0].toUpperCase()}${part.slice(1)}` : "")).join(" ");
}

function swatchCss(entry: SwatchPaletteEntry | undefined): string {
  return entry?.tip
    ? `linear-gradient(180deg, ${entry.base} 35%, ${entry.tip.base} 78%)`
    : (entry?.base ?? "#94a3b8");
}

function clampPopoverPosition(opts: { readonly anchor: DOMRect; readonly bounds: DOMRect | undefined; readonly popWidth: number }): {
  readonly leftPx: number; readonly topPx: number; readonly placeAbove: boolean;
} {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 8;
  const box = opts.bounds ?? { left: 0, top: 0, right: vw, bottom: vh };
  const w = opts.popWidth || Math.min(272, Math.max(208, vw * 0.66));
  const estH = 148;
  const minT = Math.max(pad, box.top + pad);
  const maxB = Math.min(vh - pad, box.bottom - pad);
  const leftPx = Math.max(Math.max(pad, box.left + pad), Math.min(Math.min(vw - pad, box.right - pad) - w, opts.anchor.left));
  const placeAbove = opts.anchor.bottom + estH + pad > maxB && opts.anchor.top - estH - pad >= minT;
  const topPx = placeAbove ? Math.max(minT, opts.anchor.top - pad) : Math.min(maxB - estH, opts.anchor.bottom + pad);
  return { leftPx, topPx, placeAbove };
}

export class ColorSwatchPicker {
  readonly el: HTMLDivElement;
  private readonly trigger: HTMLButtonElement;
  private readonly chipEl: HTMLSpanElement;
  private readonly labelEl: HTMLSpanElement;
  private readonly popover: HTMLDivElement;
  private readonly swatches = new Map<string, HTMLButtonElement>();
  private open = false;

  private readonly onDocPointerDown = (ev: Event): void => {
    if (!this.open) return;
    const t = ev.target as Node | null;
    if (t && (this.el.contains(t) || this.popover.contains(t))) return;
    this.close();
  };

  private readonly onWinKeyDown = (ev: KeyboardEvent): void => {
    if (this.open && ev.key === "Escape") { ev.stopPropagation(); this.close(); }
  };

  constructor(private readonly opts: ColorSwatchPickerOptions) {
    ensureColorSwatchPickerStyles();
    this.el = domNode("div", "ow-color-picker");
    this.trigger = domNode("button", "ow-color-trigger");
    this.trigger.type = "button";
    this.trigger.setAttribute("aria-haspopup", "dialog");
    this.trigger.setAttribute(ATTR_EXPANDED, "false");
    this.chipEl = domNode("span", "ow-color-chip");
    this.labelEl = domNode("span", "ow-color-lbl");
    const caret = domNode("span", "ow-color-caret");
    caret.textContent = "▾";
    this.trigger.append(this.chipEl, this.labelEl, caret);
    this.trigger.addEventListener("click", (e) => { e.stopPropagation(); this.toggle(); });

    this.popover = domNode("div", "ow-color-popover");
    this.popover.hidden = true;
    this.popover.setAttribute("role", "dialog");
    this.popover.setAttribute(ATTR_ARIA_LABEL, `Choose ${opts.title}`);
    this.buildSwatches();
    this.el.append(this.trigger, this.popover);
    this.sync(opts.keys[0] ?? "");
  }

  private buildSwatches(): void {
    for (const key of this.opts.keys) {
      const btn = domNode("button", "ow-color-pop-swatch");
      btn.type = "button";
      btn.setAttribute(ATTR_ARIA_LABEL, `${this.opts.title} ${formatColorLabel(key)}`);
      btn.style.background = swatchCss(this.opts.palettes[key]);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.sync(key);
        this.close();
        this.opts.onSelect(key);
      });
      this.swatches.set(key, btn);
      this.popover.append(btn);
    }
  }

  private positionPopover(): void {
    if (typeof this.trigger.getBoundingClientRect !== "function" || typeof this.popover.getBoundingClientRect !== "function") return;
    this.popover.style.left = "0px";
    this.popover.style.top = "0px";
    this.popover.style.transform = "none";
    const origin = this.popover.getBoundingClientRect();
    const modal = this.trigger.closest?.(".ow-modal, .ow-title-card, .ow-settings-modal");
    const pos = clampPopoverPosition({ anchor: this.trigger.getBoundingClientRect(), bounds: modal?.getBoundingClientRect(), popWidth: origin.width });
    this.popover.style.left = `${Math.round(pos.leftPx - origin.left)}px`;
    this.popover.style.top = `${Math.round(pos.topPx - origin.top)}px`;
    this.popover.style.transform = pos.placeAbove ? "translateY(-100%)" : "none";
  }

  toggle(): void {
    if (this.open) this.close();
    else this.openPopover();
  }

  private openPopover(): void {
    this.open = true;
    this.popover.hidden = false;
    this.trigger.setAttribute(ATTR_EXPANDED, "true");
    this.positionPopover();
    document.addEventListener?.("pointerdown", this.onDocPointerDown);
    window.addEventListener?.("keydown", this.onWinKeyDown, true);
  }

  close(): void {
    if (!this.open) return;
    this.open = false;
    this.popover.hidden = true;
    this.trigger.setAttribute(ATTR_EXPANDED, "false");
    document.removeEventListener?.("pointerdown", this.onDocPointerDown);
    window.removeEventListener?.("keydown", this.onWinKeyDown, true);
  }

  isOpen(): boolean { return this.open; }

  sync(activeKey: string): void {
    this.chipEl.style.background = swatchCss(this.opts.palettes[activeKey]);
    this.labelEl.textContent = formatColorLabel(activeKey);
    for (const [key, btn] of this.swatches) btn.dataset.active = String(key === activeKey);
  }

  dispose(): void { this.close(); }
}
