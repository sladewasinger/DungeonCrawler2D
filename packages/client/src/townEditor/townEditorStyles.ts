/** Full-screen dark editor layout stylesheet for the Newbury Town Map & Dressing Editor. */

const EDITOR_CSS = `
* { box-sizing: border-box; }
html, body {
  margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
  background: #0b1118; color: #e2e8f0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.te-shell { width: 100vw; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
.te-topbar, .te-subbar, .te-bottombar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
  padding: 6px 12px; background: #0f172a; border-bottom: 1px solid rgba(148, 163, 184, 0.2); flex-shrink: 0;
}
.te-bottombar {
  border-bottom: none; border-top: 1px solid rgba(148, 163, 184, 0.2);
  position: relative; font-size: 12px;
}
.te-subbar { background: #131c2e; justify-content: flex-start; min-height: 36px; }
.te-group { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.te-brand { font-size: 14px; font-weight: 900; letter-spacing: 0.04em; color: #ffd23d; }
.te-muted { font-size: 11px; color: #94a3b8; }
.te-clock { font-family: monospace; font-size: 12px; font-weight: 700; color: #fde047; min-width: 42px; }
.te-slider { width: 96px; accent-color: #fbbf24; }
.te-btn, .te-select, .te-input, .te-btn-mini {
  padding: 4px 9px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.28);
  background: #131e2e; color: #f8fafc; font-size: 11px; font-weight: 700; cursor: pointer;
}
.te-btn-mini { padding: 3px 6px; font-size: 10px; }
.te-input { width: 100%; cursor: text; background: #090f17; font-weight: 600; }
.te-btn:hover, .te-btn-mini:hover { background: #1e293b; border-color: rgba(251, 191, 36, 0.55); }
.te-btn:disabled { opacity: 0.35; cursor: default; }
.te-btn[data-active="true"], .te-btn-mini[data-active="true"], .te-kit-card[data-active="true"] {
  background: #78350f; border-color: #fbbf24; color: #fef08a;
}
.te-btn-play { background: #047857; border-color: #34d399; color: #ecfdf5; }
.te-btn-save { background: rgba(30, 58, 138, 0.7); border-color: rgba(96, 165, 250, 0.6); color: #dbeafe; }
.te-btn-warn { background: rgba(146, 64, 14, 0.7); border-color: rgba(251, 191, 36, 0.65); color: #fef3c7; }
.te-btn-danger { border-color: rgba(248, 113, 113, 0.5); color: #fca5a5; }
.te-check { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; cursor: pointer; user-select: none; }
.te-toast { font-size: 11px; font-weight: 700; color: #34d399; }
.te-toast[data-error="true"] { color: #f87171; }
.te-workspace { flex: 1; min-height: 0; display: flex; overflow: hidden; }
.te-viewport { flex: 1; min-width: 0; position: relative; background: #080d14; overflow: hidden; }
.te-viewport canvas { width: 100%; height: 100%; display: block; }
.te-palette, .te-inspector {
  width: 278px; flex-shrink: 0; background: #0f172a; overflow-y: auto; padding: 10px;
  display: flex; flex-direction: column; gap: 8px;
}
.te-palette { border-right: 1px solid rgba(148, 163, 184, 0.2); width: 256px; }
.te-inspector { border-left: 1px solid rgba(148, 163, 184, 0.2); }
.te-palette[hidden], .te-issue-popup[hidden] { display: none; }
.te-palette-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.te-kit-card {
  display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px; border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.22); background: #090f17; color: #e2e8f0; cursor: pointer;
}
.te-kit-thumb { width: 48px; height: 48px; object-fit: contain; image-rendering: pixelated; }
.te-kit-label { font-size: 10px; text-align: center; word-break: break-word; line-height: 1.2; }
.te-panel-head { font-size: 13px; font-weight: 800; color: #ffd23d; border-bottom: 1px solid rgba(148, 163, 184, 0.16); padding-bottom: 4px; }
.te-section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; color: #94a3b8; margin-top: 6px; }
.te-subcard {
  padding: 8px; border-radius: 8px; background: #090f17; border: 1px solid rgba(148, 163, 184, 0.16);
  display: flex; flex-direction: column; gap: 6px;
}
.te-field { display: flex; flex-direction: column; gap: 3px; }
.te-field-label { font-size: 10px; font-weight: 700; color: #94a3b8; }
.te-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.te-col { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
.te-metric { font-size: 11px; font-family: monospace; color: #cbd5e1; word-break: break-word; }
.te-pill {
  padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700;
  background: rgba(56, 189, 248, 0.16); border: 1px solid rgba(56, 189, 248, 0.4); color: #bae6fd; align-self: flex-start;
}
.te-pill[data-warn="true"] { background: rgba(249, 115, 22, 0.22); border-color: #f97316; color: #fed7aa; }
.te-hover-readout { font-family: monospace; font-size: 11px; color: #cbd5e1; }
.te-val-pill {
  padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; cursor: pointer;
  background: rgba(34, 197, 94, 0.16); border: 1px solid rgba(34, 197, 94, 0.45); color: #bbf7d0;
}
.te-val-pill[data-bad="true"] { background: rgba(239, 68, 68, 0.22); border-color: #ef4444; color: #fecaca; }
.te-issue-popup {
  position: absolute; right: 12px; bottom: 38px; width: 380px; max-height: 260px; overflow-y: auto;
  background: #0f172a; border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 8px; padding: 8px;
  display: flex; flex-direction: column; gap: 4px; z-index: 20; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
}
.te-issue-row {
  text-align: left; padding: 5px 8px; border-radius: 5px; border: 1px solid rgba(148, 163, 184, 0.2);
  background: #131e2e; color: #fecaca; font-size: 11px; cursor: pointer;
}
.te-issue-row:hover { background: #1e293b; }
`;

export function ensureTownEditorStyles(): void {
  if (document.getElementById("ow-town-editor-css")) return;
  const style = document.createElement("style");
  style.id = "ow-town-editor-css";
  style.textContent = EDITOR_CSS;
  document.head.appendChild(style);
}
