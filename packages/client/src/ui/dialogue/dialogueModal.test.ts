/** Walk-away auto-close & giftable-slot filter unit tests [REQ-P14-31][REQ-P14-32]. */
import { getCityNpcDef } from "@dc2d/content";
import { describe, expect, it, vi } from "vitest";
import { buildDialogueChoiceEntries, DialogueChoiceController } from "./dialogueChoiceList.js";
import { isDialogueOutOfRange, pickGiftableSlot } from "./dialogueModal.js";
import { splitDialogueIntoChunks } from "./dialogueTextChunks.js";

describe("DialogueModal playability [REQ-P14-31][REQ-P14-32]", () => {
  it("detects walk-away distance and zone transitions cleanly", () => {
    expect(isDialogueOutOfRange({
      zoneId: "overworld", anchorZoneId: "overworld", playerPos: { x: 8, y: 10.5 }, targetPos: { x: 6.5, y: 10.5 },
    })).toBe(false);

    expect(isDialogueOutOfRange({
      zoneId: "overworld", anchorZoneId: "overworld", playerPos: { x: 14, y: 10.5 }, targetPos: { x: 6.5, y: 10.5 },
    })).toBe(true);

    expect(isDialogueOutOfRange({
      zoneId: "interior:tavern", anchorZoneId: "overworld", playerPos: { x: 6.5, y: 10.5 }, targetPos: { x: 6.5, y: 10.5 },
    })).toBe(true);
  });

  it("never picks equipped weapons or armor as gifts", () => {
    const vesper = getCityNpcDef("npc-vesper");
    expect(vesper).toBeDefined();
    if (!vesper) return;
    const gift = pickGiftableSlot({
      slots: [
        { itemId: "wooden-spear", count: 1 },
        { itemId: "leather-tunic", count: 1 },
        { itemId: "wood", count: 5 },
      ],
      armor: { head: null, chest: "leather-tunic", legs: null, feet: null, offhand: null },
      selectedHotbar: 0,
      gold: 20,
      nearCampfire: false,
      nearWorkbench: false,
    }, vesper);
    expect(gift).toEqual({ index: 2, itemId: "wood" });
  });

  it("splits long speeches cleanly at sentence boundaries for '> Continue' steps", () => {
    const chunks = splitDialogueIntoChunks(
      "Welcome to Havenhold! The canals rose after the eastern sluice jammed this morning. Tell Bramwell I left two crates of iron ingots on his stoop before dawn.",
      90,
    );
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0]).toContain("Havenhold!");
    expect(chunks.join(" ")).toContain("iron ingots");
  });

  it("highlights options on arrow nav, renders [F] badge, skips with [F], activates with [F], and closes with [E]", () => {
    const ctrl = new DialogueChoiceController();
    const container = {
      replaceChildren: (...nodes: unknown[]) => { buttons.splice(0, buttons.length, ...(nodes as HTMLButtonElement[])); },
    } as unknown as HTMLElement;
    const buttons: HTMLButtonElement[] = [];
    const origDoc = globalThis.document;
    globalThis.document = {
      createElement: () => {
        const el: Record<string, unknown> = {
          type: "", className: "", dataset: {}, textContent: "", children: [],
          append(...args: unknown[]) { (this.children as unknown[]).push(...args); },
          addEventListener() {},
          click() { (this.onClick as (() => void) | undefined)?.(); },
        };
        Object.defineProperty(el, "addEventListener", {
          value: (ev: string, cb: () => void) => { if (ev === "click") el.onClick = cb; },
        });
        return el;
      },
    } as unknown as Document;
    try {
      const onTalk = vi.fn();
      const onClose = vi.fn();
      ctrl.render(container, [
        { kind: "topic", tag: "Talk", label: "Town News", onActivate: onTalk },
        { kind: "choice", tag: "Leave", label: "Farewell", action: "close", onActivate: onClose },
      ]);
      expect(buttons.every((b) => b.dataset.selected === undefined)).toBe(true);
      const firstChildren = (buttons[0] as unknown as { children: { className: string; textContent: string }[] }).children;
      expect(firstChildren.some((c) => c.className === "ow-dlg-f-hint" && c.textContent === "[F]")).toBe(true);
      expect(ctrl.handleKey({ key: "e" } as KeyboardEvent)).toBe(false);
      expect(onTalk).not.toHaveBeenCalled();

      ctrl.handleKey({ key: "ArrowDown" } as KeyboardEvent);
      expect(buttons[0]?.dataset.selected).toBe("true");
      expect(ctrl.handleKey({ key: "f" } as KeyboardEvent)).toBe(true);
      expect(onTalk).toHaveBeenCalledTimes(1);
      expect(onClose).not.toHaveBeenCalled();

      ctrl.clearSelection();
      expect(buttons[0]?.dataset.selected).toBeUndefined();

      const bram = getCityNpcDef("smith-bramwell")!;
      const opened = buildDialogueChoiceEntries({
        npc: bram, choices: [{ id: "bye", label: "Farewell", action: "close" }],
        topics: [{ id: "who", label: "Ask", line: "Hi", emotion: "happy" }], gift: null,
        onChoice: () => {}, onTopic: () => {}, onGift: () => {},
      });
      expect(opened[0]?.topicId).toBe("who");
      expect(opened[opened.length - 1]?.action).toBe("close");
    } finally {
      globalThis.document = origDoc;
    }
  });
});
