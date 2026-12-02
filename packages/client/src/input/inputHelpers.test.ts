import { describe, expect, it } from "vitest";
import { isGuardedBrowserCombo } from "./inputHelpers.js";

describe("isGuardedBrowserCombo", () => {
  it("guards Ctrl+W during gameplay while allowing normal typing in inputs", () => {
    const ctrlW = { ctrlKey: true, metaKey: false, shiftKey: false, code: "KeyW" } as KeyboardEvent;
    const ctrlS = { ctrlKey: true, metaKey: false, shiftKey: false, code: "KeyS" } as KeyboardEvent;
    expect(isGuardedBrowserCombo(ctrlW, false)).toBe(true);
    expect(isGuardedBrowserCombo(ctrlW, true)).toBe(false);
    expect(isGuardedBrowserCombo(ctrlS, true)).toBe(true);
  });
});
