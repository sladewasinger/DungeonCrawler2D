/** Stylesheet for the token-gated Admin Maintenance console (/admin.html). */

const ADMIN_STYLE_ID = "dc2d-admin-page-styles";

const ADMIN_CSS = `
:root { color-scheme: dark; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; }
* { box-sizing: border-box; }
body { margin: 0; background: #0d1117; color: #e6edf3; min-height: 100vh; }
.adm-wrap { max-width: 1100px; margin: 0 auto; padding: 24px 16px 48px; }
.adm-login-wrap { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
.adm-card { background: #161b22; border: 1px solid #30363d; border-radius: 10px; padding: 18px; }
.adm-login-card { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 14px; }
.adm-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 18px; }
.adm-title { margin: 0; font-size: 20px; font-weight: 700; }
.adm-sub { margin: 4px 0 0; font-size: 13px; color: #8b949e; }
.adm-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.adm-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 16px; }
.adm-stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #8b949e; }
.adm-stat-val { font-size: 18px; font-weight: 700; margin-top: 4px; }
.adm-sec-title { margin: 0 0 12px; font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #c9d1d9; }
.adm-input { width: 100%; padding: 10px 12px; border-radius: 7px; border: 1px solid #30363d; background: #0d1117; color: #e6edf3; font-size: 14px; }
.adm-input-sm { width: 84px; padding: 7px 10px; }
.adm-btn { padding: 8px 13px; border-radius: 7px; border: 1px solid #30363d; background: #21262d; color: #e6edf3; font-size: 13px; font-weight: 600; cursor: pointer; }
.adm-btn:hover:not(:disabled) { background: #30363d; }
.adm-btn:disabled { opacity: 0.5; cursor: wait; }
.adm-btn-primary { background: #1f6feb; border-color: #388bfd; color: #fff; }
.adm-btn-primary:hover:not(:disabled) { background: #388bfd; }
.adm-btn-danger { background: #7a1f24; border-color: #f85149; color: #ffdcd7; }
.adm-btn-danger:hover:not(:disabled) { background: #a3262c; }
.adm-btn-armed { background: #d29922; border-color: #f0b429; color: #0d1117; }
.adm-banner { padding: 10px 14px; border-radius: 8px; margin-bottom: 14px; font-size: 13px; border: 1px solid #30363d; background: #161b22; }
.adm-banner-ok { border-color: #2ea043; color: #7ee787; background: rgba(46, 160, 67, 0.12); }
.adm-banner-err { border-color: #f85149; color: #ffa198; background: rgba(248, 81, 73, 0.12); }
.adm-danger-zone { border-color: rgba(248, 81, 73, 0.5); margin-bottom: 16px; }
.adm-table-wrap { overflow-x: auto; }
.adm-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.adm-table th, .adm-table td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #21262d; white-space: nowrap; }
.adm-table th { color: #8b949e; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
.adm-pill { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; }
.adm-pill-on { background: rgba(46, 160, 67, 0.2); color: #7ee787; }
.adm-pill-off { background: rgba(139, 148, 158, 0.2); color: #8b949e; }
.adm-pill-ban { background: rgba(248, 81, 73, 0.22); color: #ffa198; }
.adm-pill-kick { background: rgba(210, 153, 34, 0.22); color: #f0b429; }
.adm-pill-alert { background: rgba(248, 81, 73, 0.22); color: #ffa198; }
.adm-pill-warn { background: rgba(210, 153, 34, 0.22); color: #f0b429; }
.adm-pill-info { background: rgba(56, 139, 253, 0.2); color: #79c0ff; }
.adm-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: #8b949e; }
.adm-mt { margin-top: 16px; }
.adm-filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; }
.adm-search { flex: 1 1 220px; min-width: 180px; padding: 7px 10px; }
.adm-chip-active { background: #1f6feb; border-color: #388bfd; color: #fff; }
.adm-link-btn { background: none; border: none; padding: 0; color: #58a6ff; font: inherit; cursor: pointer; text-decoration: underline; }
.adm-link-btn:hover { color: #79c0ff; }
.adm-wrap-cell { white-space: normal !important; max-width: 420px; word-break: break-word; }
.adm-scroll { max-height: 440px; overflow-y: auto; }
`;

export function ensureAdminStyles(): void {
  if (document.getElementById(ADMIN_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = ADMIN_STYLE_ID;
  style.textContent = ADMIN_CSS;
  document.head.append(style);
}
