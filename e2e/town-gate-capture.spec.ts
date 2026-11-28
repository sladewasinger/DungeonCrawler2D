/** Captures the 12 fixed Havenhold viewpoints x noon/22:00 x HUD on/off into artifacts/town-gates/<gate>/. */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { CITY_VIEWPOINT_IDS, cityAnchor } from "@dc2d/content";
import { expect, test, type Page } from "@playwright/test";
import { attachRuntimeGuards, enterOverworld, waitAnimationFrames } from "./helpers/gameHarness.js";
import { authenticateAndGiveItems, teleportPlayer } from "./helpers/phase8Helpers.js";
import { analyzePngEntropy } from "./helpers/pngEntropy.js";

const GATE_ID = process.env.TOWN_GATE ?? "";

interface TimePass {
  readonly label: "noon" | "2200";
  readonly value: string | number;
}

const TIME_PASSES: readonly TimePass[] = [
  { label: "noon", value: "day" },
  { label: "2200", value: 0.92 },
];

async function setHudHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hide) => {
    document.getElementById("__gate_hide_hud")?.remove();
    if (!hide) return;
    const s = document.createElement("style");
    s.id = "__gate_hide_hud";
    s.textContent = "body * { visibility: hidden !important; } #app canvas { visibility: visible !important; }";
    document.head.appendChild(s);
  }, hidden);
}

async function setWorldTime(page: Page, val: string | number): Promise<void> {
  await page.evaluate((t) => {
    (window as unknown as { admin?: { time(v: string | number, p?: boolean): void } }).admin?.time(t, true);
  }, val);
  await waitAnimationFrames(page, 2);
}

async function captureViewpointTime(opts: {
  readonly page: Page;
  readonly outDir: string;
  readonly prefix: string;
  readonly time: TimePass;
}): Promise<void> {
  await setWorldTime(opts.page, opts.time.value);
  await setHudHidden(opts.page, false);
  await opts.page.screenshot({ path: resolve(opts.outDir, `${opts.prefix}-${opts.time.label}-hud-on.png`) });
  await setHudHidden(opts.page, true);
  const cleanBuf = await opts.page.screenshot({ path: resolve(opts.outDir, `${opts.prefix}-${opts.time.label}-hud-off.png`) });
  await setHudHidden(opts.page, false);
  const stats = analyzePngEntropy(cleanBuf);
  expect(stats.nonBlank, `Blank capture for ${opts.prefix}-${opts.time.label}`).toBe(true);
}

test("capture Havenhold town gate viewpoints", async ({ page }, testInfo) => {
  test.skip(!GATE_ID, "Set TOWN_GATE (e.g. G1) to capture town gate screenshots");
  test.setTimeout(180_000);
  const guards = attachRuntimeGuards(page);
  const project = testInfo.project.name;
  const outDir = resolve(process.cwd(), "artifacts/town-gates", GATE_ID);
  mkdirSync(outDir, { recursive: true });

  await enterOverworld(page, `Gate_${GATE_ID}_${project}`);
  await authenticateAndGiveItems(page, []);

  for (let i = 0; i < CITY_VIEWPOINT_IDS.length; i++) {
    const id = CITY_VIEWPOINT_IDS[i] ?? "view.marketPlaza";
    const [x, y] = cityAnchor(id);
    const vCode = `V${String(i + 1).padStart(2, "0")}`;
    await teleportPlayer(page, { x, y });
    await waitAnimationFrames(page, 2);
    for (const time of TIME_PASSES) {
      await captureViewpointTime({ page, outDir, prefix: `${project}-${vCode}`, time });
    }
  }
  guards.assertClean();
});
