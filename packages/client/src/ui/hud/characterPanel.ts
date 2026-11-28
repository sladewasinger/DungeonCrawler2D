/** Custom Hero Creator modal: name input, live layered preview, body, skin, and hair pickers. */
import { MASTERY_KINDS } from "@dc2d/contracts";
import { EYE_PALETTES, HAIR_PALETTES, SKIN_PALETTES } from "@dc2d/content";
import {
  BODY_STYLES, EYE_COLORS, HAIR_COLORS, HAIR_STYLES, SKIN_TONES,
  type ArmorEquipment, type CharacterAppearance, type PlayerProgressionSnapshot,
} from "@dc2d/engine";
import { characterCacheKey, getCharacterCacheRevision, getCharacterPortraitUrl } from "../../render/character/characterSprites.js";
import {
  ColorSwatchPicker, HERO_APPEARANCE_FIELDS, buildHeroFormRows, type HeroBtnEntry,
} from "../dom/colorSwatchPicker.js";
import { domNode } from "./slotRenderer.js";

const TAG_BTN = "button";
const TAG_DIV = "div";
const CLS_PILL = "ow-pill";

export class CharacterPanel {
  readonly el: HTMLElement;
  private readonly previewEl: HTMLImageElement;
  private readonly nameInput: HTMLInputElement;
  private readonly masteriesEl: HTMLDivElement;
  private readonly hairColorPicker: ColorSwatchPicker;
  private readonly buttons: Record<(typeof HERO_APPEARANCE_FIELDS)[number], HeroBtnEntry[]> = {
    body: [], skin: [], eyeColor: [], hairStyle: [],
  };
  private currentName = "Adventurer";
  private currentApp: CharacterAppearance | null = null;
  private lastFp = "";

  constructor(
    host: HTMLElement,
    private readonly onUpdate: (req: { readonly name: string; readonly appearance: CharacterAppearance }) => void,
    onClose: () => void,
  ) {
    this.el = domNode("section", "ow-modal ow-hero-modal");
    this.el.hidden = true;
    this.previewEl = domNode("img", "ow-hero-preview");
    this.previewEl.alt = "Hero Preview";
    this.nameInput = buildNameInput((name) => this.emitChange(name, this.currentApp));
    this.hairColorPicker = new ColorSwatchPicker({
      title: "Hair Color",
      keys: HAIR_COLORS,
      palettes: HAIR_PALETTES,
      onSelect: (key) => this.pickField("hairColor", key),
    });
    this.masteriesEl = domNode(TAG_DIV, "ow-craft-sub");
    this.masteriesEl.style.marginTop = "8px";
    this.el.append(buildHeader(() => { this.hairColorPicker.close(); onClose(); }), this.buildTopRow(), this.buildPickers(), this.masteriesEl);
    host.append(this.el);
  }

  private buildTopRow(): HTMLDivElement {
    const top = domNode(TAG_DIV, "ow-hero-top");
    const nameWrap = domNode(TAG_DIV, "ow-craft-info");
    const lbl = domNode(TAG_DIV, "ow-craft-sub");
    lbl.textContent = "Hero Name (auto-saved)";
    lbl.style.marginBottom = "4px";
    nameWrap.append(lbl, this.nameInput);
    top.append(this.previewEl, nameWrap);
    return top;
  }

  private buildPickers(): HTMLDivElement {
    const form = domNode(TAG_DIV, "ow-hero-form");
    form.append(...buildHeroFormRows({
      bodyKeys: BODY_STYLES, skinKeys: SKIN_TONES, eyeKeys: EYE_COLORS, hairKeys: HAIR_STYLES,
      skinPalettes: SKIN_PALETTES, eyePalettes: EYE_PALETTES, groups: this.buttons,
      hairColorEl: this.hairColorPicker.el, onSelect: (f, k) => this.pickField(f, k),
    }));
    return form;
  }

  private pickField(field: keyof CharacterAppearance, value: string): void {
    if (!this.currentApp) return;
    this.emitChange(this.currentName, { ...this.currentApp, [field]: value } as CharacterAppearance);
  }

  private emitChange(name: string, appearance: CharacterAppearance | null): void {
    if (!appearance) return;
    this.onUpdate({ name: name.trim() || this.currentName, appearance });
  }

  sync(opts: { readonly open: boolean; readonly name: string; readonly appearance: CharacterAppearance; readonly armor: ArmorEquipment; readonly progression?: PlayerProgressionSnapshot | undefined }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) { this.hairColorPicker.close(); return; }
    if (opts.progression) {
      const mText = MASTERY_KINDS.map((k) => `${k[0]!.toUpperCase()}${k.slice(1)} Lv.${opts.progression!.masteries[k]?.level ?? 1}`).join(" · ");
      this.masteriesEl.textContent = `Masteries: ${mText} | Perks: ${opts.progression.chosenPerks.length}`;
    }
    this.currentName = opts.name;
    this.currentApp = opts.appearance;
    const fp = `${opts.name}#${characterCacheKey(opts.appearance, opts.armor)}#${getCharacterCacheRevision()}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    if (document.activeElement !== this.nameInput) this.nameInput.value = opts.name;
    this.previewEl.src = getCharacterPortraitUrl(opts.appearance, opts.armor);
    this.hairColorPicker.sync(opts.appearance.hairColor);
    for (const field of HERO_APPEARANCE_FIELDS) syncButtonGroup(this.buttons[field], opts.appearance[field]);
  }
}

function syncButtonGroup(entries: readonly HeroBtnEntry[], activeKey: string): void {
  for (const e of entries) e.btn.dataset.active = String(e.key === activeKey);
}

function buildNameInput(onChange: (name: string) => void): HTMLInputElement {
  const input = domNode("input", "ow-hero-input");
  input.type = "text";
  input.maxLength = 20;
  input.placeholder = "Adventurer";
  input.addEventListener("input", () => onChange(input.value));
  return input;
}

function buildHeader(onClose: () => void): HTMLDivElement {
  const head = domNode(TAG_DIV, "ow-modal-head");
  const title = domNode("span");
  title.textContent = "Hero Appearance";
  const closeBtn = domNode(TAG_BTN, CLS_PILL);
  closeBtn.type = TAG_BTN;
  closeBtn.textContent = "Close";
  closeBtn.addEventListener("click", onClose);
  head.append(title, closeBtn);
  return head;
}
