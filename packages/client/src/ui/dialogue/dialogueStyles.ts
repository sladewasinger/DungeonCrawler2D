/** Wide sans-serif 2D RPG dialogue frame, letterbox bars, portrait alcove, sub-menus & pinned Farewell. */

export const DIALOGUE_CSS = `
.ow-dlg-bars {
  position: fixed; inset: 0; z-index: 44; pointer-events: none;
  display: flex; flex-direction: column; justify-content: space-between;
}
.ow-dlg-bars[hidden] { display: none; }
.ow-dlg-bar {
  height: 8vh; background: linear-gradient(180deg, #050406 0%, rgba(10,8,12,0.94) 100%);
  box-shadow: 0 2px 18px rgba(0,0,0,0.85);
}
.ow-dlg-box {
  position: fixed; left: 50%; top: 56%; transform: translate(-50%, -50%);
  width: min(920px, 95vw); z-index: 45;
  background: linear-gradient(180deg, #2b1f16 0%, #1c140e 58%, #150f0b 100%);
  border: 3px solid #b88b3d; border-radius: 8px; padding: 20px 24px 16px;
  box-shadow: 0 22px 58px rgba(0,0,0,0.88), inset 0 0 0 2px #4d3521, inset 0 1px 0 rgba(255,224,150,0.28);
  color: #f5ebd6; font-family: "Trebuchet MS", "Segoe UI", system-ui, sans-serif;
}
.ow-dlg-box[hidden] { display: none; }
.ow-dlg-main { display: flex; gap: 18px; align-items: flex-start; }
.ow-dlg-portrait {
  width: 118px; height: 118px; flex: 0 0 auto; image-rendering: pixelated;
  background: radial-gradient(circle at 50% 35%, #3d2b1f 0%, #17100c 100%);
  border: 3px solid #caa04b; border-radius: 6px;
  box-shadow: inset 0 0 14px rgba(0,0,0,0.75), 0 4px 10px rgba(0,0,0,0.5);
}
.ow-dlg-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.ow-dlg-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding-bottom: 8px; border-bottom: 1px solid rgba(202,160,75,0.32);
}
.ow-dlg-speaker { font-size: 22px; font-weight: 800; color: #fde68a; letter-spacing: 0.02em; text-shadow: 0 2px 3px #000; }
.ow-dlg-role { font-size: 14px; color: #d6c3a3; font-weight: 600; }
.ow-dlg-aff { display: flex; align-items: center; gap: 8px; font-size: 13px; color: #f6d37c; font-weight: 700; }
.ow-dlg-aff-track {
  width: 104px; height: 8px; border-radius: 3px; background: #0e0a07;
  border: 1px solid #785928; overflow: hidden;
}
.ow-dlg-aff-fill { height: 100%; background: linear-gradient(90deg, #d97706, #fde047); transition: width 0.2s; }
.ow-dlg-text {
  font-size: 18px; line-height: 1.55; min-height: 76px; padding: 12px 14px;
  background: rgba(12, 8, 5, 0.5); border: 1px solid rgba(184,139,61,0.25); border-radius: 6px;
  color: #fdf6e4; text-shadow: 0 1px 2px rgba(0,0,0,0.75); cursor: pointer;
}
.ow-dlg-choices {
  display: flex; flex-direction: column; gap: 7px; margin-top: 12px; padding-top: 10px;
  border-top: 1px solid rgba(202,160,75,0.28); overflow: hidden;
}
.ow-dlg-btn {
  display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; text-align: left;
  background: linear-gradient(90deg, rgba(46,33,22,0.92), rgba(28,20,14,0.88));
  color: #f3e6cb; border: 1px solid rgba(154,118,56,0.45); border-left: 4px solid #7a5c2a;
  border-radius: 6px; padding: 10px 14px; font-size: 16px; font-weight: 600; cursor: pointer; touch-action: manipulation;
  font-family: inherit; transition: border-color 0.1s, background 0.1s;
}
.ow-dlg-btn:hover, .ow-dlg-btn[data-selected="true"] {
  border-color: #eab308; border-left-color: #fde047; color: #fef3c7;
  background: linear-gradient(90deg, rgba(84,58,28,0.95), rgba(43,30,19,0.92));
}
.ow-dlg-btn-primary, .ow-dlg-btn-continue {
  border-left-color: #f59e0b; border-color: rgba(234,179,8,0.72); color: #fef08a; font-weight: 800;
}
.ow-dlg-btn-farewell {
  margin-top: 2px; border-left-color: #64748b; border-color: rgba(148,163,184,0.35); color: #cbd5e1;
}
.ow-dlg-key {
  width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;
  border-radius: 5px; background: #140e09; border: 1.5px solid #9a7439;
  color: #fde047; font-size: 15px; font-weight: 900; flex: 0 0 auto;
}
.ow-dlg-tag {
  font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; padding: 2px 7px;
  border-radius: 4px; background: rgba(184,139,61,0.22); color: #e7c67e; flex: 0 0 auto;
}
.ow-dlg-label { flex: 1; min-width: 0; }
.ow-dlg-f-hint {
  margin-left: auto; padding: 2px 8px; border-radius: 4px;
  background: rgba(250, 204, 21, 0.22); border: 1px solid #fde047;
  color: #fef08a; font-size: 12px; font-weight: 900; opacity: 0; transition: opacity 0.1s;
}
.ow-dlg-btn[data-selected="true"] .ow-dlg-f-hint,
.ow-dlg-btn-continue .ow-dlg-f-hint { opacity: 1; }
@media (max-width: 640px) {
  .ow-dlg-box { top: 53%; padding: 14px; width: 96vw; }
  .ow-dlg-portrait { width: 82px; height: 82px; }
  .ow-dlg-speaker { font-size: 18px; }
  .ow-dlg-text { font-size: 15px; min-height: 56px; padding: 9px 11px; }
  .ow-dlg-btn { min-height: 44px; padding: 8px 11px; font-size: 14px; gap: 9px; }
  .ow-dlg-key { width: 24px; height: 24px; font-size: 13px; }
}
`;

export function ensureDialogueStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-dlg-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-dlg-styles";
  style.textContent = DIALOGUE_CSS;
  document.head.appendChild(style);
}
