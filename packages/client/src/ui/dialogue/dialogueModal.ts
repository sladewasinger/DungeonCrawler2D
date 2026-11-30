/** Letterboxed Cinematic Dialogue Modal with typewriter voice, progressive topics, gifting & [E]/[F] controls. */
import {
  getAffinityTier, getCityNpcDef, getNpcDialogueSpec, isNpcInOwnShop, isShopDialogueAction,
  type CityNpcDef, type DialogueChoiceDef, type DialogueServiceAction, type DialogueTopicSpec, type PortraitEmotion,
} from "@dc2d/content";
import type { CityNpcSnapshot, CityProgressSnapshot, InventorySnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";
import { buildDialogueChoiceEntries, DialogueChoiceController } from "./dialogueChoiceList.js";
import { paintNpcPortrait } from "./dialoguePortrait.js";
import { ensureDialogueStyles } from "./dialogueStyles.js";
import { computeDialogueFingerprint, isDialogueOutOfRange, pickGiftableSlot, pickOpeningLine, splitDialogueIntoChunks } from "./dialogueTextChunks.js";

export { isDialogueOutOfRange, pickGiftableSlot };

export interface DialogueModalActions {
  readonly onSpeakChar: (ch: string, npc: CityNpcDef, stepIdx: number) => void;
  readonly onChoiceAction: (npcId: string, action: DialogueServiceAction, payload?: string) => void;
  readonly onGiftNpc: (npcId: string, slotIndex: number) => void;
  readonly onFocusChange: (npcPos: { readonly x: number; readonly y: number } | null, npcId?: string | null) => void;
}
export interface DialogueSyncInput {
  readonly nowMs: number; readonly progress?: CityProgressSnapshot | undefined; readonly inv?: InventorySnapshot | undefined;
  readonly playerPos?: { readonly x: number; readonly y: number } | undefined; readonly zoneId?: string | undefined;
  readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined;
}
const CLOSE_KEYS = new Set(["Escape"]);
const SKIP_KEYS = new Set(["f", "F", "Enter", " "]);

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
  private readonly askedTopicIds = new Set<string>();
  private npcZoneId: string | undefined;
  private cachedMenuEntries: ReturnType<typeof buildDialogueChoiceEntries> = [];
  private charIdx = 0; private stepAccMs = 0; private lastTickMs = 0; private lastProgressFp = ""; private openedAtMs = 0;
  private readonly choiceCtrl = new DialogueChoiceController();

  private handleModalKey(ev: KeyboardEvent): boolean {
    if (CLOSE_KEYS.has(ev.key)) { this.close(); return true; }
    if (SKIP_KEYS.has(ev.key) && this.charIdx < this.fullText.length) { this.advanceTextOrChunk(); return true; }
    return this.choiceCtrl.handleKey(ev);
  }

  private readonly onWindowKey = (ev: KeyboardEvent): void => {
    if (!this.activeNpc || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (this.handleModalKey(ev)) { ev.preventDefault(); ev.stopPropagation(); }
  };

  constructor(host: HTMLElement, private readonly actions: DialogueModalActions) {
    ensureDialogueStyles();
    this.barsEl = domNode("div", "ow-dlg-bars"); this.barsEl.hidden = true;
    this.barsEl.append(domNode("div", "ow-dlg-bar"), domNode("div", "ow-dlg-bar"));
    this.boxEl = domNode("section", "ow-dlg-box"); this.boxEl.hidden = true;
    this.boxEl.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") this.choiceCtrl.clearSelection(); });
    this.boxEl.addEventListener("click", (e) => { if (performance.now() - this.openedAtMs < 240) { e.preventDefault(); e.stopPropagation(); } }, true);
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
    const base = pickOpeningLine({ npc, npcZoneId: this.npcZoneId, baseDefault: spec.greeting, alt: spec.greetings[nextIdx], useDefault: nextIdx === 0, idx: nextIdx });
    const tierExtra = nextIdx === 0 && tier !== "Stranger" && spec.tierLines[tier] !== base ? ` ${spec.tierLines[tier]}` : "";
    return { line: `${base}${tierExtra}`, choices: spec.choices, topics: spec.topics };
  }

  openNpc(opts: {
    readonly npcId: string; readonly pos: { readonly x: number; readonly y: number };
    readonly zoneId?: string | undefined; readonly progress?: CityProgressSnapshot | undefined; readonly inv?: InventorySnapshot | undefined;
  }): boolean {
    const npc = getCityNpcDef(opts.npcId);
    if (!npc) return false;
    this.activeNpc = npc; this.anchorPos = opts.pos; this.anchorZoneId = opts.zoneId ?? null;
    this.npcZoneId = opts.zoneId; this.askedTopicIds.clear();
    const score = opts.progress?.affinities[npc.id] ?? 0;
    const { line, choices, topics } = this.nextOpeningGreeting(npc, score);
    this.speakerEl.textContent = npc.name; this.roleEl.textContent = `· ${npc.title}`;
    this.updateAffinityBar(score);
    this.rebuildChoices(npc, { choices, topics }, opts.inv);
    this.playLine(line, "neutral");
    this.barsEl.hidden = false; this.boxEl.hidden = false; this.openedAtMs = performance.now();
    window.addEventListener("keydown", this.onWindowKey, true);
    this.actions.onFocusChange(opts.pos, npc.id);
    return true;
  }

  private playLine(line: string, emotion: PortraitEmotion): void {
    this.chunks = splitDialogueIntoChunks(line); this.chunkIdx = 0;
    if (this.activeNpc) paintNpcPortrait(this.portrait, this.activeNpc, emotion);
    this.startChunk(0);
  }

  private startChunk(idx: number): void {
    this.chunkIdx = idx; this.fullText = this.chunks[idx] ?? "";
    this.charIdx = 0; this.stepAccMs = 0; this.lastTickMs = performance.now();
    this.textEl.textContent = ""; this.syncChoicesForChunk();
  }

  private syncChoicesForChunk(): void {
    if (this.charIdx < this.fullText.length) {
      this.choiceCtrl.renderSkipPrompt(this.choicesEl, () => this.advanceTextOrChunk(), () => this.close()); return;
    }
    if (this.chunkIdx + 1 < this.chunks.length) {
      this.choiceCtrl.renderContinue(this.choicesEl, () => this.startChunk(this.chunkIdx + 1), () => this.close()); return;
    }
    this.choiceCtrl.render(this.choicesEl, this.cachedMenuEntries);
  }

  private advanceTextOrChunk(): void {
    if (this.charIdx < this.fullText.length) {
      this.charIdx = this.fullText.length; this.textEl.textContent = this.fullText;
      this.syncChoicesForChunk(); return;
    }
    if (this.chunkIdx + 1 < this.chunks.length) this.startChunk(this.chunkIdx + 1);
  }

  close(): void {
    if (!this.activeNpc) return;
    window.removeEventListener("keydown", this.onWindowKey, true);
    this.activeNpc = null; this.anchorPos = null; this.anchorZoneId = null; this.npcZoneId = undefined;
    this.barsEl.hidden = true; this.boxEl.hidden = true; this.actions.onFocusChange(null, null);
  }

  private isOutOfRange(opts: DialogueSyncInput): boolean {
    if (!this.activeNpc) return false;
    const live = opts.cityNpcs?.find((n) => n.id === this.activeNpc?.id);
    return isDialogueOutOfRange({ zoneId: opts.zoneId, anchorZoneId: this.anchorZoneId, playerPos: opts.playerPos, targetPos: live ? { x: live.x, y: live.y } : this.anchorPos });
  }

  private refreshLiveChoices(opts: DialogueSyncInput): void {
    const npc = this.activeNpc;
    if (!npc) return;
    const live = opts.cityNpcs?.find((n) => n.id === npc.id);
    if (live) this.npcZoneId = live.zoneId;
    const { score, fp } = computeDialogueFingerprint({
      npcId: npc.id, progress: opts.progress, inv: opts.inv, askedCount: this.askedTopicIds.size, zoneId: this.npcZoneId,
    });
    if (fp === this.lastProgressFp) return;
    this.lastProgressFp = fp;
    this.updateAffinityBar(score);
    const spec = getNpcDialogueSpec(npc.id, npc.ambientLines[0]);
    this.rebuildChoices(npc, { choices: spec.choices, topics: spec.topics }, opts.inv);
  }

  sync(input: number | DialogueSyncInput, legacyProgress?: CityProgressSnapshot | undefined, legacyInv?: InventorySnapshot | undefined): void {
    if (!this.activeNpc) return;
    const opts: DialogueSyncInput = typeof input === "number" ? { nowMs: input, progress: legacyProgress, inv: legacyInv } : input;
    if (this.isOutOfRange(opts)) { this.close(); return; }
    this.stepTypewriter(opts.nowMs);
    this.refreshLiveChoices(opts);
  }

  private stepTypewriter(nowMs: number): void {
    const npc = this.activeNpc;
    if (!npc || this.charIdx >= this.fullText.length) return;
    const dtMs = Math.min(80, Math.max(0, nowMs - this.lastTickMs)); this.lastTickMs = nowMs; this.stepAccMs += dtMs;
    const stepMs = Math.max(18, npc.voice.cadenceMs * 0.65);
    while (this.stepAccMs >= stepMs && this.charIdx < this.fullText.length) {
      this.stepAccMs -= stepMs; const ch = this.fullText[this.charIdx] ?? "";
      this.charIdx += 1; this.textEl.textContent = this.fullText.slice(0, this.charIdx);
      this.actions.onSpeakChar(ch, npc, this.charIdx);
    }
    if (this.charIdx >= this.fullText.length) this.syncChoicesForChunk();
  }

  private updateAffinityBar(score: number): void {
    const tier = getAffinityTier(score);
    this.affTextEl.textContent = `${tier} (${score}/100)`;
    this.affFillEl.style.width = `${Math.min(100, Math.max(0, score))}%`;
  }

  private handleServiceChoice(npc: CityNpcDef, c: DialogueChoiceDef): void {
    if (c.action === "close") { this.close(); return; }
    if (isShopDialogueAction(c.action) && !isNpcInOwnShop(npc, this.npcZoneId)) {
      this.playLine("Shop's closed while I'm away from my post! Catch me at my shop.", "happy"); return;
    }
    this.actions.onChoiceAction(npc.id, c.action, c.payload);
  }

  private rebuildChoices(
    npc: CityNpcDef,
    opts: { readonly choices: readonly DialogueChoiceDef[]; readonly topics: readonly DialogueTopicSpec[] },
    inv?: InventorySnapshot | undefined,
  ): void {
    const remaining = opts.topics.filter((t) => !this.askedTopicIds.has(t.id));
    const shownTopics = this.askedTopicIds.size === 0 ? remaining.slice(0, 1) : remaining;
    const gift = this.askedTopicIds.size === 0 ? null : pickGiftableSlot(inv, npc);
    const availableChoices = opts.choices.filter((c) => !isShopDialogueAction(c.action) || isNpcInOwnShop(npc, this.npcZoneId));
    this.cachedMenuEntries = buildDialogueChoiceEntries({
      npc, choices: availableChoices, topics: shownTopics, gift,
      onChoice: (c) => this.handleServiceChoice(npc, c),
      onTopic: (t) => { this.askedTopicIds.add(t.id); this.lastProgressFp = ""; this.rebuildChoices(npc, opts, inv); this.playLine(t.line, t.emotion); },
      onGift: (slotIdx) => this.actions.onGiftNpc(npc.id, slotIdx),
    });
    this.syncChoicesForChunk();
  }
}
