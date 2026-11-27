/** Local-only Headed Chrome Havenhold live playthrough, FPS, gameplay & day/dusk/night capture suite. */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { CITY_VIEWPOINT_IDS, cityAnchor } from "@dc2d/content";
import { INTERIOR_SPECS, type InteriorId } from "@dc2d/engine";
import { expect, test, type Page } from "@playwright/test";
import { attachRuntimeGuards, enterOverworld } from "../../e2e/helpers/gameHarness.js";
import { authenticateAndGiveItems, teleportPlayer } from "../../e2e/helpers/phase8Helpers.js";
import {
  assertInteriorExitVoidClamp, setDayTime, testBaywalkPlantersAndBuntingShots,
  testDoorKnocksReadablesCritterSecret, testFiveNpcDialoguesAndServices,
  testWorldAnchoredPromptAndSurvival, testWorldMap,
} from "./activityChecks.js";
import { testDesktopAndMobileUxSuite } from "./uxAndHudChecks.js";
import {
  assertNoHudOverlaps, diffPngMotion, measureGpuFps, readHeroState, walkRoutePoint, walkTownAStar,
} from "./walkHelper.js";

const QA_DIR = resolve(process.cwd(), "artifacts/headed-qa");
const VP_DIR = resolve(QA_DIR, "viewpoints");
const ID_GUILD: InteriorId = "interior:guild";

const WALK_TOUR: readonly { readonly label: string; readonly x: number; readonly y: number; readonly direct?: boolean }[] = [
  { label: "lantern-market", x: -10, y: -4 },
  { label: "anvil-row", x: -38, y: -8 },
  { label: "mill-gate-exit", x: -60, y: -7.5 },
  { label: "wilderness-west-26", x: -88, y: -7.5, direct: true },
  { label: "mill-gate-return", x: -56, y: -7.5, direct: true },
  { label: "hearthstone-row", x: -40, y: -43 },
  { label: "civic-heights-plaza", x: -1.5, y: -41 },
  { label: "bell-tower-overlook", x: 10, y: -38 },
  { label: "garrison-gate", x: 44, y: -58 },
  { label: "wilderness-north-26", x: 44, y: -88, direct: true },
  { label: "garrison-return", x: 44, y: -52, direct: true },
  { label: "canal-towpath", x: -6, y: -29 },
  { label: "grand-arch-bridge", x: -1.5, y: -25.5 },
  { label: "canalside-footbridge", x: 17.5, y: -26 },
  { label: "canalside-quay", x: 32, y: -10 },
  { label: "the-sump", x: 0, y: 26 },
  { label: "sewer-grate", x: -22, y: 39.5 },
  { label: "bridge-gate", x: -11.5, y: 48 },
  { label: "wilderness-south-26", x: -11.5, y: 88, direct: true },
  { label: "bridge-gate-return", x: -11.5, y: 44, direct: true },
  { label: "town-center-return", x: 0, y: 0 },
];

async function setHudHidden(page: Page, hide: boolean): Promise<void> {
  await page.evaluate((h) => {
    document.getElementById("__qa_hide_hud")?.remove();
    if (!h) return;
    const s = document.createElement("style");
    s.id = "__qa_hide_hud";
    s.textContent = "body * { visibility: hidden !important; } #app canvas { visibility: visible !important; }";
    document.head.appendChild(s);
  }, hide);
}

async function inspectGuildHallExtras(page: Page): Promise<void> {
  const compass = (await page.locator(".ow-compass-coords").innerText()).trim();
  expect(compass).toContain("Guild Hall");
  expect(compass).not.toMatch(/Havenhold|Newbury|Safe|Vault/);
  await walkRoutePoint(page, { x: 4.5, y: 5.6, label: "guild-bounty-board", tol: 1.4, maxMs: 5_000 });
  await page.keyboard.press("KeyE");
  const board = page.locator(".ow-bounty-board");
  await expect(board).toBeVisible({ timeout: 3_000 });
  const box = await board.boundingBox();
  expect(box?.height ?? 0, "Full-screen Bounty Board height").toBeGreaterThanOrEqual(420);
  await page.screenshot({ path: resolve(QA_DIR, "bounty-board.png") });
  await page.keyboard.press("Escape");
  await expect(board).toBeHidden({ timeout: 2_000 });
}

async function testPocketInteriors(page: Page): Promise<void> {
  const interiors: readonly { readonly id: InteriorId; readonly doorX: number; readonly doorY: number; readonly file: string }[] = [
    { id: "interior:tavern", doorX: 31, doorY: -11, file: "interior-tavern.png" },
    { id: "interior:blacksmith", doorX: -47, doorY: -11, file: "interior-blacksmith.png" },
    { id: ID_GUILD, doorX: -2, doorY: -46, file: "interior-guild.png" },
  ];
  for (const spot of interiors) {
    const spec = INTERIOR_SPECS[spot.id];
    await teleportPlayer(page, { x: spot.doorX + 0.5, y: spot.doorY + 0.5 });
    await page.waitForTimeout(160);
    await page.keyboard.press("KeyE");
    await expect.poll(async () => (await readHeroState(page)).zoneId, { timeout: 4_000 }).toBe(spot.id);
    await walkRoutePoint(page, { x: spec.width * 0.5, y: spec.height * 0.52, label: `${spot.file}-inside`, tol: 1.6, maxMs: 6_000 });
    await page.screenshot({ path: resolve(QA_DIR, spot.file) });
    if (spot.id === ID_GUILD) await inspectGuildHallExtras(page);
    await walkRoutePoint(page, { x: spec.exitX, y: spec.exitY - 0.5, label: `${spot.file}-exit`, tol: 1.5, maxMs: 6_000 });
    await assertInteriorExitVoidClamp(page, spec);
    await page.keyboard.press("KeyE");
    await expect.poll(async () => (await readHeroState(page)).zoneId, { timeout: 4_000 }).toBe("overworld");
    if (spot.id === ID_GUILD) {
      await expect(page.locator(".ow-discovery-toast.visible")).toContainText("Returned to Newbury");
    }
  }
}

