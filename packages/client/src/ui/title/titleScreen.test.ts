/** Unit tests for two-screen TitleScreen Landing/Appearance switching and popup Hair Color picker. */
import { DEFAULT_APPEARANCE } from "@dc2d/engine";
import { describe, expect, it, vi } from "vitest";
import { invalidateCharacterCacheKey, characterCacheKey } from "../../render/character/characterSprites.js";
import { TitleScreen } from "./titleScreen.js";

interface MockNode {
  tagName: string;
  id: string;
  className: string;
  textContent: string;
  type: string;
  value: string;
  src: string;
  alt: string;
  hidden: boolean;
  dataset: Record<string, string>;
  attrs: Record<string, string>;
  style: Record<string, string>;
  children: MockNode[];
  setAttribute(k: string, v: string): void;
  getAttribute(k: string): string | null;
  append(...nodes: MockNode[]): void;
  appendChild(node: MockNode): void;
  contains(node: unknown): boolean;
  addEventListener(ev: string, cb: (e: unknown) => void): void;
  dispatch(ev: string, payload?: unknown): void;
  click(): void;
  getBoundingClientRect(): { left: number; top: number; bottom: number; right: number; width: number; height: number };
}

function makeMockNode(tag: string): MockNode {
  const listeners = new Map<string, ((e: unknown) => void)[]>();
  const node: MockNode = {
    tagName: tag.toUpperCase(),
    id: "",
    className: "",
    textContent: "",
    type: "",
    value: "",
    src: "",
    alt: "",
    hidden: false,
    dataset: {},
    attrs: {},
    style: {},
    children: [],
    setAttribute(k, v) { node.attrs[k] = v; },
    getAttribute(k) { return node.attrs[k] ?? null; },
    append(...nodes) { node.children.push(...nodes); },
    appendChild(child) { node.children.push(child); },
    contains(target) { return target === node || node.children.some((c) => c.contains(target)); },
    addEventListener(ev, cb) {
      const list = listeners.get(ev) ?? [];
      list.push(cb);
      listeners.set(ev, list);
    },
    dispatch(ev, payload = { stopPropagation() {}, preventDefault() {} }) {
      for (const cb of listeners.get(ev) ?? []) cb(payload);
    },
    click() { node.dispatch("click"); },
    getBoundingClientRect: () => ({ left: 120, top: 200, bottom: 236, right: 260, width: 140, height: 36 }),
  };
  return node;
}

function findByClass(root: MockNode, cls: string): MockNode[] {
  const out: MockNode[] = [];
  if (root.className.split(/\s+/).includes(cls)) out.push(root);
  for (const child of root.children) out.push(...findByClass(child, cls));
  return out;
}

function setupDomEnv(hostname = "example.com") {
  const prevDoc = globalThis.document;
  const prevWin = (globalThis as { window?: unknown }).window;
  const prevImageData = (globalThis as { ImageData?: unknown }).ImageData;
  const fakeCtx = {
    imageSmoothingEnabled: false,
    fillStyle: "",
    fillRect() {},
    getImageData: (...args: number[]) => ({ data: new Uint8ClampedArray((args[2] ?? 0) * (args[3] ?? 0) * 4), width: args[2] ?? 0, height: args[3] ?? 0 }),
    putImageData() {},
  };
  const head = makeMockNode("head");
  const doc = {
    head,
    getElementById: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
    createElement: (tag: string) => (tag === "canvas"
      ? { width: 0, height: 0, getContext: () => fakeCtx, toDataURL: () => "data:image/png;base64,HERO" }
      : makeMockNode(tag)),
  } as unknown as Document;
  const win = {
    location: { hostname },
    innerWidth: 390,
    innerHeight: 844,
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  } as unknown as Window;
  globalThis.document = doc;
  (globalThis as { window: Window }).window = win;
  (globalThis as { ImageData?: unknown }).ImageData = class MockImageData {
    constructor(public readonly data: Uint8ClampedArray, public readonly width: number, public readonly height: number) {}
  };
  return () => {
    globalThis.document = prevDoc;
    (globalThis as { window?: unknown }).window = prevWin;
    (globalThis as { ImageData?: unknown }).ImageData = prevImageData;
  };
}

describe("TitleScreen two-screen mobile layout & popup hair color picker", () => {
  it("opens on Landing view, toggles to Edit Appearance view, and picks hair color via popup", () => {
    const cleanup = setupDomEnv();
    invalidateCharacterCacheKey(characterCacheKey(DEFAULT_APPEARANCE, { head: null, chest: null, legs: null, feet: null, offhand: null }));
    try {
      const host = makeMockNode("div");
      const onPreviewChange = vi.fn();
      const onEnterWorld = vi.fn();
      const screen = new TitleScreen(host as unknown as HTMLElement, {
        initialName: "Austin",
        initialAppearance: DEFAULT_APPEARANCE,
        onPreviewChange,
        onEnterWorld,
      });

      const landing = findByClass(host, "ow-title-landing-view")[0]!;
      const appearance = findByClass(host, "ow-title-appearance-view")[0]!;
      expect(landing.hidden).toBe(false);
      expect(appearance.hidden).toBe(true);

      findByClass(host, "ow-title-edit-btn")[0]!.click();
      expect(landing.hidden).toBe(true);
      expect(appearance.hidden).toBe(false);

      const appPortrait = findByClass(appearance, "ow-title-portrait-sm")[0]!;
      expect(appPortrait).toBeDefined();
      expect(appPortrait.hidden).toBe(false);
      expect(appPortrait.src).toContain("data:image/png");

      const trigger = findByClass(host, "ow-color-trigger")[0]!;
      const popover = findByClass(host, "ow-color-popover")[0]!;
      expect(popover.hidden).toBe(true);

      trigger.click();
      expect(popover.hidden).toBe(false);
      const swatches = findByClass(popover, "ow-color-pop-swatch");
      expect(swatches.length).toBeGreaterThan(5);
      swatches[3]!.click();

      expect(popover.hidden).toBe(true);
      expect(onPreviewChange).toHaveBeenCalledTimes(1);

      findByClass(host, "ow-title-done")[0]!.click();
      expect(landing.hidden).toBe(false);
      expect(appearance.hidden).toBe(true);

      findByClass(host, "ow-title-enter")[0]!.click();
      expect(onEnterWorld).toHaveBeenCalledTimes(1);
      expect(findByClass(host, "ow-reset-world-btn")).toHaveLength(0);
      screen.dismiss();
      expect(screen.isOpen()).toBe(false);
    } finally {
      cleanup();
    }
  });

  it("shows Reset Local World button only on localhost origins and triggers after confirm", () => {
    const cleanup = setupDomEnv("localhost");
    invalidateCharacterCacheKey(characterCacheKey(DEFAULT_APPEARANCE, { head: null, chest: null, legs: null, feet: null, offhand: null }));
    try {
      const host = makeMockNode("div");
      const onResetLocalWorld = vi.fn();
      new TitleScreen(host as unknown as HTMLElement, {
        initialName: "Austin",
        initialAppearance: DEFAULT_APPEARANCE,
        onPreviewChange: vi.fn(),
        onEnterWorld: vi.fn(),
        onResetLocalWorld,
      });
      const resetBtns = findByClass(host, "ow-reset-world-btn");
      expect(resetBtns).toHaveLength(1);
      resetBtns[0]!.click();
      expect(onResetLocalWorld).not.toHaveBeenCalled();
      resetBtns[0]!.click();
      expect(onResetLocalWorld).toHaveBeenCalledTimes(1);
    } finally {
      cleanup();
    }
  });
});
