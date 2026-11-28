/** Client-side Progression, DCC Floor Clock & Stairwell mirror supporting both WS server sync and offline fallback [REQ-P10-16]. */
import {
  DEFAULT_FLOOR_DURATION_SEC, STORM_DPS, STORM_DURATION_SEC, WorldChunkCache,
  applyPerkChoice, computeFloorStairwellPos, computeStormSafeRadius, consumeItemFromSlots,
  createDefaultProgression, createFloorClockState, grantCrawlerXp, isFloorCollapseDisabled,
  resolveCollapsePhase, stepFloorClock,
  type BossHudSnapshot, type ClientMessage, type FloorClockSnapshot, type InventorySnapshot,
  type PlayerProgressionSnapshot, type PlayerSnapshot, type ServerMessage, type WorldEntitySnapshot, type WorldEvent,
} from "@dc2d/engine";

export interface ClientFloorProgressState {
  floorState: FloorClockSnapshot;
  progression: PlayerProgressionSnapshot;
  bossHud?: BossHudSnapshot | undefined;
  readonly litPedestals: Set<string>;
}

export function createInitialClientFloorState(worldSeed: number): ClientFloorProgressState {
  const sw = computeFloorStairwellPos(worldSeed, 1);
  return {
    floorState: createFloorClockState({ floorNumber: 1, durationSec: DEFAULT_FLOOR_DURATION_SEC, hardcore: false, stairwellX: sw.x, stairwellY: sw.y }),
    progression: createDefaultProgression(),
    bossHud: undefined,
    litPedestals: new Set(),
  };
}

export function syncServerFloorSnapshot(state: ClientFloorProgressState, msg: Extract<ServerMessage, { t: "snapshot" }>): void {
  if (msg.floorState) state.floorState = msg.floorState;
  if (msg.selfProgression) state.progression = msg.selfProgression;
  state.bossHud = msg.bossHud;
}

function resolveOfflineBossHud(entities: readonly WorldEntitySnapshot[], player: PlayerSnapshot): BossHudSnapshot | undefined {
  const warden = entities.find((e) => e.kind === "warden-boss" && !e.corpse && e.hp > 0);
  if (!warden || Math.hypot(warden.x - player.x, warden.y - player.y) > 28) return undefined;
  return {
    id: warden.id, name: warden.title ?? "The Ironbound Warden", hp: warden.hp, maxHp: warden.maxHp,
    phase: warden.hp <= warden.maxHp * 0.5 ? 2 : 1,
  };
}

export function stepOfflineFloorState(opts: {
  readonly state: ClientFloorProgressState;
  readonly player: PlayerSnapshot;
  readonly entities: readonly WorldEntitySnapshot[];
  readonly cache: WorldChunkCache;
  readonly dt: number;
  readonly events: WorldEvent[];
}): PlayerSnapshot {
  const { state, entities, cache, dt, events } = opts;
  state.floorState = stepFloorClock(state.floorState, dt).next;
  state.bossHud = resolveOfflineBossHud(entities, opts.player);
  if (isFloorCollapseDisabled(state.floorState.floorNumber)) return opts.player;
  if (state.floorState.phase !== "storm" || opts.player.godMode) return opts.player;
  const dist = Math.hypot(opts.player.x - state.floorState.stairwellX, opts.player.y - state.floorState.stairwellY);
  if (dist <= computeStormSafeRadius(state.floorState.stormRemainingSec)) return opts.player;
  const nextHp = Math.max(0, (opts.player.hp ?? 100) - STORM_DPS * dt);
  if (nextHp <= 0 && cache.zoneId === "overworld") {
    events.push({ kind: "hubNotice", x: opts.player.x, y: opts.player.y, label: "Collapse Storm!", subtitle: "Return inside Stairwell safe ring" });
  }
  return { ...opts.player, hp: nextHp };
}

function advanceOfflineFloor(opts: {
  readonly state: ClientFloorProgressState; readonly player: PlayerSnapshot;
  readonly cache: WorldChunkCache; readonly worldSeed: number; readonly events: WorldEvent[];
}): PlayerSnapshot {
  const nextFloor = opts.state.floorState.floorNumber + 1;
  const sw = computeFloorStairwellPos(opts.worldSeed, nextFloor);
  opts.state.litPedestals.clear();
  opts.cache.setFloorNumber(nextFloor);
  opts.cache.setPedestalsLit(0);
  opts.cache.setStairwellUnlocked(false, sw);
  opts.state.floorState = createFloorClockState({
    floorNumber: nextFloor, durationSec: DEFAULT_FLOOR_DURATION_SEC, hardcore: opts.state.floorState.hardcore, stairwellX: sw.x, stairwellY: sw.y,
  });
  opts.state.progression = grantCrawlerXp({ state: opts.state.progression, amount: 150, worldSeed: opts.worldSeed }).next;
  opts.events.push({ kind: "hubNotice", x: 0.5, y: 0.5, label: `Floor ${nextFloor} Reached!`, subtitle: "Descent countdown reset" });
  const spawnElev = opts.cache.tileAt(0, 0).elevation;
  return { ...opts.player, x: 0.5, y: 0.5, elevation: spawnElev };
}

