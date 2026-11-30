/** Typed HTTP client for the ADMIN_TOKEN-gated game-server maintenance endpoints. */
import type {
  AdminMaintenanceAction as AdminActionPayload,
  AdminPlayerSummary as AdminPlayerInfo,
  AdminStatusSnapshot as AdminServerStatus,
} from "@dc2d/contracts";

export type { AdminActionPayload, AdminPlayerInfo, AdminServerStatus };

export interface AdminApiResponse {
  readonly ok: boolean;
  readonly httpStatus: number;
  readonly message?: string | undefined;
  readonly error?: string | undefined;
  readonly status?: AdminServerStatus | undefined;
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
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string; status?: AdminServerStatus };
    return { ok: Boolean(res.ok && data.ok), httpStatus: res.status, message: data.message, error: data.error, status: data.status };
  } catch (err) {
    return { ok: false, httpStatus: 0, error: err instanceof Error ? err.message : "Network error" };
  }
}

export function fetchAdminStatus(token: string): Promise<AdminApiResponse> {
  return requestAdminJson("/api/admin/status", token, { method: "GET" });
}

export function postAdminAction(token: string, payload: AdminActionPayload): Promise<AdminApiResponse> {
  return requestAdminJson("/api/admin/action", token, { method: "POST", body: JSON.stringify(payload) });
}
