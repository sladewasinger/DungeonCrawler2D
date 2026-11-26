/** Authoritative Havenhold City coordinator uniting NPCs, Interiors, Mysteries, Saloon, Minigames, and Housing. */
import {
  TAVERN_REST_COST, applyAffinityDiscount, findTavernOffer, maxStackForItem,
} from "@dc2d/content";
import { PropKind, SURVIVAL_BUFF_TUNING, insertIntoSlots, makeSlotItem, type CityNpcSnapshot, type CityProgressSnapshot, type ClientMessage, type WorldEvent } from "@dc2d/engine";
import type { CombatWorld } from "../combatSim.js";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";
import type { ZoneManager } from "../zones/zoneManager.js";
import { CityNpcSim } from "./cityNpcSim.js";
import { CityHousingManager, type AccountHousingState } from "./housingManager.js";
import { ensureCityInteriors, toPublicZoneId, tryEnterInteriorDoor, tryExitInteriorDoor } from "./interiorZoneBridge.js";
import { CityMinigameSim } from "./minigameSim.js";
import { CityMysteryTracker, type AccountMysteryState } from "./mysteryTracker.js";

const NOTICE = "hubNotice" as const;

export interface PersistedCityProgress extends AccountMysteryState, AccountHousingState {}

export class CityCoordinator {
  readonly npcs = new CityNpcSim();
  readonly mysteries = new CityMysteryTracker();
  readonly minigames: CityMinigameSim;
  readonly housing = new CityHousingManager();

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
  }

  exportAccount(accountId: string): PersistedCityProgress {
    return { ...this.mysteries.exportAccount(accountId), ...this.housing.exportAccount(accountId) };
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
      this.npcs.turnNpcToward(msg.npcId, player);
      return this.mysteries.advanceMysteryAction({ accountId: player.accountId, npcId: msg.npcId, player, events });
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
    const offer = findTavernOffer(offerId);
    if (!offer) return false;
    const aff = this.mysteries.getAffinity(player.accountId, "barkeep-barnaby");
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

  private restAtTavern(player: SimPlayer, events: WorldEvent[]): boolean {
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
