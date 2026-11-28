/** Unit tests for contextual mobile primary action button (TALK/PET/FORAGE/OPEN/ATK) & sprite hit-test bounds. */
import { describe, expect, it, vi } from "vitest";
import { isWorldPointOnPromptTarget, promptHeadOffsetTiles } from "../render/combat/pickups/worldPickups.js";
import { InputController } from "./controller.js";
import { mobileActionLabelForPrompt, MobileCombatControls } from "./mobileCombatControls.js";

function withMockTouchDom<T>(fn: (buttons: HTMLButtonElement[]) => T): T {
  const prevDoc = globalThis.document;
  const buttons: HTMLButtonElement[] = [];
  const makeNode = (tag: string) => {
    const listeners = new Map<string, ((e: unknown) => void)[]>();
    const node: Record<string, unknown> = {
      tagName: tag.toUpperCase(),
      className: "",
      textContent: "",
      type: "",
      hidden: false,
      dataset: {},
      children: [] as unknown[],
      setAttribute() {},
      append(...args: unknown[]) { (node.children as unknown[]).push(...args); },
      addEventListener(ev: string, cb: (e: unknown) => void) {
        const list = listeners.get(ev) ?? [];
        list.push(cb);
        listeners.set(ev, list);
      },
      dispatch(ev: string, payload = { stopPropagation() {}, preventDefault() {}, pointerId: 1, clientX: 0, clientY: 0 }) {
        for (const cb of listeners.get(ev) ?? []) cb(payload);
      },
    };
    if (tag === "button") buttons.push(node as unknown as HTMLButtonElement);
    return node;
  };
  globalThis.document = { createElement: makeNode } as unknown as Document;
  try {
    return fn(buttons);
  } finally {
    globalThis.document = prevDoc;
  }
}

function withMockControllerDom<T>(fn: (buttons: HTMLButtonElement[]) => T): T {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevNav = globalThis.navigator;
  const buttons: HTMLButtonElement[] = [];
  const makeNode = (tag: string) => {
    const listeners = new Map<string, ((e: unknown) => void)[]>();
    const node: Record<string, unknown> = {
      tagName: tag.toUpperCase(), className: "", textContent: "", type: "", hidden: false,
      dataset: {}, style: {}, children: [] as unknown[], setAttribute() {},
      append(...args: unknown[]) { (node.children as unknown[]).push(...args); },
      appendChild(c: unknown) { (node.children as unknown[]).push(c); return c; },
      addEventListener(ev: string, cb: (e: unknown) => void) {
        const list = listeners.get(ev) ?? []; list.push(cb); listeners.set(ev, list);
      },
      dispatch(ev: string, payload = { stopPropagation() {}, preventDefault() {}, pointerId: 1, clientX: 0, clientY: 0 }) {
        for (const cb of listeners.get(ev) ?? []) cb(payload);
      },
    };
    if (tag === "button") buttons.push(node as unknown as HTMLButtonElement);
    return node;
  };
  globalThis.window = { addEventListener() {}, clearTimeout() {}, setTimeout: () => 1 } as unknown as Window & typeof globalThis;
  globalThis.document = { createElement: makeNode, documentElement: { dataset: {} } } as unknown as Document;
  vi.stubGlobal("navigator", { maxTouchPoints: 5, getGamepads: () => [] });
  try { return fn(buttons); } finally {
    globalThis.window = prevWin; globalThis.document = prevDoc;
    if (prevNav) vi.stubGlobal("navigator", prevNav);
  }
}

