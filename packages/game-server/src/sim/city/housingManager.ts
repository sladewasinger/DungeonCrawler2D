/** Buyable & furnishable per-account Player City Cottage manager. */
import { COTTAGE_DEED_COST, getCottageFurnitureDef } from "@dc2d/content";
import type { PlacedFurnitureRecord, WorldEvent } from "@dc2d/engine";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";
import type { ZoneManager } from "../zones/zoneManager.js";
import { resolveTargetZoneKey } from "./interiorZoneBridge.js";

const NOTICE = "hubNotice" as const;

export interface AccountHousingState {
  ownsCottage: boolean;
  furniture: PlacedFurnitureRecord[];
}

export class CityHousingManager {
  private readonly accounts = new Map<string, AccountHousingState>();
  private nextInst = 1;

  private ensure(accountId: string): AccountHousingState {
    let s = this.accounts.get(accountId);
    if (!s) {
      s = { ownsCottage: false, furniture: [] };
      this.accounts.set(accountId, s);
    }
    return s;
  }

  hydrate(accountId: string, saved?: Partial<AccountHousingState> | undefined): void {
    const s = this.ensure(accountId);
    if (!saved) return;
    s.ownsCottage = Boolean(saved.ownsCottage);
    s.furniture = [...(saved.furniture ?? [])];
  }

  exportAccount(accountId: string): AccountHousingState {
    const s = this.ensure(accountId);
    return { ownsCottage: s.ownsCottage, furniture: [...s.furniture] };
  }

  ownsCottage(accountId: string): boolean {
    return this.ensure(accountId).ownsCottage;
  }

  furnitureFor(accountId: string): readonly PlacedFurnitureRecord[] {
    return this.ensure(accountId).furniture;
  }

  buyCottage(opts: { readonly accountId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const s = this.ensure(opts.accountId);
    if (s.ownsCottage) {
      opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "You already own a Cottage" });
      return false;
    }
    if (opts.player.gold < COTTAGE_DEED_COST) {
      opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Need 150 Gold for Cottage Deed" });
      return false;
    }
    opts.player.gold -= COTTAGE_DEED_COST;
    s.ownsCottage = true;
    opts.player.hubRev += 1;
    opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Bought Havenhold Cottage Deed!" });
    return true;
  }

  placeDecor(opts: {
    readonly accountId: string; readonly decorId: string; readonly x: number; readonly y: number;
    readonly player: SimPlayer; readonly zones: ZoneManager; readonly events: WorldEvent[];
  }): boolean {
    const s = this.ensure(opts.accountId);
    const def = getCottageFurnitureDef(opts.decorId);
    if (!s.ownsCottage || !def || !inCottageBounds(opts.x, opts.y)) return false;
    if (opts.player.gold < def.goldCost) {
      opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: "Not enough Gold" });
      return false;
    }
    opts.player.gold -= def.goldCost;
    s.furniture.push({ instanceId: `cottage-${this.nextInst++}`, decorId: def.id, propKind: def.propKind, x: opts.x, y: opts.y });
    opts.zones.getZone(resolveTargetZoneKey("interior:player-cottage", opts.accountId))?.cache.setInteriorFurniture(s.furniture);
    opts.player.hubRev += 1;
    opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: `Placed ${def.name}` });
    return true;
  }

  removeDecor(opts: {
    readonly accountId: string; readonly instanceId: string;
    readonly player: SimPlayer; readonly zones: ZoneManager; readonly events: WorldEvent[];
  }): boolean {
    const s = this.ensure(opts.accountId);
    const idx = s.furniture.findIndex((f) => f.instanceId === opts.instanceId);
    if (idx < 0) return false;
    const removed = s.furniture.splice(idx, 1)[0]!;
    const def = getCottageFurnitureDef(removed.decorId);
    if (def) opts.player.gold += def.goldCost;
    opts.zones.getZone(resolveTargetZoneKey("interior:player-cottage", opts.accountId))?.cache.setInteriorFurniture(s.furniture);
    opts.player.hubRev += 1;
    opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: `Refunded ${def?.name ?? "Decor"}` });
    return true;
  }
}

function inCottageBounds(x: number, y: number): boolean {
  return x >= 2 && x <= 15 && y >= 2 && y <= 10;
}
