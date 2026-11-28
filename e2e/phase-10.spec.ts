/** Real-browser Desktop & Mobile E2E verification suite for Phase 10 (REQ-P10-03..16). */
import { expect, test } from "@playwright/test";
import { assertNoHudOverlap, attachRuntimeGuards, captureQaScreenshot, enterOverworld } from "./helpers/gameHarness.js";
import { authenticateAndGiveItems, enterOfflineOverworld, selectHotbarByItemTitle, teleportPlayer } from "./helpers/phase8Helpers.js";
import {
  SEL_BOSS_BAR, SEL_FLOOR_TIMER, SEL_PERK_BANNER, SEL_PERK_MODAL, SEL_PROG_BADGE,
  assertProgressionWidgetsFit, attackBossUntil, readFloorAdminState, runFloorAdmin,
} from "./helpers/phase10Helpers.js";

const PHASE_ID = "phase-10";
const SEL_HERO_MODAL = ".ow-hero-modal";

test("[REQ-P10-03][REQ-P10-04][REQ-P10-05][REQ-P10-06][REQ-P10-07][REQ-P10-15] Crawler Perk Drafts, Floor Timer Warning, and 60s Collapse Storm", async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;
  await enterOverworld(page, `P10Clock_${project}`);
  await authenticateAndGiveItems(page, []);
  await runFloorAdmin(page, "reset");

  await expect(page.locator(SEL_FLOOR_TIMER)).toContainText("FLOOR 1");
  await expect(page.locator(SEL_PROG_BADGE)).toContainText("LV 1");
  await assertNoHudOverlap(page);
  await assertProgressionWidgetsFit(page);

  await runFloorAdmin(page, "xp", 120);
  await expect(page.locator(SEL_PROG_BADGE)).toContainText("LV 2", { timeout: 5_000 });
  await expect(page.locator(SEL_PERK_BANNER)).toBeVisible({ timeout: 5_000 });

  await page.locator(SEL_PERK_BANNER).click();
  await expect(page.locator(SEL_PERK_MODAL)).toBeVisible();
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P10-03" });
  await page.locator(`${SEL_PERK_MODAL} .ow-perk-card`).first().click();
  await expect(page.locator(SEL_PERK_MODAL)).toBeHidden({ timeout: 5_000 });

  await expect.poll(async () => (await readFloorAdminState(page)).selfProgression?.chosenPerks.length ?? 0, { timeout: 5_000 }).toBe(1);
  if (project === "desktop") {
    await page.keyboard.press("KeyH");
    await expect(page.locator(SEL_HERO_MODAL)).toBeVisible({ timeout: 4_000 });
    await expect(page.locator(SEL_HERO_MODAL)).toContainText("Masteries:");
    await expect(page.locator(SEL_HERO_MODAL)).toContainText("Perks: 1");
    await page.keyboard.press("Escape");
  }

  await runFloorAdmin(page, "next");
  try {
    await expect(page.locator(SEL_FLOOR_TIMER)).toContainText("FLOOR 2", { timeout: 5_000 });
    await runFloorAdmin(page, "time", 240);
    await expect(page.locator(SEL_FLOOR_TIMER)).toHaveAttribute("data-phase", "warning", { timeout: 5_000 });
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P10-05" });

    await runFloorAdmin(page, "storm");
    await expect(page.locator(SEL_FLOOR_TIMER)).toHaveAttribute("data-phase", "storm", { timeout: 5_000 });
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P10-06" });
    await assertProgressionWidgetsFit(page);
  } finally {
    await runFloorAdmin(page, "reset");
  }
  guards.assertClean();
});

