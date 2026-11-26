/** Pure Crawler XP (Lv 1..20), 1-of-3 Milestone Perk Drafts, and 4 Passive Masteries [REQ-P10-01][REQ-P10-04]. */
import { MAX_MASTERY_LEVEL, PERK_CATALOG } from "@dc2d/content";
import { MASTERY_KINDS, type MasteryKind } from "@dc2d/contracts";
import { hashUnit2d } from "../math/noise.js";
import type { MasteryEntrySnapshot, PlayerProgressionSnapshot } from "../net/progressionSchemas.js";

export const MAX_CRAWLER_LEVEL = 20;
export const MILESTONE_DRAFT_LEVELS: readonly number[] = [2, 4, 6, 8, 10, 12, 15, 18];
const MILESTONE_SET = new Set<number>(MILESTONE_DRAFT_LEVELS);

export function xpForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_CRAWLER_LEVEL, Math.floor(level)));
  return Math.round(100 * Math.pow(clamped, 1.45));
}

export function masteryXpForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_MASTERY_LEVEL, Math.floor(level)));
  return clamped * 100;
}

export function createDefaultProgression(): PlayerProgressionSnapshot {
  const masteries = Object.fromEntries(
    MASTERY_KINDS.map((k) => [k, { level: 1, xp: 0 } satisfies MasteryEntrySnapshot]),
  ) as Record<MasteryKind, MasteryEntrySnapshot>;
  return { level: 1, xp: 0, xpToNext: xpForNextLevel(1), chosenPerks: [], masteries };
}

export function rollMilestoneDraftChoices(opts: {
  readonly worldSeed: number;
  readonly level: number;
  readonly chosenPerks: readonly string[];
}): readonly string[] | undefined {
  const chosen = new Set(opts.chosenPerks);
  const pool = PERK_CATALOG.filter((p) => !chosen.has(p.id)).map((p) => p.id);
  if (pool.length === 0) return undefined;
  const picks: string[] = [];
  const mutable = [...pool];
  const want = Math.min(3, mutable.length);
  for (let i = 0; i < want; i++) {
    const idx = Math.floor(hashUnit2d(opts.worldSeed + opts.level * 97 + i * 31, opts.level, i) * mutable.length);
    const chosenId = mutable.splice(idx % mutable.length, 1)[0];
    if (chosenId) picks.push(chosenId);
  }
  return picks.length > 0 ? picks : undefined;
}

function findNextUnclaimedMilestone(level: number, chosenCount: number): number | null {
  let seen = 0;
  for (const ml of MILESTONE_DRAFT_LEVELS) {
    if (ml > level) break;
    seen++;
    if (seen > chosenCount) return ml;
  }
  return null;
}

function resolvePendingDraft(opts: {
  readonly state: PlayerProgressionSnapshot;
  readonly level: number;
  readonly leveledUp: boolean;
  readonly worldSeed: number;
}): readonly string[] | undefined {
  if (opts.state.pendingDraftChoices || !opts.leveledUp) return opts.state.pendingDraftChoices;
  const milestone = MILESTONE_SET.has(opts.level)
    ? opts.level
    : findNextUnclaimedMilestone(opts.level, opts.state.chosenPerks.length);
  if (milestone === null) return undefined;
  return rollMilestoneDraftChoices({ worldSeed: opts.worldSeed, level: milestone, chosenPerks: opts.state.chosenPerks });
}

export function grantCrawlerXp(opts: {
  readonly state: PlayerProgressionSnapshot;
  readonly amount: number;
  readonly worldSeed: number;
}): { readonly next: PlayerProgressionSnapshot; readonly leveledUp: boolean } {
  const gain = Math.max(0, Math.round(opts.amount));
  if (gain <= 0 || opts.state.level >= MAX_CRAWLER_LEVEL) return { next: opts.state, leveledUp: false };
  let { level, xp, xpToNext } = opts.state;
  xp += gain;
  let leveledUp = false;
  while (level < MAX_CRAWLER_LEVEL && xp >= xpToNext) {
    xp -= xpToNext;
    level += 1;
    xpToNext = xpForNextLevel(level);
    leveledUp = true;
  }
  if (level >= MAX_CRAWLER_LEVEL) xp = 0;
  const pendingDraftChoices = resolvePendingDraft({ state: opts.state, level, leveledUp, worldSeed: opts.worldSeed });
  return {
    leveledUp,
    next: { ...opts.state, level, xp, xpToNext, ...(pendingDraftChoices ? { pendingDraftChoices } : {}) },
  };
}

export function applyPerkChoice(opts: {
  readonly state: PlayerProgressionSnapshot;
  readonly perkId: string;
  readonly worldSeed: number;
}): { readonly ok: boolean; readonly next: PlayerProgressionSnapshot } {
  const { state, perkId, worldSeed } = opts;
  const choices = state.pendingDraftChoices;
  if (!choices || !choices.includes(perkId) || state.chosenPerks.includes(perkId)) {
    return { ok: false, next: state };
  }
  const chosenPerks = [...state.chosenPerks, perkId];
  const nextMl = findNextUnclaimedMilestone(state.level, chosenPerks.length);
  const queued = nextMl !== null ? rollMilestoneDraftChoices({ worldSeed, level: nextMl, chosenPerks }) : undefined;
  const { pendingDraftChoices: _, ...rest } = state;
  return {
    ok: true,
    next: { ...rest, chosenPerks, ...(queued ? { pendingDraftChoices: queued } : {}) },
  };
}

export function grantMasteryXp(state: PlayerProgressionSnapshot, kind: MasteryKind, amount: number): PlayerProgressionSnapshot {
  const gain = Math.max(0, Math.round(amount));
  const cur = state.masteries[kind] ?? { level: 1, xp: 0 };
  if (gain <= 0 || cur.level >= MAX_MASTERY_LEVEL) return state;
  let lv = cur.level;
  let xp = cur.xp + gain;
  while (lv < MAX_MASTERY_LEVEL && xp >= masteryXpForNextLevel(lv)) {
    xp -= masteryXpForNextLevel(lv);
    lv += 1;
  }
  if (lv >= MAX_MASTERY_LEVEL) xp = 0;
  return { ...state, masteries: { ...state.masteries, [kind]: { level: lv, xp } } };
}

export function masteryLevelMap(state?: PlayerProgressionSnapshot | undefined): Partial<Record<MasteryKind, number>> | undefined {
  if (!state) return undefined;
  return {
    combat: state.masteries.combat.level,
    stealth: state.masteries.stealth.level,
    harvesting: state.masteries.harvesting.level,
    exploration: state.masteries.exploration.level,
  };
}
