/** Coordinates Sanctuary Hubs, Saloon, Tavern Dice, Housing, City Codex, Arena HUD, and Dialogue Modal. */
import type { CityNpcDef, DialogueServiceAction } from "@dc2d/content";
import { type ActiveBountyState, type ActiveQuestState, type CityNpcSnapshot, type CityProgressSnapshot, type InventorySlot, type InventorySnapshot, type PlayerSnapshot, type WorldEntitySnapshot, type WorldEvent } from "@dc2d/engine";
import type { NpcKind } from "@dc2d/contracts";

const OVERWORLD_ZONE_ID = "overworld";
import { DiscoveryIndexModal } from "../codex/discoveryIndexModal.js";
import { DiscoveryIndexStore } from "../codex/discoveryIndexStore.js";
import { DialogueModal } from "../dialogue/dialogueModal.js";
import { ArenaChallengeHud } from "../minigames/arenaChallengeHud.js";
import { TavernDiceModal } from "../minigames/tavernDiceModal.js";
import { BlacksmithModal } from "./blacksmithModal.js";
import { BountyModal } from "./bountyModal.js";
import { BountyTrackerHud } from "./bountyTrackerHud.js";
import { CityCodexModal } from "./cityCodexModal.js";
import { GuideModal } from "./guideModal.js";
import { HousingModal } from "./housingModal.js";
import { ensureHubStyles } from "./hubStyles.js";
import { MerchantModal } from "./merchantModal.js";
import { StashModal } from "./stashModal.js";
import { TavernModal } from "./tavernModal.js";

export type HubStationKind = NpcKind | "stash" | "tavern" | "housing" | "codex" | "dice" | "discoveryIndex";

export interface HubUiCallbacks {
  readonly onMerchantBuy: (offerId: string, count: number) => void;
  readonly onMerchantSell: (slotIndex: number) => void;
  readonly onBlacksmithReforge: (slotIndex: number) => void;
  readonly onBlacksmithUpgrade: (slotIndex: number) => void;
  readonly onBountyAccept: (bountyId: string) => void;
  readonly onBountyClaim: (bountyId: string) => void;
  readonly onQuestAccept: (questId: string) => void;
  readonly onQuestClaim: (questId: string) => void;
  readonly onStashQuickMove: (req: { readonly from: "stash" | "inv"; readonly slotIndex: number }) => void;
  readonly onStashTakeAll: () => void;
  readonly onTavernBuy: (offerId: string, count: number) => void;
  readonly onTavernRest: () => void;
  readonly onMinigameAction: (req: {
    readonly game: "dice" | "archery" | "sparring";
    readonly op: "start" | "reroll" | "doubleDown" | "stand" | "cancel";
    readonly wager?: number; readonly value?: number;
  }) => void;
  readonly onBuyCottage: () => void;
  readonly onPlaceCottageDecor: (decorId: string, x: number, y: number) => void;
  readonly onRemoveCottageDecor: (instanceId: string) => void;
  readonly onGiftNpc: (npcId: string, slotIndex: number) => void;
  readonly onDialogueAction?: (npcId: string, action: string, payload?: string) => void;
  readonly onEnterCottage?: () => void;
  readonly onOpenCrafting?: () => void;
  readonly onSpeakChar?: (ch: string, npc: CityNpcDef, stepIdx: number) => void;
  readonly onFocusChange?: (pos: { readonly x: number; readonly y: number } | null, npcId?: string | null) => void;
  readonly onBeforeOpen?: () => void;
}

const DIALOGUE_STATION_MAP: Readonly<Partial<Record<DialogueServiceAction, HubStationKind>>> = {
  openGuide: "guide",
  openBounties: "bounty-board",
  openStash: "stash",
  openBlacksmith: "blacksmith",
  openMerchant: "merchant",
  openTavern: "tavern",
  startDiceGame: "dice",
  openHousing: "housing",
};

export class HubModalController {
  readonly merchant: MerchantModal;
  readonly blacksmith: BlacksmithModal;
  readonly bounty: BountyModal;
  readonly guide: GuideModal;
  readonly stash: StashModal;
  readonly tavern: TavernModal;
  readonly housing: HousingModal;
  readonly codex: CityCodexModal;
  readonly discoveryIndex: DiscoveryIndexModal;
  readonly discoveryStore = new DiscoveryIndexStore();
  readonly dice: TavernDiceModal;
  readonly dialogue: DialogueModal;
  readonly arenaHud: ArenaChallengeHud;
  readonly tracker: BountyTrackerHud;
  private active: HubStationKind | null = null;
  private stationAnchor: { readonly x: number; readonly y: number } | null = null;
  private stationZoneId: string | null = null;
  private focusedStationNpcId: string | null = null;
  private lastZoneId: string | null = null;

