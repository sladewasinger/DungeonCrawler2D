# Server Progression & DCC Floor Timer

- [`xpTracker.ts`](./xpTracker.ts): Awards Crawler XP (Lv 1–20) with perk XP multipliers, passive Mastery XP (Combat, Stealth, Harvesting, Exploration Lv 1–5), validates Milestone 1-of-3 Perk Drafts, and resets Hardcore souls on death.
- [`floorTimerSim.ts`](./floorTimerSim.ts): Drives the authoritative Floor Collapse Countdown, 60-second shrinking Storm (`8 DPS`), Floor Collapse elimination, and Stairwell Keystone pedestal unlocking (Floor 1 collapse countdown/hazards currently disabled via `isFloorCollapseDisabled`, healing collapsed Floor 1 saves; Floor 2+ intact).
