/** Shared Playwright E2E helpers for Phase 9 Fog-of-War, Havenhold Hero Doors, Economy, and Stash gates. */
import { cityAnchor, getCityNpcDef } from "@dc2d/content";
import type { InteriorId } from "@dc2d/contracts";
import { CITY_HERO_DOORS, INTERIOR_SPECS } from "@dc2d/engine";
import { expect, type Page } from "@playwright/test";
import { assertDiagHealthy, waitAnimationFrames } from "./gameHarness.js";
import { teleportPlayer } from "./phase8Helpers.js";

export interface AdminCityWindow {
  admin?: {
    giveGold?(amount?: number): void;
    state?(): {
      readonly isAdmin?: boolean;
      readonly mode?: string;
      readonly zoneId?: string;
      readonly cityNpcCount?: number;
      readonly cityNpcs?: readonly { readonly id: string; readonly zoneId: string; readonly x: number; readonly y: number }[];
      readonly ownsCottage?: boolean;
      readonly discoveredSecrets?: number;
    };
  };
}

export interface HubStationSpot {
  readonly x: number;
  readonly y: number;
  readonly modal: string;
  readonly interiorId?: InteriorId;
  readonly npcId?: string;
  readonly npcPos?: { readonly x: number; readonly y: number };
  readonly exitPos?: { readonly x: number; readonly y: number };
  readonly choiceText?: string;
}

const OVERWORLD_ZONE = "overworld";
const SEL_PROMPT = ".ow-chest-prompt";
const SEL_DLG_BOX = ".ow-dlg-box";

function heroDoorSpot(interiorId: InteriorId): { readonly x: number; readonly y: number; readonly interiorId: InteriorId; readonly exitPos: { readonly x: number; readonly y: number } } {
  const door = CITY_HERO_DOORS.find((d) => d.interiorId === interiorId);
  if (!door) throw new Error(`Missing hero door for ${interiorId}`);
  const spec = INTERIOR_SPECS[interiorId];
  return { x: door.doorX, y: door.doorY, interiorId, exitPos: { x: spec.exitX, y: spec.exitY } };
}

function npcSpot(npcId: string): { readonly x: number; readonly y: number } {
  const wp = getCityNpcDef(npcId)?.dayRoute[0];
  if (!wp) throw new Error(`Missing NPC waypoint for ${npcId}`);
  return { x: wp.x, y: wp.y };
}

const [bountyX, bountyY] = cityAnchor("bountyBoardOutdoor");

export const HUB_SPOTS: Readonly<Record<"guide" | "merchant" | "blacksmith" | "tavern" | "bounty" | "stash" | "housing", HubStationSpot>> = {
  guide: { ...heroDoorSpot("interior:guild"), modal: ".ow-guide-modal", npcId: "guide-thorne", npcPos: npcSpot("guide-thorne"), choiceText: "View Guild Quests" },
  merchant: { ...heroDoorSpot("interior:merchant"), modal: ".ow-merchant-modal", npcId: "merchant-valeria", npcPos: npcSpot("merchant-valeria"), choiceText: "Browse Emporium Goods" },
  blacksmith: { ...heroDoorSpot("interior:blacksmith"), modal: ".ow-blacksmith-modal", npcId: "smith-bramwell", npcPos: npcSpot("smith-bramwell"), choiceText: "Open Blacksmith Forge" },
  tavern: { ...heroDoorSpot("interior:tavern"), modal: ".ow-tavern-modal", npcId: "barkeep-barnaby", npcPos: npcSpot("barkeep-barnaby"), choiceText: "Open Saloon Menu & Rest" },
  bounty: { x: bountyX, y: bountyY, modal: ".ow-bounty-backdrop" },
  stash: { x: bountyX + 2, y: bountyY, modal: ".ow-stash-modal" },
  housing: { ...npcSpot("npc-greta"), npcId: "npc-greta", choiceText: "Open Cottage Deed & Decor", modal: ".ow-housing-modal" },
};

export async function skipDialogueTypewriter(page: Page): Promise<void> {
  const skipBtn = page.locator(".ow-dlg-btn-continue");
  if (await skipBtn.isVisible().catch(() => false)) {
    await page.keyboard.press("KeyF");
    await expect(skipBtn).toBeHidden({ timeout: 2_000 }).catch(() => {});
  }
  await expect(page.locator(".ow-dlg-choices button").first()).toBeVisible({ timeout: 3_000 });
}

export async function clickDialogueChoiceUntil(page: Page, choiceSelector: string, check: () => Promise<void>): Promise<void> {
  await expect(async () => {
    const btn = page.locator(choiceSelector);
    if (await btn.isVisible().catch(() => false)) await btn.click();
    await check();
  }).toPass({ timeout: 5_000, intervals: [80, 120, 180] });
}

function isTalkPrompt(txt: string, npcName: string | undefined): boolean {
  return txt === "TALK" || Boolean(npcName && txt.toLowerCase().includes(`talk with ${npcName.toLowerCase()}`));
}

function buildPatrolSearchPoints(wps: readonly { readonly x: number; readonly y: number }[]): { readonly x: number; readonly y: number }[] {
  const pts: { readonly x: number; readonly y: number }[] = [];
  for (let i = 0; i < wps.length; i++) {
    const a = wps[i]!;
    pts.push({ x: a.x, y: a.y });
    const b = wps[i + 1];
    if (b) pts.push({ x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 });
  }
  return pts;
}

async function readLiveNpcPos(page: Page, npcId: string): Promise<{ readonly x: number; readonly y: number } | null> {
  const st = await readAdminCityState(page);
  const live = st.cityNpcs?.find((n) => n.id === npcId && n.zoneId === (st.zoneId ?? OVERWORLD_ZONE));
  return live ? { x: live.x, y: live.y } : null;
}

