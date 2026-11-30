/** Authoritative full local/localhost world reset helper wiping persistence, structures, chests, Floor 1, and active player state. */
import {
  createDefaultProgression, createFogState, getHavenholdSpawn, type WorldChunkCache,
} from "@dc2d/engine";
import { createCombatState } from "../combatActions.js";
import type { CombatWorld } from "../combatSim.js";
import { createStarterInventory } from "../playerInventory.js";
import type { PersistedPlayerRecord } from "./persistenceStore.js";
import type { SimPlayer } from "./worldPersistenceSync.js";
import type { SqliteWorldStore } from "../persistence/sqliteWorldStore.js";

export interface ResettableWorldHost {
  readonly worldSeed: number;
  readonly cache: WorldChunkCache;
  dayPhase: number;
  dayPaused: boolean;
  worldClockSec: number;
  readonly combat: CombatWorld;
  readonly floor: {
    readonly timer: { resetForFloor(opts: { readonly floorNumber: number; readonly worldSeed: number; readonly cache: WorldChunkCache }): void };
    readonly boss: { resetForFloor(): void };
  };
  readonly zones: { assignPlayer(player: SimPlayer, zoneId?: string): unknown };
  readonly hubs: { hydrateAccount(accountId: string, saved?: undefined): void };
  readonly city: { hydrateAccount(accountId: string, saved?: undefined): void };
  savePersistenceNow(): void;
}

export function resetPlayerStateForFreshWorld(sim: ResettableWorldHost, player: SimPlayer): void {
  const spawn = getHavenholdSpawn();
  player.x = spawn.x;
  player.y = spawn.y;
  player.elevation = spawn.elevation;
  player.gold = 0;
  player.torchLit = true;
  player.selectedHotbar = 0;
  player.inventory = createStarterInventory();
  player.inventoryRev += 1;
  player.progression = createDefaultProgression();
  player.progressionRev += 1;
  player.fog = createFogState();
  player.lastFogTileKey = "";
  player.pendingFogDeltas.length = 0;
  player.hubRev += 1;
  Object.assign(player.combat, createCombatState());
  sim.zones.assignPlayer(player, "overworld");
  sim.combat.discovery.hydratePlayer(player.id, undefined);
  sim.hubs.hydrateAccount(player.accountId, undefined);
  sim.city.hydrateAccount(player.accountId, undefined);
}

export interface ResetWorldDeps {
  readonly sim: ResettableWorldHost;
  readonly savedProfiles: Map<string, PersistedPlayerRecord>;
  readonly store: SqliteWorldStore;
  readonly players: Iterable<SimPlayer>;
}

/** Wipes structures, depleted props, chests, SQLite persistence, Floor 1 clock, and resets all connected players to Havenhold spawn. */
export function executeFullWorldReset(deps: ResetWorldDeps): void {
  const { sim, savedProfiles, store, players } = deps;
  sim.cache.applyWorldDeltaSnapshot({ depleted: [], structures: [], litBraziers: [], stairwellUnlocked: false });
  sim.combat.structures.importState({ structures: [], beds: [], cache: sim.cache, loot: sim.combat.ecology.loot });
  sim.combat.harvester.importDepleted([], sim.cache);
  sim.combat.ecology.resetForFloor();
  sim.combat.ecology.loot.clearAll();
  sim.floor.timer.resetForFloor({ floorNumber: 1, worldSeed: sim.worldSeed, cache: sim.cache });
  sim.floor.boss.resetForFloor();
  sim.dayPhase = 0.62;
  sim.dayPaused = false;
  sim.worldClockSec = 0;
  savedProfiles.clear();
  store.clearAllTables();
  const spawn = getHavenholdSpawn();
  for (const p of players) {
    resetPlayerStateForFreshWorld(sim, p);
    sim.combat.pushEvent({
      kind: "hubNotice", x: spawn.x, y: spawn.y, actorId: p.id,
      label: "Local World Reset", subtitle: "Floor 1 & Newbury restored to a fresh start",
    });
  }
  sim.savePersistenceNow();
}
