/** The Rusty Flagon 3-Dice Poker / Push-Your-Luck Wager Modal [REQ-P9-29]. */
import { TAVERN_DICE_WAGERS, type CityProgressSnapshot, type MinigameStateSnapshot } from "@dc2d/engine";
import { domNode } from "../hud/slotRenderer.js";

const CLS_ROW = "ow-hub-row";
const CLS_BTN = "ow-hub-btn";

export interface TavernDiceActions {
  readonly onStart: (wager: number) => void;
  readonly onReroll: (holdMask: number) => void;
  readonly onStand: () => void;
  readonly onDoubleDown: () => void;
  readonly onClose: () => void;
}

interface DiceRoundView {
  readonly playerDice: readonly number[];
  readonly houseDice: readonly number[];
  readonly phase: string;
  readonly outcome?: string | undefined;
  readonly payout: number;
  readonly wager: number;
  readonly rerolled: boolean;
}

const DEFAULT_HOUSE_DICE: readonly number[] = [1, 1, 1];

function buildDiceRoundView(mg: MinigameStateSnapshot, fallbackWager: number): DiceRoundView {
  return {
    playerDice: mg.playerDice!, houseDice: mg.houseDice ?? DEFAULT_HOUSE_DICE, phase: mg.phase ?? "rolled",
    outcome: mg.outcome, payout: mg.payout ?? 0, wager: mg.wager ?? fallbackWager, rerolled: Boolean(mg.rerolled),
  };
}

function extractDiceRound(mg: MinigameStateSnapshot | undefined, fallbackWager: number): DiceRoundView | null {
  if (mg?.kind !== "dice" || !mg.playerDice?.length) return null;
  return buildDiceRoundView(mg, fallbackWager);
}

function formatDiceStatus(round: DiceRoundView): string {
  const house = round.houseDice.join("-");
  if (round.phase === "resolved") {
    return `${(round.outcome ?? "done").toUpperCase()} vs House [${house}] · Payout +${round.payout}g`;
  }
  return `House rolled [${house}] · Click dice to hold (Wager ${round.wager}g)`;
}

export class TavernDiceModal {
  readonly el: HTMLElement;
  private readonly goldEl: HTMLSpanElement;
  private readonly bodyEl: HTMLDivElement;
  private holdMask = 0;
  private selectedWager = 10;
  private lastFp = "";

  constructor(host: HTMLElement, private readonly actions: TavernDiceActions) {
    this.el = domNode("section", "ow-modal ow-hub-modal ow-dice-modal");
    this.el.hidden = true;
    const head = domNode("div", "ow-modal-head");
    const title = domNode("span"); title.textContent = "Rusty Flagon Tavern Dice";
    const right = domNode("div"); right.style.display = "flex"; right.style.gap = "6px"; right.style.alignItems = "center";
    this.goldEl = domNode("span", "ow-gold-badge");
    const close = domNode("button", "ow-pill"); close.type = "button"; close.textContent = "Close";
    close.addEventListener("click", () => this.actions.onClose());
    right.append(this.goldEl, close);
    head.append(title, right);
    this.bodyEl = domNode("div", "ow-hub-scroll");
    this.el.append(head, this.bodyEl);
    host.append(this.el);
  }

  sync(opts: { readonly open: boolean; readonly gold: number; readonly progress?: CityProgressSnapshot | undefined }): void {
    this.el.hidden = !opts.open;
    if (!opts.open) return;
    this.goldEl.textContent = `${opts.gold} Gold`;
    const mg = opts.progress?.activeMinigame;
    const fp = `${opts.gold}:${this.holdMask}:${this.selectedWager}:${JSON.stringify(mg ?? {})}`;
    if (fp === this.lastFp) return;
    this.lastFp = fp;
    const round = extractDiceRound(mg, this.selectedWager);
    if (round) { this.renderActiveRound(round); return; }
    this.renderWagerMenu();
  }

  private renderWagerMenu(): void {
    const row = domNode("div", CLS_ROW);
    const text = domNode("div", "ow-hub-text");
    const t = domNode("div", "ow-hub-title"); t.textContent = "Pick Wager & Roll 3 Dice";
    const s = domNode("div", "ow-hub-sub"); s.textContent = "Beat the house sum or roll triples for a 3× jackpot payout.";
    text.append(t, s);
    const wrap = domNode("div"); wrap.style.display = "flex"; wrap.style.gap = "6px"; wrap.style.flexWrap = "wrap";
    for (const w of TAVERN_DICE_WAGERS) {
      const b = domNode("button", CLS_BTN); b.type = "button"; b.textContent = `Bet ${w}g`;
      b.addEventListener("click", () => { this.selectedWager = w; this.holdMask = 0; this.actions.onStart(w); });
      wrap.append(b);
    }
    row.append(text, wrap);
    this.bodyEl.replaceChildren(row);
  }

  private buildDiceActionRow(round: DiceRoundView): HTMLElement {
    const actRow = domNode("div", CLS_ROW);
    if (round.phase === "resolved") {
      const again = domNode("button", CLS_BTN); again.type = "button"; again.textContent = `Roll Again (${this.selectedWager}g)`;
      again.addEventListener("click", () => { this.holdMask = 0; this.actions.onStart(this.selectedWager); });
      actRow.append(again);
      return actRow;
    }
    const rBtn = domNode("button", CLS_BTN); rBtn.type = "button"; rBtn.textContent = "Reroll Unheld";
    rBtn.disabled = round.rerolled;
    rBtn.addEventListener("click", () => this.actions.onReroll(this.holdMask));
    const sBtn = domNode("button", CLS_BTN); sBtn.type = "button"; sBtn.textContent = "Stand & Resolve";
    sBtn.addEventListener("click", () => this.actions.onStand());
    const dBtn = domNode("button", CLS_BTN); dBtn.type = "button"; dBtn.textContent = "Double Down";
    dBtn.addEventListener("click", () => this.actions.onDoubleDown());
    actRow.append(rBtn, sBtn, dBtn);
    return actRow;
  }

  private renderActiveRound(round: DiceRoundView): void {
    const diceRow = domNode("div", CLS_ROW);
    const tray = domNode("div"); tray.style.display = "flex"; tray.style.gap = "8px";
    round.playerDice.forEach((v, idx) => {
      const held = (this.holdMask & (1 << idx)) !== 0;
      const b = domNode("button", CLS_BTN); b.type = "button";
      b.textContent = held ? `[${v}]` : String(v);
      if (held) b.style.borderColor = "#fde047";
      b.addEventListener("click", () => { this.holdMask ^= (1 << idx); this.lastFp = ""; });
      tray.append(b);
    });
    const status = domNode("div", "ow-hub-sub");
    status.textContent = formatDiceStatus(round);
    diceRow.append(tray, status);
    this.bodyEl.replaceChildren(diceRow, this.buildDiceActionRow(round));
  }
}
