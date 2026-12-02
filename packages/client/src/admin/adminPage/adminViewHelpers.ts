/** Pure DOM section builders for the Admin Maintenance console (strictly zero innerHTML). */
import type { AdminActionPayload, AdminPlayerInfo, AdminServerStatus } from "./adminApi.js";

const TAG_DIV = "div";
const CLS_BTN = "adm-btn";
const CLS_ROW = "adm-row";
const CLS_CARD = "adm-card";
const CLS_DANGER = "adm-btn-danger";
const CLS_SEC_TITLE = "adm-sec-title";

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function makeActionBtn(label: string, onClick: () => void, variantClass = ""): HTMLButtonElement {
  const b = el("button", variantClass ? `${CLS_BTN} ${variantClass}` : CLS_BTN, label);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function makeConfirmBtn(opts: {
  readonly label: string;
  readonly confirmLabel: string;
  readonly variantClass?: string;
  readonly onConfirm: () => void;
}): HTMLButtonElement {
  let armed = false;
  let timer: number | null = null;
  const baseCls = opts.variantClass ? `${CLS_BTN} ${opts.variantClass}` : CLS_BTN;
  const b = el("button", baseCls, opts.label);
  b.type = "button";
  b.addEventListener("click", () => {
    if (!armed) {
      armed = true; b.textContent = opts.confirmLabel; b.className = `${CLS_BTN} adm-btn-armed`;
      timer = window.setTimeout(() => { armed = false; b.textContent = opts.label; b.className = baseCls; }, 4500);
      return;
    }
    if (timer !== null) window.clearTimeout(timer);
    armed = false; b.textContent = opts.label; b.className = baseCls;
    opts.onConfirm();
  });
  return b;
}

function makeStatCard(label: string, value: string): HTMLDivElement {
  const card = el(TAG_DIV, CLS_CARD);
  card.append(el(TAG_DIV, "adm-stat-label", label), el(TAG_DIV, "adm-stat-val", value));
  return card;
}

export function buildStatusCards(status: AdminServerStatus): HTMLDivElement {
  const grid = el(TAG_DIV, "adm-grid");
  const banned = status.counts.bannedPlayers ?? 0;
  const playerSummary = banned > 0
    ? `${status.counts.onlinePlayers} online / ${status.counts.savedProfiles} saved (${banned} banned)`
    : `${status.counts.onlinePlayers} online / ${status.counts.savedProfiles} saved`;
  const uniqueIps = status.counts.uniqueIps ?? 0;
  const alerts = status.counts.securityAlerts ?? 0;
  const totalLogs = status.counts.totalAuditEvents ?? 0;
  grid.append(
    makeStatCard("Active Floor", `Floor ${status.floor.floorNumber} (${status.floor.phase})`),
    makeStatCard("Players", playerSummary),
    makeStatCard("Unique IPs / Security", `${uniqueIps} IPs · ${alerts} alerts`),
    makeStatCard("Audit Events", `${totalLogs} logged`),
    makeStatCard("World Seed & Tick", `Seed ${status.worldSeed} · Tick ${status.tick}`),
    makeStatCard("Day Clock", `Phase ${status.dayPhase.toFixed(2)} (${status.dayPaused ? "Paused" : "Running"})`),
    makeStatCard("World Objects", `${status.counts.structures} structs · ${status.counts.depleted} depleted · ${status.counts.chests} chests`),
  );
  return grid;
}

export function buildWorldControls(status: AdminServerStatus, runAction: (payload: AdminActionPayload) => void): HTMLDivElement {
  const card = el(TAG_DIV, CLS_CARD);
  card.style.marginBottom = "16px";
  card.append(el("h2", CLS_SEC_TITLE, "World & Floor Maintenance"));

  const floorInput = el("input", "adm-input adm-input-sm");
  floorInput.type = "number"; floorInput.min = "1"; floorInput.max = "20";
  floorInput.value = String(status.floor.floorNumber);

  const row1 = el(TAG_DIV, CLS_ROW);
  row1.style.marginBottom = "10px";
  row1.append(
    makeActionBtn("Reset to Floor 1 (Newbury)", () => runAction({ action: "setFloor", floorNumber: 1 }), "adm-btn-primary"),
    floorInput,
    makeActionBtn("Set Floor", () => {
      const f = Math.max(1, Math.min(20, Math.floor(Number(floorInput.value) || 1)));
      runAction({ action: "setFloor", floorNumber: f });
    }),
    makeActionBtn("Save SQLite Now", () => runAction({ action: "saveNow" })),
  );

  const row2 = el(TAG_DIV, CLS_ROW);
  row2.append(
    makeActionBtn("Clear Placed Structures", () => runAction({ action: "clearStructures" })),
    makeActionBtn("Regrow Depleted Nodes", () => runAction({ action: "clearDepleted" })),
    makeActionBtn("Day (Noon)", () => runAction({ action: "setTime", dayPhase: 0.50, dayPaused: false })),
    makeActionBtn("Night", () => runAction({ action: "setTime", dayPhase: 0.94, dayPaused: false })),
    makeActionBtn(status.dayPaused ? "Resume Clock" : "Pause Clock", () => runAction({ action: "setTime", dayPhase: status.dayPhase, dayPaused: !status.dayPaused })),
  );
  card.append(row1, row2);
  return card;
}

export function buildDangerZone(runAction: (payload: AdminActionPayload) => void): HTMLDivElement {
  const card = el(TAG_DIV, "adm-card adm-danger-zone");
  card.append(el("h2", CLS_SEC_TITLE, "Danger Zone (Destructive Resets)"));
  const row = el(TAG_DIV, CLS_ROW);
  row.append(
    makeConfirmBtn({
      label: "Reset All Players", confirmLabel: "Click Again to Wipe All Players", variantClass: CLS_DANGER,
      onConfirm: () => runAction({ action: "resetAllPlayers" }),
    }),
    makeConfirmBtn({
      label: "Full World + Player Reset (Floor 1)", confirmLabel: "Click Again to Wipe ENTIRE World", variantClass: CLS_DANGER,
      onConfirm: () => runAction({ action: "resetWorld" }),
    }),
  );
  card.append(row);
  return card;
}

function buildStatusPill(p: AdminPlayerInfo): HTMLSpanElement {
  if (p.restriction?.kind === "ban") return el("span", "adm-pill adm-pill-ban", "BANNED");
  if (p.restriction?.kind === "kick") {
    const mins = Math.max(1, Math.ceil(((p.restriction.expiresAtMs ?? Date.now()) - Date.now()) / 60_000));
    return el("span", "adm-pill adm-pill-kick", `KICKED (${mins}m)`);
  }
  return el("span", p.online ? "adm-pill adm-pill-on" : "adm-pill adm-pill-off", p.online ? "ONLINE" : "SAVED");
}

function buildPlayerActions(p: AdminPlayerInfo, runAction: (payload: AdminActionPayload) => void): HTMLDivElement {
  const actions = el(TAG_DIV, CLS_ROW);
  if (p.online) {
    actions.append(
      makeActionBtn("To Spawn", () => runAction({ action: "teleportPlayerSpawn", accountId: p.accountId })),
      makeActionBtn("Kick (5m)", () => runAction({ action: "kickPlayer", accountId: p.accountId })),
    );
  }
  if (p.restriction) {
    actions.append(makeActionBtn("Unban", () => runAction({ action: "unbanPlayer", accountId: p.accountId }), "adm-btn-primary"));
  }
  if (p.restriction?.kind !== "ban") {
    actions.append(makeConfirmBtn({
      label: "Ban", confirmLabel: "Confirm Ban?", variantClass: CLS_DANGER,
      onConfirm: () => runAction({ action: "banPlayer", accountId: p.accountId }),
    }));
  }
  if (p.online || p.zoneId !== "—") {
    actions.append(makeConfirmBtn({
      label: "Reset", confirmLabel: "Confirm?", variantClass: CLS_DANGER,
      onConfirm: () => runAction({ action: "resetPlayer", accountId: p.accountId }),
    }));
  }
  return actions;
}

function formatPlayerSeen(tsMs: number | undefined): string {
  if (!tsMs) return "—";
  return new Date(tsMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function buildPlayerRow(p: AdminPlayerInfo, runAction: (payload: AdminActionPayload) => void): HTMLTableRowElement {
  const tr = document.createElement("tr");
  const statusPill = buildStatusPill(p);
  const actions = buildPlayerActions(p, runAction);
  const cells = [
    el("td", "", p.name),
    (() => { const td = el("td"); td.append(statusPill); return td; })(),
    el("td", "adm-mono", p.lastIp ?? "—"),
    el("td", "adm-mono", formatPlayerSeen(p.lastSeenMs)),
    el("td", "adm-mono", p.accountId),
    el("td", "", p.zoneId),
    el("td", "adm-mono", `${p.x}, ${p.y}`),
    el("td", "", `Lv ${p.level}`),
    el("td", "", `${p.gold}g`),
    (() => { const td = el("td"); td.append(actions); return td; })(),
  ];
  tr.append(...cells);
  return tr;
}

export function buildPlayersTable(players: readonly AdminPlayerInfo[], runAction: (payload: AdminActionPayload) => void): HTMLDivElement {
  const card = el(TAG_DIV, CLS_CARD);
  card.append(el("h2", CLS_SEC_TITLE, `Players (${players.length})`));
  if (players.length === 0) {
    card.append(el("p", "adm-sub", "No online or saved player profiles found."));
    return card;
  }
  const wrap = el(TAG_DIV, "adm-table-wrap");
  const table = el("table", "adm-table");
  const thead = document.createElement("thead");
  const hrow = document.createElement("tr");
  for (const h of ["Name", "Status", "Last IP", "Last Seen", "Account ID", "Zone", "Pos", "Level", "Gold", "Actions"]) hrow.append(el("th", "", h));
  thead.append(hrow);
  const tbody = document.createElement("tbody");
  for (const p of players) tbody.append(buildPlayerRow(p, runAction));
  table.append(thead, tbody);
  wrap.append(table);
  card.append(wrap);
  return card;
}
