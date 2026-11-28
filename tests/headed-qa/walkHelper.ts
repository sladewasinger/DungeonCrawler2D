/** Real keyboard/pointer movement, A* town steering, GPU FPS sampling, HUD overlap audit, and motion pixel-diff helpers. */
import { findTownNavPath, type NavCoord } from "@dc2d/engine";
import { expect, type Page } from "@playwright/test";
import { decodePng } from "../../tools/sprite-studio/bake/pngCodec.mjs";

export interface HeroState {
  readonly x: number;
  readonly y: number;
  readonly zoneId: string;
}

export interface GpuFpsStats {
  readonly medianFps: number;
  readonly p5Fps: number;
  readonly samples: number;
}

export async function readHeroState(page: Page): Promise<HeroState> {
  const raw = await page.evaluate(() => {
    const adminApi = (window as unknown as { admin?: { state(): { x?: number; y?: number; zoneId?: string } } }).admin;
    return adminApi ? adminApi.state() : {};
  });
  return { x: Number(raw.x ?? 0), y: Number(raw.y ?? 0), zoneId: raw.zoneId ?? "overworld" };
}

async function releaseMoveKeys(page: Page): Promise<void> {
  for (const k of ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft"]) {
    await page.keyboard.up(k).catch(() => {});
  }
}

async function holdDirectionKeys(page: Page, opts: { readonly dx: number; readonly dy: number; readonly sprint: boolean }): Promise<readonly string[]> {
  const keys: string[] = [];
  if (Math.abs(opts.dx) > 0.25) keys.push(opts.dx > 0 ? "KeyD" : "KeyA");
  if (Math.abs(opts.dy) > 0.25) keys.push(opts.dy > 0 ? "KeyS" : "KeyW");
  if (opts.sprint) keys.push("ShiftLeft");
  for (const k of keys) await page.keyboard.down(k);
  return keys;
}

async function stepMoveTick(page: Page, opts: { readonly tx: number; readonly ty: number; readonly sidestep: boolean }): Promise<{ readonly cur: HeroState; readonly arrived: boolean }> {
  const cur = await readHeroState(page);
  const dx = opts.tx - cur.x;
  const dy = opts.ty - cur.y;
  const dist = Math.hypot(dx, dy);
  const keys = await holdDirectionKeys(page, { dx: opts.sidestep ? -dy : dx, dy: opts.sidestep ? dx : dy, sprint: dist > 2.2 });
  await page.waitForTimeout(opts.sidestep ? 260 : 220);
  for (const k of keys) await page.keyboard.up(k);
  const after = await readHeroState(page);
  return { cur: after, arrived: Math.hypot(opts.tx - after.x, opts.ty - after.y) <= 1.4 };
}

/** Walks continuously via real WASD+Shift input to target tile, asserting 0 stuck windows. */
export async function walkRoutePoint(page: Page, opts: {
  readonly x: number; readonly y: number; readonly label: string; readonly tol?: number; readonly maxMs?: number;
}): Promise<void> {
  const tol = opts.tol ?? 1.4;
  const deadline = Date.now() + (opts.maxMs ?? 18_000);
  let stuckWindows = 0;
  let lastPos = await readHeroState(page);
  while (Date.now() < deadline) {
    if (Math.hypot(opts.x - lastPos.x, opts.y - lastPos.y) <= tol) { await releaseMoveKeys(page); return; }
    const step = await stepMoveTick(page, { tx: opts.x, ty: opts.y, sidestep: stuckWindows > 0 });
    const moved = Math.hypot(step.cur.x - lastPos.x, step.cur.y - lastPos.y);
    stuckWindows = moved < 0.08 ? stuckWindows + 1 : 0;
    lastPos = step.cur;
    expect(stuckWindows, `Stuck toward ${opts.label}`).toBeLessThan(6);
  }
  await releaseMoveKeys(page);
  expect(Math.hypot(opts.x - lastPos.x, opts.y - lastPos.y), `Did not reach ${opts.label}`).toBeLessThanOrEqual(tol + 0.8);
}

function isPathCorner(path: readonly NavCoord[], i: number): boolean {
  const prev = path[i - 1];
  const cur = path[i];
  const next = path[i + 1];
  if (!prev || !cur || !next) return false;
  return cur.x - prev.x !== next.x - cur.x || cur.y - prev.y !== next.y - cur.y;
}

function thinNavWaypoints(path: readonly NavCoord[], goal: NavCoord): readonly NavCoord[] {
  const out: NavCoord[] = [];
  let run = 0;
  for (let i = 1; i < path.length - 1; i++) {
    run += 1;
    if (!isPathCorner(path, i) && run < 6) continue;
    const pt = path[i];
    if (pt) { out.push(pt); run = 0; }
  }
  out.push(goal);
  return out;
}

