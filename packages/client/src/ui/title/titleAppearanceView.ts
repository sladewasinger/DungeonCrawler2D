/** Edit Appearance sub-screen for TitleScreen with popup Hair Color swatch picker. */
import { EYE_PALETTES, HAIR_PALETTES, SKIN_PALETTES } from "@dc2d/content";
import {
  BODY_STYLES, EYE_COLORS, HAIR_COLORS, HAIR_STYLES, SKIN_TONES, type CharacterAppearance,
} from "@dc2d/engine";
import {
  ColorSwatchPicker, HERO_APPEARANCE_FIELDS, buildHeroFormRows, type HeroBtnEntry,
} from "../dom/colorSwatchPicker.js";
import { domNode } from "../hud/slotRenderer.js";

const TAG_DIV = "div";
const TAG_BTN = "button";

export interface TitleAppearanceViewOptions {
  readonly onSelectField: (field: keyof CharacterAppearance, value: string) => void;
  readonly onDone: () => void;
}

export class TitleAppearanceView {
  readonly el: HTMLDivElement;
  private readonly portrait: HTMLImageElement;
  private readonly nameEl: HTMLDivElement;
  private readonly hairColorPicker: ColorSwatchPicker;
  private readonly groups: Record<(typeof HERO_APPEARANCE_FIELDS)[number], HeroBtnEntry[]> = {
    body: [], skin: [], eyeColor: [], hairStyle: [],
  };

  constructor(private readonly opts: TitleAppearanceViewOptions) {
    this.el = domNode(TAG_DIV, "ow-title-view ow-title-appearance-view");
    this.el.hidden = true;
    this.portrait = domNode("img", "ow-title-portrait ow-title-portrait-sm");
    this.portrait.alt = "Hero Preview";
    this.nameEl = domNode(TAG_DIV, "ow-title-name-readout");
    this.hairColorPicker = new ColorSwatchPicker({
      title: "Hair Color",
      keys: HAIR_COLORS,
      palettes: HAIR_PALETTES,
      onSelect: (key) => this.opts.onSelectField("hairColor", key),
    });
    const doneBtn = domNode(TAG_BTN, "ow-title-done");
    doneBtn.type = TAG_BTN;
    doneBtn.textContent = "Done";
    doneBtn.addEventListener("click", () => {
      this.hairColorPicker.close();
      this.opts.onDone();
    });
    this.el.append(this.buildHeader(), this.buildPreviewRow(), this.buildForm(), doneBtn);
  }

  private buildHeader(): HTMLDivElement {
    const head = domNode(TAG_DIV, "ow-title-subhead");
    const title = domNode("span", "ow-title-subhead-title");
    title.textContent = "Edit Appearance";
    const backBtn = domNode(TAG_BTN, "ow-pill ow-title-back-btn");
    backBtn.type = TAG_BTN;
    backBtn.textContent = "Back";
    backBtn.addEventListener("click", () => {
      this.hairColorPicker.close();
      this.opts.onDone();
    });
    head.append(title, backBtn);
    return head;
  }

  private buildPreviewRow(): HTMLDivElement {
    const row = domNode(TAG_DIV, "ow-title-hero-compact");
    const meta = domNode(TAG_DIV, "ow-title-name-box");
    const lbl = domNode("span", "ow-title-label");
    lbl.textContent = "Customizing Hero";
    meta.append(lbl, this.nameEl);
    row.append(this.portrait, meta);
    return row;
  }

  private buildForm(): HTMLDivElement {
    const form = domNode(TAG_DIV, "ow-hero-form ow-title-form");
    form.append(...buildHeroFormRows({
      bodyKeys: BODY_STYLES, skinKeys: SKIN_TONES, eyeKeys: EYE_COLORS, hairKeys: HAIR_STYLES,
      skinPalettes: SKIN_PALETTES, eyePalettes: EYE_PALETTES, groups: this.groups,
      hairColorEl: this.hairColorPicker.el, onSelect: (f, k) => this.opts.onSelectField(f, k),
    }));
    return form;
  }

  setVisible(visible: boolean): void {
    this.el.hidden = !visible;
    if (!visible) this.hairColorPicker.close();
  }

  sync(opts: { readonly name: string; readonly appearance: CharacterAppearance; readonly portraitUrl: string }): void {
    this.portrait.src = opts.portraitUrl;
    this.nameEl.textContent = opts.name;
    this.hairColorPicker.sync(opts.appearance.hairColor);
    for (const field of HERO_APPEARANCE_FIELDS) {
      for (const e of this.groups[field]) e.btn.dataset.active = String(e.key === opts.appearance[field]);
    }
  }
}
