/** Pre-game Title Screen overlay with compact Landing view and separate Edit Appearance screen. */
import type { CharacterAppearance } from "@dc2d/engine";
import { getCharacterCacheRevision, getCharacterPortraitUrl } from "../../render/character/characterSprites.js";
import { domNode } from "../hud/slotRenderer.js";
import { makeResetWorldButton } from "../settings/settingsMenu.js";
import { TitleAppearanceView } from "./titleAppearanceView.js";
import { ensureTitleStyles } from "./titleStyles.js";

declare const __APP_VERSION__: string;
declare const __BUILD_SHA__: string;

const EMPTY_ARMOR = { head: null, chest: null, legs: null, feet: null, offhand: null } as const;
const TAG_DIV = "div";
const TAG_BTN = "button";

export function isLocalhostOrigin(hostname = window.location.hostname): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

export interface TitleScreenOptions {
  readonly initialName: string;
  readonly initialAppearance: CharacterAppearance;
  readonly onPreviewChange: (req: { readonly name: string; readonly appearance: CharacterAppearance }) => void;
  readonly onEnterWorld: (req: { readonly name: string; readonly appearance: CharacterAppearance }) => void;
  readonly onResetLocalWorld?: (() => void) | undefined;
}

export class TitleScreen {
  private readonly root: HTMLDivElement;
  private readonly landingView: HTMLDivElement;
  private readonly appearanceView: TitleAppearanceView;
  private readonly portrait: HTMLImageElement;
  private readonly nameInput: HTMLInputElement;
  private name: string;
  private appearance: CharacterAppearance;
  private open = true;
  private mode: "landing" | "appearance" = "landing";
  private lastCacheRev = -1;
  private previewTimer: number | null = null;

  constructor(private readonly host: HTMLElement, private readonly opts: TitleScreenOptions) {
    ensureTitleStyles();
    this.name = opts.initialName;
    this.appearance = opts.initialAppearance;
    this.host.dataset.titleOpen = "true";
    this.root = domNode(TAG_DIV, "ow-title-backdrop");
    this.portrait = domNode("img", "ow-title-portrait");
    this.portrait.alt = "Hero Preview";
    this.nameInput = this.buildNameInput(opts.initialName);

    this.landingView = this.buildLandingView();
    this.appearanceView = new TitleAppearanceView({
      onSelectField: (field, val) => this.selectField(field, val),
      onDone: () => this.setMode("landing"),
    });

    const card = domNode(TAG_DIV, "ow-title-card");
    card.append(this.landingView, this.appearanceView.el);
    this.root.append(card);
    host.append(this.root);
    this.setMode("landing");
    this.refreshPreview();
    this.startPreviewPoll();
  }

  private buildLandingView(): HTMLDivElement {
    const view = domNode(TAG_DIV, "ow-title-view ow-title-landing-view");
    const editBtn = domNode(TAG_BTN, "ow-title-edit-btn");
    editBtn.type = TAG_BTN;
    editBtn.textContent = "Edit Appearance";
    editBtn.addEventListener("click", () => this.setMode("appearance"));

    const actions = domNode(TAG_DIV, "ow-title-actions");
    actions.append(this.buildEnterButton(), editBtn);
    view.append(this.buildHeader(), this.buildHeroRow(), actions, this.buildFooter());
    return view;
  }

  private setMode(next: "landing" | "appearance"): void {
    this.mode = next;
    this.landingView.hidden = next !== "landing";
    this.appearanceView.setVisible(next === "appearance");
    this.refreshPreview();
  }

  private startPreviewPoll(): void {
    if (this.previewTimer !== null) return;
    this.previewTimer = window.setInterval(() => {
      if (this.open && getCharacterCacheRevision() !== this.lastCacheRev) this.refreshPreview();
    }, 200);
  }

  private stopPreviewPoll(): void {
    if (this.previewTimer === null) return;
    window.clearInterval(this.previewTimer);
    this.previewTimer = null;
  }

  isOpen(): boolean { return this.open; }