function handleOfflineKeystone(opts: {
  readonly state: ClientFloorProgressState; readonly pedestalId: string;
  readonly inventory: InventorySnapshot; readonly cache: WorldChunkCache; readonly events: WorldEvent[];
}): InventorySnapshot | null {
  if (opts.state.litPedestals.has(opts.pedestalId)) return null;
  const slots = opts.inventory.slots.map((s) => (s ? { ...s } : null));
  if (!consumeItemFromSlots(slots, "floor-seal-keystone", 1)) return null;
  opts.state.litPedestals.add(opts.pedestalId);
  opts.cache.setPedestalsLit(opts.state.litPedestals.size);
  if (opts.state.litPedestals.size >= 3) {
    opts.state.floorState = { ...opts.state.floorState, stairwellUnlocked: true };
    opts.cache.setStairwellUnlocked(true, { x: opts.state.floorState.stairwellX, y: opts.state.floorState.stairwellY });
    opts.events.push({ kind: "vaultUnlock", x: opts.state.floorState.stairwellX, y: opts.state.floorState.stairwellY, label: "Stairwell Unsealed!" });
  }
  return { ...opts.inventory, slots };
}

export function applyOfflineFloorMessage(opts: {
  readonly state: ClientFloorProgressState; readonly msg: ClientMessage; readonly player: PlayerSnapshot;
  readonly inventory: InventorySnapshot; readonly cache: WorldChunkCache; readonly worldSeed: number; readonly events: WorldEvent[];
}): { readonly ok: boolean; readonly player?: PlayerSnapshot | undefined; readonly inventory?: InventorySnapshot | undefined } {
  const { state, msg, player, inventory, cache, worldSeed, events } = opts;
  if (msg.t === "pickPerk") {
    const res = applyPerkChoice({ state: state.progression, perkId: msg.perkId, worldSeed });
    if (!res.ok) return { ok: false };
    state.progression = res.next;
    return { ok: true };
  }
  if (msg.t === "insertKeystone") {
    const inv = handleOfflineKeystone({ state, pedestalId: msg.pedestalId, inventory, cache, events });
    return inv ? { ok: true, inventory: inv } : { ok: false };
  }
  if (msg.t === "descendStairwell" && state.floorState.stairwellUnlocked) {
    return { ok: true, player: advanceOfflineFloor({ state, player, cache, worldSeed, events }) };
  }
  return { ok: false };
}

function applyOfflineTimeAndXp(opts: {
  readonly state: ClientFloorProgressState; readonly sub: string; readonly value?: number | undefined; readonly worldSeed: number;
}): void {
  if (opts.sub === "time" && opts.value !== undefined && Number.isFinite(opts.value)) {
    if (isFloorCollapseDisabled(opts.state.floorState.floorNumber)) return;
    const rem = Math.max(0, opts.value);
    opts.state.floorState = { ...opts.state.floorState, remainingSec: rem, stormRemainingSec: STORM_DURATION_SEC, phase: resolveCollapsePhase(rem, STORM_DURATION_SEC) };
  } else if (opts.sub === "xp" && opts.value && opts.value > 0) {
    opts.state.progression = grantCrawlerXp({ state: opts.state.progression, amount: opts.value, worldSeed: opts.worldSeed }).next;
  }
}

function resetOfflineFloor(opts: {
  readonly state: ClientFloorProgressState; readonly player: PlayerSnapshot;
  readonly cache: WorldChunkCache; readonly worldSeed: number;
}): PlayerSnapshot {
  const fresh = createInitialClientFloorState(opts.worldSeed);
  opts.state.floorState = fresh.floorState;
  opts.state.progression = fresh.progression;
  opts.state.bossHud = undefined;
  opts.state.litPedestals.clear();
  opts.cache.setFloorNumber(1);
  opts.cache.setStairwellUnlocked(false);
  const spawnElev = opts.cache.tileAt(0, 0).elevation;
  return { ...opts.player, x: 0.5, y: 0.5, elevation: spawnElev };
}

export function applyOfflineFloorAdmin(opts: {
  readonly state: ClientFloorProgressState; readonly sub: string; readonly arg?: string | undefined; readonly value?: number | undefined;
  readonly player: PlayerSnapshot; readonly cache: WorldChunkCache; readonly worldSeed: number; readonly events: WorldEvent[];
}): PlayerSnapshot {
  const { state, sub, value, player, cache, worldSeed, events } = opts;
  if (sub === "next") return advanceOfflineFloor({ state, player, cache, worldSeed, events });
  if (sub === "reset") return resetOfflineFloor({ state, player, cache, worldSeed });
  if (sub === "boss") return { ...player, x: state.floorState.stairwellX, y: state.floorState.stairwellY + 4, elevation: 0 };
  if (sub === "storm") {
    if (!isFloorCollapseDisabled(state.floorState.floorNumber)) {
      state.floorState = { ...state.floorState, remainingSec: 0, stormRemainingSec: STORM_DURATION_SEC, phase: "storm" };
    }
  } else if (sub === "unlock") {
    state.floorState = { ...state.floorState, stairwellUnlocked: true };
    cache.setStairwellUnlocked(true, { x: state.floorState.stairwellX, y: state.floorState.stairwellY });
  } else {
    applyOfflineTimeAndXp({ state, sub, value, worldSeed });
  }
  return player;
}
