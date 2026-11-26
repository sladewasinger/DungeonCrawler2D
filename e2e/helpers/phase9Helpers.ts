/** Shared Playwright E2E helpers for Phase 9 Fog-of-War, Havenhold Hero Doors, Economy, and Stash gates. */
import { expect, type Page } from "@playwright/test";
import { teleportPlayer } from "./phase8Helpers.js";

export interface AdminCityWindow {
  admin?: {
    giveGold?(amount?: number): void;
    state?(): {
      readonly isAdmin?: boolean;
      readonly mode?: string;
      readonly zoneId?: string;
      readonly cityNpcCount?: number;
      readonly ownsCottage?: boolean;
      readonly discoveredSecrets?: number;
    };
  };
}

export interface HubStationSpot {
  readonly x: number;
  readonly y: number;
  readonly modal: string;
  readonly interiorId?: string;
  readonly npcPos?: { readonly x: number; readonly y: number };
  readonly exitPos?: { readonly x: number; readonly y: number };
  readonly choiceText?: string;
}

const OVERWORLD_ZONE = "overworld";
const SEL_PROMPT = ".ow-chest-prompt";
const SEL_DLG_BOX = ".ow-dlg-box";

export const HUB_SPOTS: Readonly<Record<"guide" | "merchant" | "blacksmith" | "tavern" | "bounty" | "stash" | "housing", HubStationSpot>> = {
  guide: {
    x: -18.5, y: 16.5, modal: ".ow-guide-modal", interiorId: "interior:guild",
    npcPos: { x: 11.5, y: 5.5 }, exitPos: { x: 12.5, y: 15.8 }, choiceText: "View Guild Quests",
  },
  merchant: {
    x: 18.5, y: 16.5, modal: ".ow-merchant-modal", interiorId: "interior:merchant",
    npcPos: { x: 10.5, y: 5.2 }, exitPos: { x: 11.5, y: 13.8 }, choiceText: "Browse Emporium Goods",
  },
  blacksmith: {
    x: -18.5, y: -14.5, modal: ".ow-blacksmith-modal", interiorId: "interior:blacksmith",
    npcPos: { x: 9.5, y: 5.5 }, exitPos: { x: 10.5, y: 13.8 }, choiceText: "Open Blacksmith Forge",
  },
  tavern: {
    x: 18.5, y: -14.5, modal: ".ow-tavern-modal", interiorId: "interior:tavern",
    npcPos: { x: 11.5, y: 4.7 }, exitPos: { x: 12.5, y: 15.8 }, choiceText: "Open Saloon Menu & Rest",
  },
  bounty: { x: -10.5, y: 15.8, modal: ".ow-bounty-modal" },
  stash: { x: -14.5, y: 17.8, modal: ".ow-stash-modal" },
  housing: { x: -76.0, y: 15.6, modal: ".ow-housing-modal" },
};

export async function giveGold(page: Page, amount: number): Promise<void> {
  await page.evaluate((amt) => {
    (window as unknown as AdminCityWindow).admin?.giveGold?.(amt);
  }, amount);
}

export async function readAdminCityState(page: Page) {
  return page.evaluate(() => (window as unknown as AdminCityWindow).admin?.state?.() ?? {});
}

export async function triggerPromptInteract(page: Page, project: string): Promise<void> {
  const prompt = page.locator(SEL_PROMPT);
  await expect(prompt).toBeVisible({ timeout: 6_000 });
  if (project === "mobile") await prompt.click();
  else await page.keyboard.press("KeyE");
}

export async function exitInteriorIfActive(page: Page, spot: Pick<HubStationSpot, "exitPos">, project: string): Promise<void> {
  const st = await readAdminCityState(page);
  if (!st.zoneId || st.zoneId === OVERWORLD_ZONE) return;
  const exit = spot.exitPos ?? { x: 9.5, y: 11.8 };
  await teleportPlayer(page, exit);
  await triggerPromptInteract(page, project);
  await expect.poll(async () => (await readAdminCityState(page)).zoneId, { timeout: 6_000 }).toBe(OVERWORLD_ZONE);
  await page.waitForTimeout(260);
}

