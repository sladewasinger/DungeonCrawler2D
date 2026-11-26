/** Styles for Havenhold letterboxed Cinematic Dialogue Modal [REQ-P9-26][REQ-P9-27]. */

const DIALOGUE_CSS = `
.ow-dlg-bars {
  position: fixed; inset: 0; pointer-events: none; z-index: 62;
  display: flex; flex-direction: column; justify-content: space-between;
}
.ow-dlg-bars[hidden] { display: none; }
.ow-dlg-bar { height: clamp(18px, 4.5dvh, 42px); background: rgba(4, 6, 12, 0.92); transition: opacity 0.2s; }
.ow-dlg-box {
  position: fixed; left: 50%; bottom: clamp(22px, 6dvh, 52px); transform: translateX(-50%);
  width: min(680px, 94vw); z-index: 66; padding: 12px 14px; border-radius: 14px;
  background: linear-gradient(180deg, rgba(16, 22, 34, 0.96), rgba(10, 14, 24, 0.98));
  border: 1.5px solid rgba(251, 191, 36, 0.45); box-shadow: 0 18px 42px rgba(0, 0, 0, 0.72);
  color: #f8fafc; font-family: system-ui, -apple-system, sans-serif;
  display: flex; flex-direction: column; gap: 10px; pointer-events: auto;
}
.ow-dlg-box[hidden] { display: none; }
.ow-dlg-main { display: flex; gap: 12px; align-items: flex-start; }
.ow-dlg-portrait {
  width: 68px; height: 68px; border-radius: 10px; flex: 0 0 auto; image-rendering: pixelated;
  background: radial-gradient(circle at 50% 35%, #1e293b, #0f172a);
  border: 1.5px solid rgba(250, 204, 21, 0.5);
}
.ow-dlg-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.ow-dlg-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.ow-dlg-speaker { font-size: 14px; font-weight: 800; color: #fde047; }
.ow-dlg-role { font-size: 11px; color: #94a3b8; font-weight: 600; }
.ow-dlg-aff {
  display: inline-flex; align-items: center; gap: 6px; font-size: 10px; color: #fda4af; font-weight: 700;
}
.ow-dlg-aff-track {
  width: 64px; height: 6px; border-radius: 999px; background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(251, 113, 133, 0.45); overflow: hidden;
}
.ow-dlg-aff-fill { height: 100%; background: linear-gradient(90deg, #f43f5e, #fbbf24); }
.ow-dlg-text { font-size: 13px; line-height: 1.48; min-height: 44px; color: #f1f5f9; }
.ow-dlg-choices { display: flex; flex-wrap: wrap; gap: 7px; }
.ow-dlg-btn {
  padding: 6px 11px; border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer;
  color: #f8fafc; background: rgba(30, 41, 59, 0.94); border: 1px solid rgba(148, 163, 184, 0.35);
}
.ow-dlg-btn:hover { border-color: #fde047; color: #fef08a; }
.ow-dlg-btn-primary { background: rgba(120, 53, 15, 0.8); border-color: rgba(251, 191, 36, 0.65); color: #fef08a; }
@media (max-width: 640px) {
  .ow-dlg-box { bottom: 10px; padding: 10px; gap: 8px; }
  .ow-dlg-portrait { width: 54px; height: 54px; }
  .ow-dlg-text { font-size: 12px; min-height: 36px; }
}
`;

let injected = false;
export function ensureDialogueStyles(): void {
  if (injected || typeof document === "undefined") return;
  injected = true;
  const style = document.createElement("style");
  style.textContent = DIALOGUE_CSS;
  document.head.append(style);
}
