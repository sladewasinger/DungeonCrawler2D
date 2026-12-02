/** WebSocket multiplayer server and health endpoint. */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ClientMessageSchema, PROTOCOL_VERSION, type ClientMessage } from "@dc2d/engine";
import { WebSocket, WebSocketServer } from "ws";
import { TICK_RATE, WorldSim } from "../sim/worldSim.js";
import { resolveAdminAuthConfig, type AdminAuthConfig } from "./adminAuth.js";
import { handleAdminHttpRequest } from "./adminHttp.js";
import { AuditLogger } from "./auditLogger.js";
import { logHttpProbe, logPlayerLeave } from "./sessionAuditHelper.js";
import {
  HANDSHAKE_TIMEOUT_MS, IpConnectionLimiter, MAX_WS_PAYLOAD_BYTES,
  PacketRateLimiter, extractClientIp, isAllowedOriginVerify, isAllowedWsOrigin, parseWorldSeed,
} from "./wsSecurity.js";
import { completeHelloHandshake } from "./wsHandshake.js";
import {
  broadcastTickSnapshots, buildMessageHandlers, sendJson, type ClientSession,
} from "./wsSession.js";

export { broadcastTickSnapshots, type ClientSession } from "./wsSession.js";

export interface RunningGameServer {
  readonly port: number;
  close(): Promise<void>;
}

function handleHealthRequest(req: IncomingMessage, res: ServerResponse, audit?: AuditLogger): void {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ ok: true, protocol: PROTOCOL_VERSION }));
    return;
  }
  logHttpProbe(audit, req, extractClientIp(req));
  res.writeHead(404);
  res.end("Not found");
}

function resolveSavePath(explicit?: string): string | undefined {
  if (explicit !== undefined) return explicit;
  return process.env.WORLD_SAVE_PATH === "none" ? undefined : process.env.WORLD_SAVE_PATH;
}

function parsePositiveEnvInt(raw: string | undefined): number | undefined {
  const v = Number(raw);
  return Number.isFinite(v) && v > 0 ? v : undefined;
}

function pickEnvPort(explicit?: number): number {
  if (explicit !== undefined) return explicit;
  return parsePositiveEnvInt(process.env.GAME_PORT) ?? parsePositiveEnvInt(process.env.PORT) ?? 4000;
}

function resolveServerConfig(options: {
  readonly port?: number; readonly worldSeed?: number; readonly savePath?: string | undefined;
  readonly floorDurationSec?: number | undefined; readonly hardcore?: boolean | undefined;
}) {
  return {
    port: pickEnvPort(options.port),
    host: process.env.GAME_HOST ?? "0.0.0.0",
    worldSeed: options.worldSeed ?? parseWorldSeed(process.env.WORLD_SEED),
    savePath: resolveSavePath(options.savePath),
    floorDurationSec: options.floorDurationSec ?? parsePositiveEnvInt(process.env.DC2D_FLOOR_DURATION_SEC),
    hardcore: options.hardcore ?? process.env.DC2D_HARDCORE === "1",
  };
}

function sweepDeadClients(clients: Map<WebSocket, ClientSession>): void {
  for (const [ws, session] of clients) {
    if (!session.alive || ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
      session.cleanup(); ws.terminate(); continue;
    }
    session.alive = false;
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  }
}

function createBoundWss(httpServer: ReturnType<typeof createServer>, limiter: IpConnectionLimiter, audit: AuditLogger): WebSocketServer {
  return new WebSocketServer({
    server: httpServer, maxPayload: MAX_WS_PAYLOAD_BYTES, perMessageDeflate: false,
    verifyClient: (info, cb) => {
      const ip = extractClientIp(info.req);
      if (!isAllowedOriginVerify(info.req) || !isAllowedWsOrigin(info.origin)) {
        audit.log({ category: "security", event: "bot_bad_origin", severity: "alert", ip, detail: `Blocked WS origin: ${info.origin ?? "none"}`, rejectedDelta: 1, botFlagDelta: 1, throttleKey: `wsorigin:${ip}` });
        cb(false, 403, "Forbidden origin");
        return;
      }
      if (!limiter.canAccept(ip)) {
        audit.log({ category: "security", event: "bot_conn_limit", severity: "alert", ip, detail: "Rejected WS connection (per-IP or server connection cap)", rejectedDelta: 1, botFlagDelta: 1, throttleKey: `connlim:${ip}` });
        cb(false, 429, "Too many connections");
        return;
      }
      cb(true);
    },
  });
}

function kickAccountSocket(opts: {
  readonly clients: Map<WebSocket, ClientSession>;
  readonly accountId: string;
  readonly code?: number | undefined;
  readonly reason?: string | undefined;
}): boolean {
  for (const [ws, session] of opts.clients) {
    if (session.accountId !== opts.accountId) continue;
    ws.close?.(opts.code ?? 4008, opts.reason ?? "Kicked by admin");
    return true;
  }
  return false;
}