async function testOutdoorStallsDiagonalAndTrees(page: Page): Promise<void> {
  const outdoor = (await page.locator(".ow-compass-coords").innerText()).trim();
  expect(outdoor).toContain("Newbury");
  expect(outdoor).not.toContain("Havenhold");
  await teleportPlayer(page, { x: -17.5, y: -3.5 });
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1_400); await page.keyboard.up("KeyW");
  expect((await readHeroState(page)).y, "Former walk-in bakery must be solid").toBeGreaterThan(-5.8);
  await page.screenshot({ path: resolve(QA_DIR, "outdoor-stalls.png") });
  await teleportPlayer(page, { x: -39.5, y: 24.5 });
  await walkRoutePoint(page, { x: -33.5, y: 22.0, label: "diagonal-wall", tol: 1.5, maxMs: 5_000 });
  await page.screenshot({ path: resolve(QA_DIR, "diagonal-wall.png") });
  await teleportPlayer(page, { x: -29.0, y: -42.5 });
  await page.waitForTimeout(160);
  await teleportPlayer(page, { x: -29.0, y: -45.5 });
  await page.waitForTimeout(160);
  await page.screenshot({ path: resolve(QA_DIR, "tree-ysort.png") });
  await teleportPlayer(page, { x: -13.0, y: -23.5 });
  await page.waitForTimeout(260);
  await page.screenshot({ path: resolve(QA_DIR, "occlusion-behind.png") });
}

async function runWalkTour(page: Page): Promise<void> {
  for (const wp of WALK_TOUR) {
    if (wp.direct) await walkRoutePoint(page, wp);
    else await walkTownAStar(page, wp);
  }
}

async function captureAllViewpoints(page: Page): Promise<{ id: string; pct: number; changedPixels: number }[]> {
  const motionResults: { id: string; pct: number; changedPixels: number }[] = [];
  const phases: readonly [string, number][] = [["dawn", 0.12], ["noon", 0.50], ["dusk", 0.73], ["night", 0.92]];
  for (let i = 0; i < CITY_VIEWPOINT_IDS.length; i++) {
    const [x, y] = cityAnchor(CITY_VIEWPOINT_IDS[i] ?? "view.marketPlaza");
    const code = `V${String(i + 1).padStart(2, "0")}`;
    await teleportPlayer(page, { x, y });
    await page.waitForTimeout(180);
    await setHudHidden(page, true);
    for (const [label, ph] of phases) {
      await setDayTime(page, ph);
      const buf = await page.screenshot({ path: resolve(VP_DIR, `${code}-${label}.png`) });
      if (label === "noon" && (code === "V01" || code === "V04")) {
        await page.waitForTimeout(450);
        motionResults.push({ id: `${code}-${label}`, ...diffPngMotion(buf, await page.screenshot()) });
      }
    }
    await setHudHidden(page, false);
  }
  return motionResults;
}

test.describe("Havenhold Headed Chrome Full QA", () => {
  test("desktop continuous walk, interiors, dialogue, FPS & 12-viewpoint captures", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop-qa", "Desktop full tour");
    mkdirSync(VP_DIR, { recursive: true });
    const guards = attachRuntimeGuards(page);
    await enterOverworld(page, "HeadedTester");
    await authenticateAndGiveItems(page, [["cooked-meat", 2]]);
    await setDayTime(page, 0.50);

    await assertNoHudOverlaps(page, { w: 1280, h: 720 });
    const fps = await measureGpuFps(page, 1_500);
    expect(fps.medianFps, `Median FPS ${fps.medianFps} < 58`).toBeGreaterThanOrEqual(58);
    expect(fps.p5Fps, `p5 FPS ${fps.p5Fps} < 50`).toBeGreaterThanOrEqual(50);

    await testDesktopAndMobileUxSuite(page, QA_DIR, false);
    await testWorldAnchoredPromptAndSurvival(page, QA_DIR);
    await testBaywalkPlantersAndBuntingShots(page, QA_DIR);
    await runWalkTour(page);
    await testPocketInteriors(page);
    await testOutdoorStallsDiagonalAndTrees(page);
    await testDoorKnocksReadablesCritterSecret(page, QA_DIR);
    await testFiveNpcDialoguesAndServices(page, QA_DIR);
    await testWorldMap(page, QA_DIR);
    const motionResults = await captureAllViewpoints(page);
    writeFileSync(resolve(QA_DIR, "motion-report.json"), `${JSON.stringify({ fps, motionResults }, null, 2)}\n`);
    guards.assertClean();
  });

  test("mobile layout, touch sanity & FPS pass", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile-qa", "Mobile sanity");
    mkdirSync(QA_DIR, { recursive: true });
    const guards = attachRuntimeGuards(page);
    await enterOverworld(page, "MobileQA");
    await testDesktopAndMobileUxSuite(page, QA_DIR, true);
    const fps = await measureGpuFps(page, 1_200);
    expect(fps.medianFps, `Mobile FPS ${fps.medianFps} < 45`).toBeGreaterThanOrEqual(45);
    await page.screenshot({ path: resolve(QA_DIR, "mobile-spawn.png") });
    guards.assertClean();
  });
});
