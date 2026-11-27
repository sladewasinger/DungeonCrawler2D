/** Headed QA checks for HUD layout, zoom, Kid Mode, Journal [J], Codex [K], Settings & zero scrollbars. */
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { assertNoHudOverlaps, assertZeroScrollbars } from "./walkHelper.js";

const KEY_ESC = "Escape";
const ATTR_ACTIVE = "data-active";
const SEL_ZOOM_PCT = "[data-testid='zoom-pct']";
const SEL_SETTINGS = ".ow-settings-modal";
const SEL_SETTINGS_BODY = ".ow-settings-body";

export async function testHudVitalsAndTorch(page: Page): Promise<void> {
  const goldText = (await page.locator(".ow-vitals .ow-gold-badge").innerText()).trim();
  expect(goldText, "Gold HUD should use coin icon + digits, not '0g'").not.toContain("g");
  await expect(page.locator(".ow-stealth-pill")).toContainText("Stealth");
  const bagBox = await page.locator(".ow-bag-hero-btn").boundingBox();
  expect(bagBox?.width ?? 0, "Enlarged bag icon width").toBeGreaterThanOrEqual(44);
  await expect(page.locator(".ow-prog-badge")).toBeVisible();

  const beforeTorch = await page.evaluate(() => Boolean((window as unknown as { admin?: { state(): { torchLit?: boolean } } }).admin?.state().torchLit));
  await page.keyboard.press("KeyT");
  await page.waitForTimeout(100);
  const afterTorch = await page.evaluate(() => Boolean((window as unknown as { admin?: { state(): { torchLit?: boolean } } }).admin?.state().torchLit));
  expect(afterTorch, "[T] must toggle hand torch").toBe(!beforeTorch);
  await page.keyboard.press("KeyT");
}

export async function testZoomControls(page: Page, isMobile: boolean): Promise<void> {
  const canvasBox = await page.locator("#app canvas").first().boundingBox();
  const zoomBefore = (await page.locator(SEL_ZOOM_PCT).innerText()).trim();
  if (canvasBox) {
    await page.mouse.move(canvasBox.x + canvasBox.width * 0.5, canvasBox.y + canvasBox.height * 0.5);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(120);
  }
  expect((await page.locator(SEL_ZOOM_PCT).innerText()).trim(), "Wheel must NOT zoom").toBe(zoomBefore);

  const zoomMinus = page.locator(".ow-zoom-controls .ow-zoom-btn").first();
  const zoomPlus = page.locator(".ow-zoom-controls .ow-zoom-btn").last();
  await zoomMinus.click();
  await page.waitForTimeout(80);
  expect((await page.locator(SEL_ZOOM_PCT).innerText()).trim()).not.toBe(zoomBefore);
  if (isMobile) {
    for (let i = 0; i < 8; i++) await zoomMinus.click();
    const minPct = Number.parseInt((await page.locator(SEL_ZOOM_PCT).innerText()).replace("%", ""), 10);
    expect(minPct, "Mobile must zoom out to <= 40% (0.25x baseline)").toBeLessThanOrEqual(40);
    for (let i = 0; i < 6; i++) await zoomPlus.click();
  } else {
    await zoomPlus.click();
  }
}

async function assertPagedModalNoScrollbars(page: Page, modalSel: string, tabsSel: string): Promise<void> {
  await expect(page.locator(modalSel)).toBeVisible({ timeout: 3_000 });
  const tabs = page.locator(`${tabsSel} button`);
  const count = await tabs.count();
  for (let i = 0; i < count; i++) {
    await tabs.nth(i).click();
    await page.waitForTimeout(80);
    await assertZeroScrollbars(page, modalSel, `${modalSel}#tab-${i}`);
  }
}

