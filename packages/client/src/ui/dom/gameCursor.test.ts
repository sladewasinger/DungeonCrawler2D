/** Custom cursor mode resolution tests including modal/menu arrow lock [REQ-P14-62]. */
import { describe, expect, it } from "vitest";
import { resolveGameCursorMode } from "./gameCursor.js";

describe("Game Cursor Resolution [REQ-P14-62]", () => {
  it("forces default arrow cursor when any menu, modal, or dialogue is open", () => {
    expect(resolveGameCursorMode({ heldItem: "bow", hoverInteractable: true, modalOpen: true })).toBe("default");
    expect(resolveGameCursorMode({ heldItem: "iron-sword", modalOpen: true })).toBe("default");
    expect(resolveGameCursorMode({ heldItem: "bow", hoverInteractable: false, modalOpen: false })).toBe("bow");
    expect(resolveGameCursorMode({ heldItem: "iron-sword", hoverInteractable: true, modalOpen: false })).toBe("interact");
  });
});