async function tryTeleportForTalk(page: Page, pt: { readonly x: number; readonly y: number }, npcName: string | undefined): Promise<boolean> {
  await teleportPlayer(page, pt);
  try {
    await expect.poll(async () => {
      const txt = ((await page.locator(SEL_PROMPT).textContent().catch(() => "")) ?? "").trim();
      return isTalkPrompt(txt, npcName);
    }, { timeout: 260, intervals: [40, 80] }).toBe(true);
    return true;
  } catch {
    return false;
  }
}

export async function teleportToPatrolNpc(page: Page, npcId: string): Promise<void> {
  const npc = getCityNpcDef(npcId);
  const fallbackPts = buildPatrolSearchPoints(npc?.dayRoute ?? []);
  const tries = Math.max(8, fallbackPts.length + 2);
  for (let i = 0; i < tries; i++) {
    const pt = (await readLiveNpcPos(page, npcId)) ?? fallbackPts[i % fallbackPts.length];
    if (!pt) break;
    if (await tryTeleportForTalk(page, pt, npc?.name)) return;
  }
  throw new Error(`Could not locate talk prompt for NPC ${npcId}`);
}

async function openNpcChoiceModal(page: Page, opts: {
  readonly project: string; readonly choiceText: string; readonly modalSelector: string; readonly npcId?: string | undefined;
}): Promise<void> {
  await triggerPromptInteract(page, opts.project);
  const dlg = page.locator(SEL_DLG_BOX);
  if (!(await dlg.waitFor({ state: "visible", timeout: 600 }).then(() => true).catch(() => false)) && opts.npcId) {
    await page.keyboard.press("Escape");
    await teleportToPatrolNpc(page, opts.npcId);
    await triggerPromptInteract(page, opts.project);
  }
  await expect(dlg).toBeVisible({ timeout: 5_000 });
  await skipDialogueTypewriter(page);
  await clickDialogueChoiceUntil(page, `.ow-dlg-choices button:has-text('${opts.choiceText}')`, async () => {
    await expect(page.locator(opts.modalSelector)).toBeVisible({ timeout: 300 });
  });
}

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
  const spec = INTERIOR_SPECS[st.zoneId as InteriorId];
  const exit = spot.exitPos ?? (spec ? { x: spec.exitX, y: spec.exitY } : undefined);
  if (!exit) throw new Error(`Missing exit coordinates for interior zone '${st.zoneId}'`);
  const promptTxt = (await page.locator(SEL_PROMPT).textContent().catch(() => "")) ?? "";
  if (!/exit/i.test(promptTxt)) await teleportPlayer(page, exit);
  await triggerPromptInteract(page, project);
  await expect.poll(async () => (await readAdminCityState(page)).zoneId, { timeout: 6_000 }).toBe(OVERWORLD_ZONE);
  await waitAnimationFrames(page, 2);
}

export async function enterHeroInterior(page: Page, spot: HubStationSpot, project: string): Promise<void> {
  if (!spot.interiorId) return;
  const st = await readAdminCityState(page);
  if (st.zoneId === spot.interiorId) return;
  if (st.zoneId && st.zoneId !== OVERWORLD_ZONE) await exitInteriorIfActive(page, spot, project);
  await teleportPlayer(page, { x: spot.x, y: spot.y });
  await triggerPromptInteract(page, project);
  await expect.poll(async () => (await readAdminCityState(page)).zoneId, { timeout: 6_000 }).toBe(spot.interiorId);
  await waitAnimationFrames(page, 2);
}

export async function openHubStationAt(page: Page, opts: {
  readonly x: number;
  readonly y: number;
  readonly project: string;
  readonly modalSelector: string;
  readonly interiorId?: InteriorId;
  readonly npcId?: string;
  readonly npcPos?: { readonly x: number; readonly y: number };
  readonly exitPos?: { readonly x: number; readonly y: number };
  readonly choiceText?: string;
}): Promise<void> {
  if (opts.interiorId && opts.npcPos && opts.choiceText) {
    await enterHeroInterior(page, { ...opts, modal: opts.modalSelector }, opts.project);
    if (opts.npcId) await teleportToPatrolNpc(page, opts.npcId);
    else await teleportPlayer(page, opts.npcPos);
    await openNpcChoiceModal(page, { project: opts.project, choiceText: opts.choiceText, modalSelector: opts.modalSelector, npcId: opts.npcId });
    return;
  }
  if (opts.choiceText) {
    if (opts.npcId) await teleportToPatrolNpc(page, opts.npcId);
    else await teleportPlayer(page, { x: opts.x, y: opts.y });
    await openNpcChoiceModal(page, { project: opts.project, choiceText: opts.choiceText, modalSelector: opts.modalSelector, npcId: opts.npcId });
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

const RELOAD_TIMEOUT_MS = process.env.CI ? 30_000 : 15_000;

export async function reloadAndReenterWorld(page: Page): Promise<void> {
  await page.reload({ waitUntil: "domcontentloaded" });
  const backdrop = page.locator(".ow-title-backdrop");
  await expect(backdrop).toBeVisible({ timeout: RELOAD_TIMEOUT_MS });
  await page.locator(".ow-title-enter").click();
  await expect(backdrop).toBeHidden({ timeout: RELOAD_TIMEOUT_MS });
  await expect(page.locator("#app canvas").first()).toBeVisible({ timeout: RELOAD_TIMEOUT_MS });
  await assertDiagHealthy(page);
  await waitAnimationFrames(page, 2);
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
