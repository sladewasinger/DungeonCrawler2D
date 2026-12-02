/** Fail-closed, ADMIN_TOKEN-gated HTTP endpoints for server maintenance (/api/admin/status, /api/admin/action). */
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  buildAdminStatusSnapshot, executeAdminMaintenanceAction, parseAdminActionPayload,
  type AdminMaintenanceHost,
} from "../sim/admin/adminMaintenance.js";
import type { WorldSim } from "../sim/worldSim.js";
import { attemptAdminAuth, isAdminIpLocked, type AdminAuthConfig } from "./adminAuth.js";
import type { AuditLogger } from "./auditLogger.js";
import { extractClientIp, isAllowedOriginVerify, isAllowedWsOrigin } from "./wsSecurity.js";

const ADMIN_PREFIX = "/api/admin";
const MAX_ACTION_BODY_BYTES = 16 * 1024;
const ERR_LOCKED = "Too many failed attempts. Try again later.";
const ERR_METHOD = "Method not allowed.";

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

function sendAuthFailure(opts: { readonly res: ServerResponse; readonly audit?: AuditLogger | undefined; readonly clientIp: string; readonly locked: boolean }): false {
  const { res, audit, clientIp, locked } = opts;
  audit?.log({
    category: "security",
    event: locked ? "admin_ip_lockout" : "admin_auth_fail",
    severity: locked ? "alert" : "warn",
    ip: clientIp,
    detail: locked ? "Admin IP locked out after 5 failed attempts" : "Invalid ADMIN_TOKEN attempt on /api/admin",
    rejectedDelta: 1,
    botFlagDelta: 1,
    ...(locked ? { throttleKey: `admlock:${clientIp}` } : {}),
  });
  sendJson(res, locked ? 429 : 401, { ok: false, error: locked ? ERR_LOCKED : "Unauthorized" });
  return false;
}

function authorizeAdminRequest(opts: {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly authConfig: AdminAuthConfig;
  readonly audit?: AuditLogger | undefined;
}): boolean {
  if (!opts.authConfig.adminToken) {
    sendJson(opts.res, 503, { ok: false, error: "ADMIN_TOKEN is not configured on the server." });
    return false;
  }
  const clientIp = extractClientIp(opts.req);
  if (isAdminIpLocked(clientIp)) return sendAuthFailure({ res: opts.res, audit: opts.audit, clientIp, locked: true });
  const token = extractBearerToken(opts.req.headers.authorization);
  const ok = attemptAdminAuth({ isAdmin: false, failedAuthAttempts: 0, clientIp, playerId: "http-admin" }, token, opts.authConfig);
  return ok ? true : sendAuthFailure({ res: opts.res, audit: opts.audit, clientIp, locked: isAdminIpLocked(clientIp) });
}

function handleActionBody(opts: {
  readonly raw: string; readonly res: ServerResponse; readonly host: AdminMaintenanceHost;
  readonly audit?: AuditLogger | undefined; readonly clientIp: string;
}): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(opts.raw);
  } catch {
    sendJson(opts.res, 400, { ok: false, error: "Invalid JSON body." });
    return;
  }
  const action = parseAdminActionPayload(parsed);
  if (!action) {
    sendJson(opts.res, 400, { ok: false, error: "Unsupported or invalid admin action payload." });
    return;
  }
  const result = executeAdminMaintenanceAction(opts.host, action);
  opts.audit?.log({
    category: "admin",
    event: `admin_${action.action}`,
    severity: result.ok ? "info" : "warn",
    ip: opts.clientIp,
    accountId: "accountId" in action ? action.accountId : undefined,
    detail: result.message,
  });
  sendJson(opts.res, result.ok ? 200 : 400, { ok: result.ok, message: result.message, status: buildAdminStatusSnapshot(opts.host) });
}