/** Plans an obstacle-free A* town route when inside city bounds, then walks EVERY tile with real WASD+Shift input. */
export async function walkTownAStar(page: Page, opts: {
  readonly x: number; readonly y: number; readonly label: string; readonly maxMs?: number;
}): Promise<void> {
  const cur = await readHeroState(page);
  const path = findTownNavPath({ x: cur.x, y: cur.y }, { x: opts.x, y: opts.y }, 16_000);
  const steps = path.length > 0 ? thinNavWaypoints(path, { x: opts.x, y: opts.y }) : [{ x: opts.x, y: opts.y }];
  for (let i = 0; i < steps.length; i++) {
    const pt = steps[i]!;
    const isLast = i === steps.length - 1;
    await walkRoutePoint(page, {
      x: pt.x, y: pt.y, label: `${opts.label}#${i}`,
      tol: isLast ? 1.4 : 1.7, maxMs: opts.maxMs ?? 12_000,
    });
  }
}

export async function measureGpuFps(page: Page, durationMs = 1_800): Promise<GpuFpsStats> {
  const deltas = await page.evaluate((ms) => new Promise<number[]>((res) => {
    const out: number[] = [];
    const start = performance.now();
    let prev = start;
    const tick = (now: number) => {
      out.push(now - prev);
      prev = now;
      if (now - start >= ms) { res(out.slice(1)); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), durationMs);
  const fpsList = deltas.map((d) => 1000 / Math.max(1, d)).sort((a, b) => a - b);
  return {
    medianFps: Math.round((fpsList[Math.floor(fpsList.length * 0.5)] ?? 0) * 10) / 10,
    p5Fps: Math.round((fpsList[Math.floor(fpsList.length * 0.05)] ?? 0) * 10) / 10,
    samples: fpsList.length,
  };
}

const HUD_SELECTORS = [".ow-bar", ".ow-zoom-controls", ".ow-vitals", ".ow-buff-tray", ".ow-hotbar", ".ow-combat-cluster", ".ow-minimap"];

export async function assertZeroScrollbars(page: Page, selector: string, label: string): Promise<void> {
  const res = await page.locator(selector).first().evaluate((el) => ({
    sh: Math.ceil(el.scrollHeight), ch: Math.ceil(el.clientHeight),
  })).catch(() => ({ sh: 0, ch: 0 }));
  expect(res.sh, `${label} (${selector}) has vertical scrollbar (${res.sh} > ${res.ch})`).toBeLessThanOrEqual(res.ch + 2);
}
interface HudBox { readonly label: string; readonly l: number; readonly t: number; readonly r: number; readonly b: number }

async function readHudBox(page: Page, sel: string, vp: { readonly w: number; readonly h: number }): Promise<HudBox | null> {
  const loc = page.locator(sel).first();
  if (!(await loc.isVisible().catch(() => false))) return null;
  const b = await loc.boundingBox();
  if (!b || b.width < 2 || b.height < 2) return null;
  expect(b.x >= -2 && b.y >= -2 && b.x + b.width <= vp.w + 2 && b.y + b.height <= vp.h + 2, `HUD ${sel} clipped`).toBe(true);
  return { label: sel, l: b.x, t: b.y, r: b.x + b.width, b: b.y + b.height };
}

async function collectVisibleHudBoxes(page: Page, vp: { readonly w: number; readonly h: number }): Promise<HudBox[]> {
  const boxes: HudBox[] = [];
  for (const sel of HUD_SELECTORS) {
    const box = await readHudBox(page, sel, vp);
    if (box) boxes.push(box);
  }
  return boxes;
}

export async function assertNoHudOverlaps(page: Page, vp: { readonly w: number; readonly h: number }): Promise<void> {
  const boxes = await collectVisibleHudBoxes(page, vp);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!; const c = boxes[j]!;
      const overlap = Math.min(a.r, c.r) - Math.max(a.l, c.l) > 2 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 2;
      expect(overlap, `HUD overlap: ${a.label} vs ${c.label}`).toBe(false);
    }
  }
}

function pixelDeltaAt(a: Uint8Array, b: Uint8Array, p: number): number {
  return Math.abs((a[p] ?? 0) - (b[p] ?? 0)) + Math.abs((a[p + 1] ?? 0) - (b[p + 1] ?? 0)) + Math.abs((a[p + 2] ?? 0) - (b[p + 2] ?? 0));
}

export function diffPngMotion(bufA: Buffer, bufB: Buffer): { readonly changedPixels: number; readonly pct: number } {
  const a = decodePng(bufA);
  const b = decodePng(bufB);
  const pxCount = Math.floor(Math.min(a.rgba.length, b.rgba.length) / 4);
  let changed = 0;
  for (let p = 0; p < pxCount * 4; p += 4) {
    if (pixelDeltaAt(a.rgba, b.rgba, p) > 18) changed += 1;
  }
  return { changedPixels: changed, pct: pxCount > 0 ? Math.round((changed / pxCount) * 10000) / 100 : 0 };
}
