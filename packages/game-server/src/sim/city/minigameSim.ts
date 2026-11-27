/** Server-authoritative Saloon Tavern Dice, Garrison Archery Challenge (with loaned range bow), and Sparring Bouts. */
import { isBowItem, maxStackForItem } from "@dc2d/content";
import {
  ARCHERY_DURATION_SEC, ARCHERY_ENTRY_COST, SPARRING_DURATION_SEC, SPARRING_ENTRY_COST,
  TAVERN_DICE_WAGERS, countItemInSlots, evaluateArcheryReward, evaluateSparringReward,
  insertIntoSlots, makeSlotItem, removeFromSlot, rerollTavernDice, resolveTavernDice, startTavernDice,
  type MinigameStateSnapshot, type TavernDiceState, type WorldEvent,
} from "@dc2d/engine";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";

const NOTICE_KIND = "hubNotice" as const;
const KIND_DICE = "dice" as const;
const KIND_ARCHERY = "archery" as const;
const KIND_SPARRING = "sparring" as const;
const MIN_RANGE_ARROWS = 15;

interface ActiveAccountGame {
  kind: "dice" | "archery" | "sparring";
  dice?: TavernDiceState | undefined;
  remainingSec: number;
  hits: number;
  wager: number;
  loanedBowSlot?: number | undefined;
}

const DEFAULT_RNG = (): number => Math.random();
const MSG_LOW_GOLD = "Not enough Gold";

function equipRangeBowAndArrows(player: SimPlayer): { readonly ok: boolean; readonly loanedSlot?: number | undefined; readonly loaned: boolean } {
  const slots = player.inventory.slots.map((s) => (s ? { ...s } : null));
  let bowIdx = slots.findIndex((s) => isBowItem(s?.itemId ?? null));
  let loanedSlot: number | undefined;
  if (bowIdx < 0) {
    const emptyIdx = slots.findIndex((s) => s === null);
    if (emptyIdx < 0) return { ok: false, loaned: false };
    slots[emptyIdx] = makeSlotItem("bow", 1);
    bowIdx = emptyIdx;
    loanedSlot = emptyIdx;
  }
  const haveArrows = countItemInSlots(slots, "arrow");
  if (haveArrows < MIN_RANGE_ARROWS) {
    insertIntoSlots(slots, makeSlotItem("arrow", MIN_RANGE_ARROWS - haveArrows), maxStackForItem);
  }
  player.inventory = { ...player.inventory, slots };
  if (bowIdx >= 0 && bowIdx < 9) player.selectedHotbar = bowIdx;
  return { ok: true, loanedSlot, loaned: loanedSlot !== undefined };
}

function reclaimLoanedBow(player: SimPlayer, slotIdx: number | undefined): void {
  if (slotIdx === undefined) return;
  const slots = player.inventory.slots.map((s) => (s ? { ...s } : null));
  if (slots[slotIdx]?.itemId === "bow") removeFromSlot(slots, slotIdx, 1);
  player.inventory = { ...player.inventory, slots };
}

export class CityMinigameSim {
  private readonly active = new Map<string, ActiveAccountGame>();

  constructor(private readonly rng: () => number = DEFAULT_RNG) {}

  snapshotFor(accountId: string): MinigameStateSnapshot | undefined {
    const g = this.active.get(accountId);
    if (!g) return undefined;
    if (g.kind === KIND_DICE && g.dice) {
      return {
        kind: KIND_DICE, active: g.dice.phase === "rolled", wager: g.dice.wager, phase: g.dice.phase,
        playerDice: [...g.dice.playerDice], houseDice: [...g.dice.houseDice],
        rerolled: g.dice.rerolled, doubled: g.dice.doubled,
        ...(g.dice.outcome ? { outcome: g.dice.outcome } : {}), payout: g.dice.payout,
      };
    }
    return { kind: g.kind, active: true, remainingSec: Math.ceil(g.remainingSec), hits: g.hits, wager: g.wager };
  }

  step(dtSeconds: number, playerLookup: (accountId: string) => SimPlayer | undefined, events: WorldEvent[]): void {
    for (const [acct, g] of this.active) {
      if (g.kind === KIND_DICE) continue;
      g.remainingSec = Math.max(0, g.remainingSec - dtSeconds);
      if (g.remainingSec > 0) continue;
      const p = playerLookup(acct);
      if (g.kind === KIND_ARCHERY && p) this.finishArchery(acct, p, events);
      else this.active.delete(acct);
    }
  }

  recordArcheryTargetHit(player: SimPlayer, events: WorldEvent[]): void {
    const g = this.active.get(player.accountId);
    if (!g || g.kind !== KIND_ARCHERY) return;
    g.hits += 1;
    player.hubRev += 1;
    events.push({ kind: NOTICE_KIND, x: player.x, y: player.y, actorId: player.id, label: `Bullseye! (${g.hits} hits)` });
  }

  recordSparringWin(player: SimPlayer, events: WorldEvent[]): void {
    const g = this.active.get(player.accountId);
    if (!g || g.kind !== KIND_SPARRING) return;
    const payout = evaluateSparringReward(true);
    player.gold += payout;
    this.active.delete(player.accountId);
    player.hubRev += 1;
    events.push({ kind: NOTICE_KIND, x: player.x, y: player.y, actorId: player.id, label: `Sparring Champion! (+${payout}g)` });
  }

  handleAction(opts: {
    readonly accountId: string; readonly game: "dice" | "archery" | "sparring";
    readonly op: "start" | "reroll" | "doubleDown" | "stand" | "cancel";
    readonly wager?: number | undefined; readonly value?: number | undefined;
    readonly player: SimPlayer; readonly events: WorldEvent[];
  }): boolean {
    const { game, op } = opts;
    if (op === "cancel") return this.handleCancel(opts);
    if (game === KIND_DICE) return this.handleDiceOp(opts);
    if (game === KIND_ARCHERY && op === "start") return this.startArchery(opts);
    if (game === KIND_SPARRING && op === "start") return this.startSparring(opts);
    return false;
  }