describe("MobileCombatControls contextual interaction & world hit bounds", () => {
  it("switches primary mobile action button to TALK/PET/FORAGE/OPEN/KNOCK when prompt active and reverts during combat grace", () => {
    const spy = vi.spyOn(performance, "now");
    let nowMs = 10_000;
    spy.mockImplementation(() => nowMs);
    try {
      withMockTouchDom((buttons) => {
        const host = document.createElement("div");
        const onInteract = vi.fn();
        const ctrl = new MobileCombatControls(host, { onInteract });
        const primary = buttons[0]!;
        expect(primary.textContent).toBe("ATK");

        const descendKind = "descend-stairwell" as const;
        expect(mobileActionLabelForPrompt({ kind: "city-npc" })).toBe("TALK");
        expect(mobileActionLabelForPrompt({ kind: "forage" })).toBe("FORAGE");
        expect(mobileActionLabelForPrompt({ kind: "critter" })).toBe("PET");
        expect(mobileActionLabelForPrompt({ kind: "knock-door" })).toBe("KNOCK");
        expect(mobileActionLabelForPrompt({ kind: "chest" })).toBe("OPEN");
        expect(mobileActionLabelForPrompt({ kind: descendKind })).toBe("DESCEND");

        ctrl.setInteractPrompt({ kind: "city-npc", label: "TALK" }, false);
        expect(primary.textContent).toBe("TALK");
        expect(primary.dataset.role).toBe("interact");
        const btn = primary as unknown as { dispatch: (ev: string, p?: unknown) => void };
        const preventDefault = vi.fn();
        btn.dispatch("pointerdown");
        expect(onInteract).toHaveBeenCalledTimes(0);
        expect(ctrl.consumeState().attack).toBe(false);
        expect(ctrl.consumeState().attackHold).toBe(false);
        btn.dispatch("pointercancel");
        expect(onInteract).toHaveBeenCalledTimes(0);
        btn.dispatch("pointerdown");
        btn.dispatch("pointerup", { stopPropagation() {}, preventDefault, pointerId: 1, clientX: 0, clientY: 0 });
        expect(onInteract).toHaveBeenCalledTimes(1);
        expect(preventDefault).toHaveBeenCalledTimes(1);
        expect(ctrl.consumeState().attack).toBe(false);

        ctrl.setInteractPrompt({ kind: descendKind, label: "Descend" }, true);
        expect(primary.textContent).toBe("ATK");
        btn.dispatch("pointerdown");
        btn.dispatch("pointerup", { stopPropagation() {}, preventDefault, pointerId: 1, clientX: 0, clientY: 0 });
        expect(ctrl.consumeState().attack).toBe(true);
        expect(onInteract).toHaveBeenCalledTimes(1);

        nowMs += 200;
        ctrl.setInteractPrompt({ kind: descendKind, label: "Descend" }, false);
        expect(primary.textContent).toBe("ATK");
        expect(primary.dataset.role).toBe("none");

        nowMs += 600;
        ctrl.setInteractPrompt({ kind: descendKind, label: "Descend" }, false);
        expect(primary.textContent).toBe("DESCEND");
        expect(primary.dataset.role).toBe("interact");
      });
    } finally {
      spy.mockRestore();
    }
  });

  it("keeps floating prompt chips tightly above sprites and includes sprite head/body in hit bounds", () => {
    expect(promptHeadOffsetTiles("critter")).toBeLessThan(0.6);
    expect(promptHeadOffsetTiles("city-npc")).toBeLessThan(1.5);
    const npcPrompt = { kind: "city-npc" as const, worldPos: { x: 10, y: 20, elevation: 0 } };
    expect(isWorldPointOnPromptTarget({ x: 10, y: 19.2 }, npcPrompt)).toBe(true);
    expect(isWorldPointOnPromptTarget({ x: 10, y: 20.1 }, npcPrompt)).toBe(true);
    expect(isWorldPointOnPromptTarget({ x: 12, y: 20 }, npcPrompt)).toBe(false);
  });

  it("preserves mobile ROLL dodge and ATK attack presses through InputController.consumeCombat()", () => {
    withMockControllerDom((buttons) => {
      const host = document.createElement("div");
      const noop = () => {};
      const ctrl = new InputController(host, {
        onToggleTorch: noop, onZoom: noop, onSelectHotbar: noop,
        onToggleInventory: noop, onToggleCharacter: noop, onClosePanels: noop,
      });
      const rollBtn = buttons.find((b) => b.className.includes("ow-roll-btn") && b.textContent === "ROLL")!;
      const atkBtn = buttons.find((b) => b.className.includes("ow-atk-btn"))!;
      (rollBtn as unknown as { dispatch: (ev: string) => void }).dispatch("pointerdown");
      expect(ctrl.consumeCombat().dodge).toBe(true);
      expect(ctrl.consumeCombat().dodge).toBe(false);
      (atkBtn as unknown as { dispatch: (ev: string) => void }).dispatch("pointerdown");
      expect(ctrl.consumeCombat().attack).toBe(true);
    });
  });
});
