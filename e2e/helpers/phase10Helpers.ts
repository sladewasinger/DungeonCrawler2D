/** Shared Playwright E2E helpers for Phase 10 Progression, Floor Bosses & DCC Countdown. */
import { expect, type Page } from "@playwright/test";

export const SEL_FLOOR_TIMER = "[data-testid='collapse-timer-hud']";
export const SEL_BOSS_BAR = "[data-testid='boss-health-bar']";
export const SEL_PROG_BADGE = "[data-testid='progression-badge']";
export const SEL_PERK_BANNER = "[data-testid='perk-draft-banner']";
export const SEL_PERK_MODAL = "[data-testid='perk-draft-modal']";

interface FloorAdminWin {
  admin?: {
    floor(sub: string, val?: number | string): void;
    tp(x: number, y: number): void;
    state(): {
      readonly floorState?: {
        readonly floorNumber: number;
        readonly remainingSec: number;
        readonly phase: string;
        readonly hardcore: boolean;
        readonly stairwellX: number;
        readonly stairwellY: number;
        readonly stairwellUnlocked: boolean;
      };
      readonly selfProgression?: {
        readonly level: number;
        readonly chosenPerks: readonly string[];
        readonly pendingDraftChoices?: readonly string[];
      };
      readonly bossHud?: {
        readonly hp: number;
        readonly maxHp: number;
        readonly phase: number;
      };
    };
  };
}

export async function runFloorAdmin(page: Page, sub: string, val?: number | string): Promise<void> {
  await page.evaluate((p) => { (window as unknown as FloorAdminWin).admin?.floor(p.sub, p.val); }, { sub, val });
}

export async function readFloorAdminState(page: Page) {
  return page.evaluate(() => (window as unknown as FloorAdminWin).admin?.state() ?? {});
}

export async function assertProgressionWidgetsFit(page: Page): Promise<void> {
  const vp = page.viewportSize() ?? { width: 1280, height: 720 };
  for (const sel of [SEL_FLOOR_TIMER, SEL_PROG_BADGE]) {
    const loc = page.locator(sel);
    if (!(await loc.isVisible())) continue;
    const box = await loc.boundingBox();
    expect(box, `Missing boundingBox for ${sel}`).not.toBeNull();
    if (!box) continue;
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.y).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
  }
}

async function computeCanvasAimPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = await page.locator("#app canvas").first().boundingBox();
  if (!box) return { x: 400, y: 216 };
  return { x: box.x + box.width * 0.5, y: box.y + box.height * 0.36 };
}

async function swingOnce(page: Page, project: string, aim: { x: number; y: number }): Promise<void> {
  if (project === "mobile") {
    await page.locator(".ow-atk-btn").click();
  } else {
    await page.mouse.click(aim.x, aim.y);
  }
  await page.waitForTimeout(260);
}

export async function attackBossUntil(
  page: Page,
  opts: { readonly project: string; readonly predicate: (s: Awaited<ReturnType<typeof readFloorAdminState>>) => boolean; readonly maxSwings?: number },
): Promise<void> {
  const limit = opts.maxSwings ?? 34;
  const aim = await computeCanvasAimPoint(page);
  for (let i = 0; i < limit; i++) {
    const st = await readFloorAdminState(page);
    if (opts.predicate(st)) return;
    if (opts.project === "mobile") {
      const role = await page.locator(".ow-atk-btn").getAttribute("data-role").catch(() => null);
      if (role === "interact") { await page.waitForTimeout(260); continue; }
    }
    await swingOnce(page, opts.project, aim);
  }
  const finalState = await readFloorAdminState(page);
  expect(opts.predicate(finalState), `Boss predicate failed after ${limit} swings: ${JSON.stringify(finalState)}`).toBe(true);
}
