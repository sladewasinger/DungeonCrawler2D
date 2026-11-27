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
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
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
