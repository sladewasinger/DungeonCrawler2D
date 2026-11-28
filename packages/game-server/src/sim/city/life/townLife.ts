/** Critter interactions (6 species) & 30-NPC day/dusk/night/sleep indoor schedules [REQ-P14-20][REQ-P14-24]. */
import type { CityNpcDef } from "@dc2d/content";
import { consumeItemFromSlots } from "@dc2d/engine";
import type { SimPlayer } from "../../survival/worldPersistenceSync.js";

export type CritterSpecies = "cat" | "dog" | "duck" | "pigeon" | "chicken" | "rat";
export type NpcSchedulePhase = "day" | "dusk" | "night" | "sleep";

export interface TownCritterState {
  readonly id: string;
  readonly species: CritterSpecies;
  readonly homeX: number;
  readonly homeY: number;
  x: number;
  y: number;
  followingPlayerId: string | null;
  lastPetSec: number;
}

export interface TownLifeState {
  readonly critters: TownCritterState[];
  readonly warmHeartDayByAccount: Map<string, number>;
}

const INITIAL_CRITTERS: readonly Omit<TownCritterState, "x" | "y" | "followingPlayerId" | "lastPetSec">[] = [
  { id: "crit-cat-1", species: "cat", homeX: -15.5, homeY: -3.5 },
  { id: "crit-dog-1", species: "dog", homeX: -39.0, homeY: -34.0 },
  { id: "crit-duck-1", species: "duck", homeX: 29.0, homeY: -4.0 },
  { id: "crit-pigeon-1", species: "pigeon", homeX: -4.5, homeY: -4.5 },
  { id: "crit-chicken-1", species: "chicken", homeX: -44.0, homeY: -41.0 },
  { id: "crit-rat-1", species: "rat", homeX: -12.0, homeY: 29.0 },
];

export function createTownLifeState(): TownLifeState {
  return {
    critters: INITIAL_CRITTERS.map((c) => ({ ...c, x: c.homeX, y: c.homeY, followingPlayerId: null, lastPetSec: -99 })),
    warmHeartDayByAccount: new Map(),
  };
}

function resolveNpcSchedulePhase(dayPhase: number): NpcSchedulePhase {
  if (dayPhase >= 0.72 && dayPhase < 0.85) return "dusk";
  if (dayPhase >= 0.85 || dayPhase < 0.06) return "night";
  if (dayPhase >= 0.06 && dayPhase < 0.22) return "sleep";
  return "day";
}

export function isNpcAsleepIndoors(npc: CityNpcDef, dayPhase: number): boolean {
  if (resolveNpcSchedulePhase(dayPhase) !== "sleep") return false;
  return npc.role !== "guard";
}

export function petCritter(opts: {
  readonly state: TownLifeState;
  readonly critterId: string;
  readonly playerId: string;
  readonly nowSec: number;
  readonly dayIndex: number;
}): { readonly ok: boolean; readonly grantedMoodBuff: boolean } {
  const crit = opts.state.critters.find((c) => c.id === opts.critterId);
  if (!crit || opts.nowSec - crit.lastPetSec < 10) return { ok: false, grantedMoodBuff: false };
  crit.lastPetSec = opts.nowSec;
  if (crit.species === "dog") crit.followingPlayerId = opts.playerId;
  const prevDay = opts.state.warmHeartDayByAccount.get(opts.playerId);
  if (prevDay === opts.dayIndex) return { ok: true, grantedMoodBuff: false };
  opts.state.warmHeartDayByAccount.set(opts.playerId, opts.dayIndex);
  return { ok: true, grantedMoodBuff: true };
}

export function feedCritter(opts: {
  readonly state: TownLifeState;
  readonly critterId: string;
  readonly player: SimPlayer;
  readonly foodItemId: string;
}): boolean {
  const crit = opts.state.critters.find((c) => c.id === opts.critterId);
  if (!crit) return false;
  const slots = [...opts.player.inventory.slots];
  if (!consumeItemFromSlots(slots, opts.foodItemId, 1)) return false;
  opts.player.inventory = { ...opts.player.inventory, slots };
  opts.player.hubRev += 1;
  crit.followingPlayerId = opts.player.id;
  return true;
}

function fleeOffset(c: TownCritterState, px: number, step: number): number {
  const dir = c.x >= px ? 1 : -1;
  return c.homeX + dir * step;
}

function stepSingleCritter(c: TownCritterState, playerPos: { readonly x: number; readonly y: number; readonly sprinting?: boolean }): void {
  const d = Math.hypot(playerPos.x - c.x, playerPos.y - c.y);
  if (d < 3 && c.species === "pigeon" && playerPos.sprinting) { c.x = fleeOffset(c, playerPos.x, 2.5); return; }
  if (d < 3 && c.species === "rat") { c.x = fleeOffset(c, playerPos.x, 2.0); return; }
  if (c.species === "dog" && Math.hypot(c.x - c.homeX, c.y - c.homeY) > 20) {
    c.followingPlayerId = null; c.x = c.homeX; c.y = c.homeY;
  }
}

export function stepTownCritters(state: TownLifeState, playerPos: { readonly x: number; readonly y: number; readonly sprinting?: boolean }): void {
  for (const c of state.critters) stepSingleCritter(c, playerPos);
}
