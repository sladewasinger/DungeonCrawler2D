/** Pure unit tests for Saloon Tavern Dice and Garrison Arena minigame math. */
import { describe, expect, it } from "vitest";
import {
  evaluateArcheryReward,
  evaluateSparringReward,
  rerollTavernDice,
  resolveTavernDice,
  startTavernDice,
} from "./minigames.js";

describe("Havenhold city minigames", () => {
  it("[REQ-P9-29] resolves Tavern Dice 3d6 rolls, holds, rerolls, doubles, and triple jackpots deterministically", () => {
    const seq = [0.85, 0.85, 0.85, 0.1, 0.2, 0.1, 0.99];
    let idx = 0;
    const rng = (): number => seq[idx++ % seq.length] ?? 0.5;
    const round = startTavernDice(25, rng);
    expect(round.playerDice).toEqual([6, 6, 6]);
    expect(round.houseDice).toEqual([1, 2, 1]);
    const jackpot = resolveTavernDice(round, true);
    expect(jackpot.outcome).toBe("jackpot");
    expect(jackpot.payout).toBe(150);

    const lowSeq = [0.0, 0.0, 0.5, 0.8, 0.8, 0.8, 0.9];
    let li = 0;
    const lowRng = (): number => lowSeq[li++ % lowSeq.length] ?? 0.5;
    const r2 = startTavernDice(10, lowRng);
    const rerolled = rerollTavernDice({ state: r2, holdMask: 0b100, rng: lowRng });
    expect(rerolled.rerolled).toBe(true);
    expect(rerolled.playerDice[2]).toBe(r2.playerDice[2]);
    expect(() => startTavernDice(999, rng)).toThrow();
  });

  it("[REQ-P9-30] evaluates Garrison Archery Target and Sparring Bout rewards accurately", () => {
    expect(evaluateArcheryReward(2)).toEqual({ gold: 0, arrows: 0 });
    expect(evaluateArcheryReward(3)).toEqual({ gold: 25, arrows: 0 });
    expect(evaluateArcheryReward(5)).toEqual({ gold: 45, arrows: 8 });
    expect(evaluateSparringReward(true)).toBe(35);
    expect(evaluateSparringReward(false)).toBe(0);
  });
});