test("[REQ-P10-10][REQ-P10-11][REQ-P10-12][REQ-P10-13] Ironbound Warden Boss, Phase 2 Enrage, Stairwell Unlock & Floor 2 Descent", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;
  await enterOverworld(page, `P10Boss_${project}`);
  await authenticateAndGiveItems(page, [["sunforged-greatsword", 1]]);
  await runFloorAdmin(page, "reset");
  try {
    await selectHotbarByItemTitle(page, "Sunforged Greatsword");

    await runFloorAdmin(page, "boss");
    await expect(page.locator(SEL_BOSS_BAR)).toBeVisible({ timeout: 8_000 });
    await expect(page.locator(SEL_BOSS_BAR)).toContainText("The Ironbound Warden");

    const st1 = await readFloorAdminState(page);
    const sw = { x: st1.floorState!.stairwellX, y: st1.floorState!.stairwellY };
    await teleportPlayer(page, { x: sw.x, y: sw.y + 2.2 });

    await attackBossUntil(page, {
      project,
      predicate: (s) => (s.bossHud?.phase ?? 1) === 2 || Boolean(s.floorState?.stairwellUnlocked),
    });
    if (project === "desktop") await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P10-10" });

    await attackBossUntil(page, {
      project,
      predicate: (s) => Boolean(s.floorState?.stairwellUnlocked),
    });
    await expect(page.locator(SEL_BOSS_BAR)).toBeHidden({ timeout: 5_000 });
    if (project === "desktop") await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P10-11" });

    await teleportPlayer(page, { x: sw.x, y: sw.y });
    await expect(page.locator(".ow-chest-prompt")).toContainText("Descend Floor Stairwell", { timeout: 5_000 });
    await page.keyboard.press("KeyE");
    await expect(page.locator(SEL_FLOOR_TIMER)).toContainText("FLOOR 2", { timeout: 6_000 });
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P10-12" });
  } finally {
    await runFloorAdmin(page, "reset");
    await expect.poll(async () => (await readFloorAdminState(page)).floorState?.floorNumber, { timeout: 4_000 }).toBe(1).catch(() => {});
  }
  guards.assertClean();
});

test("[REQ-P10-08][REQ-P10-16] 3x Keystone Alternate Unlock, Hardcore Mode, and Offline Fallback", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop-only Keystone & Offline parity suite");
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  const guards = attachRuntimeGuards(page);
  await enterOverworld(page, "P10Keystone");
  await authenticateAndGiveItems(page, [["floor-seal-keystone", 3]]);
  await runFloorAdmin(page, "reset");
  await runFloorAdmin(page, "boss");
  const st = await readFloorAdminState(page);
  const sw = { x: st.floorState!.stairwellX, y: st.floorState!.stairwellY };
  const pedestals: readonly (readonly [number, number])[] = [[-3.5, 2.5], [3.5, 2.5], [0, -3.5]];

  for (const [dx, dy] of pedestals) {
    await teleportPlayer(page, { x: sw.x + dx, y: sw.y + dy + 1.0 });
    await expect(page.locator(".ow-chest-prompt")).toContainText("Keystone", { timeout: 4_000 });
    await page.keyboard.press("KeyE");
    await page.waitForTimeout(220);
  }
  await expect.poll(async () => (await readFloorAdminState(page)).floorState?.stairwellUnlocked, { timeout: 5_000 }).toBe(true);
  await captureQaScreenshot(page, { phase: PHASE_ID, project: "desktop", reqId: "REQ-P10-13" });

  await runFloorAdmin(page, "hardcore", "on");
  await expect(page.locator(`${SEL_FLOOR_TIMER} .ow-floor-hc`)).toBeVisible({ timeout: 4_000 });
  await runFloorAdmin(page, "reset");
  await expect.poll(async () => {
    const f = (await readFloorAdminState(page)).floorState;
    return f ? { n: f.floorNumber, hc: f.hardcore } : null;
  }, { timeout: 4_000 }).toEqual({ n: 1, hc: false });

  await enterOfflineOverworld(page, true);
  await expect(page.locator(SEL_FLOOR_TIMER)).toContainText("FLOOR 1", { timeout: 6_000 });
  await runFloorAdmin(page, "xp", 120);
  await expect(page.locator(SEL_PERK_BANNER)).toBeVisible({ timeout: 5_000 });
  await captureQaScreenshot(page, { phase: PHASE_ID, project: "desktop", reqId: "REQ-P10-16" });
  guards.assertClean();
});
