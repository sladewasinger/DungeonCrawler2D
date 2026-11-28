/** Declarative Floor Boss specifications for The Ironbound Warden (Floor 1+ Stairwell Guardian). */
import type { BossSpec } from "@dc2d/contracts";

export const IRONBOUND_WARDEN_SPEC: BossSpec = {
  kind: "warden-boss",
  name: "The Ironbound Warden",
  baseHp: 650,
  hpPerFloor: 350,
  speed: 2.35,
  baseDamage: 28,
  hudRadiusTiles: 28,
  phase2ThresholdRatio: 0.5,
  phase2CooldownMult: 0.78,
  phase2SummonCount: 2,
  attacks: [
    { id: "cleave", name: "Iron Cleave", windupSec: 1.0, cooldownSec: 2.4, damageMult: 1.0, rangeTiles: 2.5 },
    { id: "slam", name: "Seismic Slam", windupSec: 1.15, cooldownSec: 5.2, damageMult: 1.35, rangeTiles: 2.2, shockwaveRadius: 3.2 },
  ],
};

export function scaleWardenBossMaxHp(floorNumber: number): number {
  const f = Math.max(1, Math.floor(floorNumber));
  return IRONBOUND_WARDEN_SPEC.baseHp + (f - 1) * IRONBOUND_WARDEN_SPEC.hpPerFloor;
}
