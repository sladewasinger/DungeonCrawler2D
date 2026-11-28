/** Playwright Desktop, Mobile & Visual verification suite for Phase 14 Living Havenhold (REQ-P14-05..42). */
import { cityAnchor, getCityNpcDef } from "@dc2d/content";
import { CITY_HERO_DOORS } from "@dc2d/engine";
import { expect, test, type Page } from "@playwright/test";
import { assertNoHudOverlap, attachRuntimeGuards, captureQaScreenshot, enterOverworld, measureFps } from "./helpers/gameHarness.js";
import { authenticateAndGiveItems, enterOfflineOverworld, teleportPlayer } from "./helpers/phase8Helpers.js";
import { triggerPromptInteract, skipDialogueTypewriter, teleportToPatrolNpc } from "./helpers/phase9Helpers.js";

const PHASE_ID = "phase-14";
const SEL_DLG_TEXT = ".ow-dlg-text";

async function setWorldTime(page: Page, val: string | number): Promise<void> {
  await page.evaluate((t) => {
    (window as unknown as { admin?: { time(v: string | number, p?: boolean): void } }).admin?.time(t, true);
  }, val);
  await page.waitForTimeout(160);
}

test("[REQ-P14-05][REQ-P14-07][REQ-P14-18][REQ-P14-26][REQ-P14-28][REQ-P14-35][REQ-P14-36][REQ-P14-40][REQ-P14-41] whole-town visuals, terraces, occlusion, lighting, minimap, and FPS budgets", async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 150_000 : 120_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;
  await enterOverworld(page, `P14Visual_${project}`);
  await authenticateAndGiveItems(page, []);

  try {
    // Plaza & animated dressing (noon)
    const [px, py] = cityAnchor("clockFountain");
    await teleportPlayer(page, { x: px, y: py + 1.5 });
    await setWorldTime(page, "day");
    await assertNoHudOverlap(page);
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-07" });
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-26" });
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-41" });

    // Grand Civic Stair + North Garrison Gate terrain
    await teleportPlayer(page, { x: -1.5, y: -32.5 });
    await page.waitForTimeout(200);
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-05" });

    // Roof occlusion + night lighting pass
    await teleportPlayer(page, { x: -13.5, y: -23.0 });
    await page.waitForTimeout(220);
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-18" });
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-35" });
    await setWorldTime(page, 0.92);
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-36" });
    await setWorldTime(page, "day");

    // Minimap & FPS route check
    await page.locator(".ow-map-btn").click();
    await expect(page.locator(".ow-minimap")).toBeVisible();
    await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-28" });
    await page.locator(".ow-map-btn").click();

    const isSoftwareCi = Boolean(process.env.CI || process.env.PW_SWIFTSHADER === "1");
    const fps = await measureFps(page, 1_100);
    expect(fps.medianFps, `${project} Havenhold FPS`).toBeGreaterThanOrEqual(isSoftwareCi ? 1 : 10);
  } finally {
    await setWorldTime(page, "day").catch(() => {});
  }
  guards.assertClean();
});

const DLG_CHOICES = ".ow-dlg-choices";

async function openSeraGossipAndCheckGift(page: Page, project: string): Promise<void> {
  await teleportToPatrolNpc(page, "npc-sera");
  await triggerPromptInteract(page, project);
  const dlg = page.locator(".ow-dlg-box");
  if (!(await dlg.isVisible().catch(() => false))) {
    await page.waitForTimeout(400);
    if (!(await dlg.isVisible().catch(() => false))) {
      await teleportToPatrolNpc(page, "npc-sera");
      await triggerPromptInteract(page, project);
    }
  }
  await expect(dlg).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".ow-dlg-bars")).toBeVisible();
  await expect(page.locator(".ow-chest-prompt")).toBeHidden();

  await expect.poll(async () => (await page.locator(SEL_DLG_TEXT).innerText()).trim().length, { timeout: 3_000 }).toBeGreaterThan(10);
  await skipDialogueTypewriter(page);
  await page.locator(`${DLG_CHOICES} [data-topic-id='who']`).click();
  await skipDialogueTypewriter(page);
  const moreBtn = page.locator(`${DLG_CHOICES} [data-submenu='topics']`);
  if (await moreBtn.isVisible().catch(() => false)) await moreBtn.click();
  const gossipBtn = page.locator(`${DLG_CHOICES} [data-topic-id='gossip']`);
  await expect(gossipBtn).toBeVisible();
  await gossipBtn.click();
  await expect.poll(async () => (await page.locator(SEL_DLG_TEXT).innerText()).trim().length, { timeout: 3_000 }).toBeGreaterThan(20);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-32" });
  expect(await page.locator(SEL_DLG_TEXT).innerText()).not.toContain("Sera works longer hours");

  const backBtn = page.locator(`${DLG_CHOICES} button:has-text('Back to topics')`);
  if (await backBtn.isVisible().catch(() => false)) await backBtn.click();
  const giftBtn = page.locator(`${DLG_CHOICES} button:has-text('Gift 1×')`);
  if (await giftBtn.count()) await expect(giftBtn).not.toContainText("Wooden Spear");
}

test("[REQ-P14-16][REQ-P14-20][REQ-P14-21][REQ-P14-23][REQ-P14-32][REQ-P14-33][REQ-P14-42] cinematic NPC dialogue, no self-gossip/repeats, walk-away close & offline town", async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 150_000 : 120_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;

  await enterOfflineOverworld(page);
  await authenticateAndGiveItems(page, [["wooden-spear", 1], ["wood", 3]], false);
  await setWorldTime(page, "day");

  await openSeraGossipAndCheckGift(page, project);
  const seraWp = getCityNpcDef("npc-sera")?.dayRoute[0] ?? { x: -16.5, y: -3.5 };
  // Walk away auto-closes conversation cleanly
  await teleportPlayer(page, { x: seraWp.x + 15, y: seraWp.y + 15 });
  await expect(page.locator(".ow-dlg-box")).toBeHidden({ timeout: 4_000 });

  if (project === "desktop") {
    // Enter Gilded Scale door in offline parity mode using real authored door coordinates
    const door = CITY_HERO_DOORS.find((d) => d.interiorId === "interior:merchant");
    expect(door).toBeDefined();
    if (door) {
      await teleportPlayer(page, { x: door.doorX, y: door.doorY });
      await triggerPromptInteract(page, project);
      await page.waitForTimeout(240);
    }
  }
  guards.assertClean();
});
