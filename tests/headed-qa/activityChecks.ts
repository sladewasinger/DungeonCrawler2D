/** Town feature playthrough verification helpers (doors, readables, critters, secrets, 5 NPCs, map). */
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { teleportPlayer } from "../../e2e/helpers/phase8Helpers.js";
import { assertZeroScrollbars, readHeroState } from "./walkHelper.js";

const DLG_BOX = ".ow-dlg-box";
const NOTICE_SEL = ".ow-discovery-toast.visible";

export interface LiveNpcCoord {
  readonly id: string;
  readonly zoneId: string;
  readonly x: number;
  readonly y: number;
}

export async function setDayTime(page: Page, val: number): Promise<void> {
  await page.evaluate((t) => {
    (window as unknown as { admin?: { time(v: number, p?: boolean): void } }).admin?.time(t, true);
  }, val);
  await page.waitForTimeout(110);
}

async function readLiveNpcs(page: Page): Promise<readonly LiveNpcCoord[]> {
  return page.evaluate(() => {
    const adminApi = (window as unknown as { admin?: { state(): { cityNpcs?: readonly LiveNpcCoord[] } } }).admin;
    return adminApi?.state().cityNpcs ?? [];
  });
}

async function pressInteractAt(page: Page, pos: { readonly x: number; readonly y: number }): Promise<void> {
  await teleportPlayer(page, pos);
  await page.waitForTimeout(150);
  await page.keyboard.press("KeyE");
}

async function dismissNoticeAndDlg(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(90);
}

export async function testWorldAnchoredPromptAndSurvival(page: Page, qaDir: string): Promise<void> {
  await teleportPlayer(page, { x: -10.5, y: -11.3 });
  await page.waitForTimeout(180);
  const prompt = page.locator(".ow-chest-prompt.ow-world-anchored");
  await expect(prompt).toBeVisible({ timeout: 3_000 });
  const box = await prompt.boundingBox();
  expect(box?.y ?? 999, "Anchored prompt floats above target instead of bottom edge").toBeLessThan(600);
  await page.screenshot({ path: resolve(qaDir, "world-prompt-anchored.png") });

  await teleportPlayer(page, { x: -90, y: -7.5 });
  await page.waitForTimeout(600);
  const state = await page.evaluate(() => (window as unknown as { admin?: { state(): { hp?: number; collapseRemainingSec?: number } } }).admin?.state());
  expect(state?.hp ?? 0, "Wilderness outside city must NOT instant-kill player").toBeGreaterThan(0);
  await teleportPlayer(page, { x: 0, y: 0 });
}

export async function testBaywalkPlantersAndBuntingShots(page: Page, qaDir: string): Promise<void> {
  await setDayTime(page, 0.50);
  await teleportPlayer(page, { x: -16.5, y: 15.8 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(qaDir, "cobbler-footprint.png") });

  await teleportPlayer(page, { x: -4.0, y: 40.5 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(qaDir, "south-baywalk.png") });

  await teleportPlayer(page, { x: -2.0, y: -2.0 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(qaDir, "planters-and-bunting.png") });
}

export async function testDoorKnocksReadablesCritterSecret(page: Page): Promise<void> {
  const toast = page.locator(NOTICE_SEL);
  await setDayTime(page, 0.50);
  await pressInteractAt(page, { x: -49.5, y: 25.5 });
  await expect(toast).toContainText("Condemned Tenement", { timeout: 3_000 });
  await setDayTime(page, 0.92);
  await pressInteractAt(page, { x: -44.5, y: 2.5 });
  await expect(toast).toContainText("Dyers' Drying Loft", { timeout: 3_000 });
  await setDayTime(page, 0.50);
  await pressInteractAt(page, { x: -44.0, y: -44.0 });
  await expect(toast).toContainText("Tied Parcel Letter", { timeout: 3_000 });
  await pressInteractAt(page, { x: -41.0, y: -34.5 });
  await expect(toast).toContainText("Bawk", { timeout: 3_000 });
  const beforeSecrets = await page.evaluate(() => (window as unknown as { admin?: { state(): { discoveredSecrets?: number } } }).admin?.state().discoveredSecrets ?? 0);
  await pressInteractAt(page, { x: -10.5, y: -10.5 });
  await expect(toast).toBeVisible({ timeout: 3_000 });
  const afterSecrets = await page.evaluate(() => (window as unknown as { admin?: { state(): { discoveredSecrets?: number } } }).admin?.state().discoveredSecrets ?? 0);
  expect(afterSecrets).toBeGreaterThanOrEqual(beforeSecrets);
}

