/** Styles for large fixed-size tabbed Settings modal and compact HUD icon buttons. */

const SETTINGS_CSS = `
.ow-icon-pill {
  padding: 6px 8px;
  justify-content: center;
}
.ow-icon-pill svg { display: block; pointer-events: none; }
.ow-settings-backdrop {
  position: fixed; inset: 0; z-index: 48;
  display: flex; align-items: center; justify-content: center; padding: clamp(4px, 1.5dvh, 16px);
  background: rgba(6, 10, 16, 0.62); backdrop-filter: blur(5px);
}
.ow-settings-backdrop[hidden] { display: none; }
.ow-settings-modal {
  width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh; overflow: hidden;
  display: grid; grid-template-rows: auto minmax(0, 1fr);
  padding: clamp(8px, 2dvh, 18px) clamp(10px, 2.2dvw, 24px); gap: clamp(6px, 1.4dvh, 14px); box-sizing: border-box;
  border-radius: 16px; background: rgba(12, 18, 26, 0.97);
  border: 2px solid rgba(184, 139, 61, 0.45);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 224, 150, 0.14);
  color: #f8fafc; font-size: clamp(11px, 2.4dvh, 15px); font-family: "Trebuchet MS", "Segoe UI", system-ui, sans-serif;
}
.ow-settings-head {
  display: flex; align-items: center; justify-content: space-between;
  font-size: clamp(14px, 3.2dvh, 20px); font-weight: 800; color: #fde68a; letter-spacing: 0.02em;
  padding-bottom: clamp(5px, 1.2dvh, 10px); border-bottom: 1px solid rgba(148, 163, 184, 0.2);
}
.ow-settings-shell {
  display: grid; grid-template-columns: clamp(108px, 20dvw, 188px) minmax(0, 1fr); gap: clamp(8px, 1.8dvw, 18px);
  min-height: 0; overflow: hidden;
}
.ow-settings-tabs {
  display: grid; grid-template-rows: repeat(5, minmax(0, 1fr)); gap: clamp(4px, 1dvh, 8px);
  height: 100%; min-height: 0; padding-right: clamp(8px, 1.4dvw, 14px);
  border-right: 1px solid rgba(148, 163, 184, 0.18);
}
.ow-settings-tab {
  min-height: 0; height: 100%; padding: clamp(3px, 0.8dvh, 8px) clamp(6px, 1.2dvw, 12px);
  font-size: clamp(10px, 2.3dvh, 14px); font-weight: 700;
  justify-content: flex-start; text-align: left; border-radius: 10px; width: 100%; box-sizing: border-box;
}
.ow-settings-tab[data-active="true"] {
  border-color: #eab308; background: rgba(120, 53, 15, 0.72); color: #fef08a;
}
.ow-settings-body {
  min-height: 0; height: 100%; overflow: hidden; display: flex; flex-direction: column;
}
.ow-settings-home {
  display: grid; grid-auto-rows: minmax(0, 1fr); gap: clamp(5px, 1.2dvh, 10px);
  height: 100%; min-height: 0; align-content: stretch;
}
.ow-settings-nav-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(5px, 1.2dvw, 10px); height: 100%; min-height: 0; }
.ow-settings-full { width: 100%; height: 100%; min-height: 0; padding: clamp(2px, 0.8dvh, 8px) clamp(8px, 1.5dvw, 14px); justify-content: center; font-size: clamp(11px, 2.4dvh, 15px); font-weight: 800; box-sizing: border-box; }
.ow-settings-tile { height: 100%; min-height: 0; padding: clamp(2px, 0.8dvh, 8px) clamp(6px, 1.2dvw, 12px); justify-content: space-between; font-size: clamp(11px, 2.3dvh, 14px); font-weight: 700; box-sizing: border-box; }
button.ow-settings-tile { justify-content: center; }
.ow-settings-primary { border-color: rgba(251, 191, 36, 0.72); background: rgba(120, 53, 15, 0.78); color: #fef3c7; }
.ow-settings-section {
  height: 100%; min-height: 0; box-sizing: border-box; overflow: hidden;
  display: flex; flex-direction: column; justify-content: space-between; gap: clamp(4px, 1dvh, 10px);
  padding: clamp(8px, 1.8dvh, 16px) clamp(10px, 2dvw, 18px); border-radius: 12px;
  background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(148, 163, 184, 0.2);
}
.ow-settings-sec-title {
  flex: 0 0 auto; font-size: clamp(10px, 2dvh, 13px); font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #cbd5e1;
}
.ow-settings-row { flex: 1 1 0; min-height: 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: nowrap; }
.ow-settings-section .ow-pill { padding: clamp(3px, 0.8dvh, 6px) clamp(7px, 1.4dvw, 12px); font-size: clamp(10px, 2.1dvh, 13px); }
.ow-settings-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.ow-settings-danger { border-color: rgba(248, 113, 113, 0.6); background: rgba(127, 29, 29, 0.58); color: #fecaca; }
.ow-settings-zoom-val { min-width: 44px; text-align: center; font-weight: 800; color: #fde047; font-variant-numeric: tabular-nums; }
.ow-controls-grid { flex: 1 1 0; min-height: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: repeat(4, minmax(0, 1fr)); gap: clamp(4px, 1dvh, 8px); }
.ow-controls-item {
  min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 2px;
  padding: clamp(3px, 0.8dvh, 8px) clamp(6px, 1.2dvw, 10px); border-radius: 9px;
  background: rgba(12, 18, 26, 0.72); border: 1px solid rgba(148, 163, 184, 0.2); font-size: clamp(10px, 2.1dvh, 13px);
}
.ow-controls-key { font-weight: 800; color: #fde68a; font-size: clamp(9px, 1.9dvh, 12px); letter-spacing: 0.03em; }
.ow-censor-gate {
  position: fixed; inset: 0; z-index: 62; display: flex; align-items: center; justify-content: center;
  padding: clamp(6px, 2dvw, 16px); background: rgba(6, 10, 16, 0.78); backdrop-filter: blur(4px);
}
.ow-censor-card {
  width: min(90dvw, 480px); max-height: 90dvh; overflow: hidden; box-sizing: border-box;
  display: flex; flex-direction: column; gap: clamp(6px, 1.5dvh, 12px); padding: clamp(10px, 2.4dvh, 20px);
  border-radius: 12px; background: #0f172a; border: 2px solid #f59e0b; color: #f8fafc;
}
.ow-censor-desc { margin: 0; font-size: clamp(11px, 2.3dvh, 14px); color: #cbd5e1; line-height: 1.4; }
.ow-censor-err { font-size: 13px; color: #fca5a5; font-weight: 700; }
@media (max-width: 560px) {
  .ow-settings-shell { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); gap: 8px; }
  .ow-settings-tabs { grid-template-rows: auto; grid-template-columns: repeat(5, minmax(0, 1fr)); border-right: none; border-bottom: 1px solid rgba(148, 163, 184, 0.18); padding-right: 0; padding-bottom: 6px; gap: 4px; }
  .ow-settings-tab { text-align: center; justify-content: center; padding: 6px 2px; font-size: 10px; }
}
`;

export function ensureSettingsStyles(): void {
  if (document.getElementById("ow-settings-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-settings-styles";
  style.textContent = SETTINGS_CSS;
  document.head.appendChild(style);
}