  constructor(host: HTMLElement, private readonly cb: HubUiCallbacks) {
    ensureHubStyles();
    const close = () => this.close();
    this.merchant = new MerchantModal(host, { onBuy: cb.onMerchantBuy, onSell: cb.onMerchantSell, onClose: close });
    this.blacksmith = new BlacksmithModal(host, { onReforge: cb.onBlacksmithReforge, onUpgrade: cb.onBlacksmithUpgrade, onClose: close });
    this.bounty = new BountyModal(host, { onAccept: cb.onBountyAccept, onClaim: cb.onBountyClaim, onClose: close });
    this.guide = new GuideModal(host, { onAccept: cb.onQuestAccept, onClaim: cb.onQuestClaim, onClose: close });
    this.stash = new StashModal(host, { onQuickMove: cb.onStashQuickMove, onTakeAll: cb.onStashTakeAll, onClose: close });
    this.tavern = new TavernModal(host, { onBuy: cb.onTavernBuy, onRest: cb.onTavernRest, onPlayDice: () => this.openStation("dice"), onClose: close });
    this.housing = new HousingModal(host, {
      onBuyDeed: cb.onBuyCottage, onEnterCottage: () => cb.onEnterCottage?.(),
      onPlaceDecor: cb.onPlaceCottageDecor, onRemoveDecor: cb.onRemoveCottageDecor, onClose: close,
    });
    this.codex = new CityCodexModal(host, close);
    this.discoveryIndex = new DiscoveryIndexModal(host, close);
    this.dice = new TavernDiceModal(host, {
      onStart: (wager) => cb.onMinigameAction({ game: "dice", op: "start", wager }),
      onReroll: (value) => cb.onMinigameAction({ game: "dice", op: "reroll", value }),
      onStand: () => cb.onMinigameAction({ game: "dice", op: "stand" }),
      onDoubleDown: () => cb.onMinigameAction({ game: "dice", op: "doubleDown" }),
      onClose: close,
    });
    this.dialogue = new DialogueModal(host, {
      onSpeakChar: (ch, npc, i) => cb.onSpeakChar?.(ch, npc, i),
      onFocusChange: (pos, npcId) => cb.onFocusChange?.(pos, npcId),
      onChoiceAction: (npcId, action, payload) => this.handleDialogueChoice(npcId, action, payload),
      onGiftNpc: cb.onGiftNpc,
    });
    this.arenaHud = new ArenaChallengeHud(host, (game) => cb.onMinigameAction({ game, op: "cancel" }));
    this.tracker = new BountyTrackerHud(host);
  }

  private handleDialogueChoice(npcId: string, action: DialogueServiceAction, payload?: string): void {
    const anchor = this.dialogue.currentAnchorPos();
    this.cb.onDialogueAction?.(npcId, action, payload);
    const station = DIALOGUE_STATION_MAP[action];
    if (station) {
      this.dialogue.close();
      this.openStation(station, anchor, this.lastZoneId);
      this.focusedStationNpcId = npcId;
      this.cb.onFocusChange?.(null, npcId);
      return;
    }
    if (action === "openArtisanCraft") { this.dialogue.close(); this.cb.onOpenCrafting?.(); return; }
    if (action === "startArcheryChallenge") { this.dialogue.close(); this.cb.onMinigameAction({ game: "archery", op: "start" }); return; }
    if (action === "startSparringDuel") { this.dialogue.close(); this.cb.onMinigameAction({ game: "sparring", op: "start" }); }
  }

  activeStation(): HubStationKind | null { return this.active; }
  isOpen(): boolean { return this.active !== null || this.dialogue.isOpen(); }

  openStation(kind: HubStationKind, anchor?: { readonly x: number; readonly y: number } | null, zoneId?: string | null): void {
    this.dialogue.close();
    this.cb.onBeforeOpen?.();
    this.active = kind;
    this.stationAnchor = anchor ?? null;
    this.stationZoneId = zoneId ?? this.lastZoneId;
  }

  openDialogue(opts: Parameters<DialogueModal["openNpc"]>[0]): void {
    this.active = null;
    this.stationAnchor = null;
    this.focusedStationNpcId = null;
    this.cb.onBeforeOpen?.();
    this.dialogue.openNpc(opts);
  }

  close(): void {
    const hadStationFocus = this.focusedStationNpcId !== null;
    this.active = null;
    this.stationAnchor = null;
    this.stationZoneId = null;
    this.focusedStationNpcId = null;
    this.dialogue.close();
    if (hadStationFocus) this.cb.onFocusChange?.(null, null);
  }

