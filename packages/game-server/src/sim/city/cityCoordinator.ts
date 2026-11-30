/** Authoritative Havenhold City coordinator uniting NPCs, Interiors, Mysteries, Saloon, Minigames, and Housing. */
import {
  CITY_NPC_ROSTER, TAVERN_REST_COST, applyAffinityDiscount, findReadableById, findTavernOffer, maxStackForItem, pickDailyNoticePosts,
} from "@dc2d/content";
import { PropKind, SURVIVAL_BUFF_TUNING, insertIntoSlots, makeSlotItem, type CityNpcSnapshot, type CityProgressSnapshot, type ClientMessage, type WorldEvent } from "@dc2d/engine";
import type { CombatWorld } from "../combatSim.js";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";
import type { ZoneManager } from "../zones/zoneManager.js";
import { CityNpcSim } from "./cityNpcSim.js";
import { listAllTownDoors, resolveDoorInteraction, unlockTownDoor } from "./doors/townDoors.js";
import { CityHousingManager, type AccountHousingState } from "./housingManager.js";
import { ensureCityInteriors, toPublicZoneId, tryEnterInteriorDoor, tryExitInteriorDoor } from "./interiorZoneBridge.js";
import { TownJobsTracker, type PersistedTownJobRecord } from "./jobs/townJobs.js";
import { createTownLifeState, feedCritter, isNpcAsleepIndoors, petCritter, stepTownCritters } from "./life/townLife.js";
import { CityMinigameSim } from "./minigameSim.js";
import { CityMysteryTracker, type AccountMysteryState } from "./mysteryTracker.js";
import { buyFromStreetVendor } from "./vendors/streetVendors.js";

const NOTICE = "hubNotice" as const;
const BARKEEP_ID = "barkeep-barnaby" as const;

export interface PersistedCityProgress extends AccountMysteryState, AccountHousingState {
  readonly jobs?: PersistedTownJobRecord | undefined;
}

export class CityCoordinator {
  readonly npcs = new CityNpcSim();
  readonly mysteries = new CityMysteryTracker();
  readonly minigames: CityMinigameSim;
  readonly housing = new CityHousingManager();
  readonly jobs = new TownJobsTracker();
  readonly life = createTownLifeState();
  readonly unlockedDoors = new Set<string>();

  constructor(private readonly zones: ZoneManager, private readonly worldSeed: number, rng?: () => number) {
    this.minigames = new CityMinigameSim(rng);
    ensureCityInteriors(zones, worldSeed);
  }

  step(opts: { readonly dtSeconds: number; readonly dayPhase: number; readonly playerLookup: (accountId: string) => SimPlayer | undefined; readonly events: WorldEvent[] }): void {
    this.npcs.step(opts.dtSeconds, opts.dayPhase);
    this.minigames.step(opts.dtSeconds, opts.playerLookup, opts.events);
  }

  hydrateAccount(accountId: string, saved?: PersistedCityProgress | undefined): void {
    if (!saved) return;
    this.mysteries.hydrate(accountId, saved);
    this.housing.hydrate(accountId, saved);
    this.jobs.hydrate(accountId, saved.jobs);
  }

  exportAccount(accountId: string): PersistedCityProgress {
    return { ...this.mysteries.exportAccount(accountId), ...this.housing.exportAccount(accountId), jobs: this.jobs.exportAccount(accountId) };
  }

  queryTownServices(opts: { readonly buildingId: string; readonly dayPhase: number; readonly npcId: string }) {
    const npc = findReadableById(opts.npcId) ? undefined : listAllTownDoors();
    const door = resolveDoorInteraction({ buildingId: opts.buildingId, dayPhase: opts.dayPhase, unlockedIds: this.unlockedDoors });
    const notices = pickDailyNoticePosts(0);
    const first = CITY_NPC_ROSTER[0];
    return { doorCount: npc?.length ?? 0, door, notices, sleeping: first ? isNpcAsleepIndoors(first, opts.dayPhase) : false };
  }

  runTownActivity(opts: { readonly critterId: string; readonly vendorId: string; readonly buildingId: string; readonly dayPhase: number; readonly player: SimPlayer }): void {
    unlockTownDoor(this.unlockedDoors, opts.buildingId);
    stepTownCritters(this.life, opts.player);
    petCritter({ state: this.life, critterId: opts.critterId, playerId: opts.player.id, nowSec: 15, dayIndex: 1 });
    feedCritter({ state: this.life, critterId: opts.critterId, player: opts.player, foodItemId: "apple" });
    buyFromStreetVendor({ vendorId: opts.vendorId, dayPhase: opts.dayPhase, player: opts.player });
  }

