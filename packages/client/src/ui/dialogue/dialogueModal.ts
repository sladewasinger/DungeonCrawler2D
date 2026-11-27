/** Letterboxed Cinematic Dialogue Modal with typewriter voice, topics, gifting & walk-away auto-close [REQ-P9-26][REQ-P14-31][REQ-P14-32]. */
import {
  getAffinityTier, getCityNpcDef, getItemDef, getNpcDialogueSpec,
  type CityNpcDef, type DialogueChoiceDef, type DialogueServiceAction, type DialogueTopicSpec, type PortraitEmotion,
} from "@dc2d/content";
import type { CityNpcSnapshot, CityProgressSnapshot, InventorySnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";
import { buildDialogueChoiceEntries, DialogueChoiceController } from "./dialogueChoiceList.js";
import { paintNpcPortrait } from "./dialoguePortrait.js";
import { ensureDialogueStyles } from "./dialogueStyles.js";
import { splitDialogueIntoChunks } from "./dialogueTextChunks.js";

export interface DialogueModalActions {
  readonly onSpeakChar: (ch: string, npc: CityNpcDef, stepIdx: number) => void;
  readonly onChoiceAction: (npcId: string, action: DialogueServiceAction, payload?: string) => void;
  readonly onGiftNpc: (npcId: string, slotIndex: number) => void;
  readonly onFocusChange: (npcPos: { readonly x: number; readonly y: number } | null, npcId?: string | null) => void;
}

export interface DialogueSyncInput {
  readonly nowMs: number;
  readonly progress?: CityProgressSnapshot | undefined;
  readonly inv?: InventorySnapshot | undefined;
  readonly playerPos?: { readonly x: number; readonly y: number } | undefined;
  readonly zoneId?: string | undefined;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
}

const MAX_DIALOGUE_DIST_TILES = 4.2;

function isItemGiftable(itemId: string): boolean {
  const def = getItemDef(itemId);
  return Boolean(def && def.weaponArchetype === undefined && def.armorSlot === undefined);
}

export function pickGiftableSlot(inv: InventorySnapshot | undefined, npc: CityNpcDef): { readonly index: number; readonly itemId: string } | null {
  if (!inv) return null;
  const fav = new Set(npc.favoriteGifts);
  let fallback: { readonly index: number; readonly itemId: string } | null = null;
  for (let i = 0; i < inv.slots.length; i++) {
    const itemId = inv.slots[i]?.itemId;
    if (!itemId || !isItemGiftable(itemId)) continue;
    if (fav.has(itemId)) return { index: i, itemId };
    fallback ??= { index: i, itemId };
  }
  return fallback;
}

function dialogueSyncFingerprint(npcId: string, score: number, inv?: InventorySnapshot | undefined): string {
  const slotIdx = inv?.selectedHotbar ?? 0;
  const itemId = inv?.slots[slotIdx]?.itemId ?? "-";
  return `${npcId}:${score}:${slotIdx}:${itemId}`;
}

export function isDialogueOutOfRange(opts: {
  readonly zoneId?: string | undefined;
  readonly anchorZoneId: string | null;
  readonly playerPos?: { readonly x: number; readonly y: number } | undefined;
  readonly targetPos: { readonly x: number; readonly y: number } | null;
}): boolean {
  if (opts.zoneId && opts.anchorZoneId && opts.zoneId !== opts.anchorZoneId) return true;
  if (!opts.playerPos || !opts.targetPos) return false;
  return Math.hypot(opts.targetPos.x - opts.playerPos.x, opts.targetPos.y - opts.playerPos.y) > MAX_DIALOGUE_DIST_TILES;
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
  private anchorPos: { readonly x: number; readonly y: number } | null = null;
  private anchorZoneId: string | null = null;
  private readonly lastGreetingIdx = new Map<string, number>();
  private fullText = "";
  private chunks: readonly string[] = [];
  private chunkIdx = 0;
  private cachedMenuEntries: ReturnType<typeof buildDialogueChoiceEntries> = [];
  private charIdx = 0;
  private stepAccMs = 0;
  private lastTickMs = 0;
  private lastProgressFp = "";
  private readonly choiceCtrl = new DialogueChoiceController();
  private tryAdvanceTypingOnE(ev: KeyboardEvent): boolean {
    if (ev.key !== "e" && ev.key !== "E") return false;
    if (this.charIdx >= this.fullText.length) return false;
    this.advanceTextOrChunk();
    return true;
  }

  private readonly onWindowKey = (ev: KeyboardEvent): void => {
    if (!this.activeNpc || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (this.tryAdvanceTypingOnE(ev) || this.choiceCtrl.handleKey(ev)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };

  constructor(host: HTMLElement, private readonly actions: DialogueModalActions) {
    ensureDialogueStyles();
    this.barsEl = domNode("div", "ow-dlg-bars"); this.barsEl.hidden = true;
    this.barsEl.append(domNode("div", "ow-dlg-bar"), domNode("div", "ow-dlg-bar"));
    this.boxEl = domNode("section", "ow-dlg-box"); this.boxEl.hidden = true;
    this.boxEl.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") this.choiceCtrl.clearSelection(); });
    this.portrait = document.createElement("canvas");
    this.portrait.width = 96; this.portrait.height = 96; this.portrait.className = "ow-dlg-portrait";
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
    this.textEl.addEventListener("click", () => this.advanceTextOrChunk());
    this.choicesEl = domNode("div", "ow-dlg-choices");
    const copy = domNode("div", "ow-dlg-copy"); copy.append(head, this.textEl);
    const main = domNode("div", "ow-dlg-main"); main.append(this.portrait, copy);
    this.boxEl.append(main, this.choicesEl);
    host.append(this.barsEl, this.boxEl);
  }

  isOpen(): boolean { return this.activeNpc !== null; }
  activeNpcId(): string | null { return this.activeNpc?.id ?? null; }
  currentAnchorPos(): { readonly x: number; readonly y: number } | null { return this.anchorPos; }

  private nextOpeningGreeting(npc: CityNpcDef, score: number): { readonly line: string; readonly choices: readonly DialogueChoiceDef[]; readonly topics: readonly DialogueTopicSpec[] } {
    const tier = getAffinityTier(score);
    const spec = getNpcDialogueSpec(npc.id, npc.ambientLines[0]);
    const nextIdx = ((this.lastGreetingIdx.get(npc.id) ?? -1) + 1) % spec.greetings.length;
    this.lastGreetingIdx.set(npc.id, nextIdx);
    const base = nextIdx === 0 ? spec.greeting : (spec.greetings[nextIdx] ?? spec.greeting);
    const tierExtra = nextIdx === 0 && tier !== "Stranger" && spec.tierLines[tier] !== base ? ` ${spec.tierLines[tier]}` : "";
    return { line: `${base}${tierExtra}`, choices: spec.choices, topics: spec.topics };
  }

  openNpc(opts: {
    readonly npcId: string; readonly pos: { readonly x: number; readonly y: number };
    readonly zoneId?: string | undefined; readonly progress?: CityProgressSnapshot | undefined; readonly inv?: InventorySnapshot | undefined;
  }): boolean {
    const npc = getCityNpcDef(opts.npcId);
    if (!npc) return false;
    this.activeNpc = npc;
    this.anchorPos = opts.pos;
    this.anchorZoneId = opts.zoneId ?? null;
    const score = opts.progress?.affinities[npc.id] ?? 0;
    const { line, choices, topics } = this.nextOpeningGreeting(npc, score);
    this.speakerEl.textContent = npc.name;
    this.roleEl.textContent = `· ${npc.title}`;
    this.updateAffinityBar(score);
    this.rebuildChoices(npc, { choices, topics }, opts.inv);
    this.playLine(line, "neutral");
    this.barsEl.hidden = false; this.boxEl.hidden = false;
    window.addEventListener("keydown", this.onWindowKey, true);
    this.actions.onFocusChange(opts.pos, npc.id);
    return true;
  }

  private playLine(line: string, emotion: PortraitEmotion): void {
    this.chunks = splitDialogueIntoChunks(line);
    this.chunkIdx = 0;
    if (this.activeNpc) paintNpcPortrait(this.portrait, this.activeNpc, emotion);
    this.startChunk(0);
  }

  private startChunk(idx: number): void {
    this.chunkIdx = idx;
    this.fullText = this.chunks[idx] ?? "";
    this.charIdx = 0; this.stepAccMs = 0; this.lastTickMs = performance.now();
    this.textEl.textContent = "";
    this.syncChoicesForChunk();
  }

  private syncChoicesForChunk(): void {
    if (this.chunkIdx + 1 < this.chunks.length) {
      this.choiceCtrl.renderContinue(this.choicesEl, () => this.startChunk(this.chunkIdx + 1), () => this.close());
      return;
    }
    this.choiceCtrl.render(this.choicesEl, this.cachedMenuEntries);
  }

  private advanceTextOrChunk(): void {
    if (this.charIdx < this.fullText.length) {
      this.charIdx = this.fullText.length;
      this.textEl.textContent = this.fullText;
      return;
    }
    if (this.chunkIdx + 1 < this.chunks.length) this.startChunk(this.chunkIdx + 1);
  }

  close(): void {
    if (!this.activeNpc) return;
    window.removeEventListener("keydown", this.onWindowKey, true);
    this.activeNpc = null;
    this.anchorPos = null;
    this.anchorZoneId = null;
    this.barsEl.hidden = true; this.boxEl.hidden = true;
    this.actions.onFocusChange(null, null);
  }

  private isOutOfRange(opts: DialogueSyncInput): boolean {
    if (!this.activeNpc) return false;
    const live = opts.cityNpcs?.find((n) => n.id === this.activeNpc?.id);
    return isDialogueOutOfRange({
      zoneId: opts.zoneId, anchorZoneId: this.anchorZoneId, playerPos: opts.playerPos,
      targetPos: live ? { x: live.x, y: live.y } : this.anchorPos,
    });
  }

  sync(input: number | DialogueSyncInput, legacyProgress?: CityProgressSnapshot | undefined, legacyInv?: InventorySnapshot | undefined): void {
    if (!this.activeNpc) return;
    const opts: DialogueSyncInput = typeof input === "number" ? { nowMs: input, progress: legacyProgress, inv: legacyInv } : input;
    if (this.isOutOfRange(opts)) { this.close(); return; }
    this.stepTypewriter(opts.nowMs);
    const score = opts.progress?.affinities[this.activeNpc.id] ?? 0;
    const fp = dialogueSyncFingerprint(this.activeNpc.id, score, opts.inv);
    if (fp === this.lastProgressFp) return;
    this.lastProgressFp = fp;
    this.updateAffinityBar(score);
    const spec = getNpcDialogueSpec(this.activeNpc.id, this.activeNpc.ambientLines[0]);
    this.rebuildChoices(this.activeNpc, { choices: spec.choices, topics: spec.topics }, opts.inv);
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
      const ch = this.fullText[this.charIdx] ?? "";
      this.charIdx += 1;
      this.textEl.textContent = this.fullText.slice(0, this.charIdx);
      this.actions.onSpeakChar(ch, npc, this.charIdx);
    }
  }

  private updateAffinityBar(score: number): void {
    const tier = getAffinityTier(score);
    this.affTextEl.textContent = `${tier} (${score}/100)`;
    this.affFillEl.style.width = `${Math.min(100, Math.max(0, score))}%`;
  }

  private rebuildChoices(
    npc: CityNpcDef,
    opts: { readonly choices: readonly DialogueChoiceDef[]; readonly topics: readonly DialogueTopicSpec[] },
    inv?: InventorySnapshot | undefined,
  ): void {
    this.cachedMenuEntries = buildDialogueChoiceEntries({
      npc, choices: opts.choices, topics: opts.topics, gift: pickGiftableSlot(inv, npc),
      onChoice: (c) => {
        if (c.action === "close") this.close();
        else this.actions.onChoiceAction(npc.id, c.action, c.payload);
      },
      onTopic: (line, emotion) => this.playLine(line, emotion),
      onGift: (slotIdx) => this.actions.onGiftNpc(npc.id, slotIdx),
    });
    this.syncChoicesForChunk();
  }
}
