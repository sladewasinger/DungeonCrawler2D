/** Regression tests for WorldClient input/action seq reset on reconnect and mobile resume handshake stability. */
import { PROTOCOL_VERSION } from "@dc2d/engine";
import { describe, expect, it, vi } from "vitest";
import { WorldClient } from "./worldClient.js";

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readyState = MockWebSocket.CONNECTING;
  readonly sent: string[] = [];
  readonly close = vi.fn(() => { this.readyState = MockWebSocket.CLOSED; });
  private readonly listeners = new Map<string, ((ev: unknown) => void)[]>();
  constructor(readonly url: string) { instances.push(this); }
  addEventListener(type: string, cb: (ev: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), cb]);
  }
  send(data: string): void { this.sent.push(data); }
  emit(type: string, ev: unknown = {}): void {
    if (type === "open") this.readyState = MockWebSocket.OPEN;
    if (type === "close") this.readyState = MockWebSocket.CLOSED;
    for (const cb of this.listeners.get(type) ?? []) cb(ev);
  }
}

let instances: MockWebSocket[] = [];

function withMockNetEnv(fn: (winListeners: Map<string, ((ev?: unknown) => void)[]>) => void): void {
  instances = [];
  const origWs = globalThis.WebSocket;
  const origWin = globalThis.window;
  const origDoc = globalThis.document;
  const origStorage = globalThis.localStorage;
  const winListeners = new Map<string, ((ev?: unknown) => void)[]>();
  const store = new Map<string, string>();
  const fakeWin = {
    location: { protocol: "http:", host: "127.0.0.1:4000" },
    addEventListener: (k: string, cb: () => void) => { winListeners.set(k, [...(winListeners.get(k) ?? []), cb]); },
    removeEventListener() {},
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
  globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;
  globalThis.window = fakeWin as unknown as Window & typeof globalThis;
  globalThis.document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} } as unknown as Document;
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  } as unknown as Storage;
  try {
    fn(winListeners);
  } finally {
    globalThis.WebSocket = origWs;
    globalThis.window = origWin;
    globalThis.document = origDoc;
    globalThis.localStorage = origStorage;
  }
}

describe("WorldClient reconnect sequence reset & resume guard", () => {
  it("resets input/action sequence numbers on welcome and preserves CONNECTING sockets on resume", () => {
    withMockNetEnv((winListeners) => {
      const client = new WorldClient("ws://127.0.0.1:4000");
      client.connect();
      const ws1 = instances[0]!;
      // Resuming while socket is still CONNECTING must not close the in-flight handshake
      for (const cb of winListeners.get("focus") ?? []) cb();
      expect(ws1.close).not.toHaveBeenCalled();

      ws1.emit("open");
      ws1.emit("message", { data: JSON.stringify({ t: "welcome", playerId: "p1", worldSeed: 1337, dayPhase: 0.5, dayPaused: false, tickRate: 20 }) });
      for (let i = 0; i < 1200; i++) {
        client.stepInput({ move: { x: i % 2 === 0 ? 1 : 0, y: 0 }, dt: 0.05 });
      }
      const prevInputs = ws1.sent.map((raw) => JSON.parse(raw) as { t: string; seq?: number }).filter((m) => m.t === "input");
      expect(prevInputs[prevInputs.length - 1]!.seq).toBeGreaterThan(1024);

      ws1.emit("close", { code: 1006, reason: "" });
      client.reconnectNow();
      const ws2 = instances[instances.length - 1]!;
      expect(ws2).not.toBe(ws1);
      ws2.emit("open");
      expect(JSON.parse(ws2.sent[0]!).version).toBe(PROTOCOL_VERSION);
      ws2.emit("message", { data: JSON.stringify({ t: "welcome", playerId: "p2", worldSeed: 1337, dayPhase: 0.5, dayPaused: false, tickRate: 20 }) });

      client.stepInput({ move: { x: 1, y: 0 }, dt: 0.05 });
      const postInputs = ws2.sent.map((raw) => JSON.parse(raw) as { t: string; seq?: number }).filter((m) => m.t === "input");
      expect(postInputs[0]?.seq).toBe(1);
    });
  });
});
