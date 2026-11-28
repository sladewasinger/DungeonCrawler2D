/** Havenhold Sanctuary City Pass 2 E2E flows: Saloon, Dice, Dialogue, Garrison, Secrets, and Cottage Housing. */
import { CITY_SECRETS, cityAnchor } from "@dc2d/content";
import { INTERIOR_SPECS } from "@dc2d/engine";
import { expect, type Page } from "@playwright/test";
import { assertNoHudOverlap, captureQaScreenshot } from "./gameHarness.js";
import { teleportPlayer } from "./phase8Helpers.js";
import {
  HUB_SPOTS, assertModalFitsViewport, closeHubModal, enterHeroInterior, exitInteriorIfActive,
  openHubStationAt, readAdminCityState, skipDialogueTypewriter, teleportToPatrolNpc, triggerPromptInteract,
} from "./phase9Helpers.js";

const PHASE_ID = "phase-9";
const SEL_GOLD = ".ow-vitals .ow-gold-badge";
const SEL_DLG = ".ow-dlg-box";

export async function verifyCityLandmarksAndNpcs(page: Page, project: string): Promise<void> {
  const [fx, fy] = cityAnchor("clockFountain");
  await teleportPlayer(page, { x: fx, y: fy + 1.5 });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-17" });
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-18" });

  const [gx, gy] = cityAnchor("gateGarrison");
  await teleportPlayer(page, { x: gx, y: gy + 2 });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-19" });

  const [cx, cy] = cityAnchor("view.canalTerrace");
  await teleportPlayer(page, { x: cx, y: cy });
  await page.waitForTimeout(220);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-22" });

  const [hx, hy] = cityAnchor("view.hearthLane");
  await teleportPlayer(page, { x: hx, y: hy });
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

  await teleportToPatrolNpc(page, "barkeep-barnaby");
  await page.keyboard.press("Digit2");
  await triggerPromptInteract(page, project);
  await expect(page.locator(SEL_DLG)).toBeVisible({ timeout: 5_000 });
  await expect(page.locator(".ow-dlg-speaker")).toContainText("Barnaby");
  await assertModalFitsViewport(page, SEL_DLG);
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-26" });
  await skipDialogueTypewriter(page);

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

  const ledger = CITY_SECRETS.find((s) => s.id === "secret-barnaby-ledger");
  await teleportPlayer(page, { x: ledger?.x ?? 2.5, y: ledger?.y ?? 9.5 });
  await triggerPromptInteract(page, project);
  await expect.poll(async () => (await readAdminCityState(page)).discoveredSecrets ?? 0, { timeout: 5_000 }).toBeGreaterThanOrEqual(1);
  await exitInteriorIfActive(page, HUB_SPOTS.tavern, project);
}

export async function verifyGarrisonArcheryAndCottageHousing(page: Page, project: string): Promise<void> {
  if (project === "desktop") {
    await teleportToPatrolNpc(page, "npc-rowan");
    await triggerPromptInteract(page, project);
    await expect(page.locator(SEL_DLG)).toBeVisible({ timeout: 5_000 });
    await skipDialogueTypewriter(page);
    await page.locator(".ow-dlg-choices button:has-text('Start 30s Archery Challenge')").click();
    await expect(page.locator(".ow-arena-hud")).toBeVisible({ timeout: 4_000 });
    await page.locator(".ow-arena-hud button").click();
    await expect(page.locator(".ow-arena-hud")).toBeHidden({ timeout: 4_000 });
  }

  await openHubStationAt(page, { ...HUB_SPOTS.housing, project, modalSelector: HUB_SPOTS.housing.modal });
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Buy Deed')`).click();
  await expect(page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Step Inside Cottage')`)).toBeVisible({ timeout: 5_000 });
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Furnish Catalog')`).click();
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Place')`).first().click();
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('My Cottage')`).click();
  await page.locator(`${HUB_SPOTS.housing.modal} button:has-text('Step Inside Cottage')`).click();
  await expect.poll(async () => (await readAdminCityState(page)).zoneId, { timeout: 6_000 }).toBe("interior:player-cottage");
  if (await page.locator(HUB_SPOTS.housing.modal).isVisible().catch(() => false)) {
    await closeHubModal(page, { modalSelector: HUB_SPOTS.housing.modal });
  }
  await captureQaScreenshot(page, { phase: PHASE_ID, project, reqId: "REQ-P9-34" });
  await assertNoHudOverlap(page);
  const cottageExit = INTERIOR_SPECS["interior:player-cottage"];
  await exitInteriorIfActive(page, { exitPos: { x: cottageExit.exitX, y: cottageExit.exitY } }, project);
}
