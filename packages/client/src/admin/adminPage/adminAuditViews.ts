/** Modular UI builders for Unique IPs and Live Security/Activity Audit Logs (/admin.html). */
import type { AdminAuditEvent, AdminIpSummary } from "./adminApi.js";
import { el, makeActionBtn } from "./adminViewHelpers.js";

const CLS_CARD = "adm-card adm-mt";
const CLS_SEC_TITLE = "adm-sec-title";
const CATEGORY_TABS: readonly { readonly id: string; readonly label: string }[] = [
  { id: "all", label: "All" },
  { id: "security", label: "Security & Bots" },
  { id: "session", label: "Sessions" },
  { id: "gameplay", label: "Gameplay" },
  { id: "http", label: "HTTP Probes" },
  { id: "admin", label: "Admin" },
];

function formatShortTime(tsMs: number | undefined): string {
  if (!tsMs) return "—";
  const d = new Date(tsMs);
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`;
}

function makeIpFilterCell(ip: string | undefined, onSelectIp: (ip: string) => void): HTMLTableCellElement {
  const td = el("td", "adm-mono");
  if (!ip) { td.textContent = "—"; return td; }
  const btn = el("button", "adm-link-btn", ip);
  btn.type = "button";
  btn.title = `Filter logs for ${ip}`;
  btn.addEventListener("click", () => onSelectIp(ip));
  td.append(btn);
  return td;
}

function buildIpRow(row: AdminIpSummary, onSelectIp: (ip: string) => void): HTMLTableRowElement {
  const tr = document.createElement("tr");
  const accts = row.accounts.length > 0
    ? row.accounts.map((a) => a.name).slice(0, 4).join(", ") + (row.accounts.length > 4 ? ` (+${row.accounts.length - 4})` : "")
    : "—";
  const flagCls = row.botFlags > 0 ? "adm-pill adm-pill-alert" : "adm-pill adm-pill-off";
  const rejCls = row.rejectedCount > 0 ? "adm-pill adm-pill-warn" : "adm-pill adm-pill-off";
  const flagTd = el("td");
  flagTd.append(el("span", flagCls, String(row.botFlags)));
  const rejTd = el("td");
  rejTd.append(el("span", rejCls, String(row.rejectedCount)));
  tr.append(
    makeIpFilterCell(row.ip, onSelectIp),
    el("td", "adm-wrap-cell", accts),
    el("td", "", String(row.totalConnections)),
    rejTd,
    flagTd,
    el("td", "adm-mono", formatShortTime(row.lastSeenMs)),
  );
  return tr;
}

export function buildUniqueIpsCard(ips: readonly AdminIpSummary[], onSelectIp: (ip: string) => void): HTMLDivElement {
  const card = el("div", CLS_CARD);
  card.append(el("h2", CLS_SEC_TITLE, `Unique IPs & Threat Monitor (${ips.length})`));
  if (ips.length === 0) {
    card.append(el("p", "adm-sub", "No client IP history recorded yet."));
    return card;
  }
  const wrap = el("div", "adm-table-wrap adm-scroll");
  const table = el("table", "adm-table");
  const thead = document.createElement("thead");
  const hrow = document.createElement("tr");
  for (const h of ["IP Address", "Usernames Seen", "Joins", "Rejections", "Bot Flags", "Last Seen"]) hrow.append(el("th", "", h));
  thead.append(hrow);
  const tbody = document.createElement("tbody");
  for (const row of ips) tbody.append(buildIpRow(row, onSelectIp));
  table.append(thead, tbody);
  wrap.append(table);
  card.append(wrap);
  return card;
}

function severityPill(severity: AdminAuditEvent["severity"]): HTMLSpanElement {
  const cls = severity === "alert" ? "adm-pill adm-pill-alert" : severity === "warn" ? "adm-pill adm-pill-warn" : "adm-pill adm-pill-info";
  return el("span", cls, severity.toUpperCase());
}

function buildAuditRow(ev: AdminAuditEvent, onSelectIp: (ip: string) => void): HTMLTableRowElement {
  const tr = document.createElement("tr");
  const sevTd = el("td");
  sevTd.append(severityPill(ev.severity));
  const who = ev.playerName || ev.accountId || "—";
  tr.append(
    el("td", "adm-mono", formatShortTime(ev.tsMs)),
    sevTd,
    el("td", "", ev.category),
    el("td", "adm-mono", ev.event),
    makeIpFilterCell(ev.ip, onSelectIp),
    el("td", "", who),
    el("td", "adm-wrap-cell", ev.detail),
  );
  return tr;
}

export interface AuditLogCardOptions {
  readonly logs: readonly AdminAuditEvent[];
  readonly total: number;
  readonly category: string;
  readonly search: string;
  readonly selectedIp: string;
  readonly onCategory: (cat: string) => void;
  readonly onSearch: (q: string) => void;
  readonly onSelectIp: (ip: string) => void;
  readonly onClearIp: () => void;
}

export function buildAuditLogCard(opts: AuditLogCardOptions): HTMLDivElement {
  const card = el("div", CLS_CARD);
  card.append(el("h2", CLS_SEC_TITLE, `Activity & Security Log (${opts.logs.length} of ${opts.total})`));
  const bar = el("div", "adm-filter-bar");
  for (const tab of CATEGORY_TABS) {
    bar.append(makeActionBtn(tab.label, () => opts.onCategory(tab.id), opts.category === tab.id ? "adm-chip-active" : ""));
  }
  const search = el("input", "adm-input adm-search");
  search.type = "search";
  search.placeholder = "Filter IP, username, event, detail...";
  search.value = opts.search;
  search.addEventListener("keydown", (e) => { if (e.key === "Enter") opts.onSearch(search.value.trim()); });
  bar.append(search, makeActionBtn("Search", () => opts.onSearch(search.value.trim()), "adm-btn-primary"));
  if (opts.selectedIp) {
    bar.append(makeActionBtn(`IP: ${opts.selectedIp} ✕`, opts.onClearIp, "adm-chip-active"));
  }
  card.append(bar);
  if (opts.logs.length === 0) {
    card.append(el("p", "adm-sub", "No audit events match the active filter."));
    return card;
  }
  const wrap = el("div", "adm-table-wrap adm-scroll");
  const table = el("table", "adm-table");
  const thead = document.createElement("thead");
  const hrow = document.createElement("tr");
  for (const h of ["Time", "Sev", "Category", "Event", "IP", "Player", "Detail"]) hrow.append(el("th", "", h));
  thead.append(hrow);
  const tbody = document.createElement("tbody");
  for (const ev of opts.logs) tbody.append(buildAuditRow(ev, opts.onSelectIp));
  table.append(thead, tbody);
  wrap.append(table);
  card.append(wrap);
  return card;
}