  private handleCancel(opts: { readonly accountId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const g = this.active.get(opts.accountId);
    if (!g) return false;
    if (g.kind === KIND_ARCHERY) return this.finishArchery(opts.accountId, opts.player, opts.events);
    this.active.delete(opts.accountId);
    opts.player.hubRev += 1;
    return true;
  }

  private handleDiceOp(opts: {
    readonly accountId: string; readonly op: string; readonly wager?: number | undefined; readonly value?: number | undefined;
    readonly player: SimPlayer; readonly events: WorldEvent[];
  }): boolean {
    if (opts.op === "start") return this.startDice(opts);
    const g = this.active.get(opts.accountId);
    if (!g || g.kind !== KIND_DICE || !g.dice || g.dice.phase !== "rolled") return false;
    if (opts.op === "reroll") {
      g.dice = rerollTavernDice({ state: g.dice, holdMask: opts.value ?? 0, rng: this.rng });
      opts.player.hubRev += 1;
      return true;
    }
    return this.resolveDiceRound({ g, doubleDown: opts.op === "doubleDown", player: opts.player, events: opts.events });
  }

  private startDice(opts: { readonly accountId: string; readonly wager?: number | undefined; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const wager = opts.wager ?? 10;
    if (!TAVERN_DICE_WAGERS.includes(wager as (typeof TAVERN_DICE_WAGERS)[number]) || opts.player.gold < wager) {
      opts.events.push({ kind: NOTICE_KIND, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: MSG_LOW_GOLD });
      return false;
    }
    opts.player.gold -= wager;
    this.active.set(opts.accountId, { kind: KIND_DICE, dice: startTavernDice(wager, this.rng), remainingSec: 0, hits: 0, wager });
    opts.player.hubRev += 1;
    return true;
  }

  private resolveDiceRound(opts: {
    readonly g: ActiveAccountGame; readonly doubleDown: boolean; readonly player: SimPlayer; readonly events: WorldEvent[];
  }): boolean {
    const { g, doubleDown, player, events } = opts;
    if (!g.dice) return false;
    if (doubleDown) {
      if (player.gold < g.dice.wager) {
        events.push({ kind: NOTICE_KIND, x: player.x, y: player.y, actorId: player.id, label: "Not enough Gold to Double" });
        return false;
      }
      player.gold -= g.dice.wager;
    }
    g.dice = resolveTavernDice(g.dice, doubleDown);
    player.gold += g.dice.payout;
    player.hubRev += 1;
    const msg = g.dice.payout > 0 ? `Dice ${g.dice.outcome?.toUpperCase()} (+${g.dice.payout}g)` : "House wins the roll";
    events.push({ kind: NOTICE_KIND, x: player.x, y: player.y, actorId: player.id, label: msg });
    return true;
  }

  private startArchery(opts: { readonly accountId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    if (opts.player.gold < ARCHERY_ENTRY_COST) {
      opts.events.push({ kind: NOTICE_KIND, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Need 10 Gold to enter" });
      return false;
    }
    const gear = equipRangeBowAndArrows(opts.player);
    if (!gear.ok) {
      opts.events.push({ kind: NOTICE_KIND, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Free 1 inventory slot for Rowan's range bow!" });
      return false;
    }
    opts.player.gold -= ARCHERY_ENTRY_COST;
    this.active.set(opts.accountId, {
      kind: KIND_ARCHERY, remainingSec: ARCHERY_DURATION_SEC, hits: 0, wager: ARCHERY_ENTRY_COST, loanedBowSlot: gear.loanedSlot,
    });
    opts.player.hubRev += 1;
    const note = gear.loaned
      ? "Range Bow & Arrows loaned! Shoot the 3 east targets (30s)!"
      : "Archery Started! Shoot the 3 bullseye targets east of the line (30s)!";
    opts.events.push({ kind: NOTICE_KIND, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: note });
    return true;
  }

  private finishArchery(accountId: string, player: SimPlayer, events: WorldEvent[]): boolean {
    const g = this.active.get(accountId);
    if (!g || g.kind !== KIND_ARCHERY) return false;
    const reward = evaluateArcheryReward(g.hits);
    this.active.delete(accountId);
    reclaimLoanedBow(player, g.loanedBowSlot);
    player.gold += reward.gold;
    if (reward.arrows > 0) {
      const slots = [...player.inventory.slots];
      insertIntoSlots(slots, makeSlotItem("arrow", reward.arrows), maxStackForItem);
      player.inventory = { ...player.inventory, slots };
    }
    player.hubRev += 1;
    events.push({ kind: NOTICE_KIND, x: player.x, y: player.y, actorId: player.id, label: `Archery: ${g.hits} hits (+${reward.gold}g)` });
    return true;
  }

  private startSparring(opts: { readonly accountId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    if (opts.player.gold < SPARRING_ENTRY_COST) {
      opts.events.push({ kind: NOTICE_KIND, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Need 15 Gold for Sparring" });
      return false;
    }
    opts.player.gold -= SPARRING_ENTRY_COST;
    this.active.set(opts.accountId, { kind: KIND_SPARRING, remainingSec: SPARRING_DURATION_SEC, hits: 0, wager: SPARRING_ENTRY_COST });
    opts.player.hubRev += 1;
    opts.events.push({ kind: NOTICE_KIND, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Sparring Bout! Defeat the armored Sparring Dummy (30s)!" });
    return true;
  }
}
