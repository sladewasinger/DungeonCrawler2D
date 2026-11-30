/** Unit tests for Kid Mode auto-aim cone, custom cursor modes, hand lantern socket, and facing-weighted prompts. */
import { WorldChunkCache } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { createDefaultPlayer } from "../net/worldPrediction.js";
import { playerLanternSocketWorldPos } from "../render/world/sceneHelpers.js";
import { resolveWorldInteractPrompt } from "../ui/discovery/poiPromptHelper.js";
import { resolveGameCursorMode } from "../ui/dom/gameCursor.js";
import { InputController } from "./controller.js";
import { KidAndGamepadTracker, resolveKidConeAutoAim } from "./kidAndGamepadInput.js";

describe("Milestone 2 Kid Mode, Cursor, Lantern Socket & Facing Prompts", () => {
  it("activates Kid Mode on Arrow keys, disables on WASD, and auto-aims within 150-degree forward cone", () => {
    const tracker = new KidAndGamepadTracker();
    expect(tracker.isKidModeActive()).toBe(false);
    tracker.recordKeyDown("ArrowRight");
    expect(tracker.isKidModeActive()).toBe(true);
    tracker.recordKeyDown("KeyW");
    expect(tracker.isKidModeActive()).toBe(false);

    const local = { ...createDefaultPlayer("p1"), x: 10, y: 10, facingX: 1, facingY: 0 };
    const aim = resolveKidConeAutoAim({
      local,
      facing: { x: 1, y: 0 },
      isBowHeld: true,
      entities: [
        { id: "behind", kind: "slime", substance: "slime", x: 8.5, y: 10, elevation: 0, hp: 20, maxHp: 20, facingX: 1, facingY: 0, hitTimer: 0, staggerTimer: 0, bleedTimer: 0, telegraphProgress: 0, aiState: "idle" },
        { id: "front", kind: "wolf", substance: "blood", x: 15, y: 11, elevation: 0, hp: 30, maxHp: 30, facingX: -1, facingY: 0, hitTimer: 0, staggerTimer: 0, bleedTimer: 0, telegraphProgress: 0, aiState: "idle" },
      ],
    });
    expect(aim.x).toBeGreaterThan(0.9);
    expect(aim.y).toBeGreaterThan(0.1);
  });

  it("maps held items and hover states to custom 2D cursor modes", () => {
    expect(resolveGameCursorMode({ heldItem: "bow" })).toBe("bow");
    expect(resolveGameCursorMode({ heldItem: "bandage" })).toBe("consumable");
    expect(resolveGameCursorMode({ heldItem: "sword" })).toBe("melee");
    expect(resolveGameCursorMode({ heldItem: "bow", hoverInteractable: true })).toBe("interact");
    expect(resolveGameCursorMode({ heldItem: null })).toBe("default");
  });

  it("computes hand lantern socket beside waist rather than above player head", () => {
    const pos = playerLanternSocketWorldPos({ x: 10, y: 10, elevation: 0, facingX: 0, facingY: 1 });
    expect(pos.x).toBeGreaterThan(10);
    expect(pos.y).toBeCloseTo(9.78, 2);
  });

  it("prefers faced interactable targets with worldPos over closer targets behind the player", () => {
    const cache = new WorldChunkCache(1337);
    const local = { ...createDefaultPlayer("p1"), x: 2.0, y: 14.0, facingX: 0, facingY: 1 };
    const hit = resolveWorldInteractPrompt({
      nearestChest: undefined,
      nearestLoot: undefined,
      local,
      cache,
      cityNpcs: [
        { id: "npc-behind", name: "BehindNpc", title: "Guard", role: "guard", x: 2.0, y: 13.15, facingX: 0, facingY: 1, moving: false, zoneId: "overworld", appearance: local.appearance!, voiceId: "npc-behind" },
        { id: "npc-front", name: "FrontNpc", title: "Guide", role: "guide", x: 2.0, y: 15.1, facingX: 0, facingY: -1, moving: false, zoneId: "overworld", appearance: local.appearance!, voiceId: "npc-front" },
      ],
    });
    expect(hit?.cityNpc?.id).toBe("npc-front");
    expect(hit?.worldPos?.x).toBeCloseTo(2.0, 2);
    expect(hit?.label).toContain("Press [E] to talk with FrontNpc");
  });

  it("never triggers world interaction on PC left-click, only [E] or touch tap", () => {
    const listeners = new Map<string, ((ev: unknown) => void)[]>();
    const fakeDoc = {
      documentElement: { dataset: {} as Record<string, string> },
      createElement: () => ({ className: "", style: {}, dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, append() {}, appendChild() {}, addEventListener() {} }),
    };
    const fakeWin = {
      addEventListener: (k: string, cb: (ev: unknown) => void) => { listeners.set(k, [...(listeners.get(k) ?? []), cb]); },
      removeEventListener() {},
      matchMedia: () => ({ matches: false }),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    };
    const origWin = globalThis.window;
    const origDoc = globalThis.document;
    globalThis.window = fakeWin as unknown as Window & typeof globalThis;
    globalThis.document = fakeDoc as unknown as Document;
    try {
      const hostListeners = new Map<string, (ev: unknown) => void>();
      const host = {
        append() {},
        addEventListener: (k: string, cb: (ev: unknown) => void) => hostListeners.set(k, cb),
      } as unknown as HTMLElement;
      let interactCount = 0;
      new InputController(host, {
        onToggleTorch: () => {}, onZoom: () => {}, onSelectHotbar: () => {},
        onToggleInventory: () => {}, onToggleCharacter: () => {}, onClosePanels: () => {},
        onInteract: () => { interactCount += 1; },
      });
      hostListeners.get("pointerdown")?.({ pointerType: "mouse", button: 0, clientX: 50, clientY: 50, target: { closest: () => null } });
      expect(interactCount).toBe(0);
      for (const cb of listeners.get("keyup") ?? []) cb({ code: "KeyE" });
      expect(interactCount).toBe(1);
    } finally {
      globalThis.window = origWin;
      globalThis.document = origDoc;
    }
  });

  it("clears stuck touch pointerId on visibilitychange hidden so mobile resume movement keeps working", () => {
    const winListeners = new Map<string, ((ev: unknown) => void)[]>();
    const docListeners = new Map<string, ((ev: unknown) => void)[]>();
    const fakeDoc = {
      hidden: false,
      documentElement: { dataset: {} as Record<string, string> },
      addEventListener: (k: string, cb: (ev: unknown) => void) => { docListeners.set(k, [...(docListeners.get(k) ?? []), cb]); },
      createElement: () => ({ className: "", style: {}, dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, append() {}, appendChild() {}, addEventListener() {} }),
    };
    const fakeWin = {
      addEventListener: (k: string, cb: (ev: unknown) => void) => { winListeners.set(k, [...(winListeners.get(k) ?? []), cb]); },
      removeEventListener() {},
      matchMedia: () => ({ matches: true }),
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    };
    const origWin = globalThis.window;
    const origDoc = globalThis.document;
    globalThis.window = fakeWin as unknown as Window & typeof globalThis;
    globalThis.document = fakeDoc as unknown as Document;
    try {
      const hostListeners = new Map<string, (ev: unknown) => void>();
      const host = { append() {}, addEventListener: (k: string, cb: (ev: unknown) => void) => hostListeners.set(k, cb) } as unknown as HTMLElement;
      const ctrl = new InputController(host, {
        onToggleTorch: () => {}, onZoom: () => {}, onSelectHotbar: () => {},
        onToggleInventory: () => {}, onToggleCharacter: () => {}, onClosePanels: () => {},
      });
      const touchDown = hostListeners.get("pointerdown")!;
      const touchMove = hostListeners.get("pointermove")!;
      touchDown({ pointerType: "touch", pointerId: 7, clientX: 100, clientY: 100, target: { closest: () => null } });
      fakeDoc.hidden = true;
      for (const cb of docListeners.get("visibilitychange") ?? []) cb({});
      fakeDoc.hidden = false;
      touchDown({ pointerType: "touch", pointerId: 8, clientX: 100, clientY: 100, target: { closest: () => null } });
      touchMove({ pointerType: "touch", pointerId: 8, clientX: 146, clientY: 100, target: { closest: () => null } });
      expect(ctrl.movement().x).toBeGreaterThan(0.8);
    } finally {
      globalThis.window = origWin;
      globalThis.document = origDoc;
    }
  });
});
