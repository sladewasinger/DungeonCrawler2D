/** Server-authoritative 5 City Mysteries, 12 Hidden Lore Secrets, and NPC Affinity/Gifting. */
import { CITY_MYSTERIES, getCityNpcDef, getCitySecretDef, maxStackForItem } from "@dc2d/content";
import { insertIntoSlots, makeSlotItem, removeFromSlot, type WorldEvent } from "@dc2d/engine";
import type { SimPlayer } from "../survival/worldPersistenceSync.js";

const NOTICE = "hubNotice" as const;

export interface MysteryProgressRecord {
  stage: number;
  completed: boolean;
}

export interface AccountMysteryState {
  readonly affinities: Record<string, number>;
  readonly mysteries: Record<string, MysteryProgressRecord>;
  readonly discoveredSecrets: string[];
}

export class CityMysteryTracker {
  private readonly accounts = new Map<string, AccountMysteryState>();

  private ensureAccount(accountId: string): AccountMysteryState {
    let state = this.accounts.get(accountId);
    if (!state) {
      state = { affinities: {}, mysteries: {}, discoveredSecrets: [] };
      this.accounts.set(accountId, state);
    }
    return state;
  }

  hydrate(accountId: string, saved?: Partial<AccountMysteryState> | undefined): void {
    const state = this.ensureAccount(accountId);
    if (!saved) return;
    Object.assign(state.affinities, saved.affinities ?? {});
    for (const [k, v] of Object.entries(saved.mysteries ?? {})) {
      state.mysteries[k] = { stage: v.stage, completed: v.completed };
    }
    state.discoveredSecrets.splice(0, state.discoveredSecrets.length, ...(saved.discoveredSecrets ?? []));
  }

  exportAccount(accountId: string): AccountMysteryState {
    const s = this.ensureAccount(accountId);
    return {
      affinities: { ...s.affinities },
      mysteries: Object.fromEntries(Object.entries(s.mysteries).map(([k, v]) => [k, { ...v }])),
      discoveredSecrets: [...s.discoveredSecrets],
    };
  }

  getAffinity(accountId: string, npcId: string): number {
    return this.ensureAccount(accountId).affinities[npcId] ?? 0;
  }

  addAffinity(accountId: string, npcId: string, delta: number): number {
    const s = this.ensureAccount(accountId);
    const next = Math.max(0, Math.min(100, (s.affinities[npcId] ?? 0) + delta));
    s.affinities[npcId] = next;
    return next;
  }

  giftNpc(opts: { readonly accountId: string; readonly npcId: string; readonly slotIndex: number; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const npc = getCityNpcDef(opts.npcId);
    if (!npc) return false;
    const item = opts.player.inventory.slots[opts.slotIndex];
    if (!item) return false;
    const nextSlots = [...opts.player.inventory.slots];
    const removed = removeFromSlot(nextSlots, opts.slotIndex, 1);
    if (!removed) return false;
    opts.player.inventory = { ...opts.player.inventory, slots: nextSlots };
    const fav = npc.favoriteGifts.includes(removed.itemId);
    const gain = fav ? 16 : 6;
    const total = this.addAffinity(opts.accountId, opts.npcId, gain);
    opts.player.hubRev += 1;
    opts.events.push({
      kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id,
      label: `${npc.name} +${gain} Affinity (${total}/100)`,
      subtitle: fav ? "Favorite gift!" : "Appreciated",
    });
    return true;
  }

  claimSecret(opts: { readonly accountId: string; readonly secretId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const def = getCitySecretDef(opts.secretId);
    const s = this.ensureAccount(opts.accountId);
    if (!def || s.discoveredSecrets.includes(opts.secretId)) return false;
    s.discoveredSecrets.push(opts.secretId);
    opts.player.gold += def.rewardGold;
    this.advanceMatchingMysteries({ accountId: opts.accountId, secretId: opts.secretId, player: opts.player, events: opts.events });
    opts.player.hubRev += 1;
    opts.events.push({
      kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id,
      label: `Codex Secret: ${def.title}`, subtitle: `+${def.rewardGold} Gold`,
    });
    return true;
  }

  advanceMysteryAction(opts: { readonly accountId: string; readonly npcId: string; readonly player: SimPlayer; readonly events: WorldEvent[] }): boolean {
    const changed = this.advanceMatchingMysteries({ accountId: opts.accountId, npcId: opts.npcId, player: opts.player, events: opts.events });
    if (changed) opts.player.hubRev += 1;
    return changed;
  }

  private advanceMatchingMysteries(opts: {
    readonly accountId: string; readonly npcId?: string; readonly secretId?: string; readonly player: SimPlayer; readonly events: WorldEvent[];
  }): boolean {
    const s = this.ensureAccount(opts.accountId);
    let any = false;
    for (const def of CITY_MYSTERIES) {
      const cur = s.mysteries[def.id] ?? { stage: 0, completed: false };
      if (!doesMysteryStageMatch({ cur, def, npcId: opts.npcId, secretId: opts.secretId })) continue;
      any = true;
      this.applyMysteryStep({ state: s, def, cur, accountId: opts.accountId, player: opts.player, events: opts.events });
    }
    return any;
  }

  private applyMysteryStep(opts: {
    readonly state: AccountMysteryState; readonly def: (typeof CITY_MYSTERIES)[number]; readonly cur: MysteryProgressRecord;
    readonly accountId: string; readonly player: SimPlayer; readonly events: WorldEvent[];
  }): void {
    const nextStage = opts.cur.stage + 1;
    if (nextStage <= opts.def.stages.length) {
      opts.state.mysteries[opts.def.id] = { stage: nextStage, completed: false };
      opts.events.push({ kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id, label: `Mystery Updated: ${opts.def.title}` });
      return;
    }
    opts.state.mysteries[opts.def.id] = { stage: opts.def.stages.length, completed: true };
    opts.player.gold += opts.def.rewardGold;
    if (opts.def.rewardItem) {
      const slots = [...opts.player.inventory.slots];
      insertIntoSlots(slots, makeSlotItem(opts.def.rewardItem.itemId, opts.def.rewardItem.count), maxStackForItem);
      opts.player.inventory = { ...opts.player.inventory, slots };
    }
    for (const aff of opts.def.rewardAffinity) this.addAffinity(opts.accountId, aff.npcId, aff.amount);
    opts.events.push({
      kind: NOTICE, x: opts.player.x, y: opts.player.y, actorId: opts.player.id,
      label: `Mystery Solved: ${opts.def.title}`, subtitle: `+${opts.def.rewardGold} Gold`,
    });
  }
}

function doesMysteryStageMatch(opts: {
  readonly cur: MysteryProgressRecord; readonly def: (typeof CITY_MYSTERIES)[number];
  readonly npcId?: string | undefined; readonly secretId?: string | undefined;
}): boolean {
  if (opts.cur.completed) return false;
  if (opts.cur.stage === 0) return opts.npcId === opts.def.startNpcId;
  const stageDef = opts.def.stages[opts.cur.stage - 1];
  if (!stageDef) return false;
  return Boolean((opts.npcId && stageDef.targetNpcId === opts.npcId) || (opts.secretId && stageDef.targetSecretId === opts.secretId));
}
