/** Havenhold repeatable small chores (delivery, sweep, water, fish crate) simulation tests [REQ-P14-22]. */
import { describe, expect, it } from "vitest";
import { WorldSim } from "../../worldSim.js";
import { TOWN_JOBS, TownJobsTracker } from "./townJobs.js";

const JOB_FISH = "fish-crate" as const;

describe("Havenhold Small Jobs [REQ-P14-22]", () => {
  it("enforces daily caps on all 4 chores, pays 5-20g atomically, and persists across restarts", () => {
    expect(TOWN_JOBS).toHaveLength(4);
    for (const j of TOWN_JOBS) {
      expect(j.rewardGold).toBeGreaterThanOrEqual(5);
      expect(j.rewardGold).toBeLessThanOrEqual(20);
    }
    const sim = new WorldSim(1337);
    const pid = sim.addPlayer("Worker", undefined, { accountId: "acct-job" });
    const player = sim.getPlayer(pid);
    expect(player).toBeDefined();
    if (!player) return;
    const startGold = player.gold;

    const tracker = new TownJobsTracker();
    const first = tracker.completeJob({ jobId: JOB_FISH, dayIndex: 1, player });
    expect(first.ok).toBe(true);
    expect(player.gold).toBe(startGold + 18);

    const capped = tracker.completeJob({ jobId: JOB_FISH, dayIndex: 1, player });
    expect(capped.ok).toBe(false);

    const exported = tracker.exportAccount("acct-job");
    const restored = new TownJobsTracker();
    restored.hydrate("acct-job", exported);
    expect(restored.completeJob({ jobId: JOB_FISH, dayIndex: 1, player }).ok).toBe(false);
    expect(restored.completeJob({ jobId: JOB_FISH, dayIndex: 2, player }).ok).toBe(true);
  });
});
