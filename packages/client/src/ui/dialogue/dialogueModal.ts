/** Letterboxed Cinematic Dialogue Modal with typewriter voice synthesis, choices, and affinity gifting [REQ-P9-26][REQ-P9-27]. */
import {
  getAffinityTier, getCityNpcDef, getItemDef, getNpcDialogueSpec,
  type CityNpcDef, type DialogueChoiceDef, type DialogueServiceAction,
} from "@dc2d/content";
import type { CityProgressSnapshot, InventorySnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";
import { paintNpcPortrait } from "./dialoguePortrait.js";
import { ensureDialogueStyles } from "./dialogueStyles.js";

export interface DialogueModalActions {
  readonly onSpeakChar: (ch: string, npc: CityNpcDef, stepIdx: number) => void;
  readonly onChoiceAction: (npcId: string, action: DialogueServiceAction) => void;
  readonly onGiftNpc: (npcId: string, slotIndex: number) => void;
  readonly onFocusChange: (npcPos: { readonly x: number; readonly y: number } | null) => void;
}

const CLS_BTN = "ow-dlg-btn" as const;

function dialogueSyncFingerprint(npcId: string, score: number, inv?: InventorySnapshot | undefined): string {
  const slotIdx = inv?.selectedHotbar ?? 0;
  const itemId = inv?.slots[slotIdx]?.itemId ?? "-";
  return `${npcId}:${score}:${slotIdx}:${itemId}`;
}

export class DialogueModal {
  readonly barsEl: HTMLElement;
  readonly boxEl: HTMLElement;
  private readonly portrait: HTMLCanvasElement;
  private readonly speakerEl: HTMLElement;
  private readonly roleEl: HTMLElement;
  private readonly affTextEl: HTMLElement;
  private readonly affFillEl: HTMLElement;
  private readonly textEl: HTMLElement;
  private readonly choicesEl: HTMLElement;
  private activeNpc: CityNpcDef | null = null;
  private fullText = "";
  private charIdx = 0;
  private stepAccMs = 0;
  private lastTickMs = 0;
  private lastProgressFp = "";

  constructor(host: HTMLElement, private readonly actions: DialogueModalActions) {
    ensureDialogueStyles();
    this.barsEl = domNode("div", "ow-dlg-bars"); this.barsEl.hidden = true;
    this.barsEl.append(domNode("div", "ow-dlg-bar"), domNode("div", "ow-dlg-bar"));
    this.boxEl = domNode("section", "ow-dlg-box"); this.boxEl.hidden = true;
    this.portrait = document.createElement("canvas");
    this.portrait.width = 32; this.portrait.height = 32; this.portrait.className = "ow-dlg-portrait";
    this.speakerEl = domNode("span", "ow-dlg-speaker");
    this.roleEl = domNode("span", "ow-dlg-role");
    this.affTextEl = domNode("span");
    const affTrack = domNode("div", "ow-dlg-aff-track");
    this.affFillEl = domNode("div", "ow-dlg-aff-fill");
    affTrack.append(this.affFillEl);
    const affWrap = domNode("div", "ow-dlg-aff"); affWrap.append(this.affTextEl, affTrack);
    const leftHead = domNode("div"); leftHead.append(this.speakerEl, " ", this.roleEl);
    const head = domNode("div", "ow-dlg-head"); head.append(leftHead, affWrap);
    this.textEl = domNode("div", "ow-dlg-text");
    this.choicesEl = domNode("div", "ow-dlg-choices");
    const copy = domNode("div", "ow-dlg-copy"); copy.append(head, this.textEl);
    const main = domNode("div", "ow-dlg-main"); main.append(this.portrait, copy);
    this.boxEl.append(main, this.choicesEl);
    host.append(this.barsEl, this.boxEl);
  }

  isOpen(): boolean { return this.activeNpc !== null; }
  activeNpcId(): string | null { return this.activeNpc?.id ?? null; }

  openNpc(opts: { readonly npcId: string; readonly pos: { readonly x: number; readonly y: number }; readonly progress?: CityProgressSnapshot | undefined; readonly inv?: InventorySnapshot | undefined }): boolean {
    const npc = getCityNpcDef(opts.npcId);
    if (!npc) return false;
    this.activeNpc = npc;
    const score = opts.progress?.affinities[npc.id] ?? 0;
    const tier = getAffinityTier(score);
    const spec = getNpcDialogueSpec(npc.id, npc.ambientLines[0]);
    this.fullText = `${spec.greeting} ${spec.tierLines[tier]}`;
    this.charIdx = 0; this.stepAccMs = 0; this.lastTickMs = performance.now();
    this.speakerEl.textContent = npc.name;
    this.roleEl.textContent = `· ${npc.title}`;
    this.textEl.textContent = "";
    paintNpcPortrait(this.portrait, npc, false);
    this.updateAffinityBar(score);
    this.rebuildChoices(npc, spec.choices, opts.inv);
    this.barsEl.hidden = false; this.boxEl.hidden = false;
    this.actions.onFocusChange(opts.pos);
    return true;
  }

  close(): void {
    if (!this.activeNpc) return;
    this.activeNpc = null;
    this.barsEl.hidden = true; this.boxEl.hidden = true;
    this.actions.onFocusChange(null);
  }

  sync(nowMs: number, progress?: CityProgressSnapshot | undefined, inv?: InventorySnapshot | undefined): void {
    if (!this.activeNpc) return;
    this.stepTypewriter(nowMs);
    const score = progress?.affinities[this.activeNpc.id] ?? 0;
    const fp = dialogueSyncFingerprint(this.activeNpc.id, score, inv);
    if (fp === this.lastProgressFp) return;
    this.lastProgressFp = fp;
    this.updateAffinityBar(score);
    const spec = getNpcDialogueSpec(this.activeNpc.id, this.activeNpc.ambientLines[0]);
    this.rebuildChoices(this.activeNpc, spec.choices, inv);
  }

  private stepTypewriter(nowMs: number): void {
    const npc = this.activeNpc;
    if (!npc || this.charIdx >= this.fullText.length) return;
    const dtMs = Math.min(80, Math.max(0, nowMs - this.lastTickMs));
    this.lastTickMs = nowMs;
    this.stepAccMs += dtMs;
    const stepMs = Math.max(18, npc.voice.cadenceMs * 0.65);
    while (this.stepAccMs >= stepMs && this.charIdx < this.fullText.length) {
      this.stepAccMs -= stepMs;
      const ch = this.fullText[this.charIdx]!;
      this.charIdx += 1;
      this.textEl.textContent = this.fullText.slice(0, this.charIdx);
      this.actions.onSpeakChar(ch, npc, this.charIdx);
      paintNpcPortrait(this.portrait, npc, this.charIdx % 2 === 1 && this.charIdx < this.fullText.length);
    }
    if (this.charIdx >= this.fullText.length) paintNpcPortrait(this.portrait, npc, false);
  }

  private updateAffinityBar(score: number): void {
    const tier = getAffinityTier(score);
    this.affTextEl.textContent = `${tier} (${score}/100)`;
    this.affFillEl.style.width = `${Math.min(100, Math.max(0, score))}%`;
  }

  private rebuildChoices(npc: CityNpcDef, choices: readonly DialogueChoiceDef[], inv?: InventorySnapshot | undefined): void {
    const btns: HTMLElement[] = choices.map((c, idx) => {
      const b = domNode("button", idx === 0 && c.action !== "close" ? `${CLS_BTN} ow-dlg-btn-primary` : CLS_BTN);
      b.type = "button"; b.textContent = c.label;
      b.addEventListener("click", () => {
        if (c.action === "close") { this.close(); return; }
        this.actions.onChoiceAction(npc.id, c.action);
      });
      return b;
    });
    const heldIdx = inv?.selectedHotbar ?? 0;
    const held = inv?.slots[heldIdx];
    if (held) {
      const gb = domNode("button", CLS_BTN); gb.type = "button";
      const label = getItemDef(held.itemId)?.name ?? held.itemId;
      gb.textContent = `Gift 1× ${label}`;
      gb.addEventListener("click", () => this.actions.onGiftNpc(npc.id, heldIdx));
      btns.splice(Math.max(0, btns.length - 1), 0, gb);
    }
    this.choicesEl.replaceChildren(...btns);
  }
}
