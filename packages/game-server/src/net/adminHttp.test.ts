/** Integration tests for fail-closed ADMIN_TOKEN HTTP maintenance API (/api/admin/status & /api/admin/action). */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PROTOCOL_VERSION } from "@dc2d/engine";
import { WebSocket } from "ws";
import { resetAdminIpLockouts } from "./adminAuth.js";
import { startGameServer, type RunningGameServer } from "./wsServer.js";

const SECRET = "test-admin-secret-token";

async function connectPlayer(port: number, name: string): Promise<{ ws: WebSocket; accountId: string }> {
  return await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.on("error", reject);
    ws.on("open", () => { ws.send(JSON.stringify({ t: "hello", version: PROTOCOL_VERSION, name })); });
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString()) as { t?: string; accountId?: string };
      if (msg.t === "welcome" && msg.accountId) resolve({ ws, accountId: msg.accountId });
    });
  });
}

describe("adminHttp /api/admin maintenance API", () => {
  const servers: RunningGameServer[] = [];
  const tempDirs: string[] = [];

  beforeEach(() => { resetAdminIpLockouts(); });
  afterEach(async () => {
    resetAdminIpLockouts();
    while (servers.length > 0) await servers.pop()!.close();
    while (tempDirs.length > 0) {
      try { rmSync(tempDirs.pop()!, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }); } catch { /* Windows SQLite lock */ }
    }
  });

  it("fails closed with 503 when ADMIN_TOKEN is not configured", async () => {
    const srv = await startGameServer({ port: 0, savePath: "none", adminAuth: { allowOpenDevAdmin: true, adminToken: "" } });
    servers.push(srv);
    const res = await fetch(`http://127.0.0.1:${srv.port}/api/admin/status`);
    expect(res.status).toBe(503);
  });

  it("rejects disallowed origins with 403, bad tokens with 401, and locks out after 5 failures", async () => {
    const srv = await startGameServer({ port: 0, savePath: "none", adminAuth: { allowOpenDevAdmin: false, adminToken: SECRET } });
    servers.push(srv);

    const badOrigin = await fetch(`http://127.0.0.1:${srv.port}/api/admin/status`, {
      headers: { Origin: "https://evil.example", Authorization: `Bearer ${SECRET}` },
    });
    expect(badOrigin.status).toBe(403);

    for (let i = 0; i < 4; i++) {
      const bad = await fetch(`http://127.0.0.1:${srv.port}/api/admin/status`, { headers: { Authorization: "Bearer wrong" } });
      expect(bad.status).toBe(401);
    }
    const locked = await fetch(`http://127.0.0.1:${srv.port}/api/admin/status`, { headers: { Authorization: "Bearer wrong" } });
    expect(locked.status).toBe(429);
    const evenValid = await fetch(`http://127.0.0.1:${srv.port}/api/admin/status`, { headers: { Authorization: `Bearer ${SECRET}` } });
    expect(evenValid.status).toBe(429);
  });

  it("returns status and executes floor, cleanup, player reset, and world reset maintenance actions", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dc2d-admin-"));
    tempDirs.push(dir);
    const srv = await startGameServer({ port: 0, savePath: join(dir, "world.json"), adminAuth: { allowOpenDevAdmin: false, adminToken: SECRET } });
    servers.push(srv);

    const p1 = await connectPlayer(srv.port, "Austin");
    try {
      const headers = { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" };
      const post = async (body: unknown) => {
        const res = await fetch(`http://127.0.0.1:${srv.port}/api/admin/action`, { method: "POST", headers, body: JSON.stringify(body) });
        return { statusCode: res.status, data: await res.json() as { ok: boolean; message?: string; status?: { floor: { floorNumber: number }; players: { accountId: string; online: boolean }[]; dayPaused: boolean } } };
      };

      const st0 = await fetch(`http://127.0.0.1:${srv.port}/api/admin/status`, { headers: { Authorization: `Bearer ${SECRET}` } });
      expect(st0.status).toBe(200);
      const stJson = await st0.json() as { ok: boolean; status: { floor: { floorNumber: number }; players: { accountId: string; online: boolean }[] } };
      expect(stJson.ok).toBe(true);
      expect(stJson.status.players.some((p) => p.accountId === p1.accountId && p.online)).toBe(true);

      const f2 = await post({ action: "setFloor", floorNumber: 2 });
      expect(f2.statusCode).toBe(200);
      expect(f2.data.status?.floor.floorNumber).toBe(2);

      const f1 = await post({ action: "setFloor", floorNumber: 1 });
      expect(f1.statusCode).toBe(200);
      expect(f1.data.status?.floor.floorNumber).toBe(1);

      expect((await post({ action: "clearDepleted" })).statusCode).toBe(200);
      expect((await post({ action: "clearStructures" })).statusCode).toBe(200);
      expect((await post({ action: "setTime", dayPhase: 0.25, dayPaused: true })).data.status?.dayPaused).toBe(true);
      expect((await post({ action: "resetPlayer", accountId: p1.accountId })).statusCode).toBe(200);
      expect((await post({ action: "resetAllPlayers" })).statusCode).toBe(200);
      expect((await post({ action: "resetWorld" })).data.status?.floor.floorNumber).toBe(1);
    } finally {
      p1.ws.close();
    }
  });

  it("kicks players with a 5-min timeout, bans permanently across resets/restarts, keeps banned accounts visible, and allows unban", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dc2d-ban-"));
    tempDirs.push(dir);
    const dbPath = join(dir, "ban.db");
    const srvA = await startGameServer({ port: 0, savePath: dbPath, adminAuth: { allowOpenDevAdmin: false, adminToken: SECRET } });
    servers.push(srvA);

    const headers = { Authorization: `Bearer ${SECRET}`, "Content-Type": "application/json" };
    const post = async (port: number, body: unknown) => {
      const res = await fetch(`http://127.0.0.1:${port}/api/admin/action`, { method: "POST", headers, body: JSON.stringify(body) });
      return { status: res.status, data: await res.json() as { ok: boolean; status?: { counts: { bannedPlayers?: number }; players: { accountId: string; zoneId: string; restriction?: { kind: string; expiresAtMs: number | null } }[] } } };
    };
    const expectRejectedJoin = async (port: number, accountId: string, expectedCode: number) => await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`);
      ws.on("error", reject);
      ws.on("open", () => { ws.send(JSON.stringify({ t: "hello", version: PROTOCOL_VERSION, name: "Rowdy", accountId })); });
      ws.on("close", (code, reason) => {
        expect(code).toBe(expectedCode);
        if (expectedCode === 4008) expect(reason.toString()).toMatch(/^KICKED:\d+$/);
        if (expectedCode === 4009) expect(reason.toString()).toBe("BANNED");
        resolve();
      });
    });

    const p1 = await connectPlayer(srvA.port, "Rowdy");
    const kickedClosed = new Promise<{ code: number; reason: string }>((resolve) => {
      p1.ws.on("close", (code, reason) => resolve({ code, reason: reason.toString() }));
    });
    const kickRes = await post(srvA.port, { action: "kickPlayer", accountId: p1.accountId });
    expect(kickRes.status).toBe(200);
    expect((await kickedClosed).code).toBe(4008);
    expect(kickRes.data.status?.players.find((p) => p.accountId === p1.accountId)?.restriction?.kind).toBe("kick");
    await expectRejectedJoin(srvA.port, p1.accountId, 4008);

    const banRes = await post(srvA.port, { action: "banPlayer", accountId: p1.accountId });
    expect(banRes.status).toBe(200);
    expect(banRes.data.status?.counts.bannedPlayers).toBe(1);
    await post(srvA.port, { action: "resetPlayer", accountId: p1.accountId });
    await expectRejectedJoin(srvA.port, p1.accountId, 4009);

    await srvA.close();
    servers.pop();
    const srvB = await startGameServer({ port: 0, savePath: dbPath, adminAuth: { allowOpenDevAdmin: false, adminToken: SECRET } });
    servers.push(srvB);
    const stAfter = await (await fetch(`http://127.0.0.1:${srvB.port}/api/admin/status`, { headers: { Authorization: `Bearer ${SECRET}` } })).json() as {
      status: { players: { accountId: string; zoneId: string; restriction?: { kind: string } }[] };
    };
    const persistedBan = stAfter.status.players.find((p) => p.accountId === p1.accountId);
    expect(persistedBan?.restriction?.kind).toBe("ban");
    await expectRejectedJoin(srvB.port, p1.accountId, 4009);

    const unbanRes = await post(srvB.port, { action: "unbanPlayer", accountId: p1.accountId });
    expect(unbanRes.status).toBe(200);
    expect(unbanRes.data.status?.players.some((p) => p.accountId === p1.accountId)).toBe(false);
    const pRejoin = await connectPlayer(srvB.port, "Rowdy");
    pRejoin.ws.close();
  });
});
