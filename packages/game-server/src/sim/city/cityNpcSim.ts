/** Living animated 3D City NPC simulation with day/dusk/night schedules and ambient speech. */
import { CITY_NPC_ROSTER, type CityNpcDef } from "@dc2d/content";
import type { CityNpcSnapshot } from "@dc2d/engine";

interface LiveCityNpc {
  readonly def: CityNpcDef;
  zoneId: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  moving: boolean;
  wpIdx: number;
  ambientTimer: number;
  ambientLine: string;
  lineIdx: number;
  pauseFacingTimer: number;
}

const NPC_WALK_SPEED = 1.65;
const RUNNER_WALK_SPEED = 2.65;

const isNightPhase = (dayPhase: number): boolean => dayPhase < 0.22 || dayPhase >= 0.78;

function moveTowardWaypoint(npc: LiveCityNpc, target: { readonly x: number; readonly y: number }, dt: number): void {
  const dx = target.x - npc.x;
  const dy = target.y - npc.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.18) {
    npc.moving = false;
    npc.wpIdx += 1;
    return;
  }
  const speed = npc.def.id === "npc-pip" ? RUNNER_WALK_SPEED : NPC_WALK_SPEED;
  const step = Math.min(dist, speed * dt);
  npc.facingX = dx / dist;
  npc.facingY = dy / dist;
  npc.x += npc.facingX * step;
  npc.y += npc.facingY * step;
  npc.moving = true;
}

export class CityNpcSim {
  private readonly npcs = new Map<string, LiveCityNpc>();

  constructor() {
    for (const def of CITY_NPC_ROSTER) {
      const first = def.dayRoute[0]!;
      this.npcs.set(def.id, {
        def,
        zoneId: first.zoneId,
        x: first.x,
        y: first.y,
        facingX: 0,
        facingY: 1,
        moving: false,
        wpIdx: 0,
        ambientTimer: 4 + (this.npcs.size % 5) * 1.4,
        ambientLine: def.ambientLines[0] ?? "",
        lineIdx: 0,
        pauseFacingTimer: 0,
      });
    }
  }

  step(dtSeconds: number, dayPhase: number): void {
    const night = isNightPhase(dayPhase);
    for (const npc of this.npcs.values()) {
      this.stepSingleNpc(npc, dtSeconds, night);
    }
  }

  private stepSingleNpc(npc: LiveCityNpc, dt: number, night: boolean): void {
    npc.ambientTimer -= dt;
    if (npc.ambientTimer <= 0) {
      npc.ambientTimer = 7.5;
      const lines = npc.def.ambientLines;
      npc.lineIdx = (npc.lineIdx + 1) % Math.max(1, lines.length);
      npc.ambientLine = lines[npc.lineIdx] ?? "";
    }
    if (npc.pauseFacingTimer > 0) {
      npc.pauseFacingTimer = Math.max(0, npc.pauseFacingTimer - dt);
      npc.moving = false;
      return;
    }
    const route = night ? npc.def.nightRoute : npc.def.dayRoute;
    const target = route[npc.wpIdx % route.length] ?? route[0]!;
    if (target.zoneId !== npc.zoneId) {
      npc.zoneId = target.zoneId;
      npc.x = target.x;
      npc.y = target.y;
      npc.moving = false;
      return;
    }
    if (route.length <= 1) {
      npc.moving = false;
      return;
    }
    moveTowardWaypoint(npc, target, dt);
  }

  turnNpcToward(npcId: string, speaker: { readonly x: number; readonly y: number }): void {
    const npc = this.npcs.get(npcId);
    if (!npc) return;
    const dx = speaker.x - npc.x;
    const dy = speaker.y - npc.y;
    const mag = Math.hypot(dx, dy);
    if (mag > 0.05) {
      npc.facingX = dx / mag;
      npc.facingY = dy / mag;
    }
    npc.pauseFacingTimer = 6.0;
    npc.moving = false;
  }

  snapshotsForZone(zoneId: string, affinities: Readonly<Record<string, number>>): CityNpcSnapshot[] {
    const out: CityNpcSnapshot[] = [];
    for (const npc of this.npcs.values()) {
      if (npc.zoneId !== zoneId) continue;
      out.push({
        id: npc.def.id,
        name: npc.def.name,
        title: npc.def.title,
        role: npc.def.role,
        x: Math.round(npc.x * 100) / 100,
        y: Math.round(npc.y * 100) / 100,
        facingX: Math.round(npc.facingX * 100) / 100,
        facingY: Math.round(npc.facingY * 100) / 100,
        moving: npc.moving,
        zoneId: npc.zoneId,
        appearance: npc.def.appearance,
        ambientLine: npc.ambientLine,
        voiceId: npc.def.id,
        affinity: affinities[npc.def.id] ?? 0,
      });
    }
    return out;
  }

  findNearbyNpc(opts: {
    readonly zoneId: string;
    readonly x: number;
    readonly y: number;
    readonly role?: string | undefined;
    readonly maxDist?: number | undefined;
  }): CityNpcSnapshot | null {
    const maxDist = opts.maxDist ?? 4.0;
    for (const npc of this.npcs.values()) {
      if (npc.zoneId !== opts.zoneId) continue;
      if (opts.role && npc.def.role !== opts.role) continue;
      if (Math.hypot(npc.x - opts.x, npc.y - opts.y) <= maxDist) {
        return {
          id: npc.def.id, name: npc.def.name, title: npc.def.title, role: npc.def.role,
          x: npc.x, y: npc.y, facingX: npc.facingX, facingY: npc.facingY, moving: npc.moving,
          zoneId: npc.zoneId, appearance: npc.def.appearance, voiceId: npc.def.id,
        };
      }
    }
    return null;
  }
}
