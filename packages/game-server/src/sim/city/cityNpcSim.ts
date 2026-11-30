/** Living animated 3D City NPC simulation with A* street pathing, job dwell schedules & avoidance [REQ-P14-24][REQ-P14-27]. */
import { isNpcInOwnShop } from "@dc2d/content";
import {
  createSimulatedCityNpcMap, faceNpcToward, stepSimulatedCityNpcs, toCityNpcSnapshot,
  type CityNpcSnapshot, type SimulatedCityNpc,
} from "@dc2d/engine";

interface NearbyNpcQuery {
  readonly zoneId: string;
  readonly x: number;
  readonly y: number;
  readonly role?: string | undefined;
  readonly maxDist?: number | undefined;
  readonly requireInShop?: boolean | undefined;
}

function matchesNearbyNpc(npc: SimulatedCityNpc, opts: NearbyNpcQuery): boolean {
  if (npc.zoneId !== opts.zoneId) return false;
  if (opts.role && npc.def.role !== opts.role) return false;
  if (opts.requireInShop && !isNpcInOwnShop(npc.def, npc.zoneId)) return false;
  return Math.hypot(npc.x - opts.x, npc.y - opts.y) <= (opts.maxDist ?? 4.0);
}

export class CityNpcSim {
  private readonly npcs: Map<string, SimulatedCityNpc>;
  private readonly playerFocus = new Map<string, string>();

  constructor() {
    this.npcs = createSimulatedCityNpcMap();
  }

  step(dtSeconds: number, dayPhase: number): void {
    stepSimulatedCityNpcs(this.npcs, dtSeconds, dayPhase);
  }

  private releaseFocusId(playerId: string, nextId: string | null): string | undefined {
    const prevId = this.playerFocus.get(playerId);
    if (!prevId || prevId === nextId) return prevId;
    const prevNpc = this.npcs.get(prevId);
    if (prevNpc && prevNpc.focusLockCount > 0) prevNpc.focusLockCount -= 1;
    this.playerFocus.delete(playerId);
    return undefined;
  }

  setPlayerFocus(playerId: string, npcId: string | null, speaker?: { readonly x: number; readonly y: number }): void {
    const keptId = this.releaseFocusId(playerId, npcId);
    if (!npcId) return;
    if (keptId !== npcId) {
      const target = this.npcs.get(npcId);
      if (target) { target.focusLockCount += 1; this.playerFocus.set(playerId, npcId); }
    }
    if (speaker) this.turnNpcToward(npcId, speaker);
  }

  releasePlayerFocus(playerId: string): void {
    this.setPlayerFocus(playerId, null);
  }

  turnNpcToward(npcId: string, speaker: { readonly x: number; readonly y: number }): void {
    const npc = this.npcs.get(npcId);
    if (npc) faceNpcToward(npc, speaker);
  }

  snapshotsForZone(zoneId: string, affinities: Readonly<Record<string, number>>): CityNpcSnapshot[] {
    const out: CityNpcSnapshot[] = [];
    for (const npc of this.npcs.values()) {
      if (npc.zoneId !== zoneId) continue;
      out.push(toCityNpcSnapshot(npc, affinities[npc.def.id] ?? 0));
    }
    return out;
  }

  isNpcInOwnShop(npcId: string): boolean {
    const npc = this.npcs.get(npcId);
    return npc ? isNpcInOwnShop(npc.def, npc.zoneId) : false;
  }

  findNearbyNpc(opts: NearbyNpcQuery): CityNpcSnapshot | null {
    for (const npc of this.npcs.values()) {
      if (matchesNearbyNpc(npc, opts)) return toCityNpcSnapshot(npc, 0);
    }
    return null;
  }
}
