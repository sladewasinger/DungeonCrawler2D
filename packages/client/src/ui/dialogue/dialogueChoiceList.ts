/** Hierarchical single-screen vertical RPG dialogue choice list with sub-menus & pinned Farewell. */
import {
  getItemDef, type CityNpcDef, type DialogueChoiceDef, type DialogueServiceAction,
  type DialogueTopicSpec,
} from "@dc2d/content";
import { domNode } from "../hud/slotRenderer.js";

const CLS_BTN = "ow-dlg-btn" as const;

export interface ChoiceListEntry {
  readonly kind: "choice" | "topic" | "gift" | "submenu" | "back" | "continue";
  readonly tag: string;
  readonly label: string;
  readonly primary?: boolean;
  readonly topicId?: string;
  readonly action?: DialogueServiceAction;
  readonly onActivate: () => void;
}

const ACTION_TAGS: Readonly<Record<DialogueServiceAction, string>> = {
  openMerchant: "Trade",
  openBlacksmith: "Trade",
  openTavern: "Trade",
  openArtisanCraft: "Craft",
  openStash: "Vault",
  openBounties: "Quest",
  openGuide: "Quest",
  startDiceGame: "Arena",
  startArcheryChallenge: "Arena",
  startSparringDuel: "Arena",
  openHousing: "Home",
  advanceMystery: "Secret",
  completeJob: "Chore",
  townService: "Trade",
  close: "Leave",
};

function actionTag(action: DialogueServiceAction): string {
  return ACTION_TAGS[action] ?? "Service";
}

function buttonExtraClass(entry: ChoiceListEntry): string {
  if (entry.kind === "continue") return " ow-dlg-btn-continue";
  if (entry.action === "close") return " ow-dlg-btn-farewell";
  return entry.primary ? " ow-dlg-btn-primary" : "";
}

function buildChoiceButton(entry: ChoiceListEntry, index: number): HTMLButtonElement {
  const b = domNode("button", `${CLS_BTN}${buttonExtraClass(entry)}`);
  b.type = "button";
  if (entry.topicId) b.dataset.topicId = entry.topicId;
  if (entry.action) b.dataset.action = entry.action;
  if (entry.kind === "submenu") b.dataset.submenu = "topics";
  const keyBadge = domNode("span", "ow-dlg-key");
  keyBadge.textContent = index < 9 ? String(index + 1) : "·";
  const tagEl = domNode("span", "ow-dlg-tag");
  tagEl.textContent = entry.tag;
  const labelEl = domNode("span", "ow-dlg-label");
  labelEl.textContent = entry.label;
  const fHint = domNode("span", "ow-dlg-f-hint");
  fHint.textContent = "[F]";
  b.append(keyBadge, tagEl, labelEl, fHint);
  b.addEventListener("click", entry.onActivate);
  return b;
}

export function buildDialogueChoiceEntries(opts: {
  readonly npc: CityNpcDef;
  readonly choices: readonly DialogueChoiceDef[];
  readonly topics: readonly DialogueTopicSpec[];
  readonly gift: { readonly index: number; readonly itemId: string } | null;
  readonly onChoice: (c: DialogueChoiceDef) => void;
  readonly onTopic: (topic: DialogueTopicSpec) => void;
  readonly onGift: (slotIdx: number) => void;
}): ChoiceListEntry[] {
  const out: ChoiceListEntry[] = opts.choices.map((c, idx) => ({
    kind: "choice", tag: actionTag(c.action), label: c.label,
    primary: idx === 0 && c.action !== "close", action: c.action,
    onActivate: () => opts.onChoice(c),
  }));
  const topicEntries: ChoiceListEntry[] = opts.topics.map((t) => ({
    kind: "topic", tag: "Talk", label: t.label, topicId: t.id,
    onActivate: () => opts.onTopic(t),
  }));
  const closeIdx = out.findIndex((e) => e.action === "close");
  const insertAt = closeIdx >= 0 ? closeIdx : out.length;
  out.splice(insertAt, 0, ...topicEntries);
  if (opts.gift) {
    const g = opts.gift;
    const itemName = getItemDef(g.itemId)?.name ?? g.itemId;
    const gIdx = out.findIndex((e) => e.action === "close");
    out.splice(gIdx >= 0 ? gIdx : out.length, 0, {
      kind: "gift", tag: "Gift", label: `Gift 1× ${itemName}`,
      onActivate: () => opts.onGift(g.index),
    });
  }
  return out;
}

function splitMenuAndFarewell(entries: readonly ChoiceListEntry[]): {
  readonly active: readonly ChoiceListEntry[];
  readonly farewell: ChoiceListEntry | null;
} {
  const farewell = entries.find((e) => e.action === "close") ?? null;
  const active = entries.filter((e) => e.action !== "close");
  return { active, farewell };
}

