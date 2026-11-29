/** Pure music mood tracking (explore / combat / boss) with combat release hysteresis. */
import type { PlayerSnapshot, WorldEntitySnapshot } from "@dc2d/engine";

export type MusicMood = "explore" | "combat" | "boss";

export interface MusicMoodState {
  readonly mood: MusicMood;
  readonly combatHoldSec: number;
}

export interface MusicCombatCues {
  readonly entities: readonly WorldEntitySnapshot[];
  readonly bossActive: boolean;
}

export const INITIAL_MUSIC_MOOD: MusicMoodState = { mood: "explore", combatHoldSec: 0 };

/** Seconds combat music lingers after the last engaged hostile, preventing rapid flip-flopping. */
export const COMBAT_RELEASE_SEC = 7;
const ENGAGE_RADIUS_TILES = 16;
const ENGAGED_AI_STATES = new Set(["chase", "flank", "charge", "ambush"]);

export function hasEngagedHostile(entities: readonly WorldEntitySnapshot[], local: PlayerSnapshot | undefined): boolean {
  if (!local) return false;
  return entities.some((e) => !e.corpse && e.hp > 0 && ENGAGED_AI_STATES.has(e.aiState ?? "")
    && Math.hypot(e.x - local.x, e.y - local.y) <= ENGAGE_RADIUS_TILES);
}

export function stepMusicMood(state: MusicMoodState, input: {
  readonly bossActive: boolean;
  readonly engaged: boolean;
  readonly dt: number;
}): MusicMoodState {
  if (input.bossActive) return { mood: "boss", combatHoldSec: COMBAT_RELEASE_SEC };
  if (input.engaged) return { mood: "combat", combatHoldSec: COMBAT_RELEASE_SEC };
  const hold = Math.max(0, state.combatHoldSec - input.dt);
  if (hold > 0 && state.mood !== "explore") return { mood: "combat", combatHoldSec: hold };
  return { mood: "explore", combatHoldSec: 0 };
}