  reopen(name: string, appearance: CharacterAppearance): void {
    this.name = name;
    this.appearance = appearance;
    this.nameInput.value = name;
    this.open = true;
    this.host.dataset.titleOpen = "true";
    this.root.hidden = false;
    this.setMode("landing");
    this.startPreviewPoll();
  }

  dismiss(): void {
    this.open = false;
    this.appearanceView.setVisible(false);
    this.root.hidden = true;
    delete this.host.dataset.titleOpen;
    this.stopPreviewPoll();
  }

  private buildNameInput(initial: string): HTMLInputElement {
    const input = domNode("input", "ow-title-name");
    input.type = "text";
    input.maxLength = 20;
    input.value = initial;
    input.placeholder = "Adventurer";
    input.addEventListener("input", () => {
      this.name = input.value.trim() || "Adventurer";
      this.opts.onPreviewChange({ name: this.name, appearance: this.appearance });
      if (this.mode === "appearance") this.refreshPreview();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); this.submitEnter(); }
    });
    return input;
  }

  private buildHeader(): HTMLDivElement {
    const box = domNode(TAG_DIV, "ow-title-header");
    const h1 = domNode("h1", "ow-title-heading");
    h1.textContent = "Dungeon Crawler 2D";
    const sub = domNode("p", "ow-title-sub");
    sub.textContent = "Verdant Overworld · Multiplayer Action-RPG";
    box.append(h1, sub);
    return box;
  }

  private buildHeroRow(): HTMLDivElement {
    const row = domNode(TAG_DIV, "ow-title-hero-row");
    const wrap = domNode(TAG_DIV, "ow-title-name-box");
    const lbl = domNode("label", "ow-title-label");
    lbl.textContent = "Hero Name";
    wrap.append(lbl, this.nameInput);
    row.append(this.portrait, wrap);
    return row;
  }

  private selectField(field: keyof CharacterAppearance, value: string): void {
    this.appearance = { ...this.appearance, [field]: value } as CharacterAppearance;
    this.refreshPreview();
    this.opts.onPreviewChange({ name: this.name, appearance: this.appearance });
  }

  private refreshPreview(): void {
    this.lastCacheRev = getCharacterCacheRevision();
    const url = getCharacterPortraitUrl(this.appearance, EMPTY_ARMOR);
    this.portrait.src = url;
    this.appearanceView.sync({ name: this.name, appearance: this.appearance, portraitUrl: url });
  }

  private buildEnterButton(): HTMLButtonElement {
    const btn = domNode(TAG_BTN, "ow-title-enter");
    btn.type = TAG_BTN;
    btn.textContent = "Enter World";
    btn.addEventListener("click", () => this.submitEnter());
    return btn;
  }

  private submitEnter(): void {
    if (!this.open) return;
    this.name = this.nameInput.value.trim() || "Adventurer";
    this.opts.onEnterWorld({ name: this.name, appearance: this.appearance });
  }

  private buildFooter(): HTMLDivElement {
    const foot = domNode(TAG_DIV, "ow-title-footer");
    const appVer = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "0.0.0";
    const buildSha = typeof __BUILD_SHA__ !== "undefined" ? __BUILD_SHA__ : "dev";
    const ver = domNode("span");
    ver.textContent = `v${appVer} (${buildSha})`;
    foot.append(ver);
    if (isLocalhostOrigin()) {
      const links = domNode(TAG_DIV, "ow-title-links");
      links.append(
        makeFooterLink("Asset Sandbox", "/?sandbox=1", "_self"),
        makeFooterLink("Sound Studio", "/sound-studio.html", "_blank"),
      );
      foot.append(makeResetWorldButton(() => this.opts.onResetLocalWorld?.()), links);
    }
    return foot;
  }
}

function makeFooterLink(label: string, href: string, target: "_self" | "_blank"): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = "ow-studio-link";
  link.href = href;
  if (target === "_blank") { link.target = target; link.rel = "noopener"; }
  link.textContent = label;
  return link;
}