function partitionRootAndSubmenu(active: readonly ChoiceListEntry[], maxRoot: number): {
  readonly root: readonly ChoiceListEntry[];
  readonly extraTopics: readonly ChoiceListEntry[];
} {
  if (active.length <= maxRoot) return { root: active, extraTopics: [] };
  const keepSlots = Math.max(2, maxRoot - 1);
  const pinnedPriority = active.filter((e) => e.kind === "choice" || e.kind === "gift" || e.topicId === "gossip");
  const extraTopics = active.filter((e) => !pinnedPriority.includes(e));
  if (pinnedPriority.length <= keepSlots && extraTopics.length > 0) {
    return { root: pinnedPriority, extraTopics };
  }
  return { root: active.slice(0, keepSlots), extraTopics: active.slice(keepSlots) };
}

const KEY_DELTA: Readonly<Record<string, number>> = {
  ArrowDown: 1, s: 1, S: 1, ArrowUp: -1, w: -1, W: -1,
};

const SELECT_KEYS = new Set(["Enter", "f", "F"]);

function hotkeyButtonIndex(key: string, inContinue: boolean, selectedIdx: number): number {
  if (SELECT_KEYS.has(key)) return selectedIdx >= 0 ? selectedIdx : (inContinue ? 0 : -1);
  if (key === " " && inContinue) return 0;
  const n = Number(key);
  return n >= 1 && n <= 9 ? n - 1 : -1;
}

export class DialogueChoiceController {
  private container: HTMLElement | null = null;
  private entries: readonly ChoiceListEntry[] = [];
  private buttons: HTMLButtonElement[] = [];
  private selectedIdx = -1;
  private submenuOpen = false;
  private inContinue = false;

  render(container: HTMLElement, entries: readonly ChoiceListEntry[]): void {
    this.container = container;
    this.entries = entries;
    this.submenuOpen = false;
    this.inContinue = false;
    this.selectedIdx = -1;
    this.paintCurrentMenu();
  }

  renderSkipPrompt(container: HTMLElement, onSkip: () => void, onFarewell: () => void): void {
    this.container = container;
    this.inContinue = true;
    this.selectedIdx = -1;
    const list: ChoiceListEntry[] = [
      { kind: "continue", tag: "Skip", label: "▸ Skip speech", onActivate: onSkip },
      { kind: "choice", tag: "Leave", label: "Farewell", action: "close", onActivate: onFarewell },
    ];
    this.paintEntries(list);
  }

  renderContinue(container: HTMLElement, onContinue: () => void, onFarewell: () => void): void {
    this.container = container;
    this.inContinue = true;
    this.selectedIdx = -1;
    const list: ChoiceListEntry[] = [
      { kind: "continue", tag: "Next", label: "▸ Continue", onActivate: onContinue },
      { kind: "choice", tag: "Leave", label: "Farewell", action: "close", onActivate: onFarewell },
    ];
    this.paintEntries(list);
  }

  private maxRootChoices(): number {
    return typeof window !== "undefined" && (window.innerWidth <= 640 || window.innerHeight <= 520) ? 3 : 4;
  }

  private paintCurrentMenu(): void {
    if (!this.container) return;
    this.inContinue = false;
    const { active, farewell } = splitMenuAndFarewell(this.entries);
    const { root, extraTopics } = partitionRootAndSubmenu(active, this.maxRootChoices());
    let shown: ChoiceListEntry[];
    if (this.submenuOpen && extraTopics.length > 0) {
      shown = [
        ...extraTopics,
        { kind: "back", tag: "Back", label: "◂ Back to topics", onActivate: () => { this.submenuOpen = false; this.selectedIdx = -1; this.paintCurrentMenu(); } },
      ];
    } else if (extraTopics.length > 0) {
      shown = [
        ...root,
        { kind: "submenu", tag: "More", label: `Ask about something else (${extraTopics.length}) ▸`, onActivate: () => { this.submenuOpen = true; this.selectedIdx = -1; this.paintCurrentMenu(); } },
      ];
    } else {
      shown = [...root];
    }
    if (farewell) shown.push(farewell);
    this.paintEntries(shown);
  }

  private paintEntries(list: readonly ChoiceListEntry[]): void {
    if (!this.container) return;
    this.buttons = list.map((entry, idx) => buildChoiceButton(entry, idx));
    this.container.replaceChildren(...this.buttons);
  }

  clearSelection(): void {
    if (this.selectedIdx < 0) return;
    this.selectedIdx = -1;
    for (const b of this.buttons) delete b.dataset.selected;
  }

  select(index: number): void {
    if (this.buttons.length === 0) return;
    this.selectedIdx = ((index % this.buttons.length) + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((b, i) => {
      if (i === this.selectedIdx) b.dataset.selected = "true";
      else delete b.dataset.selected;
    });
  }

  private activateKey(key: string): boolean {
    const idx = hotkeyButtonIndex(key, this.inContinue, this.selectedIdx);
    const btn = idx >= 0 ? this.buttons[idx] : undefined;
    btn?.click();
    return Boolean(btn);
  }

  handleKey(ev: KeyboardEvent): boolean {
    if (this.buttons.length === 0) return false;
    const delta = KEY_DELTA[ev.key];
    if (delta !== undefined) {
      const nextIdx = this.selectedIdx < 0 ? (delta > 0 ? 0 : this.buttons.length - 1) : this.selectedIdx + delta;
      this.select(nextIdx);
      return true;
    }
    return this.activateKey(ev.key);
  }
}
