/** Playwright Desktop, Mobile & Visual verification suite for Phase 14 Living Havenhold (REQ-P14-05..42). */
import { cityAnchor, getCityNpcDef } from "@dc2d/content";
import { CITY_HERO_DOORS } from "@dc2d/engine";
import { expect, test, type Page } from "@playwright/test";
import { assertNoHudOverlap, attachRuntimeGuards, captureQaScreenshot, enterOverworld, measureFps } from "./helpers/gameHarness.js";
import { authenticateAndGiveItems, enterOfflineOverworld, teleportPlayer } from "./helpers/phase8Helpers.js";
import { triggerPromptInteract } from "./helpers/phase9Helpers.js";

const PHASE_ID = "phase-14";
const SEL_DLG_TEXT = ".ow-dlg-text";

async function setWorldTime(page: Page, val: string | number): Promise<void> {
  await page.evaluate((t) => {
    (window as unknown as { admin?: { time(v: string | number, p?: boolean): void } }).admin?.time(t, true);
  }, val);
  await page.waitForTimeout(160);
}

test("[REQ-P14-05][REQ-P14-07][REQ-P14-18][REQ-P14-26][REQ-P14-28][REQ-P14-35][REQ-P14-36][REQ-P14-40][REQ-P14-41] whole-town visuals, terraces, occlusion, lighting, minimap, and FPS budgets", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;
  await enterOverworld(page, `P14Visual_${project}`);
  await authenticateAndGiveItems(page, []);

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

  // Minimap & FPS route check
  await page.locator(".ow-map-btn").click();
  await expect(page.locator(".ow-minimap")).toBeVisible();
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-28" });
  await page.locator(".ow-map-btn").click();

  const isSoftwareCi = Boolean(process.env.CI || process.env.PW_SWIFTSHADER === "1");
  const fps = await measureFps(page, 1_100);
  expect(fps.medianFps, `${project} Havenhold FPS`).toBeGreaterThanOrEqual(isSoftwareCi ? 1 : 10);
  guards.assertClean();
});

test("[REQ-P14-16][REQ-P14-20][REQ-P14-21][REQ-P14-23][REQ-P14-32][REQ-P14-33][REQ-P14-42] cinematic NPC dialogue, no self-gossip/repeats, walk-away close & offline town", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;

  await enterOfflineOverworld(page);
  await authenticateAndGiveItems(page, [["wooden-spear", 1], ["wood", 3]], false);
  await setWorldTime(page, "day");

  // Talk to Sera at her authored daytime coordinate on Lantern Market
  const seraWp = getCityNpcDef("npc-sera")?.dayRoute[0] ?? { x: -16.5, y: -3.5 };
  await teleportPlayer(page, { x: seraWp.x, y: seraWp.y });
  await page.waitForTimeout(240);
  await triggerPromptInteract(page, project);
  await expect(page.locator(".ow-dlg-box")).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".ow-dlg-bars")).toBeVisible();
  await expect(page.locator(".ow-chest-prompt")).toBeHidden();

  await expect.poll(async () => (await page.locator(SEL_DLG_TEXT).innerText()).trim().length, { timeout: 3_000 }).toBeGreaterThan(10);
  const gossipBtn = page.locator(".ow-dlg-choices [data-topic-id='gossip']");
  await expect(gossipBtn).toBeVisible();
  await gossipBtn.click();
  await expect.poll(async () => (await page.locator(SEL_DLG_TEXT).innerText()).trim().length, { timeout: 3_000 }).toBeGreaterThan(20);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P14-32" });
  const gossipText = await page.locator(SEL_DLG_TEXT).innerText();
  expect(gossipText).not.toContain("Sera works longer hours");

  const giftBtn = page.locator(".ow-dlg-choices button:has-text('Gift 1×')");
  await expect(giftBtn).not.toContainText("Wooden Spear");

  // Walk away auto-closes conversation cleanly
  await teleportPlayer(page, { x: seraWp.x + 8, y: seraWp.y + 8 });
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
