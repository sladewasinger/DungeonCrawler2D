/** Unit checks for OnlinePlayersCounter HUD pill. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { OnlinePlayersCounter } from "./fpsCounter.js";

function installMockDocument() {
  const makeNode = (tag: string) => {
    const children: unknown[] = [];
    return {
      tagName: tag.toUpperCase(),
      className: "",
      textContent: "",
      title: "",
      hidden: false,
      dataset: {} as Record<string, string>,
      children,
      append: (...nodes: unknown[]) => { children.push(...nodes); },
    };
  };
  vi.stubGlobal("document", { createElement: (tag: string) => makeNode(tag) });
}

describe("OnlinePlayersCounter", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it("renders solo status offline and live player counts when connected", () => {
    installMockDocument();
    const pill = new OnlinePlayersCounter();
    const textOf = () => (pill.el as unknown as { children: { textContent: string }[] }).children.slice(1).map((c) => c.textContent).join("");
    expect(textOf()).toBe("1 Solo");
    expect(pill.el.dataset.state).toBe("offline");

    pill.sync("connecting", 1);
    expect(textOf()).toBe("Connecting…");
    expect(pill.el.dataset.state).toBe("pending");

    pill.sync("server", 7);
    expect(textOf()).toBe("7 Online");
    expect(pill.el.dataset.state).toBe("online");
    expect(pill.el.title).toContain("7 players");

    pill.sync("server", 1);
    expect(textOf()).toBe("1 Online");
    expect(pill.el.title).toContain("1 player ");
  });
});