export async function enterHeroInterior(page: Page, spot: HubStationSpot, project: string): Promise<void> {
  if (!spot.interiorId) return;
  const st = await readAdminCityState(page);
  if (st.zoneId === spot.interiorId) return;
  if (st.zoneId && st.zoneId !== OVERWORLD_ZONE) await exitInteriorIfActive(page, spot, project);
  await teleportPlayer(page, { x: spot.x, y: spot.y });
  await triggerPromptInteract(page, project);
  await expect.poll(async () => (await readAdminCityState(page)).zoneId, { timeout: 6_000 }).toBe(spot.interiorId);
  await page.waitForTimeout(260);
}

export async function openHubStationAt(page: Page, opts: {
  readonly x: number;
  readonly y: number;
  readonly project: string;
  readonly modalSelector: string;
  readonly interiorId?: string;
  readonly npcPos?: { readonly x: number; readonly y: number };
  readonly exitPos?: { readonly x: number; readonly y: number };
  readonly choiceText?: string;
}): Promise<void> {
  if (opts.interiorId && opts.npcPos && opts.choiceText) {
    await enterHeroInterior(page, { ...opts, modal: opts.modalSelector }, opts.project);
    await teleportPlayer(page, opts.npcPos);
    await triggerPromptInteract(page, opts.project);
    await expect(page.locator(SEL_DLG_BOX)).toBeVisible({ timeout: 5_000 });
    await page.locator(`.ow-dlg-choices button:has-text('${opts.choiceText}')`).click();
    await expect(page.locator(opts.modalSelector)).toBeVisible({ timeout: 5_000 });
    return;
  }
  await teleportPlayer(page, { x: opts.x, y: opts.y });
  await triggerPromptInteract(page, opts.project);
  await expect(page.locator(opts.modalSelector)).toBeVisible({ timeout: 5_000 });
}

export async function closeHubModal(page: Page, opts: {
  readonly modalSelector: string; readonly spot?: HubStationSpot; readonly project?: string;
}): Promise<void> {
  await page.locator(`${opts.modalSelector} button:has-text('Close')`).click();
  await expect(page.locator(opts.modalSelector)).toBeHidden({ timeout: 4_000 });
  if (opts.spot?.interiorId && opts.project) await exitInteriorIfActive(page, opts.spot, opts.project);
}

export async function assertModalFitsViewport(page: Page, modalSelector: string): Promise<void> {
  const modal = page.locator(modalSelector);
  const box = await modal.boundingBox();
  const vp = page.viewportSize();
  expect(box && vp, `Missing bounding box for ${modalSelector}`).toBeTruthy();
  if (!box || !vp) return;
  expect(box.x).toBeGreaterThanOrEqual(-2);
  expect(box.y).toBeGreaterThanOrEqual(-2);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 2);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 2);
}

export async function reloadAndReenterWorld(page: Page): Promise<void> {
  await page.reload({ waitUntil: "domcontentloaded" });
  const backdrop = page.locator(".ow-title-backdrop");
  await expect(backdrop).toBeVisible({ timeout: 15_000 });
  await page.locator(".ow-title-enter").click();
  await expect(backdrop).toBeHidden({ timeout: 15_000 });
  await expect(page.locator("#app canvas").first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(300);
}

export async function sampleMinimapFogContrast(page: Page): Promise<{
  readonly centerLum: number;
  readonly cornerLum: number;
}> {
  return page.evaluate(() => {
    const canvas = document.querySelector(".ow-minimap canvas") as HTMLCanvasElement | null;
    const ctx = canvas?.getContext("2d") ?? null;
    if (!canvas || !ctx) return { centerLum: 0, cornerLum: 0 };
    const mid = Math.floor(canvas.width / 2);
    const luma = (x: number, y: number): number => {
      const p = ctx.getImageData(x, y, 1, 1).data;
      return Math.round(((p[0] || 0) + (p[1] || 0) + (p[2] || 0)) / 3);
    };
    return { centerLum: luma(mid, mid), cornerLum: luma(6, 6) };
  });
}