function createGameHttpServer(opts: {
  readonly sim: WorldSim;
  readonly authConfig: AdminAuthConfig;
  readonly clients: Map<WebSocket, ClientSession>;
  readonly audit: AuditLogger;
}): ReturnType<typeof createServer> {
  const kickByAccountId = (accountId: string, code?: number, reason?: string): boolean =>
    kickAccountSocket({ clients: opts.clients, accountId, code, reason });
  return createServer((req, res) => {
    if (!handleAdminHttpRequest({ req, res, sim: opts.sim, authConfig: opts.authConfig, kickByAccountId, audit: opts.audit })) {
      handleHealthRequest(req, res, opts.audit);
    }
  });
}

function bindWssConnectionHandler(opts: {
  readonly wss: WebSocketServer; readonly limiter: IpConnectionLimiter; readonly sim: WorldSim;
  readonly clients: Map<WebSocket, ClientSession>; readonly authConfig: AdminAuthConfig; readonly audit: AuditLogger;
}): void {
  opts.wss.on("connection", (ws, req) => {
    const ip = extractClientIp(req);
    if (!opts.limiter.tryAcquire(ip)) {
      opts.audit.log({ category: "security", event: "bot_conn_limit", severity: "alert", ip, detail: "Rejected WS on acquire (server busy)", rejectedDelta: 1, botFlagDelta: 1, throttleKey: `busy:${ip}` });
      ws.close(1013, "Server busy");
      return;
    }
    req.socket?.setNoDelay?.(true);
    attachClient({ ws, sim: opts.sim, clients: opts.clients, authConfig: opts.authConfig, clientIp: ip, audit: opts.audit, onRelease: () => opts.limiter.release(ip) });
  });
}

export async function startGameServer(
  options: {
    readonly port?: number; readonly worldSeed?: number; readonly savePath?: string | undefined;
    readonly adminAuth?: AdminAuthConfig | undefined; readonly floorDurationSec?: number | undefined; readonly hardcore?: boolean | undefined;
  } = {},
): Promise<RunningGameServer> {
  const { port, host, worldSeed, savePath, floorDurationSec, hardcore } = resolveServerConfig(options);
  const authConfig = options.adminAuth ?? resolveAdminAuthConfig();
  const sim = new WorldSim(worldSeed, { persistencePath: savePath, floorDurationSec, hardcore });
  const audit = new AuditLogger(sim.persistence);
  const clients = new Map<WebSocket, ClientSession>();
  const httpServer = createGameHttpServer({ sim, authConfig, clients, audit });
  const limiter = new IpConnectionLimiter();
  const wss = createBoundWss(httpServer, limiter, audit);
  bindWssConnectionHandler({ wss, limiter, sim, clients, authConfig, audit });
  const timer = setInterval(() => { sim.step(1 / TICK_RATE); broadcastTickSnapshots({ clients, sim }); }, 1000 / TICK_RATE);
  const heartbeat = setInterval(() => sweepDeadClients(clients), 5000);
  await new Promise<void>((resolve) => httpServer.listen(port, host, resolve));
  const addr = httpServer.address();
  const actualPort = typeof addr === "object" && addr ? addr.port : port;
  console.log(`[game-server] listening on http://${host}:${actualPort}`);
  return {
    port: actualPort,
    close: () => new Promise((resolve) => {
      clearInterval(timer); clearInterval(heartbeat); sim.savePersistenceNow(); sim.closePersistence();
      wss.close(() => httpServer.close(() => resolve()));
    }),
  };
}

