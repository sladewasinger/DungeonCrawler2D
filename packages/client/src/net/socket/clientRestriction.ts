/** Parses WebSocket kick/ban close codes and manages restriction screen countdown copy. */

const CLIENT_KICK_FALLBACK_MS = 5 * 60 * 1000;
const WS_CLOSE_KICKED = 4008;
const WS_CLOSE_BANNED = 4009;

export interface ClientRestrictionState {
  readonly kind: "kick" | "ban";
  readonly untilMs: number | null;
}

export interface SocketCloseInfo {
  readonly code?: number | undefined;
  readonly reason?: string | undefined;
}

function parseKickUntilMs(reason: string | undefined, nowMs: number): number {
  if (!reason?.startsWith("KICKED:")) return nowMs + CLIENT_KICK_FALLBACK_MS;
  const parsed = Number(reason.slice("KICKED:".length));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : nowMs + CLIENT_KICK_FALLBACK_MS;
}

export function parseRestrictionCloseEvent(info?: SocketCloseInfo, nowMs = Date.now()): ClientRestrictionState | null {
  if (!info) return null;
  if (info.code === WS_CLOSE_BANNED || info.reason === "BANNED") {
    return { kind: "ban", untilMs: null };
  }
  if (info.code === WS_CLOSE_KICKED || info.reason?.startsWith("KICKED")) {
    return { kind: "kick", untilMs: parseKickUntilMs(info.reason, nowMs) };
  }
  return null;
}

export function formatKickCountdown(untilMs: number | null, nowMs = Date.now()): string {
  const remSec = Math.max(0, Math.ceil(((untilMs ?? nowMs) - nowMs) / 1000));
  const mins = Math.floor(remSec / 60);
  const secs = remSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
