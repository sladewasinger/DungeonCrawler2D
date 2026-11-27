/** Shared 2D carved-oak & hammered-brass RPG panel, row, badge, and tracker styles. */

const HUB_CSS = `
.ow-gold-badge {
  display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px;
  border-radius: 3px; background: rgba(45, 29, 14, 0.92); border: 2px solid #caa04b;
  color: #fde68a; font-size: 12px; font-weight: 800; font-family: Georgia, serif;
}
.ow-slot-upgrade {
  position: absolute; top: 2px; left: 3px; font-size: 9px; font-weight: 800;
  color: #fde047; text-shadow: 0 1px 2px #000; pointer-events: none;
}
.ow-hub-modal {
  position: fixed; left: 50%; top: 50%; bottom: auto; transform: translate(-50%, -50%);
  width: min(740px, 95vw); max-height: 86vh; z-index: 36; display: flex; flex-direction: column; overflow: hidden;
  background: linear-gradient(180deg, #2b1f16 0%, #1a120d 100%);
  border: 3px solid #b88b3d; border-radius: 6px;
  box-shadow: 0 22px 54px rgba(0,0,0,0.85), inset 0 0 0 2px #4c3420;
  color: #f5ebd6; font-family: system-ui, sans-serif;
}
.ow-hub-modal[hidden] { display: none; }
.ow-hub-scroll { overflow: hidden; padding: 0; display: flex; flex-direction: column; }
.ow-hub-tabs { display: flex; gap: 6px; padding: 8px 14px 0; flex-wrap: wrap; }
.ow-hub-tab { min-height: 40px; padding: 7px 14px; font-size: 13px; font-weight: 800; }
.ow-hub-tab[data-active="true"] {
  background: linear-gradient(180deg, #6e4e24, #493115);
  border-color: #fde047; color: #fef08a;
}
.ow-hub-row {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 60px;
  padding: 10px 12px; border-radius: 5px;
  background: linear-gradient(90deg, rgba(44,32,22,0.92), rgba(26,18,13,0.92));
  border: 1px solid rgba(184,139,61,0.34); border-left: 3px solid #8c6930;
}
.ow-hub-meta { display: flex; align-items: center; gap: 9px; min-width: 0; flex: 1; }
.ow-hub-icon { width: 34px; height: 34px; image-rendering: pixelated; flex: 0 0 auto; }
.ow-hub-text { display: flex; flex-direction: column; min-width: 0; }
.ow-hub-title { font-size: 14px; font-weight: 700; color: #fef3c7; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: Georgia, serif; }
.ow-hub-sub { font-size: 12px; color: #d6c3a3; line-height: 1.35; }
.ow-hub-notice {
  margin: 0 14px; padding: 7px 10px; border-radius: 4px; font-size: 12px;
  background: rgba(146,64,14,0.32); border: 1px solid rgba(251,191,36,0.55); color: #fde68a;
}
.ow-hub-notice[hidden] { display: none; }
.ow-hub-btn {
  min-height: 42px; padding: 8px 14px; border-radius: 5px; border: 1px solid #a17c38;
  background: linear-gradient(180deg, #4b3520, #2c1e12);
  color: #fde68a; font-size: 13px; font-weight: 800; cursor: pointer; white-space: nowrap; touch-action: manipulation;
  box-shadow: inset 0 1px 0 rgba(255,224,150,0.22);
}
.ow-hub-btn:hover { border-color: #fde047; color: #fef9c3; background: linear-gradient(180deg, #65472a, #3d2a19); }
.ow-bounty-hud {
  position: fixed; top: 82px; right: 12px; z-index: 20; max-width: 240px; padding: 7px 10px;
  border-radius: 5px; background: rgba(26, 18, 12, 0.88);
  border: 2px solid rgba(184,139,61,0.55);
  color: #f5ebd6; font-size: 10px; display: flex; flex-direction: column; gap: 3px; pointer-events: none;
}
.ow-bounty-hud[hidden] { display: none; }
.ow-bounty-hud-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-weight: 800; color: #fde047; }
.ow-bounty-hud-line { display: flex; justify-content: space-between; gap: 8px; white-space: nowrap; }
.ow-bounty-backdrop {
  position: fixed; inset: 0; z-index: 44; display: flex; align-items: center; justify-content: center;
  padding: 20px; background: rgba(6, 9, 14, 0.78); backdrop-filter: blur(4px);
}
.ow-bounty-backdrop[hidden] { display: none; }
.ow-bounty-board {
  width: min(92vw, 1180px); height: min(86vh, 760px); display: flex; flex-direction: column; overflow: hidden;
  background: linear-gradient(180deg, #2b1f16 0%, #17100b 100%);
  border: 3px solid #c89b44; border-radius: 10px;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.9), inset 0 0 0 2px #4c3420;
  color: #f5ebd6; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.ow-bounty-board-head {
  display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 20px 28px;
  border-bottom: 2px solid rgba(200, 155, 68, 0.35); background: rgba(15, 10, 6, 0.45);
}
.ow-bounty-kicker { font-size: 12px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #eab308; }
.ow-bounty-board-title { margin: 2px 0 0; font-size: 26px; font-weight: 800; color: #fef3c7; }
.ow-bounty-close-btn {
  min-height: 44px; padding: 10px 18px; border-radius: 7px; border: 1.5px solid #caa04b;
  background: linear-gradient(180deg, #4b3520, #2c1e12); color: #fde68a; font-size: 15px; font-weight: 800;
}
.ow-bounty-grid {
  flex: 1; overflow-y: auto; padding: 24px 28px;
  display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; align-content: start;
}
.ow-bounty-card {
  display: flex; flex-direction: column; justify-content: space-between; gap: 16px; padding: 20px 22px;
  border-radius: 8px; background: linear-gradient(180deg, rgba(44, 32, 22, 0.96), rgba(24, 17, 12, 0.98));
  border: 2px solid rgba(184, 139, 61, 0.48); box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
}
.ow-bounty-card.is-accepted { border-color: #fde047; }
.ow-bounty-card-top { display: flex; align-items: flex-start; gap: 14px; }
.ow-bounty-title { margin: 0; font-size: 20px; font-weight: 800; color: #fef3c7; line-height: 1.25; }
.ow-bounty-status { display: inline-block; margin-top: 4px; font-size: 13px; font-weight: 700; color: #fbbf24; }
.ow-bounty-objectives { padding: 12px 14px; border-radius: 6px; background: rgba(10, 7, 5, 0.5); border: 1px solid rgba(184, 139, 61, 0.25); }
.ow-bounty-section-label { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #d6c3a3; margin-bottom: 4px; }
.ow-bounty-desc { margin: 0; font-size: 15px; line-height: 1.45; color: #f5ebd6; }
.ow-bounty-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.ow-bounty-rewards { display: flex; gap: 8px; flex-wrap: wrap; }
.ow-bounty-reward-pill { padding: 5px 11px; border-radius: 999px; background: rgba(146, 64, 14, 0.38); border: 1px solid #d4a74a; color: #fde68a; font-size: 13px; font-weight: 800; }
.ow-bounty-action-btn {
  min-height: 44px; padding: 10px 18px; border-radius: 6px; border: 1.5px solid #e0b354;
  background: linear-gradient(180deg, #5d4022, #382514); color: #fef3c7; font-size: 15px; font-weight: 800;
}
.ow-bounty-action-btn:disabled { opacity: 0.6; }
.ow-bounty-claimed-badge { font-size: 14px; font-weight: 800; color: #86efac; }
@media (max-width: 640px) {
  .ow-hub-modal { width: 95vw; max-height: 82dvh; }
  .ow-hub-row { flex-wrap: wrap; }
  .ow-bounty-hud { top: 68px; right: 8px; font-size: 9px; max-width: 175px; }
}
`;

export function ensureHubStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-hub-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-hub-styles";
  style.textContent = HUB_CSS;
  document.head.appendChild(style);
}