function parseClientMessage(raw: Buffer | string): ClientMessage | null {
  try {
    const parsed = ClientMessageSchema.safeParse(JSON.parse(raw.toString()));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

function dispatchSessionMessage(opts: {
  readonly msg: ClientMessage; readonly session: ClientSession; readonly sim: WorldSim; readonly authConfig: AdminAuthConfig;
}): void {
  opts.session.alive = true;
  if (opts.msg.t === "admin" && opts.msg.action === "auth") {
    buildMessageHandlers(opts).admin();
    return;
  }
  opts.sim.enqueueCommand(() => {
    if (!opts.sim.getPlayer(opts.session.playerId)) return;
    if ("seq" in opts.msg && opts.msg.t !== "input") opts.sim.ackActionSeq(opts.session.playerId, opts.msg.seq);
    buildMessageHandlers(opts)[opts.msg.t]();
  });
}

function rejectPacketFlood(opts: { readonly ctx: Parameters<typeof attachClient>[0]; readonly session: ClientSession | null; readonly cleanup: () => void }): void {
  const playerName = opts.session ? opts.ctx.sim.getPlayer(opts.session.playerId)?.name : undefined;
  opts.ctx.audit?.log({ category: "security", event: "bot_packet_flood", severity: "alert", ip: opts.ctx.clientIp, accountId: opts.session?.accountId, playerName, detail: "Exceeded packet rate limit (90 pkt/s)", rejectedDelta: 1, botFlagDelta: 1, throttleKey: `flood:${opts.ctx.clientIp}` });
  opts.cleanup();
  opts.ctx.ws.close?.(1008, "Rate limit exceeded");
}

function handleIncomingRawMessage(opts: {
  readonly buf: Buffer | string; readonly rateLimiter: PacketRateLimiter; readonly ctx: Parameters<typeof attachClient>[0];
  readonly getSession: () => ClientSession | null; readonly cleanup: () => void; readonly routeMessage: (msg: ClientMessage) => void;
}): void {
  const session = opts.getSession();
  if (!opts.rateLimiter.allow()) { rejectPacketFlood({ ctx: opts.ctx, session, cleanup: opts.cleanup }); return; }
  const msg = parseClientMessage(opts.buf);
  if (msg) { opts.routeMessage(msg); return; }
  opts.ctx.audit?.log({ category: "security", event: "bot_invalid_json", severity: "warn", ip: opts.ctx.clientIp, accountId: session?.accountId, detail: "Rejected malformed/invalid WS payload", rejectedDelta: 1, botFlagDelta: 1, throttleKey: `badjson:${opts.ctx.clientIp}` });
}

function startHandshakeTimer(ctx: Parameters<typeof attachClient>[0], cleanup: () => void): ReturnType<typeof setTimeout> {
  const timer = setTimeout(() => {
    ctx.audit?.log({ category: "security", event: "bot_handshake_timeout", severity: "warn", ip: ctx.clientIp, detail: "WS connected without hello within 5s", rejectedDelta: 1, botFlagDelta: 1, throttleKey: `ht:${ctx.clientIp}` });
    cleanup(); ctx.ws.close?.(4000, "Handshake timeout");
  }, HANDSHAKE_TIMEOUT_MS);
  timer.unref?.();
  return timer;
}

export function attachClient(ctx: {
  readonly ws: WebSocket; readonly sim: WorldSim; readonly clients: Map<WebSocket, ClientSession>;
  readonly authConfig: AdminAuthConfig; readonly clientIp?: string | undefined;
  readonly audit?: AuditLogger | undefined; readonly onRelease?: () => void;
}): void {
  const rateLimiter = new PacketRateLimiter();
  let session: ClientSession | null = null;
  let cleaned = false;
  let timer: ReturnType<typeof setTimeout> | null = startHandshakeTimer(ctx, () => cleanup());
  const cleanup = (): void => {
    if (cleaned) return;
    cleaned = true;
    if (timer) { clearTimeout(timer); timer = null; }
    ctx.clients.delete(ctx.ws);
    if (session) { logPlayerLeave({ audit: ctx.audit, ip: ctx.clientIp, accountId: session.accountId, player: ctx.sim.getPlayer(session.playerId), connectedAtMs: session.auditTracker?.connectedAtMs ?? Date.now() }); ctx.sim.removePlayer(session.playerId); }
    ctx.onRelease?.();
  };
  ctx.ws.on("pong", () => { if (session) session.alive = true; });
  ctx.ws.on("close", cleanup);
  ctx.ws.on("error", cleanup);
  const routeMessage = (msg: ClientMessage): void => {
    if (msg.t === "ping") { sendJson(ctx.ws, { t: "pong", t0: msg.t0 }); return; }
    if (session) { dispatchSessionMessage({ msg, session, sim: ctx.sim, authConfig: ctx.authConfig }); return; }
    if (msg.t !== "hello") {
      ctx.audit?.log({ category: "security", event: "bot_unexpected_packet", severity: "warn", ip: ctx.clientIp, detail: `Sent '${msg.t}' before hello handshake`, rejectedDelta: 1, botFlagDelta: 1, throttleKey: `unexp:${ctx.clientIp}` });
      cleanup(); ctx.ws.close?.(4002, "Expected hello"); return;
    }
    if (timer) { clearTimeout(timer); timer = null; }
    session = completeHelloHandshake({ msg, ws: ctx.ws, sim: ctx.sim, clients: ctx.clients, authConfig: ctx.authConfig, clientIp: ctx.clientIp, audit: ctx.audit, cleanup });
  };
  ctx.ws.on("message", (buf) => handleIncomingRawMessage({ buf: buf as Buffer | string, rateLimiter, ctx, getSession: () => session, cleanup, routeMessage }));
}