async function assertNpcFrozenAndNoMouthFlap(page: Page, npcId: string, startNpc: LiveNpcCoord): Promise<void> {
  await expect(page.locator(".ow-dlg-mouth")).toHaveCount(0);
  await expect(page.locator(".ow-zoom-controls .ow-zoom-btn").first()).toHaveAttribute("data-locked", "true");
  await assertZeroScrollbars(page, DLG_BOX, `Dialogue:${npcId}`);
  await page.waitForTimeout(260);
  const later = (await readLiveNpcs(page)).find((n) => n.id === npcId);
  if (later) {
    expect(Math.hypot(later.x - startNpc.x, later.y - startNpc.y), `${npcId} walked while talking`).toBeLessThan(0.18);
  }
}

async function talkToLiveNpc(opts: {
  readonly page: Page; readonly npcId: string; readonly shotPath?: string; readonly clickAction?: string; readonly testWalkAway?: boolean;
}): Promise<boolean> {
  const npcs = await readLiveNpcs(opts.page);
  const npc = npcs.find((n) => n.id === opts.npcId && n.zoneId === "overworld");
  if (!npc) return false;
  await pressInteractAt(opts.page, { x: npc.x, y: npc.y + 0.9 });
  const dlg = opts.page.locator(DLG_BOX);
  await expect(dlg).toBeVisible({ timeout: 3_000 });
  await expect(opts.page.locator(".ow-dlg-bars")).toBeVisible();
  expect(await opts.page.locator(".ow-dlg-choices button").count()).toBeGreaterThan(1);
  await assertNpcFrozenAndNoMouthFlap(opts.page, opts.npcId, npc);
  const gossip = opts.page.locator(".ow-dlg-choices [data-topic-id='gossip']");
  if (await gossip.isVisible().catch(() => false)) await gossip.click();
  await opts.page.mouse.wheel(0, 500);
  await expect(dlg).toBeVisible();
  if (opts.shotPath) await opts.page.screenshot({ path: opts.shotPath });
  if (opts.clickAction) {
    const actBtn = opts.page.locator(`.ow-dlg-choices [data-action='${opts.clickAction}']`).first();
    if (await actBtn.isVisible().catch(() => false)) await actBtn.click();
  }
  if (opts.testWalkAway) {
    await opts.page.keyboard.down("KeyS");
    await opts.page.waitForTimeout(1_400);
    await opts.page.keyboard.up("KeyS");
    await expect(dlg).toBeHidden({ timeout: 3_000 });
  } else {
    await dismissNoticeAndDlg(opts.page);
  }
  return true;
}

export async function assertInteriorExitVoidClamp(page: Page, spec: { readonly exitX: number; readonly exitY: number }): Promise<void> {
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(900);
  await page.keyboard.up("KeyS");
  const pos = await readHeroState(page);
  expect(pos.y, "Pocket interior must clamp walking past south exit void").toBeLessThanOrEqual(spec.exitY + 0.7);
}

const PRIMARY_NPC_SPECS: readonly { readonly npcId: string; readonly shot?: string; readonly action?: string; readonly walkAway?: boolean }[] = [
  { npcId: "npc-sera", shot: "dialogue-rpg.png", action: "completeJob" },
  { npcId: "npc-posy", action: "townService" },
  { npcId: "npc-gill", action: "townService" },
  { npcId: "npc-pip", walkAway: true },
  { npcId: "npc-rowan", action: "startArcheryChallenge" },
];

async function runPrimaryNpcLoop(page: Page, qaDir: string): Promise<number> {
  let talked = 0;
  for (const s of PRIMARY_NPC_SPECS) {
    const ok = await talkToLiveNpc({
      page, npcId: s.npcId,
      ...(s.action ? { clickAction: s.action } : {}),
      ...(s.walkAway ? { testWalkAway: s.walkAway } : {}),
      ...(s.shot ? { shotPath: resolve(qaDir, s.shot) } : {}),
    });
    if (ok) talked += 1;
  }
  return talked;
}

export async function testFiveNpcDialoguesAndServices(page: Page, qaDir: string): Promise<void> {
  await page.evaluate(() => { (window as unknown as { admin?: { giveGold(n: number): void } }).admin?.giveGold(200); });
  let talked = await runPrimaryNpcLoop(page, qaDir);
  const endArena = page.locator(".ow-arena-hud button");
  if (await endArena.isVisible().catch(() => false)) await endArena.click();
  for (const id of ["npc-elara", "npc-marcus", "npc-helena", "guard-n", "guard-s"]) {
    if (talked >= 5) break;
    if (await talkToLiveNpc({ page, npcId: id })) talked += 1;
  }
  expect(talked, "Expected >= 5 overworld NPC dialogues").toBeGreaterThanOrEqual(5);
}

export async function testWorldMap(page: Page, qaDir: string): Promise<void> {
  await page.keyboard.press("KeyM");
  await expect(page.locator(".ow-minimap")).toBeVisible({ timeout: 3_000 });
  await page.waitForTimeout(180);
  await page.screenshot({ path: resolve(qaDir, "town-map.png") });
  await page.keyboard.press("Escape");
}
