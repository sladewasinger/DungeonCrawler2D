/** Fail-closed, ADMIN_TOKEN-gated HTTP endpoints for server maintenance (/api/admin/status, /api/admin/action). */
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  buildAdminStatusSnapshot, executeAdminMaintenanceAction, parseAdminActionPayload,
  type AdminMaintenanceHost,
} from "../sim/admin/adminMaintenance.js";
import type { WorldSim } from "../sim/worldSim.js";
import { attemptAdminAuth, isAdminIpLocked, type AdminAuthConfig } from "./adminAuth.js";
import { extractClientIp, isAllowedOriginVerify, isAllowedWsOrigin } from "./wsSecurity.js";

const ADMIN_PREFIX = "/api/admin";
const MAX_ACTION_BODY_BYTES = 16 * 1024;
const ERR_LOCKED = "Too many failed attempts. Try again later.";

function applySecurityHeaders(res: ServerResponse, origin: string | undefined, allowedOrigin: boolean): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Origin");
  if (origin && allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function extractBearerToken(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || undefined;
}

function authorizeAdminRequest(opts: {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly authConfig: AdminAuthConfig;
}): boolean {
  if (!opts.authConfig.adminToken) {
    sendJson(opts.res, 503, { ok: false, error: "ADMIN_TOKEN is not configured on the server." });
    return false;
  }
  const clientIp = extractClientIp(opts.req);
  if (isAdminIpLocked(clientIp)) {
    sendJson(opts.res, 429, { ok: false, error: ERR_LOCKED });
    return false;
  }
  const token = extractBearerToken(opts.req.headers.authorization);
  const ok = attemptAdminAuth({ isAdmin: false, failedAuthAttempts: 0, clientIp, playerId: "http-admin" }, token, opts.authConfig);
  if (ok) return true;
  const locked = isAdminIpLocked(clientIp);
  sendJson(opts.res, locked ? 429 : 401, { ok: false, error: locked ? ERR_LOCKED : "Unauthorized" });
  return false;
}

function handleActionBody(raw: string, res: ServerResponse, host: AdminMaintenanceHost): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    sendJson(res, 400, { ok: false, error: "Invalid JSON body." });
    return;
  }
  const action = parseAdminActionPayload(parsed);
  if (!action) {
    sendJson(res, 400, { ok: false, error: "Unsupported or invalid admin action payload." });
    return;
  }
  const result = executeAdminMaintenanceAction(host, action);
  sendJson(res, result.ok ? 200 : 400, { ok: result.ok, message: result.message, status: buildAdminStatusSnapshot(host) });
}

function readAndExecuteAction(req: IncomingMessage, res: ServerResponse, host: AdminMaintenanceHost): void {
  let raw = "";
  let tooLarge = false;
  req.setEncoding("utf8");
  req.on("data", (chunk: string) => {
    if (raw.length + chunk.length > MAX_ACTION_BODY_BYTES) { tooLarge = true; return; }
    raw += chunk;
  });
  req.on("end", () => {
    if (tooLarge) { sendJson(res, 413, { ok: false, error: "Payload too large." }); return; }
    handleActionBody(raw, res, host);
  });
}

function handlePreflight(res: ServerResponse): true {
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Max-Age", "600");
  res.writeHead(204);
  res.end();
  return true;
}

function dispatchAdminRoute(opts: {
  readonly pathname: string;
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly host: AdminMaintenanceHost;
}): void {
  const { pathname, req, res, host } = opts;
  if (pathname === `${ADMIN_PREFIX}/status`) {
    if (req.method !== "GET") { sendJson(res, 405, { ok: false, error: "Method not allowed." }); return; }
    sendJson(res, 200, { ok: true, status: buildAdminStatusSnapshot(host) });
    return;
  }
  if (pathname === `${ADMIN_PREFIX}/action`) {
    if (req.method !== "POST") { sendJson(res, 405, { ok: false, error: "Method not allowed." }); return; }
    readAndExecuteAction(req, res, host);
    return;
  }
  sendJson(res, 404, { ok: false, error: "Not found." });
}

export function handleAdminHttpRequest(opts: {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly sim: WorldSim;
  readonly authConfig: AdminAuthConfig;
  readonly kickByAccountId: (accountId: string, code?: number, reason?: string) => boolean;
}): boolean {
  const pathname = (opts.req.url ?? "/").split("?")[0] ?? "/";
  if (!pathname.startsWith(ADMIN_PREFIX)) return false;
  const origin = opts.req.headers.origin;
  const originOk = isAllowedOriginVerify(opts.req) && isAllowedWsOrigin(origin);
  applySecurityHeaders(opts.res, origin, originOk);
  if (!originOk) { sendJson(opts.res, 403, { ok: false, error: "Forbidden origin." }); return true; }
  if (opts.req.method === "OPTIONS") return handlePreflight(opts.res);
  if (!authorizeAdminRequest(opts)) return true;
  dispatchAdminRoute({ pathname, req: opts.req, res: opts.res, host: opts.sim.adminMaintenanceHost(opts.kickByAccountId) });
  return true;
}
