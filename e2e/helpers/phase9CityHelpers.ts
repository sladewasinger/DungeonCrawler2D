/** Havenhold Sanctuary City Pass 2 E2E flows: Saloon, Dice, Dialogue, Garrison, Secrets, and Cottage Housing. */
import { expect, type Page } from "@playwright/test";
import { assertNoHudOverlap, captureQaScreenshot } from "./gameHarness.js";
import { teleportPlayer } from "./phase8Helpers.js";
import {
  HUB_SPOTS, assertModalFitsViewport, closeHubModal, enterHeroInterior, exitInteriorIfActive,
  openHubStationAt, readAdminCityState, triggerPromptInteract,
} from "./phase9Helpers.js";

const PHASE_ID = "phase-9";
const SEL_GOLD = ".ow-vitals .ow-gold-badge";
const SEL_DLG = ".ow-dlg-box";

export async function verifyCityLandmarksAndNpcs(page: Page, project: string): Promise<void> {
  await teleportPlayer(page, { x: 0.5, y: -4.5 });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-17" });
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-18" });

  await teleportPlayer(page, { x: 0.5, y: -124.5 });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-19" });

  await teleportPlayer(page, { x: 18.5, y: -13.2 });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-22" });

  await teleportPlayer(page, { x: -89.5, y: -49.5 });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-24" });

  const npcCnt = (await readAdminCityState(page)).cityNpcCount ?? 0;
  expect(npcCnt).toBeGreaterThanOrEqual(1);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-25" });
}

export async function verifySaloonDialogueDiceAndSecrets(page: Page, project: string): Promise<void> {
  await enterHeroInterior(page, HUB_SPOTS.tavern, project);
  await expect(page.locator(SEL_GOLD)).toBeVisible();
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-23" });

  await teleportPlayer(page, HUB_SPOTS.tavern.npcPos!);
  await page.keyboard.press("Digit2");
  await triggerPromptInteract(page, project);
  await expect(page.locator(SEL_DLG)).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".ow-dlg-speaker")).toContainText("Barnaby");
  await assertModalFitsViewport(page, SEL_DLG);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-26" });

  const giftBtn = page.locator(".ow-dlg-choices button:has-text('Gift 1×')");
  if (await giftBtn.count()) {
    await giftBtn.click();
    await expect(page.locator(".ow-dlg-aff")).not.toContainText("(0/100)", { timeout: 4_000 });
  }
  await page.locator(`.ow-dlg-choices button:has-text('${HUB_SPOTS.tavern.choiceText}')`).click();
  await expect(page.locator(HUB_SPOTS.tavern.modal)).toBeVisible({ timeout: 5_000 });
  await page.locator(`${HUB_SPOTS.tavern.modal} button:has-text('Hearth Rest')`).click();
  await assertModalFitsViewport(page, HUB_SPOTS.tavern.modal);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-28" });

  await page.locator(`${HUB_SPOTS.tavern.modal} button:has-text('Play Tavern Dice')`).click();
  await expect(page.locator(".ow-dice-modal")).toBeVisible({ timeout: 4_000 });
  await page.locator(".ow-dice-modal button:has-text('Bet 10g')").click();
  await expect(page.locator(".ow-dice-modal button:has-text('Stand & Resolve')")).toBeVisible({ timeout: 4_000 });
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-29" });
  await page.locator(".ow-dice-modal button:has-text('Stand & Resolve')").click();
  await closeHubModal(page, { modalSelector: ".ow-dice-modal" });

  await teleportPlayer(page, { x: 4.5, y: 15.5 });
  await triggerPromptInteract(page, project);
  await expect.poll(async () => (await readAdminCityState(page)).discoveredSecrets ?? 0, { timeout: 5_000 }).toBeGreaterThanOrEqual(1);
  await exitInteriorIfActive(page, HUB_SPOTS.tavern, project);
}

export async function verifyGarrisonArcheryAndCottageHousing(page: Page, project: string): Promise<void> {
  if (project === "desktop") {
    await teleportPlayer(page, { x: 84.5, y: -16.5 });
    await triggerPromptInteract(page, project);
    await expect(page.locator(SEL_DLG)).toBeVisible({ timeout: 5_000 });
    await page.locator(".ow-dlg-choices button:has-text('Start 30s Archery Challenge')").click();
    await expect(page.locator(".ow-arena-hud")).toBeVisible({ timeout: 4_000 });
    await page.locator(".ow-arena-hud button").click();
    await expect(page.locator(".ow-arena-hud")).toBeHidden({ timeout: 4_000 });
  }

  await openHubStationAt(page, { ...HUB_SPOTS.housing, project, modalSelector: HUB_SPOTS.housing.modal });
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Buy Deed')`).click();
  await expect(page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Step Inside Cottage')`)).toBeVisible({ timeout: 5_000 });
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Place')`).first().click();
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Step Inside Cottage')`).click();
  await expect.poll(async () => (await readAdminCityState(page)).zoneId, { timeout: 6_000 }).toBe("interior:player-cottage");
  await closeHubModal(page, { modalSelector: HUB_SPOTS.housing.modal });
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-34" });
  await assertNoHudOverlap(page);
  await exitInteriorIfActive(page, { exitPos: { x: 9.5, y: 11.8 } }, project);
}
