/** Repeatable Havenhold daily small chores with daily caps, 5-20g payouts & persistence [REQ-P14-22]. */
import type { SimPlayer } from "../../survival/worldPersistenceSync.js";

export type TownJobId = "delivery" | "sweep" | "water-flowers" | "fish-crate";

export interface TownJobDef {
  readonly id: TownJobId;
  readonly label: string;
  readonly dailyCap: number;
  readonly rewardGold: number;
}

export interface PersistedTownJobRecord {
  readonly dayIndex: number;
  readonly completedCounts: Readonly<Record<string, number>>;
}

export const TOWN_JOBS: readonly TownJobDef[] = [
  { id: "delivery", label: "Deliver Pip's Parcel", dailyCap: 2, rewardGold: 12 },
  { id: "sweep", label: "Sweep Plaza Cobbles (30s)", dailyCap: 2, rewardGold: 8 },
  { id: "water-flowers", label: "Water Hearthstone Boxes", dailyCap: 2, rewardGold: 10 },
  { id: "fish-crate", label: "Haul Dock Fish Crate", dailyCap: 1, rewardGold: 18 },
];

export class TownJobsTracker {
  private readonly accounts = new Map<string, { dayIndex: number; counts: Record<string, number> }>();

  hydrate(accountId: string, saved?: PersistedTownJobRecord | undefined): void {
    if (!saved) return;
    this.accounts.set(accountId, { dayIndex: saved.dayIndex, counts: { ...saved.completedCounts } });
  }

  exportAccount(accountId: string): PersistedTownJobRecord {
    const rec = this.accounts.get(accountId);
    return rec ? { dayIndex: rec.dayIndex, completedCounts: { ...rec.counts } } : { dayIndex: 0, completedCounts: {} };
  }

  completeJob(opts: {
    readonly jobId: TownJobId;
    readonly dayIndex: number;
    readonly player: SimPlayer;
  }): { readonly ok: boolean; readonly goldAwarded: number; readonly message: string } {
    const def = TOWN_JOBS.find((j) => j.id === opts.jobId);
    if (!def) return { ok: false, goldAwarded: 0, message: "Unknown chore." };
    let rec = this.accounts.get(opts.player.accountId);
    if (!rec || rec.dayIndex !== opts.dayIndex) {
      rec = { dayIndex: opts.dayIndex, counts: {} };
      this.accounts.set(opts.player.accountId, rec);
    }
    const done = rec.counts[def.id] ?? 0;
    if (done >= def.dailyCap) return { ok: false, goldAwarded: 0, message: "Come back tomorrow for more work." };
    rec.counts[def.id] = done + 1;
    opts.player.gold += def.rewardGold;
    opts.player.hubRev += 1;
    return { ok: true, goldAwarded: def.rewardGold, message: `${def.label}: +${def.rewardGold}g` };
  }
}
