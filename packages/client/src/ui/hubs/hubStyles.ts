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
  width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh; box-sizing: border-box;
  z-index: 46; display: flex; flex-direction: column; overflow: hidden;
  padding: clamp(8px, 1.8dvh, 14px) clamp(10px, 2dvw, 18px);
  background: linear-gradient(180deg, #2b1f16 0%, #1a120d 100%);
  border: 3px solid #b88b3d; border-radius: 6px;
  box-shadow: 0 22px 54px rgba(0,0,0,0.85), inset 0 0 0 2px #4c3420;
  color: #f5ebd6; font-family: system-ui, sans-serif;
}
.ow-hub-modal[hidden] { display: none; }
.ow-hub-scroll { flex: 1 1 0; min-height: 0; overflow: hidden; padding: 0; display: flex; flex-direction: column; }
.ow-hub-tabs { flex: 0 0 auto; display: flex; gap: clamp(4px, 1dvw, 6px); padding: clamp(4px, 1dvh, 8px) clamp(6px, 1.4dvw, 12px) 0; flex-wrap: wrap; }
.ow-hub-tab { min-height: clamp(26px, 6.2dvh, 38px); padding: clamp(3px, 0.8dvh, 7px) clamp(8px, 1.4dvw, 14px); font-size: clamp(11px, 2.3dvh, 13px); font-weight: 800; }
.ow-hub-tab[data-active="true"] {
  background: linear-gradient(180deg, #6e4e24, #493115);
  border-color: #fde047; color: #fef08a;
}
.ow-hub-row {
  display: flex; align-items: center; justify-content: space-between; gap: clamp(6px, 1.2dvw, 10px); min-height: 0; height: 100%; box-sizing: border-box;
  padding: clamp(4px, 1dvh, 10px) clamp(8px, 1.4dvw, 12px); border-radius: 5px;
  background: linear-gradient(90deg, rgba(44,32,22,0.92), rgba(26,18,13,0.92));
  border: 1px solid rgba(184,139,61,0.34); border-left: 3px solid #8c6930;
}
.ow-hub-meta { display: flex; align-items: center; gap: clamp(6px, 1.2dvw, 9px); min-width: 0; flex: 1; }
.ow-hub-icon { width: clamp(24px, 6.2dvh, 34px); height: clamp(24px, 6.2dvh, 34px); image-rendering: pixelated; flex: 0 0 auto; }
.ow-hub-text { display: flex; flex-direction: column; min-width: 0; }
.ow-hub-title { font-size: clamp(11px, 2.4dvh, 14px); font-weight: 700; color: #fef3c7; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: Georgia, serif; }
.ow-hub-sub { font-size: clamp(10px, 2dvh, 12px); color: #d6c3a3; line-height: 1.3; overflow: hidden; text-overflow: ellipsis; }
.ow-hub-notice {
  margin: 0 12px; padding: clamp(4px, 1dvh, 7px) 10px; border-radius: 4px; font-size: clamp(10px, 2dvh, 12px);
  background: rgba(146,64,14,0.32); border: 1px solid rgba(251,191,36,0.55); color: #fde68a;
}
.ow-hub-notice[hidden] { display: none; }
.ow-hub-btn {
  min-height: clamp(26px, 6.2dvh, 40px); padding: clamp(3px, 0.9dvh, 8px) clamp(8px, 1.5dvw, 14px); border-radius: 5px; border: 1px solid #a17c38;
  background: linear-gradient(180deg, #4b3520, #2c1e12);
  color: #fde68a; font-size: clamp(11px, 2.3dvh, 13px); font-weight: 800; cursor: pointer; white-space: nowrap; touch-action: manipulation;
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
  position: fixed; inset: 0; z-index: 47; display: flex; align-items: center; justify-content: center;
  padding: clamp(4px, 1.5dvh, 16px); background: rgba(6, 9, 14, 0.78); backdrop-filter: blur(4px);
}
.ow-bounty-backdrop[hidden] { display: none; }
.ow-bounty-board {
  width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh; box-sizing: border-box;
  display: grid; grid-template-rows: auto minmax(0, 1fr); overflow: hidden;
  background: linear-gradient(180deg, #2b1f16 0%, #17100b 100%);
  border: 3px solid #c89b44; border-radius: 10px;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.9), inset 0 0 0 2px #4c3420;
  color: #f5ebd6; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.ow-bounty-board-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: clamp(8px, 2dvh, 18px) clamp(12px, 2.2dvw, 24px);
  border-bottom: 2px solid rgba(200, 155, 68, 0.35); background: rgba(15, 10, 6, 0.45);
}
.ow-bounty-kicker { font-size: clamp(9px, 1.8dvh, 12px); font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #eab308; }
.ow-bounty-board-title { margin: 2px 0 0; font-size: clamp(16px, 3.4dvh, 24px); font-weight: 800; color: #fef3c7; }
.ow-bounty-close-btn {
  min-height: clamp(28px, 6.4dvh, 42px); padding: clamp(4px, 1dvh, 8px) clamp(10px, 1.8dvw, 18px);
  border-radius: 7px; border: 1.5px solid #caa04b;
  background: linear-gradient(180deg, #4b3520, #2c1e12); color: #fde68a; font-size: clamp(11px, 2.3dvh, 14px); font-weight: 800;
}
.ow-bounty-grid {
  min-height: 0; overflow: hidden; padding: clamp(8px, 1.8dvh, 20px) clamp(10px, 2dvw, 24px);
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: clamp(8px, 1.5dvw, 16px); align-content: stretch;
}
.ow-bounty-card {
  min-height: 0; display: flex; flex-direction: column; justify-content: space-between; gap: clamp(4px, 1.2dvh, 12px);
  padding: clamp(8px, 1.8dvh, 18px) clamp(10px, 1.8dvw, 20px); overflow: hidden; box-sizing: border-box;
  border-radius: 8px; background: linear-gradient(180deg, rgba(44, 32, 22, 0.96), rgba(24, 17, 12, 0.98));
  border: 2px solid rgba(184, 139, 61, 0.48); box-shadow: 0 10px 26px rgba(0, 0, 0, 0.45);
}
.ow-bounty-card.is-accepted { border-color: #fde047; }
.ow-bounty-card-top { display: flex; align-items: flex-start; gap: clamp(6px, 1.2dvw, 12px); }
.ow-bounty-title { margin: 0; font-size: clamp(13px, 2.6dvh, 18px); font-weight: 800; color: #fef3c7; line-height: 1.2; }
.ow-bounty-status { display: inline-block; margin-top: 2px; font-size: clamp(10px, 2dvh, 12px); font-weight: 700; color: #fbbf24; }
.ow-bounty-objectives { padding: clamp(5px, 1.2dvh, 10px) clamp(8px, 1.2dvw, 12px); border-radius: 6px; background: rgba(10, 7, 5, 0.5); border: 1px solid rgba(184, 139, 61, 0.25); }
.ow-bounty-section-label { font-size: clamp(9px, 1.6dvh, 11px); font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #d6c3a3; margin-bottom: 2px; }
.ow-bounty-desc { margin: 0; font-size: clamp(11px, 2.1dvh, 14px); line-height: 1.35; color: #f5ebd6; }
.ow-bounty-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
.ow-bounty-rewards { display: flex; gap: 6px; flex-wrap: wrap; }
.ow-bounty-reward-pill { padding: 3px 8px; border-radius: 999px; background: rgba(146, 64, 14, 0.38); border: 1px solid #d4a74a; color: #fde68a; font-size: clamp(10px, 1.9dvh, 12px); font-weight: 800; }
.ow-bounty-action-btn {
  min-height: clamp(26px, 5.8dvh, 40px); padding: clamp(4px, 0.9dvh, 8px) clamp(8px, 1.5dvw, 16px); border-radius: 6px; border: 1.5px solid #e0b354;
  background: linear-gradient(180deg, #5d4022, #382514); color: #fef3c7; font-size: clamp(11px, 2.2dvh, 14px); font-weight: 800;
}
.ow-bounty-action-btn:disabled { opacity: 0.6; }
.ow-bounty-claimed-badge { font-size: clamp(11px, 2.1dvh, 14px); font-weight: 800; color: #86efac; }
@media (max-width: 600px) {
  .ow-bounty-grid { grid-template-columns: 1fr; grid-template-rows: repeat(3, minmax(0, 1fr)); }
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
