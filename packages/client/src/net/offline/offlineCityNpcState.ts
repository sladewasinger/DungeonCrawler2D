/** Offline simulated NPC roster focus lock, facing turns, and per-tick stepping helpers. */
import {
  createSimulatedCityNpcMap, stepSimulatedCityNpcs, toCityNpcSnapshot,
  type CityNpcSnapshot, type SimulatedCityNpc,
} from "@dc2d/engine";
import type { ClientHubState } from "../hubClientBridge.js";

const offlineNpcMaps = new WeakMap<ClientHubState, Map<string, SimulatedCityNpc>>();
const offlineFocusedNpc = new WeakMap<ClientHubState, string | null>();

function getOfflineNpcMap(hub: ClientHubState): Map<string, SimulatedCityNpc> {
  let map = offlineNpcMaps.get(hub);
  if (!map) {
    map = createSimulatedCityNpcMap();
    offlineNpcMaps.set(hub, map);
  }
  return map;
}

export function turnOfflineNpcToward(hub: ClientHubState, npcId: string, speaker: { readonly x: number; readonly y: number }): void {
  const npc = getOfflineNpcMap(hub).get(npcId);
  if (!npc) return;
  const dx = speaker.x - npc.x;
  const dy = speaker.y - npc.y;
  const mag = Math.hypot(dx, dy);
  if (mag > 0.05) {
    npc.facingX = dx / mag;
    npc.facingY = dy / mag;
  }
  npc.pauseFacingTimer = 8.0;
  npc.moving = false;
}

function releaseOfflineFocus(npcs: Map<string, SimulatedCityNpc>, prevId: string | null | undefined, nextId: string | null): boolean {
  if (!prevId || prevId === nextId) return prevId === nextId && nextId !== null;
  const prev = npcs.get(prevId);
  if (prev && prev.focusLockCount > 0) prev.focusLockCount -= 1;
  return false;
}

export function setOfflineNpcFocus(hub: ClientHubState, npcId: string | null, speaker?: { readonly x: number; readonly y: number }): void {
  const npcs = getOfflineNpcMap(hub);
  const kept = releaseOfflineFocus(npcs, offlineFocusedNpc.get(hub), npcId);
  offlineFocusedNpc.set(hub, npcId);
  if (!npcId) return;
  const target = npcs.get(npcId);
  if (target && !kept) target.focusLockCount += 1;
  if (speaker) turnOfflineNpcToward(hub, npcId, speaker);
}

export function stepOfflineNpcRoster(hub: ClientHubState, dtSeconds: number, dayPhase: number): void {
  const npcs = getOfflineNpcMap(hub);
  stepSimulatedCityNpcs(npcs, dtSeconds, dayPhase);
  const out: CityNpcSnapshot[] = [];
  for (const npc of npcs.values()) {
    if (npc.zoneId !== hub.zoneId) continue;
    out.push(toCityNpcSnapshot(npc, hub.cityProgress.affinities[npc.def.id] ?? 0));
  }
  hub.cityNpcs = out;
}
