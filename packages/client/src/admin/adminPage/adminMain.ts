/** Entry point for the ADMIN_TOKEN-gated Server Maintenance web console (/admin.html). */
import {
  fetchAdminLogs, fetchAdminStatus, postAdminAction, resolveAdminApiBase,
  type AdminActionPayload, type AdminAuditEvent, type AdminServerStatus,
} from "./adminApi.js";
import { buildAuditLogCard, buildUniqueIpsCard } from "./adminAuditViews.js";
import { ensureAdminStyles } from "./adminStyles.js";
import { buildDangerZone, buildPlayersTable, buildStatusCards, buildWorldControls, el, makeActionBtn } from "./adminViewHelpers.js";

const TOKEN_STORAGE_KEY = "dc2d_admin_token";

class AdminConsoleApp {
  private token = sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
  private status: AdminServerStatus | null = null;
  private logs: readonly AdminAuditEvent[] = [];
  private logsTotal = 0;
  private category = "all";
  private search = "";
  private selectedIp = "";
  private autoRefreshTimer: number | null = null;
  private banner: { readonly ok: boolean; readonly text: string } | null = null;
  private busy = false;

  constructor(private readonly root: HTMLElement) {
    ensureAdminStyles();
    if (this.token) void this.authenticateAndLoad(this.token);
    else this.render();
  }

  private setToken(next: string): void {
    this.token = next;
    if (next) sessionStorage.setItem(TOKEN_STORAGE_KEY, next);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }

  private async loadFilteredLogs(): Promise<void> {
    if (!this.token) return;
    const res = await fetchAdminLogs(this.token, {
      category: this.category, ip: this.selectedIp || undefined, q: this.search || undefined, limit: 200,
    });
    if (res.ok && res.logs) {
      this.logs = res.logs;
      this.logsTotal = res.total ?? res.logs.length;
    }
  }

  private async authenticateAndLoad(candidate: string): Promise<void> {
    this.busy = true;
    this.render();
    const res = await fetchAdminStatus(candidate);
    this.busy = false;
    if (res.ok && res.status) {
      this.setToken(candidate);
      this.status = res.status;
      this.logs = res.status.auditLogs ?? [];
      this.logsTotal = res.status.counts.totalAuditEvents ?? this.logs.length;
      this.banner = null;
    } else {
      this.setToken("");
      this.status = null;
      this.banner = { ok: false, text: res.error ?? `Authentication failed (HTTP ${res.httpStatus})` };
    }
    this.render();
  }

  private async syncLogsFromStatus(status: AdminServerStatus): Promise<void> {
    if (this.category === "all" && !this.search && !this.selectedIp) {
      this.logs = status.auditLogs ?? [];
      this.logsTotal = status.counts.totalAuditEvents ?? this.logs.length;
      return;
    }
    await this.loadFilteredLogs();
  }

  private clearAuthOnUnauthorized(httpStatus: number): void {
    if (httpStatus !== 401 && httpStatus !== 429) return;
    this.stopAutoRefresh();
    this.setToken("");
    this.status = null;
  }

  private async refreshStatus(silent = false): Promise<void> {
    if (!this.token || this.busy) return;
    if (!silent) { this.busy = true; this.render(); }
    const [res] = await Promise.all([fetchAdminStatus(this.token), this.loadFilteredLogs()]);
    this.busy = false;
    if (res.ok && res.status) this.status = res.status;
    else {
      this.clearAuthOnUnauthorized(res.httpStatus);
      this.banner = { ok: false, text: res.error ?? `Refresh failed (HTTP ${res.httpStatus})` };
    }
    this.render();
  }

  private stopAutoRefresh(): void {
    if (this.autoRefreshTimer !== null) { window.clearInterval(this.autoRefreshTimer); this.autoRefreshTimer = null; }
  }

  private toggleAutoRefresh(): void {
    if (this.autoRefreshTimer !== null) { this.stopAutoRefresh(); this.render(); return; }
    this.autoRefreshTimer = window.setInterval(() => { void this.refreshStatus(true); }, 5000);
    this.render();
  }

  private async applyLogFilter(patch: { readonly category?: string; readonly search?: string; readonly selectedIp?: string }): Promise<void> {
    if (patch.category !== undefined) this.category = patch.category;
    if (patch.search !== undefined) this.search = patch.search;
    if (patch.selectedIp !== undefined) this.selectedIp = patch.selectedIp;
    await this.loadFilteredLogs();
    this.render();
  }

