/** Styles for large fixed-size tabbed Settings modal and compact HUD icon buttons. */

const SETTINGS_CSS = `
.ow-icon-pill {
  padding: 6px 8px;
  justify-content: center;
}
.ow-icon-pill svg { display: block; pointer-events: none; }
.ow-settings-backdrop {
  position: fixed; inset: 0; z-index: 48;
  display: flex; align-items: center; justify-content: center; padding: 20px;
  background: rgba(6, 10, 16, 0.62); backdrop-filter: blur(5px);
}
.ow-settings-backdrop[hidden] { display: none; }
.ow-settings-modal {
  width: min(920px, 88vw); height: min(640px, 84dvh); overflow: hidden;
  display: flex; flex-direction: column; padding: 22px 26px; gap: 16px; box-sizing: border-box;
  border-radius: 16px; background: rgba(12, 18, 26, 0.97);
  border: 2px solid rgba(184, 139, 61, 0.45);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 224, 150, 0.14);
  color: #f8fafc; font-size: 15px; font-family: "Trebuchet MS", "Segoe UI", system-ui, sans-serif;
}
.ow-settings-head {
  display: flex; align-items: center; justify-content: space-between; flex: 0 0 auto;
  font-size: 21px; font-weight: 800; color: #fde68a; letter-spacing: 0.02em;
  padding-bottom: 12px; border-bottom: 1px solid rgba(148, 163, 184, 0.2);
}
.ow-settings-shell {
  display: grid; grid-template-columns: 200px minmax(0, 1fr); gap: 20px;
  flex: 1 1 0; min-height: 0; overflow: hidden;
}
.ow-settings-tabs {
  display: flex; flex-direction: column; gap: 8px; padding-right: 16px;
  border-right: 1px solid rgba(148, 163, 184, 0.18);
}
.ow-settings-tab {
  min-height: 46px; padding: 10px 14px; font-size: 15px; font-weight: 700;
  justify-content: flex-start; text-align: left; border-radius: 10px; width: 100%;
}
.ow-settings-tab[data-active="true"] {
  border-color: #eab308; background: rgba(120, 53, 15, 0.72); color: #fef08a;
}
.ow-settings-body {
  flex: 1 1 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column;
}
.ow-settings-home { display: flex; flex-direction: column; gap: 14px; height: 100%; justify-content: space-between; }
.ow-settings-nav-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ow-settings-full { width: 100%; min-height: 48px; justify-content: center; font-size: 15px; font-weight: 800; }
.ow-settings-tile { min-height: 48px; justify-content: center; font-size: 15px; font-weight: 700; }
.ow-settings-primary { border-color: rgba(251, 191, 36, 0.72); background: rgba(120, 53, 15, 0.78); color: #fef3c7; }
.ow-settings-section {
  display: flex; flex-direction: column; gap: 14px; padding: 18px 20px; border-radius: 12px;
  background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(148, 163, 184, 0.2);
}
.ow-settings-sec-title {
  font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #cbd5e1;
}
.ow-settings-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; min-height: 36px; }
.ow-settings-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.ow-settings-danger { border-color: rgba(248, 113, 113, 0.6); background: rgba(127, 29, 29, 0.58); color: #fecaca; }
.ow-settings-zoom-val { min-width: 52px; text-align: center; font-weight: 800; color: #fde047; font-variant-numeric: tabular-nums; }
.ow-controls-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.ow-controls-item {
  display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border-radius: 9px;
  background: rgba(12, 18, 26, 0.72); border: 1px solid rgba(148, 163, 184, 0.2); font-size: 14px;
}
.ow-controls-key { font-weight: 800; color: #fde68a; font-size: 12px; letter-spacing: 0.03em; }
.ow-censor-gate {
  position: fixed; inset: 0; z-index: 62; display: flex; align-items: center; justify-content: center;
  padding: 16px; background: rgba(6, 10, 16, 0.78); backdrop-filter: blur(4px);
}
.ow-censor-card {
  width: min(440px, 100%); display: flex; flex-direction: column; gap: 12px; padding: 20px;
  border-radius: 12px; background: #0f172a; border: 2px solid #f59e0b; color: #f8fafc;
}
.ow-censor-desc { margin: 0; font-size: 14px; color: #cbd5e1; line-height: 1.5; }
.ow-censor-err { font-size: 13px; color: #fca5a5; font-weight: 700; }
@media (max-width: 720px) {
  .ow-settings-backdrop { padding: 10px; }
  .ow-settings-modal { width: 94vw; height: 84dvh; padding: 16px; gap: 12px; font-size: 14px; }
  .ow-settings-shell { grid-template-columns: 1fr; grid-template-rows: auto 1fr; gap: 12px; }
  .ow-settings-tabs { flex-direction: row; flex-wrap: wrap; border-right: none; border-bottom: 1px solid rgba(148, 163, 184, 0.18); padding-right: 0; padding-bottom: 10px; gap: 6px; }
  .ow-settings-tab { width: auto; min-height: 36px; padding: 6px 10px; font-size: 13px; }
  .ow-settings-section { padding: 12px 14px; gap: 10px; }
  .ow-controls-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .ow-controls-item { padding: 6px 8px; font-size: 12px; }
}
`;

export function ensureSettingsStyles(): void {
  if (document.getElementById("ow-settings-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-settings-styles";
  style.textContent = SETTINGS_CSS;
  document.head.appendChild(style);
}