function readAndExecuteAction(opts: {
  readonly req: IncomingMessage; readonly res: ServerResponse; readonly host: AdminMaintenanceHost; readonly audit?: AuditLogger | undefined;
}): void {
  const clientIp = extractClientIp(opts.req);
  let raw = "";
  let tooLarge = false;
  opts.req.setEncoding("utf8");
  opts.req.on("data", (chunk: string) => {
    if (raw.length + chunk.length > MAX_ACTION_BODY_BYTES) { tooLarge = true; return; }
    raw += chunk;
  });
  opts.req.on("end", () => {
    if (tooLarge) { sendJson(opts.res, 413, { ok: false, error: "Payload too large." }); return; }
    handleActionBody({ raw, res: opts.res, host: opts.host, audit: opts.audit, clientIp });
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

function parseLogsFilter(rawUrl: string | undefined) {
  const sp = new URL(rawUrl ?? "/api/admin/logs", "http://localhost").searchParams;
  const rawLimit = Number(sp.get("limit"));
  const opt = (k: string): string | undefined => sp.get(k) ?? undefined;
  return {
    category: opt("category"), severity: opt("severity"), ip: opt("ip"), q: opt("q"),
    limit: Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 200,
  };
}

function handleLogsQuery(req: IncomingMessage, res: ServerResponse, audit: AuditLogger | undefined): void {
  if (req.method !== "GET") { sendJson(res, 405, { ok: false, error: ERR_METHOD }); return; }
  const result = audit?.queryLogs(parseLogsFilter(req.url)) ?? { total: 0, logs: [] };
  sendJson(res, 200, { ok: true, ...result });
}

function dispatchAdminRoute(opts: {
  readonly pathname: string;
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly host: AdminMaintenanceHost;
  readonly audit?: AuditLogger | undefined;
}): void {
  const { pathname, req, res, host, audit } = opts;
  if (pathname === `${ADMIN_PREFIX}/status`) {
    if (req.method !== "GET") { sendJson(res, 405, { ok: false, error: ERR_METHOD }); return; }
    sendJson(res, 200, { ok: true, status: buildAdminStatusSnapshot(host) });
    return;
  }
  if (pathname === `${ADMIN_PREFIX}/logs`) {
    handleLogsQuery(req, res, audit);
    return;
  }
  if (pathname === `${ADMIN_PREFIX}/action`) {
    if (req.method !== "POST") { sendJson(res, 405, { ok: false, error: ERR_METHOD }); return; }
    readAndExecuteAction({ req, res, host, audit });
    return;
  }
  sendJson(res, 404, { ok: false, error: "Not found." });
}

function checkOriginAllowed(req: IncomingMessage): { readonly origin: string | undefined; readonly ok: boolean } {
  const origin = req.headers.origin;
  return { origin, ok: isAllowedOriginVerify(req) && isAllowedWsOrigin(origin) };
}

function rejectBadOrigin(opts: { readonly res: ServerResponse; readonly audit?: AuditLogger | undefined; readonly ip: string; readonly origin: string | undefined; readonly pathname: string }): true {
  opts.audit?.log({ category: "security", event: "bot_bad_origin", severity: "alert", ip: opts.ip, detail: `Forbidden origin ${opts.origin ?? "none"} on ${opts.pathname}`, rejectedDelta: 1, botFlagDelta: 1 });
  sendJson(opts.res, 403, { ok: false, error: "Forbidden origin." });
  return true;
}

export function handleAdminHttpRequest(opts: {
  readonly req: IncomingMessage;
  readonly res: ServerResponse;
  readonly sim: WorldSim;
  readonly authConfig: AdminAuthConfig;
  readonly kickByAccountId: (accountId: string, code?: number, reason?: string) => boolean;
  readonly audit?: AuditLogger | undefined;
}): boolean {
  const pathname = (opts.req.url ?? "/").split("?")[0] ?? "/";
  if (!pathname.startsWith(ADMIN_PREFIX)) return false;
  const { origin, ok: originOk } = checkOriginAllowed(opts.req);
  applySecurityHeaders(opts.res, origin, originOk);
  if (!originOk) return rejectBadOrigin({ res: opts.res, audit: opts.audit, ip: extractClientIp(opts.req), origin, pathname });
  if (opts.req.method === "OPTIONS") return handlePreflight(opts.res);
  if (!authorizeAdminRequest(opts)) return true;
  dispatchAdminRoute({ pathname, req: opts.req, res: opts.res, host: opts.sim.adminMaintenanceHost(opts.kickByAccountId, opts.audit), audit: opts.audit });
  return true;
}
