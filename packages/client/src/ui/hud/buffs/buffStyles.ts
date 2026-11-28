/** Isolated styles for 28x28 icon buff tray, radial countdown rings, tooltips, and placement/warming bars. */
const BUFF_TRAY_CSS = `
.ow-buff-tray {
  position: fixed;
  top: calc(max(10px, env(safe-area-inset-top)) + 70px);
  left: max(10px, env(safe-area-inset-left));
  z-index: 22;
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  max-width: min(420px, calc(100vw - 24px));
  pointer-events: none;
}
.ow-buff-badge {
  position: relative; pointer-events: auto;
  height: 38px; padding: 4px 10px 4px 6px; border-radius: 10px;
  border: 1.5px solid rgba(148, 163, 184, 0.5); background: rgba(12, 18, 26, 0.92);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
  display: inline-flex; align-items: center; gap: 7px; cursor: pointer;
}
.ow-buff-icon-wrap {
  position: relative; width: 26px; height: 26px; flex: 0 0 auto;
  display: inline-flex; align-items: center; justify-content: center;
}
.ow-buff-badge svg.ow-buff-svg { width: 15px; height: 15px; pointer-events: none; z-index: 1; }
.ow-buff-ring { position: absolute; inset: 0; width: 26px; height: 26px; pointer-events: none; transform: rotate(-90deg); }
.ow-buff-meta { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.1; text-align: left; }
.ow-buff-name { font-size: 11px; font-weight: 800; color: #f8fafc; white-space: nowrap; }
.ow-buff-sec { font-size: 10px; font-weight: 700; color: #cbd5e1; font-variant-numeric: tabular-nums; pointer-events: none; }
.ow-buff-tooltip {
  position: fixed; left: 50%; transform: translateX(-50%);
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size, 44px) + 132px);
  z-index: 44; padding: 5px 12px; border-radius: 8px;
  background: rgba(12, 18, 26, 0.95); color: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.45); font-size: 12px; font-weight: 700; pointer-events: none;
}
.ow-buff-tooltip[hidden], .ow-buff-tray[hidden], .ow-warming-bar[hidden], .ow-placement-badge[hidden] { display: none; }
.ow-warming-bar {
  position: fixed; left: 50%; transform: translateX(-50%);
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size, 44px) + 106px);
  z-index: 42; width: 144px; height: 15px; border-radius: 999px; overflow: hidden;
  background: rgba(12, 18, 26, 0.88); border: 1px solid rgba(251, 146, 60, 0.65); pointer-events: none;
}
.ow-warming-fill { height: 100%; background: linear-gradient(90deg, #f97316, #fbbf24); transition: width 90ms linear; }
.ow-warming-label {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  font-size: 9px; font-weight: 800; color: #fff7ed; text-shadow: 0 1px 2px #000;
}
.ow-placement-badge {
  position: fixed; left: 50%; transform: translateX(-50%);
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size, 44px) + 124px);
  z-index: 42; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 800;
  background: rgba(12, 18, 26, 0.88); border: 1px solid rgba(148, 163, 184, 0.35); pointer-events: none;
}
.ow-craft-stations { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.ow-station-pill {
  padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 800;
  border: 1px solid rgba(148, 163, 184, 0.3); color: #94a3b8; background: rgba(15, 23, 42, 0.7);
}
.ow-station-pill[data-active="true"] { color: #fde68a; border-color: rgba(251, 191, 36, 0.7); background: rgba(120, 53, 15, 0.55); }
@media (hover: none), (pointer: coarse), (max-width: 960px), (max-height: 520px) {
  .ow-buff-tray { top: calc(max(6px, env(safe-area-inset-top)) + 52px); left: max(6px, env(safe-area-inset-left)); gap: 4px; }
  .ow-buff-badge { height: 30px; padding: 2px 7px 2px 5px; gap: 4px; }
  .ow-buff-icon-wrap, .ow-buff-ring { width: 20px; height: 20px; }
  .ow-buff-name { font-size: 10px; }
}
`;

export function ensureBuffTrayStyles(): void {
  if (document.getElementById("ow-buff-tray-css")) return;
  const style = document.createElement("style");
  style.id = "ow-buff-tray-css";
  style.textContent = BUFF_TRAY_CSS;
  document.head.appendChild(style);
}