  private async runAction(payload: AdminActionPayload): Promise<void> {
    if (!this.token || this.busy) return;
    this.busy = true;
    this.render();
    const res = await postAdminAction(this.token, payload);
    this.busy = false;
    if (res.status) {
      this.status = res.status;
      await this.syncLogsFromStatus(res.status);
    }
    this.clearAuthOnUnauthorized(res.httpStatus);
    this.banner = { ok: res.ok, text: res.message ?? res.error ?? `Request finished (HTTP ${res.httpStatus})` };
    this.render();
  }

  private renderLogin(): void {
    const wrap = el("div", "adm-login-wrap");
    const card = el("form", "adm-card adm-login-card");
    const apiBase = resolveAdminApiBase() || window.location.origin;
    card.append(
      el("h1", "adm-title", "Admin Maintenance Console"),
      el("p", "adm-sub", `Target server: ${apiBase}`),
    );
    if (this.banner) card.append(el("div", this.banner.ok ? "adm-banner adm-banner-ok" : "adm-banner adm-banner-err", this.banner.text));
    const input = el("input", "adm-input");
    input.type = "password";
    input.placeholder = "Enter ADMIN_TOKEN";
    input.autocomplete = "current-password";
    input.disabled = this.busy;
    const submit = el("button", "adm-btn adm-btn-primary", this.busy ? "Verifying..." : "Unlock Admin Console");
    submit.type = "submit";
    submit.disabled = this.busy;
    card.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (val) void this.authenticateAndLoad(val);
    });
    card.append(input, submit);
    wrap.append(card);
    this.root.replaceChildren(wrap);
  }

  private renderDashboard(status: AdminServerStatus): void {
    const wrap = el("div", "adm-wrap");
    const head = el("div", "adm-head");
    const titleBox = el("div");
    titleBox.append(
      el("h1", "adm-title", "DungeonCrawler 2D — Admin Maintenance"),
      el("p", "adm-sub", `Server: ${resolveAdminApiBase() || window.location.origin} · Protocol v${status.protocol}`),
    );
    const actions = el("div", "adm-row");
    const refreshBtn = makeActionBtn(this.busy ? "Working..." : "Refresh", () => { void this.refreshStatus(); }, "adm-btn-primary");
    refreshBtn.disabled = this.busy;
    const autoBtn = makeActionBtn(this.autoRefreshTimer !== null ? "Live 5s: ON" : "Live 5s: OFF", () => this.toggleAutoRefresh(), this.autoRefreshTimer !== null ? "adm-chip-active" : "");
    actions.append(refreshBtn, autoBtn, makeActionBtn("Sign Out", () => this.signOut()));
    head.append(titleBox, actions);
    wrap.append(head);
    if (this.banner) wrap.append(el("div", this.banner.ok ? "adm-banner adm-banner-ok" : "adm-banner adm-banner-err", this.banner.text));
    const exec = (p: AdminActionPayload) => { void this.runAction(p); };
    const onSelectIp = (ip: string) => { void this.applyLogFilter({ selectedIp: ip }); };
    wrap.append(
      buildStatusCards(status),
      buildWorldControls(status, exec),
      buildDangerZone(exec),
      buildPlayersTable(status.players, exec),
      buildUniqueIpsCard(status.ips ?? [], onSelectIp),
      buildAuditLogCard({
        logs: this.logs, total: this.logsTotal, category: this.category, search: this.search, selectedIp: this.selectedIp,
        onCategory: (category) => { void this.applyLogFilter({ category }); },
        onSearch: (search) => { void this.applyLogFilter({ search }); },
        onSelectIp,
        onClearIp: () => { void this.applyLogFilter({ selectedIp: "" }); },
      }),
    );
    this.root.replaceChildren(wrap);
  }

  private signOut(): void {
    this.stopAutoRefresh();
    this.setToken("");
    this.status = null;
    this.logs = [];
    this.banner = null;
    this.render();
  }

  private render(): void {
    if (!this.token || !this.status) this.renderLogin();
    else this.renderDashboard(this.status);
  }
}

const mount = document.getElementById("admin-root");
if (mount) new AdminConsoleApp(mount);