  progressSnapshot(accountId: string): CityProgressSnapshot {
    const m = this.mysteries.exportAccount(accountId);
    const h = this.housing.exportAccount(accountId);
    const mg = this.minigames.snapshotFor(accountId);
    return {
      affinities: m.affinities,
      mysteries: m.mysteries,
      discoveredSecrets: m.discoveredSecrets,
      ownsCottage: h.ownsCottage,
      cottageFurniture: h.furniture,
      ...(mg ? { activeMinigame: mg } : {}),
    };
  }

  npcsForPlayer(playerId: string, accountId: string): CityNpcSnapshot[] {
    const zoneId = toPublicZoneId(this.zones.zoneIdForPlayer(playerId));
    return this.npcs.snapshotsForZone(zoneId, this.mysteries.exportAccount(accountId).affinities);
  }

  private handleDialogueAction(opts: {
    readonly npcId: string; readonly action: string; readonly payload?: string | undefined;
    readonly player: SimPlayer; readonly events: WorldEvent[];
  }): boolean {
    const { npcId, action, payload, player, events } = opts;
    this.npcs.turnNpcToward(npcId, player);
    if (action === "completeJob" && payload) {
      const res = this.jobs.completeJob({ jobId: payload as "delivery" | "sweep" | "water-flowers" | "fish-crate", dayIndex: 0, player });
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: res.message });
      return res.ok;
    }
    if (action === "townService" && payload) {
      if (!this.npcs.isNpcInOwnShop(npcId)) {
        events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Shop is closed away from their post" });
        return false;
      }
      return this.applyTownService({ serviceId: payload, player, events });
    }
    if (action === "buyVendor" && payload) {
      const res = buyFromStreetVendor({ vendorId: payload, dayPhase: 0.5, player });
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: res.message });
      return res.ok;
    }
    return this.mysteries.advanceMysteryAction({ accountId: player.accountId, npcId, player, events });
  }

  handleMessage(opts: {
    readonly msg: ClientMessage; readonly player: SimPlayer; readonly events: WorldEvent[]; readonly isAdmin?: boolean | undefined;
  }): boolean {
    const { msg, player, events } = opts;
    if (msg.t === "enterDoor") {
      const h = this.housing.exportAccount(player.accountId);
      const res = tryEnterInteriorDoor({ zones: this.zones, player, interiorId: msg.interiorId, ownsCottage: h.ownsCottage, furniture: h.furniture, worldSeed: this.worldSeed, isAdmin: opts.isAdmin });
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: res.message });
      return res.ok;
    }
    if (msg.t === "exitInterior") {
      const res = tryExitInteriorDoor({ zones: this.zones, player, isAdmin: opts.isAdmin });
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: res.message });
      return res.ok;
    }
    if (msg.t === "dialogueAction") {
      return this.handleDialogueAction({ npcId: msg.npcId, action: msg.action, payload: msg.payload, player, events });
    }
    if (msg.t === "npcFocus") {
      this.npcs.setPlayerFocus(player.id, msg.npcId, player);
      return false;
    }
    return this.handleActivityMessage(msg, player, events);
  }

  private handleActivityMessage(msg: ClientMessage, player: SimPlayer, events: WorldEvent[]): boolean {
    const handlers: Partial<Record<ClientMessage["t"], () => boolean>> = {
      tavernBuy: () => msg.t === "tavernBuy" && this.buyTavernItem({ player, offerId: msg.offerId, count: msg.count, events }),
      tavernRest: () => this.restAtTavern(player, events),
      giftNpc: () => msg.t === "giftNpc" && this.mysteries.giftNpc({ accountId: player.accountId, npcId: msg.npcId, slotIndex: msg.slotIndex, player, events }),
      claimSecret: () => msg.t === "claimSecret" && this.mysteries.claimSecret({ accountId: player.accountId, secretId: msg.secretId, player, events }),
      minigameAction: () => msg.t === "minigameAction" && this.minigames.handleAction({ accountId: player.accountId, game: msg.game, op: msg.op, wager: msg.wager, value: msg.value, player, events }),
      buyCottage: () => this.housing.buyCottage({ accountId: player.accountId, player, events }),
      placeCottageDecor: () => msg.t === "placeCottageDecor" && this.housing.placeDecor({ accountId: player.accountId, decorId: msg.decorId, x: msg.x, y: msg.y, player, zones: this.zones, events }),
      removeCottageDecor: () => msg.t === "removeCottageDecor" && this.housing.removeDecor({ accountId: player.accountId, instanceId: msg.instanceId, player, zones: this.zones, events }),
    };
    return handlers[msg.t]?.() ?? false;
  }

  private buyTavernItem(opts: { readonly player: SimPlayer; readonly offerId: string; readonly count: number; readonly events: WorldEvent[] }): boolean {
    const { player, offerId, count, events } = opts;
    if (!this.npcs.isNpcInOwnShop(BARKEEP_ID)) {
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Barnaby only serves inside The Rusty Flagon" });
      return false;
    }
    const offer = findTavernOffer(offerId);
    if (!offer) return false;
    const aff = this.mysteries.getAffinity(player.accountId, BARKEEP_ID);
    const cost = applyAffinityDiscount(offer.goldCost, aff) * Math.max(1, count);
    if (player.gold < cost) {
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Not enough Gold" });
      return false;
    }
    const slots = [...player.inventory.slots];
    const total = offer.quantity * Math.max(1, count);
    if (insertIntoSlots(slots, makeSlotItem(offer.itemId, total), maxStackForItem) < total) {
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Inventory full" });
      return false;
    }
    player.gold -= cost;
    player.inventory = { ...player.inventory, slots };
    player.hubRev += 1;
    events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: `Served ${offer.label}` });
    return true;
  }

  private applyTownService(opts: { readonly serviceId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const { serviceId, player, events } = opts;
    if (serviceId === "bathhouse") {
      if (player.gold < 8) { events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Need 8 Gold for Cedar Bath" }); return false; }
      player.gold -= 8; player.combat.hp = player.combat.maxHp; player.combat.stamina = player.combat.maxStamina;
      player.combat.restedTimer = SURVIVAL_BUFF_TUNING.restedDurationSec; player.hubRev += 1;
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Cedar Steam Soak: Full HP, Stamina & Rested!" });
      return true;
    }
    const items: Readonly<Record<string, { readonly itemId: string; readonly cost: number; readonly label: string }>> = {
      tea: { itemId: "herb-tea", cost: 4, label: "Bought Hot Oolong Tea" },
      bakery: { itemId: "cooked-meat", cost: 5, label: "Bought Warm Honey Loaf" },
      florist: { itemId: "herb", cost: 3, label: "Bought Fresh Blossom Bundle" },
      fishmonger: { itemId: "cooked-meat", cost: 5, label: "Bought Smoked Canal Perch" },
    };
    const spec = items[serviceId];
    if (!spec) return false;
    if (player.gold < spec.cost) { events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: `Need ${spec.cost} Gold` }); return false; }
    const slots = [...player.inventory.slots];
    if (insertIntoSlots(slots, makeSlotItem(spec.itemId, 1), maxStackForItem) < 1) {
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Inventory full" }); return false;
    }
    player.gold -= spec.cost; player.inventory = { ...player.inventory, slots }; player.hubRev += 1;
    events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: spec.label });
    return true;
  }

  private restAtTavern(player: SimPlayer, events: WorldEvent[]): boolean {
    if (!this.npcs.isNpcInOwnShop(BARKEEP_ID)) {
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Barnaby only serves inside The Rusty Flagon" });
      return false;
    }
    if (player.gold < TAVERN_REST_COST) {
      events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Need 5 Gold for Hearth Rest" });
      return false;
    }
    player.gold -= TAVERN_REST_COST;
    player.combat.hp = player.combat.maxHp;
    player.combat.stamina = player.combat.maxStamina;
    player.combat.restedTimer = SURVIVAL_BUFF_TUNING.restedDurationSec;
    player.hubRev += 1;
    events.push({ kind: NOTICE, x: player.x, y: player.y, actorId: player.id, label: "Hearth Rested (Full HP & Stamina)" });
    return true;
  }

  attachCombatHooks(opts: {
    readonly combat: CombatWorld;
    readonly lookupPlayer: (id: string) => SimPlayer | undefined;
    readonly pushZoneEvent: (playerId: string, ev: WorldEvent) => void;
  }): void {
    opts.combat.onArrowHitProp = (ownerId, prop) => {
      const p = opts.lookupPlayer(ownerId);
      if (!p || prop.kind !== PropKind.ArcheryTarget) return;
      const ev: WorldEvent[] = [];
      this.minigames.recordArcheryTargetHit(p, ev);
      for (const e of ev) opts.pushZoneEvent(p.id, e);
    };
    opts.combat.onSparDummyDefeated = (actorId) => {
      const p = opts.lookupPlayer(actorId);
      if (!p) return;
      const ev: WorldEvent[] = [];
      this.minigames.recordSparringWin(p, ev);
      for (const e of ev) opts.pushZoneEvent(p.id, e);
    };
  }
}
