/** Persisted snapshot schema definitions and sanitizers. */
import type {
  ActiveBountyState, ActiveQuestState, CharacterAppearance, DepletedPropDelta,
  DiscoveryStateSnapshot, InventorySlot, PlacedStructureRecord, PlayerInventoryState, PlayerProgressionSnapshot,
} from "@dc2d/engine";
import type { PersistedCityProgress } from "../city/cityCoordinator.js";
import type { SavedBedBinding } from "./campStructures.js";
import type { SavedChestRecord } from "../wildlife/loot/lootManager.js";

export interface PersistedPlayerRecord {
  readonly ownerKey: string;
  readonly accountId?: string | undefined;
  readonly tokenHash?: string | undefined;
  readonly x: number;
  readonly y: number;
  readonly elevation: number;
  readonly appearance: CharacterAppearance;
  readonly inventory: PlayerInventoryState;
  readonly gold?: number | undefined;
  readonly progression?: PlayerProgressionSnapshot | undefined;
  readonly fogMask?: string | undefined;
  readonly stashSlots?: readonly InventorySlot[] | undefined;
  readonly bounties?: readonly ActiveBountyState[] | undefined;
  readonly quests?: readonly ActiveQuestState[] | undefined;
  readonly cityProgress?: PersistedCityProgress | undefined;
  readonly wellFedTimer?: number | undefined;
  readonly invigoratedTimer?: number | undefined;
  readonly restedTimer?: number | undefined;
  readonly hotTimer?: number | undefined;
  readonly discovery?: DiscoveryStateSnapshot | undefined;
}

export interface PersistedWorldFile {
  readonly version: 1;
  readonly worldSeed: number;
  readonly dayPhase: number;
  readonly dayPaused?: boolean | undefined;
  readonly worldClockSec?: number | undefined;
  readonly floorNumber?: number | undefined;
  readonly collapseRemainingSec?: number | undefined;
  readonly stairwellUnlocked?: boolean | undefined;
  readonly savedAtMs: number;
  readonly depleted: readonly DepletedPropDelta[];
  readonly structures: readonly PlacedStructureRecord[];
  readonly beds: readonly SavedBedBinding[];
  readonly chests: readonly SavedChestRecord[];
  readonly players: readonly PersistedPlayerRecord[];
  readonly litBraziers?: readonly string[] | undefined;
}

const arr = <T>(v: unknown): readonly T[] => (Array.isArray(v) ? (v as T[]) : []);
const finiteNonNeg = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : undefined);
const resolveFloor = (raw: unknown): number => Math.max(1, Math.floor(finiteNonNeg(raw) ?? 1));

export function sanitizeLoadedWorld(data: Partial<PersistedWorldFile>, expectedSeed: number): PersistedWorldFile | null {
  if (data.version !== 1 || data.worldSeed !== expectedSeed) return null;
  const collapseRemainingSec = finiteNonNeg(data.collapseRemainingSec);
  return {
    version: 1,
    worldSeed: expectedSeed,
    dayPhase: typeof data.dayPhase === "number" ? data.dayPhase : 0.62,
    dayPaused: Boolean(data.dayPaused),
    worldClockSec: finiteNonNeg(data.worldClockSec) ?? 0,
    floorNumber: resolveFloor(data.floorNumber),
    ...(collapseRemainingSec !== undefined ? { collapseRemainingSec } : {}),
    ...(data.stairwellUnlocked ? { stairwellUnlocked: true } : {}),
    savedAtMs: finiteNonNeg(data.savedAtMs) ?? 0,
    depleted: arr(data.depleted), structures: arr(data.structures), beds: arr(data.beds),
    chests: arr(data.chests), players: arr(data.players), litBraziers: arr(data.litBraziers),
  };
}
