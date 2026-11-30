/** Unit tests for WebSocket kick/ban close parsing and ConnectionStatusOverlay screens. */
import { describe, expect, it, vi } from "vitest";
import { formatKickCountdown, parseRestrictionCloseEvent } from "./clientRestriction.js";
import { ConnectionStatusOverlay } from "../../ui/overlays/connectionOverlay.js";

function withMockDom(fn: (root: { children: unknown[]; hidden: boolean }) => void): void {
  const origDoc = globalThis.document;
  const created: Record<string, unknown>[] = [];
  globalThis.document = {
    createElement: (tag: string) => {
      const children: unknown[] = [];
      const el: Record<string, unknown> = {
        tagName: tag.toUpperCase(),
        style: {},
        textContent: "",
        hidden: false,
        children,
        append(...args: unknown[]) { children.push(...args); },
        addEventListener() {},
      };
      Object.defineProperty(el, "addEventListener", {
        value: (ev: string, cb: () => void) => { if (ev === "click") el.onClick = cb; },
      });
      created.push(el);
      return el;
    },
  } as unknown as Document;
  try {
    fn(created[0] as unknown as { children: unknown[]; hidden: boolean });
  } finally {
    globalThis.document = origDoc;
  }
}

describe("clientRestriction & ConnectionStatusOverlay", () => {
  it("parses kick (4008) with 5-minute fallback and ban (4009) close events", () => {
    expect(parseRestrictionCloseEvent({ code: 1006, reason: "abnormal" })).toBeNull();
    expect(parseRestrictionCloseEvent({ code: 4009, reason: "BANNED" })).toEqual({ kind: "ban", untilMs: null });
    const kick = parseRestrictionCloseEvent({ code: 4008, reason: "KICKED:999000" }, 1000);
    expect(kick).toEqual({ kind: "kick", untilMs: 999000 });
    const fallback = parseRestrictionCloseEvent({ code: 4008, reason: "Kicked by admin" }, 10_000);
    expect(fallback).toEqual({ kind: "kick", untilMs: 310_000 });
    expect(formatKickCountdown(135_000, 10_000)).toBe("02:05");
  });

  it("renders kicked countdown & banned screen while hiding auto-reconnect buttons", () => {
    withMockDom(() => {
      const host = { append(el: unknown) { (host as { mounted?: unknown }).mounted = el; } } as unknown as HTMLElement & { mounted?: { children: [{ children: Record<string, unknown>[] }] } };
      const onMainSite = vi.fn();
      const overlay = new ConnectionStatusOverlay(host, {
        onReconnectNow: () => {},
        onReturnToTitle: () => {},
        onReturnToMainSite: onMainSite,
      });

      overlay.sync({
        visible: true,
        mode: "idle",
        restriction: { kind: "kick", untilMs: 300_000 },
        nowMs: 0,
      });
      const card = host.mounted!.children[0]!;
      const [badge, titleEl, subEl, actions] = card.children as [
        { textContent: string }, { textContent: string }, { textContent: string }, { children: { hidden: boolean; onClick?: () => void }[] },
      ];
      expect(badge.textContent).toBe("KICKED");
      expect(titleEl.textContent).toBe("You've Been Kicked");
      expect(subEl.textContent).toContain("05:00");
      expect(actions.children[0]?.hidden).toBe(true);
      expect(actions.children[1]?.hidden).toBe(true);
      expect(actions.children[2]?.hidden).toBe(false);
      actions.children[2]?.onClick?.();
      expect(onMainSite).toHaveBeenCalledTimes(1);

      overlay.sync({ visible: true, mode: "idle", restriction: { kind: "ban", untilMs: null } });
      expect(badge.textContent).toBe("BANNED");
      expect(titleEl.textContent).toBe("You've Been Banned");
    });
  });
});
