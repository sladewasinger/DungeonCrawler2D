import { describe, expect, it } from "vitest";
import { resolveAdminApiBase } from "./adminApi.js";

describe("resolveAdminApiBase", () => {
  it("converts ws/wss game URLs to http/https origins and falls back to empty string", () => {
    expect(resolveAdminApiBase("wss://ws.dungeoncrawl2d.austinwasinger.com/ws")).toBe("https://ws.dungeoncrawl2d.austinwasinger.com");
    expect(resolveAdminApiBase("ws://127.0.0.1:4000/ws")).toBe("http://127.0.0.1:4000");
    expect(resolveAdminApiBase("")).toBe("");
    expect(resolveAdminApiBase(undefined)).toBe("");
  });
});
