/** Pure deterministic state machines for Saloon Tavern Dice and Garrison Arena challenges. */

export const TAVERN_DICE_WAGERS = [10, 25, 50] as const;
export const ARCHERY_ENTRY_COST = 10;
export const ARCHERY_DURATION_SEC = 30;
export const SPARRING_ENTRY_COST = 15;
export const SPARRING_DURATION_SEC = 30;

export interface TavernDiceState {
  readonly phase: "rolled" | "resolved";
  readonly wager: number;
  readonly playerDice: readonly [number, number, number];
  readonly houseDice: readonly [number, number, number];
  readonly rerolled: boolean;
  readonly doubled: boolean;
  readonly outcome?: "win" | "loss" | "tie" | "jackpot" | undefined;
  readonly payout: number;
}

export interface ArcheryChallengeState {
  readonly active: boolean;
  readonly remainingSec: number;
  readonly hits: number;
  readonly entryCost: number;
}

export interface SparringChallengeState {
  readonly active: boolean;
  readonly remainingSec: number;
  readonly won: boolean;
  readonly wager: number;
}

function rollDie(rng: () => number): number {
  return 1 + Math.floor(Math.max(0, Math.min(0.999999, rng())) * 6);
}

export function roll3d6(rng: () => number): readonly [number, number, number] {
  return [rollDie(rng), rollDie(rng), rollDie(rng)];
}

export function sumDice(dice: readonly [number, number, number]): number {
  return dice[0] + dice[1] + dice[2];
}

export function isTriples(dice: readonly [number, number, number]): boolean {
  return dice[0] === dice[1] && dice[1] === dice[2];
}

export function startTavernDice(wager: number, rng: () => number): TavernDiceState {
  if (!TAVERN_DICE_WAGERS.includes(wager as (typeof TAVERN_DICE_WAGERS)[number])) {
    throw new Error(`Invalid tavern dice wager: ${wager}`);
  }
  return {
    phase: "rolled",
    wager,
    playerDice: roll3d6(rng),
    houseDice: roll3d6(rng),
    rerolled: false,
    doubled: false,
    payout: 0,
  };
}

export function rerollTavernDice(opts: {
  readonly state: TavernDiceState;
  readonly holdMask: number;
  readonly rng: () => number;
}): TavernDiceState {
  const { state, holdMask, rng } = opts;
  if (state.phase !== "rolled" || state.rerolled) return state;
  const next: [number, number, number] = [
    (holdMask & 1) !== 0 ? state.playerDice[0] : rollDie(rng),
    (holdMask & 2) !== 0 ? state.playerDice[1] : rollDie(rng),
    (holdMask & 4) !== 0 ? state.playerDice[2] : rollDie(rng),
  ];
  return { ...state, playerDice: next, rerolled: true };
}

export function resolveTavernDice(state: TavernDiceState, doubled = false): TavernDiceState {
  if (state.phase === "resolved") return state;
  const stake = doubled ? state.wager * 2 : state.wager;
  const pSum = sumDice(state.playerDice);
  const hSum = sumDice(state.houseDice);
  if (isTriples(state.playerDice) && !isTriples(state.houseDice)) {
    return { ...state, phase: "resolved", doubled, wager: stake, outcome: "jackpot", payout: stake * 3 };
  }
  if (pSum > hSum) {
    return { ...state, phase: "resolved", doubled, wager: stake, outcome: "win", payout: stake * 2 };
  }
  if (pSum === hSum) {
    return { ...state, phase: "resolved", doubled, wager: stake, outcome: "tie", payout: stake };
  }
  return { ...state, phase: "resolved", doubled, wager: stake, outcome: "loss", payout: 0 };
}

export function evaluateArcheryReward(hits: number): { readonly gold: number; readonly arrows: number } {
  if (hits >= 5) return { gold: 45, arrows: 8 };
  if (hits >= 3) return { gold: 25, arrows: 0 };
  return { gold: 0, arrows: 0 };
}

export function evaluateSparringReward(won: boolean): number {
  return won ? 35 : 0;
}