async function verifySettingsTabs(page: Page, qaDir: string, isMobile: boolean): Promise<void> {
  await page.keyboard.press(KEY_ESC);
  await expect(page.locator(SEL_SETTINGS)).toBeVisible({ timeout: 3_000 });
  const homeBox = await page.locator(SEL_SETTINGS).boundingBox();
  await assertZeroScrollbars(page, SEL_SETTINGS_BODY, "Settings Home");
  for (const id of ["graphics", "gameplay", "audio", "controls"]) {
    await page.locator(`[data-testid='settings-tab-${id}']`).click();
    await page.waitForTimeout(70);
    await assertZeroScrollbars(page, SEL_SETTINGS_BODY, `Settings:${id}`);
    const tabBox = await page.locator(SEL_SETTINGS).boundingBox();
    if (homeBox && tabBox) {
      expect(Math.abs(tabBox.width - homeBox.width), `Settings ${id} width jump`).toBeLessThanOrEqual(2);
      expect(Math.abs(tabBox.height - homeBox.height), `Settings ${id} height jump`).toBeLessThanOrEqual(2);
    }
    if (id === "gameplay" && !isMobile) await verifyParentCensorGate(page);
    await page.locator(".ow-settings-tab:has-text('Overview')").click();
  }
  await page.locator("[data-testid='settings-respawn-btn']").click();
  await expect(page.locator("[data-testid='confirm-respawn-btn']")).toBeVisible();
  if (!isMobile) await page.screenshot({ path: resolve(qaDir, "settings-modal.png") });
  await page.locator("button:has-text('Keep Playing')").click();
  await page.keyboard.press(KEY_ESC);
  await expect(page.locator(SEL_SETTINGS)).toBeHidden({ timeout: 2_000 });
}

export async function testJournalCodexAndSettings(page: Page, qaDir: string, isMobile: boolean): Promise<void> {
  await page.keyboard.press("KeyJ");
  await assertPagedModalNoScrollbars(page, ".ow-journal-modal", ".ow-journal-modal .ow-hub-tabs");
  if (!isMobile) await page.screenshot({ path: resolve(qaDir, "journal-modal.png") });
  await page.keyboard.press(KEY_ESC);
  await expect(page.locator(".ow-journal-modal")).toBeHidden({ timeout: 2_000 });

  await page.keyboard.press("KeyK");
  await assertPagedModalNoScrollbars(page, ".ow-discovery-index-modal", ".ow-discovery-index-modal .ow-hub-tabs");
  if (!isMobile) await page.screenshot({ path: resolve(qaDir, "codex-modal.png") });
  await page.keyboard.press(KEY_ESC);
  await expect(page.locator(".ow-discovery-index-modal")).toBeHidden({ timeout: 2_000 });

  await verifySettingsTabs(page, qaDir, isMobile);
}

async function verifyParentCensorGate(page: Page): Promise<void> {
  const toggle = page.locator("[data-testid='censor-nudity-toggle']");
  await expect(toggle).toHaveAttribute(ATTR_ACTIVE, "true");
  await toggle.click();
  const gate = page.locator(".ow-censor-gate");
  await expect(gate).toBeVisible();
  await gate.locator("input").fill("nope");
  await gate.locator("[data-testid='parent-censor-confirm']").click();
  await expect(gate.locator(".ow-censor-err")).toBeVisible();
  await gate.locator("input").fill("I'm a parent!");
  await gate.locator("[data-testid='parent-censor-confirm']").click();
  await expect(gate).toBeHidden();
  await expect(toggle).toHaveAttribute(ATTR_ACTIVE, "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute(ATTR_ACTIVE, "true");
}

export async function testDesktopAndMobileUxSuite(page: Page, qaDir: string, isMobile: boolean): Promise<void> {
  const vp = isMobile ? { w: 390, h: 844 } : { w: 1280, h: 720 };
  await assertNoHudOverlaps(page, vp);
  await testHudVitalsAndTorch(page);
  await testZoomControls(page, isMobile);
  await testJournalCodexAndSettings(page, qaDir, isMobile);
}
