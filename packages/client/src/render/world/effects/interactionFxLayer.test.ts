/** Regression test for forage arc VFX item texture resolution without Pixi Assets.cache misses. */
import { Texture } from "pixi.js";
import { afterEach, describe, expect, it, vi } from "vitest";

const getItemHeldTextureMock = vi.fn((_itemId: string) => Texture.EMPTY);

vi.mock("../../../ui/icons/itemIcons.js", () => ({
  getItemHeldTexture: (itemId: string) => getItemHeldTextureMock(itemId),
}));

import { InteractionFxLayer } from "./interactionFxLayer.js";

describe("InteractionFxLayer forage arc textures", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    getItemHeldTextureMock.mockClear();
  });

  it("skips sprite lookup safely when document is unavailable", () => {
    const fx = new InteractionFxLayer();
    expect(() => {
      fx.spawnForageArc({ fromX: 2, fromY: 3, toX: 3, toY: 3, elevation: 0, itemId: "wild_berry" });
    }).not.toThrow();
    expect(fx.container.children.length).toBe(0);
    expect(getItemHeldTextureMock).not.toHaveBeenCalled();
  });

  it("uses cached canvas held texture instead of Texture.from(dataUrl) cache lookups", () => {
    vi.stubGlobal("document", {});
    const fx = new InteractionFxLayer();
    fx.spawnForageArc({ fromX: 2, fromY: 3, toX: 4, toY: 3, elevation: 0, itemId: "wild_berry" });
    expect(getItemHeldTextureMock).toHaveBeenCalledWith("wild_berry");
    expect(fx.container.children.length).toBe(1);

    fx.step(0.18);
    expect(fx.container.children.length).toBe(1);
    fx.step(0.30);
    expect(fx.container.children.length).toBe(0);
  });
});
