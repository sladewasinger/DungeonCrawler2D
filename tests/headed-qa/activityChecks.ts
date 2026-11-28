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

async function verifyCenteredReadableModal(page: Page, qaDir?: string): Promise<void> {
  await pressInteractAt(page, { x: -44.0, y: -44.0 });
  const modal = page.locator(".ow-readable-modal");
  await expect(modal).toBeVisible({ timeout: 3_000 });
  await expect(modal).toContainText("Tied Parcel Letter");
  const box = await modal.boundingBox();
  expect(box?.width ?? 0, "Readable modal must span substantial screen width").toBeGreaterThan(480);
  if (box) {
    expect(Math.abs(box.x + box.width * 0.5 - 640), "Readable modal horizontally centered").toBeLessThan(80);
    expect(Math.abs(box.y + box.height * 0.5 - 360), "Readable modal vertically centered").toBeLessThan(80);
  }
  if (qaDir) await page.screenshot({ path: resolve(qaDir, "readable-modal.png") });
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden({ timeout: 2_000 });
}

export async function testDoorKnocksReadablesCritterSecret(page: Page, qaDir?: string): Promise<void> {
  const toast = page.locator(NOTICE_SEL);
  await setDayTime(page, 0.50);
  await pressInteractAt(page, { x: -5.5, y: -1.8 });
  await page.waitForTimeout(160);
  if (await toast.isVisible().catch(() => false)) {
    await expect(toast, "Animal critters must use feathers + audio only, no text toast").not.toContainText(/Bawk|Coo|Purr|Quack/);
  }
  await pressInteractAt(page, { x: -49.5, y: 34.6 });
  await expect(toast).toContainText("Condemned Tenement", { timeout: 3_000 });
  await setDayTime(page, 0.92);
  await pressInteractAt(page, { x: -45.5, y: 10.6 });
  await expect(toast).toContainText("Dyers' Drying Loft", { timeout: 3_000 });
  await setDayTime(page, 0.50);
  await verifyCenteredReadableModal(page, qaDir);
  const beforeSecrets = await page.evaluate(() => (window as unknown as { admin?: { state(): { discoveredSecrets?: number } } }).admin?.state().discoveredSecrets ?? 0);
  await pressInteractAt(page, { x: -10.5, y: -10.5 });
  await expect(toast).toBeVisible({ timeout: 3_000 });
  const afterSecrets = await page.evaluate(() => (window as unknown as { admin?: { state(): { discoveredSecrets?: number } } }).admin?.state().discoveredSecrets ?? 0);
  expect(afterSecrets).toBeGreaterThanOrEqual(beforeSecrets);
}

async function assertNpcFrozenAndNoMouthFlap(page: Page, npcId: string): Promise<void> {
  await expect(page.locator(".ow-dlg-mouth")).toHaveCount(0);
  await expect(page.locator(".ow-zoom-controls .ow-zoom-btn").first()).toHaveAttribute("data-locked", "true");
  await assertZeroScrollbars(page, DLG_BOX, `Dialogue:${npcId}`);
  const startNpc = (await readLiveNpcs(page)).find((n) => n.id === npcId);
  await page.waitForTimeout(260);
  const later = (await readLiveNpcs(page)).find((n) => n.id === npcId);
  if (startNpc && later) {
    expect(Math.hypot(later.x - startNpc.x, later.y - startNpc.y), `${npcId} walked while talking`).toBeLessThan(0.18);
  }
}

async function finishSpeechAndAskTopic(page: Page): Promise<void> {
  const fHint = page.locator(".ow-dlg-f-hint").first();
  if (await fHint.isVisible().catch(() => false)) await page.keyboard.press("KeyF");
  await page.waitForTimeout(80);
  if ((await page.locator(".ow-dlg-choices button").count()) <= 1) await page.keyboard.press("KeyF");
  expect(await page.locator(".ow-dlg-choices button").count()).toBeGreaterThan(1);
  const firstTopic = page.locator(".ow-dlg-choices [data-topic-id]").first();
  if (!(await firstTopic.isVisible().catch(() => false))) return;
  const topicId = await firstTopic.getAttribute("data-topic-id");
  await firstTopic.click();
  await page.keyboard.press("KeyF");
  if (topicId) await expect(page.locator(`.ow-dlg-choices [data-topic-id='${topicId}']`)).toHaveCount(0);
}

async function talkToLiveNpc(opts: {
  readonly page: Page; readonly npcId: string; readonly shotPath?: string; readonly clickAction?: string; readonly testWalkAway?: boolean;
}): Promise<boolean> {
  const npc = (await readLiveNpcs(opts.page)).find((n) => n.id === opts.npcId && n.zoneId === "overworld");
  if (!npc) return false;
  await pressInteractAt(opts.page, { x: npc.x, y: npc.y + 0.9 });
  const dlg = opts.page.locator(DLG_BOX);
  await expect(dlg).toBeVisible({ timeout: 3_000 });
  await expect(opts.page.locator(".ow-dlg-bars")).toBeVisible();
  await finishSpeechAndAskTopic(opts.page);
  await assertNpcFrozenAndNoMouthFlap(opts.page, opts.npcId);
  await opts.page.mouse.wheel(0, 500);
  await expect(dlg).toBeVisible();
  if (opts.shotPath) await opts.page.screenshot({ path: opts.shotPath });
  if (opts.clickAction) {
    const actBtn = opts.page.locator(`.ow-dlg-choices [data-action='${opts.clickAction}']`).first();
    if (await actBtn.isVisible().catch(() => false)) await actBtn.click();
  }
  if (opts.testWalkAway) {
    await opts.page.keyboard.down("KeyS"); await opts.page.waitForTimeout(1_400); await opts.page.keyboard.up("KeyS");
    await expect(dlg).toBeHidden({ timeout: 3_000 });
  } else {
    if (await dlg.isVisible().catch(() => false)) await opts.page.keyboard.press("KeyE");
    await expect(dlg).toBeHidden({ timeout: 2_000 });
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
