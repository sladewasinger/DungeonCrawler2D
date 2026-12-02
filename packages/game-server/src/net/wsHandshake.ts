/** WebSocket hello handshake authentication, account restriction enforcement, and session creation. */
import { DEFAULT_APPEARANCE, type ClientMessage } from "@dc2d/engine";
import { WebSocket } from "ws";
import { restrictionClosePayload } from "../sim/admin/accountRestrictions.js";
import { TICK_RATE, type WorldSim } from "../sim/worldSim.js";
import type { AdminAuthConfig } from "./adminAuth.js";
import type { AuditLogger } from "./auditLogger.js";
import { createSessionAuditTracker, logPlayerJoin, logRestrictedRejection } from "./sessionAuditHelper.js";
import { buildClientSnapshot, makeZoneBroadcastData, sendJson, type ClientSession } from "./wsSession.js";

function evictExistingSocket(clients: Map<WebSocket, ClientSession>, playerId: string): void {
  for (const [sock, sess] of clients) {
    if (sess.playerId !== playerId) continue;
    sess.cleanup();
    if (sock.readyState === WebSocket.OPEN || sock.readyState === WebSocket.CONNECTING) sock.close?.(4001, "Signed in elsewhere");
    break;
  }
}

function authenticateHelloOrReject(opts: {
  readonly msg: Extract<ClientMessage, { t: "hello" }>;
  readonly ws: WebSocket;
  readonly sim: WorldSim;
  readonly clientIp: string | undefined;
  readonly audit: AuditLogger | undefined;
  readonly cleanup: () => void;
}) {
  const { msg, sim, ws, cleanup } = opts;
  const preRestricted = msg.accountId ? sim.restrictions.getActive(msg.accountId) : null;
  const auth = preRestricted ? null : sim.authenticateSession({ accountId: msg.accountId, resumeToken: msg.resumeToken });
  const restricted = preRestricted ?? (auth ? sim.restrictions.getActive(auth.accountId) : null);
  if (!restricted) return auth;
  const close = restrictionClosePayload(restricted);
  logRestrictedRejection({ audit: opts.audit, ip: opts.clientIp, accountId: restricted.accountId, playerName: msg.name, kind: restricted.kind, reason: close.reason });
  ws.close?.(close.code, close.reason);
  cleanup();
  return null;
}

export function completeHelloHandshake(opts: {
  readonly msg: Extract<ClientMessage, { t: "hello" }>;
  readonly ws: WebSocket; readonly sim: WorldSim; readonly clients: Map<WebSocket, ClientSession>;
  readonly authConfig: AdminAuthConfig; readonly clientIp: string | undefined;
  readonly audit?: AuditLogger | undefined; readonly cleanup: () => void;
}): ClientSession | null {
  const auth = authenticateHelloOrReject({ msg: opts.msg, ws: opts.ws, sim: opts.sim, clientIp: opts.clientIp, audit: opts.audit, cleanup: opts.cleanup });
  if (!auth) return null;
  const playerId = opts.sim.addPlayer(opts.msg.name, opts.msg.appearance ?? DEFAULT_APPEARANCE, {
    accountId: auth.accountId, tokenHash: auth.tokenHash, onEvict: (oldPid) => evictExistingSocket(opts.clients, oldPid),
  });
  const player = opts.sim.getPlayer(playerId);
  const auditTracker = createSessionAuditTracker(player);
  const session: ClientSession = {
    playerId, accountId: auth.accountId, clientIp: opts.clientIp, audit: opts.audit, auditTracker, pendingAdminChat: [],
    sentDeltaZoneId: "", sentGlobalDeltaSig: "", sentChunkDeltaRevs: new Map(), lastInvSig: "", lastHubRev: -1,
    alive: true, isAdmin: opts.authConfig.allowOpenDevAdmin, failedAuthAttempts: 0, cleanup: opts.cleanup,
  };
  opts.clients.set(opts.ws, session);
  logPlayerJoin({
    audit: opts.audit, ip: opts.clientIp, accountId: auth.accountId, player,
    floorNumber: opts.sim.floor.clock.floorNumber, resumed: !auth.issuedCredentials,
  });
  sendJson(opts.ws, {
    t: "welcome", playerId, worldSeed: opts.sim.worldSeed, dayPhase: opts.sim.dayPhase, dayPaused: opts.sim.dayPaused, tickRate: TICK_RATE,
    ...(auth.issuedCredentials ? { accountId: auth.issuedCredentials.accountId, resumeToken: auth.issuedCredentials.resumeToken } : {}),
  });
  const initData = makeZoneBroadcastData({ sim: opts.sim, zoneId: opts.sim.zones.zoneIdForPlayer(playerId), includeEvents: false, allChat: [] });
  sendJson(opts.ws, buildClientSnapshot({ sim: opts.sim, session, data: initData, onlinePlayers: Math.max(1, opts.clients.size) }));
  return session;
}
