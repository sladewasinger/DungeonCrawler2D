/** Typed HTTP client for the ADMIN_TOKEN-gated game-server maintenance endpoints. */
import type {
  AdminAuditEvent,
  AdminIpSummary,
  AdminMaintenanceAction as AdminActionPayload,
  AdminPlayerSummary as AdminPlayerInfo,
  AdminStatusSnapshot as AdminServerStatus,
} from "@dc2d/contracts";

export type { AdminActionPayload, AdminAuditEvent, AdminIpSummary, AdminPlayerInfo, AdminServerStatus };

export interface AdminLogQuery {
  readonly category?: string | undefined;
  readonly severity?: string | undefined;
  readonly ip?: string | undefined;
  readonly q?: string | undefined;
  readonly limit?: number | undefined;
}

export interface AdminApiResponse {
  readonly ok: boolean;
  readonly httpStatus: number;
  readonly message?: string | undefined;
  readonly error?: string | undefined;
  readonly status?: AdminServerStatus | undefined;
  readonly logs?: readonly AdminAuditEvent[] | undefined;
  readonly total?: number | undefined;
}

export function resolveAdminApiBase(wsUrl = import.meta.env.VITE_GAME_WS_URL as string | undefined): string {
  const trimmed = wsUrl?.trim() ?? "";
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    const proto = parsed.protocol === "wss:" ? "https:" : parsed.protocol === "ws:" ? "http:" : parsed.protocol;
    return `${proto}//${parsed.host}`;
  } catch {
    return "";
  }
}

async function requestAdminJson(path: string, token: string, init?: RequestInit): Promise<AdminApiResponse> {
  const url = `${resolveAdminApiBase()}${path}`;
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean; message?: string; error?: string; status?: AdminServerStatus;
      logs?: AdminAuditEvent[]; total?: number;
    };
    return {
      ok: Boolean(res.ok && data.ok), httpStatus: res.status, message: data.message,
      error: data.error, status: data.status, logs: data.logs, total: data.total,
    };
  } catch (err) {
    return { ok: false, httpStatus: 0, error: err instanceof Error ? err.message : "Network error" };
  }
}

export function fetchAdminStatus(token: string): Promise<AdminApiResponse> {
  return requestAdminJson("/api/admin/status", token, { method: "GET" });
}

export function fetchAdminLogs(token: string, query: AdminLogQuery = {}): Promise<AdminApiResponse> {
  const params = new URLSearchParams();
  const entries: readonly [string, string | undefined][] = [
    ["category", query.category === "all" ? undefined : query.category],
    ["severity", query.severity === "all" ? undefined : query.severity],
    ["ip", query.ip],
    ["q", query.q],
    ["limit", query.limit ? String(query.limit) : undefined],
  ];
  for (const [k, v] of entries) {
    if (v) params.set(k, v);
  }
  const qs = params.toString();
  return requestAdminJson(`/api/admin/logs${qs ? `?${qs}` : ""}`, token, { method: "GET" });
}

export function postAdminAction(token: string, payload: AdminActionPayload): Promise<AdminApiResponse> {
  return requestAdminJson("/api/admin/action", token, { method: "POST", body: JSON.stringify(payload) });
}
