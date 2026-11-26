/** Server-side Crawler XP awards, Milestone Perk picking, Passive Masteries, and Hardcore reset. */
import { aggregatePerkModifiers } from "@dc2d/content";
import type { DangerTier, MasteryKind, WildlifeKind } from "@dc2d/contracts";
import {
  applyPerkChoice, createDefaultProgression, grantCrawlerXp, grantMasteryXp, type WorldEvent,
} from "@dc2d/engine";
import { createStarterInventory } from "../playerInventory.js";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";

const KILL_BASE_XP: Readonly<Record<WildlifeKind, number>> = {
  slime: 25,
  spider: 35,
  boar: 40,
  goblin: 40,
  wolf: 42,
  skeleton: 45,
  bear: 65,
  orc: 65,
  golem: 95,
  "warden-boss": 500,
};

export function computeKillXp(opts: {
  readonly kind: WildlifeKind;
  readonly dangerTier: DangerTier;
  readonly isElite: boolean;
}): number {
  const base = KILL_BASE_XP[opts.kind] ?? 35;
  const tierMult = 1 + (opts.dangerTier - 1) * 0.45;
  const eliteMult = opts.isElite && opts.kind !== "warden-boss" ? 2.0 : 1.0;
  return Math.round(base * tierMult * eliteMult);
}

function emitLevelUpBonus(player: SimPlayer, events: WorldEvent[]): void {
  player.combat.hp = Math.min(player.combat.maxHp, player.combat.hp + Math.round(player.combat.maxHp * 0.25));
  events.push({
    kind: "hubNotice", x: player.x, y: player.y, actorId: player.id,
    label: `Crawler Level ${player.progression.level}!`,
    subtitle: player.progression.pendingDraftChoices ? "Perk Draft ready! Press [P] or click banner" : "Vitality surged +25% HP",
  });
}

export function awardPlayerProgressionXp(opts: {
  readonly player: SimPlayer;
  readonly crawlerXp: number;
  readonly mastery?: { readonly kind: MasteryKind; readonly xp: number } | undefined;
  readonly worldSeed: number;
  readonly events: WorldEvent[];
}): boolean {
  const { player, crawlerXp, mastery, worldSeed, events } = opts;
  const bonus = aggregatePerkModifiers(player.progression.chosenPerks).xpMultBonus ?? 0;
  const scaled = crawlerXp > 0 ? Math.max(1, Math.round(crawlerXp * (1 + bonus))) : 0;
  let state = player.progression;
  let leveledUp = false;
  if (scaled > 0) {
    const res = grantCrawlerXp({ state, amount: scaled, worldSeed });
    state = res.next;
    leveledUp = res.leveledUp;
  }
  if (mastery && mastery.xp > 0) state = grantMasteryXp(state, mastery.kind, mastery.xp);
  if (state === player.progression) return false;
  player.progression = state;
  player.progressionRev += 1;
  if (leveledUp) emitLevelUpBonus(player, events);
  return true;
}

export function pickPlayerMilestonePerk(opts: {
  readonly player: SimPlayer;
  readonly perkId: string;
  readonly worldSeed: number;
}): boolean {
  const res = applyPerkChoice({ state: opts.player.progression, perkId: opts.perkId, worldSeed: opts.worldSeed });
  if (!res.ok) return false;
  opts.player.progression = res.next;
  opts.player.progressionRev += 1;
  return true;
}

export function resetPlayerForHardcoreLoss(player: SimPlayer, events: WorldEvent[]): void {
  player.progression = createDefaultProgression();
  player.inventory = createStarterInventory();
  player.gold = 0;
  player.x = 0.5;
  player.y = 0.5;
  player.elevation = 0;
  player.progressionRev += 1;
  player.hubRev += 1;
  player.inventoryRev += 1;
  events.push({
    kind: "hubNotice", x: player.x, y: player.y, actorId: player.id,
    label: "Hardcore Soul Lost", subtitle: "Returned to Havenhold Floor 1 at Level 1",
  });
}
