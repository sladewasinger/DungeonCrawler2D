/** Composable vitals, status timers, and water state contracts shared across players and creatures [ARCH-05]. */

export interface ActorVitals {
  hp: number;
  maxHp: number;
}

export interface ActorStatusTimers {
  bleedTimer: number;
  burnTimer: number;
  burnTickAcc: number;
  poisonTimer: number;
  poisonTickAcc: number;
  poisonLocked: boolean;
}

export interface ActorWaterFlags {
  inWater: boolean;
  inDeepWater: boolean;
}