  showNotice(text: string): void {
    const map: Partial<Record<HubStationKind, { showNotice(t: string): void }>> = {
      merchant: this.merchant, blacksmith: this.blacksmith, "bounty-board": this.bounty,
      guide: this.guide, tavern: this.tavern, housing: this.housing,
    };
    if (this.active) map[this.active]?.showNotice(text);
  }

  sync(opts: {
    readonly inv: InventorySnapshot; readonly gold: number; readonly worldSeed: number;
    readonly stash: readonly InventorySlot[]; readonly bounties: readonly ActiveBountyState[];
    readonly quests: readonly ActiveQuestState[]; readonly zoneId?: string | undefined;
    readonly cityProgress?: CityProgressSnapshot | undefined;
    readonly playerPos?: { readonly x: number; readonly y: number } | undefined;
    readonly localPlayer?: PlayerSnapshot | undefined;
    readonly entities?: readonly WorldEntitySnapshot[] | undefined;
    readonly events?: readonly WorldEvent[] | undefined;
    readonly cityNpcs?: readonly CityNpcSnapshot[] | undefined; readonly nowMs?: number | undefined;
  }): void {
    this.lastZoneId = opts.zoneId ?? OVERWORLD_ZONE_ID;
    if (this.active !== null && this.isStationOutOfRange(opts)) this.close();
    this.tracker.sync(opts.bounties);
    this.arenaHud.sync(opts.cityProgress);
    this.dialogue.sync({
      nowMs: opts.nowMs ?? performance.now(), progress: opts.cityProgress, inv: opts.inv,
      playerPos: opts.playerPos, zoneId: opts.zoneId, cityNpcs: opts.cityNpcs,
    });
    this.syncStations(opts);
  }

  private syncStations(opts: {
    readonly inv: InventorySnapshot; readonly gold: number; readonly worldSeed: number;
    readonly stash: readonly InventorySlot[]; readonly bounties: readonly ActiveBountyState[];
    readonly quests: readonly ActiveQuestState[]; readonly zoneId?: string | undefined;
    readonly cityProgress?: CityProgressSnapshot | undefined;
    readonly localPlayer?: PlayerSnapshot | undefined;
    readonly entities?: readonly WorldEntitySnapshot[] | undefined;
    readonly events?: readonly WorldEvent[] | undefined;
  }): void {
    this.discoveryStore.observeFrame({
      local: opts.localPlayer, entities: opts.entities ?? [], events: opts.events ?? [],
      gold: opts.gold, secretsCount: opts.cityProgress?.discoveredSecrets.length ?? 0,
      activeTalkNpcId: this.dialogue.activeNpcId(),
    });
    this.merchant.sync({ open: this.active === "merchant", gold: opts.gold, inv: opts.inv, worldSeed: opts.worldSeed });
    this.blacksmith.sync({ open: this.active === "blacksmith", gold: opts.gold, inv: opts.inv });
    this.bounty.sync({ open: this.active === "bounty-board", bounties: opts.bounties });
    this.guide.sync({ open: this.active === "guide", quests: opts.quests });
    this.stash.sync({ open: this.active === "stash", stash: opts.stash, inv: opts.inv });
    this.tavern.sync({ open: this.active === "tavern", gold: opts.gold, barnabyAffinity: opts.cityProgress?.affinities["barkeep-barnaby"] ?? 0 });
    this.syncHousingStation(opts);
    this.codex.sync({ open: this.active === "codex", progress: opts.cityProgress, quests: opts.quests, bounties: opts.bounties });
    this.discoveryIndex.setOpen(this.active === "discoveryIndex");
    this.discoveryIndex.sync(this.discoveryStore.snapshot(), opts.cityProgress);
    this.dice.sync({ open: this.active === "dice", gold: opts.gold, progress: opts.cityProgress });
  }

  private syncHousingStation(opts: { readonly gold: number; readonly zoneId?: string | undefined; readonly cityProgress?: CityProgressSnapshot | undefined }): void {
    this.housing.sync({
      open: this.active === "housing",
      gold: opts.gold,
      ownsCottage: Boolean(opts.cityProgress?.ownsCottage),
      inCottage: opts.zoneId === "interior:player-cottage",
      furniture: opts.cityProgress?.cottageFurniture ?? [],
    });
  }

  private isStationOutOfRange(opts: { readonly zoneId?: string | undefined; readonly playerPos?: { readonly x: number; readonly y: number } | undefined }): boolean {
    if (opts.zoneId && this.stationZoneId && opts.zoneId !== this.stationZoneId) return true;
    if (!opts.playerPos || !this.stationAnchor) return false;
    return Math.hypot(this.stationAnchor.x - opts.playerPos.x, this.stationAnchor.y - opts.playerPos.y) > 4.5;
  }
}
