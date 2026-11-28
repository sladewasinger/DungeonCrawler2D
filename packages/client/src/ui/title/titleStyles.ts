/** Fixed-size relative-unit styles for the two-screen pre-game Title Screen overlay. */

const TITLE_CSS = `
[data-title-open="true"] .ow-hud,
[data-title-open="true"] .ow-hotbar,
[data-title-open="true"] .ow-vitals,
[data-title-open="true"] .ow-zoom-controls,
[data-title-open="true"] .ow-jump-btn,
[data-title-open="true"] .ow-combat-cluster,
[data-title-open="true"] .ow-chest-prompt {
  display: none !important;
}
.ow-title-backdrop {
  position: fixed; inset: 0; z-index: 70;
  display: flex; align-items: center; justify-content: center;
  padding: clamp(6px, 2dvw, 16px); overflow: hidden;
  background: radial-gradient(circle at 50% 35%, rgba(12, 18, 26, 0.45), rgba(8, 12, 18, 0.84));
  backdrop-filter: blur(4px);
}
.ow-title-backdrop[hidden] { display: none; }
.ow-title-card {
  width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh;
  box-sizing: border-box; overflow: hidden;
  padding: clamp(10px, 2.2dvh, 22px) clamp(12px, 2.5dvw, 26px); border-radius: 16px;
  background: rgba(12, 18, 26, 0.94);
  border: 1.5px solid rgba(251, 191, 36, 0.42);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.72);
  color: #f8fafc; display: flex; flex-direction: column;
}
.ow-title-view {
  flex: 1 1 0; min-height: 0; display: flex; flex-direction: column;
  justify-content: space-between; gap: clamp(6px, 1.5dvh, 14px);
}
.ow-title-view[hidden] { display: none; }
.ow-title-header { text-align: center; }
.ow-title-heading {
  margin: 0; font-size: clamp(1.1rem, 4.5dvh, 1.9rem); font-weight: 900; letter-spacing: 0.08em;
  text-transform: uppercase; color: #ffd23d; text-shadow: 0 2px 12px rgba(245, 158, 11, 0.35);
}
.ow-title-sub { margin: clamp(2px, 0.6dvh, 5px) 0 0; font-size: clamp(0.66rem, 1.8dvh, 0.8rem); color: #94a3b8; letter-spacing: 0.04em; }
.ow-title-hero-row {
  display: flex; align-items: center; gap: clamp(10px, 2.5dvw, 18px);
  padding: clamp(8px, 1.6dvh, 16px); border-radius: 12px;
  background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(148, 163, 184, 0.2);
}
.ow-title-portrait {
  width: clamp(72px, 18dvh, 116px); height: clamp(72px, 18dvh, 116px);
  flex-shrink: 0; object-fit: contain; image-rendering: pixelated;
  border-radius: 0; background: transparent;
  border: none; padding: 0;
}
.ow-title-portrait-sm { width: clamp(84px, 20dvh, 136px); height: clamp(84px, 20dvh, 136px); }
.ow-title-name-box { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.ow-title-label { font-size: clamp(0.62rem, 1.6dvh, 0.74rem); font-weight: 700; color: #cbd5e1; text-transform: uppercase; letter-spacing: 0.05em; }
.ow-title-name {
  width: 100%; box-sizing: border-box; padding: clamp(6px, 1.4dvh, 10px) 12px; border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.35); background: rgba(15, 23, 42, 0.95);
  color: #f8fafc; font-size: clamp(0.84rem, 2.2dvh, 1rem); font-weight: 700; outline: none;
}
.ow-title-name:focus { border-color: #fbbf24; box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.25); }
.ow-title-name-readout { font-size: clamp(0.85rem, 2.2dvh, 1.05rem); font-weight: 800; color: #fde68a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ow-title-actions { display: flex; flex-direction: column; gap: clamp(5px, 1.3dvh, 10px); }
.ow-title-enter, .ow-title-done {
  width: 100%; min-height: clamp(32px, 7.5dvh, 48px); padding: clamp(6px, 1.4dvh, 12px) 16px;
  border-radius: 12px; border: 1px solid #fbbf24;
  background: linear-gradient(135deg, #d97706, #b45309); color: #fefce8;
  font-size: clamp(0.82rem, 2.2dvh, 0.96rem); font-weight: 900; letter-spacing: 0.06em; text-transform: uppercase;
  cursor: pointer; touch-action: manipulation; box-shadow: 0 6px 20px rgba(217, 119, 6, 0.35);
}
.ow-title-enter:hover, .ow-title-done:hover { filter: brightness(1.1); }
.ow-title-edit-btn {
  width: 100%; min-height: clamp(30px, 6.8dvh, 44px); padding: clamp(5px, 1.2dvh, 10px) 14px;
  border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.42);
  background: rgba(30, 41, 59, 0.85); color: #e2e8f0;
  font-size: clamp(0.76rem, 2dvh, 0.9rem); font-weight: 700; cursor: pointer; touch-action: manipulation;
}
.ow-title-edit-btn:hover { border-color: #eab308; color: #fef08a; }
.ow-title-subhead { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ow-title-subhead-title { font-size: clamp(0.9rem, 2.5dvh, 1.15rem); font-weight: 800; color: #fde68a; letter-spacing: 0.03em; }
.ow-title-hero-compact {
  flex: 0 0 auto; display: flex; align-items: center; gap: clamp(10px, 2.5dvw, 14px);
  padding: clamp(2px, 0.8dvh, 6px) 0;
  background: transparent; border: none;
}
.ow-title-form { flex: 1 1 0; min-height: 0; display: grid !important; grid-template-rows: repeat(5, minmax(0, 1fr)); gap: clamp(3px, 0.9dvh, 8px) !important; align-items: center; }
.ow-title-form .ow-hero-row { flex-wrap: nowrap; gap: clamp(4px, 1dvw, 6px); min-height: 0; height: 100%; }
.ow-title-form .ow-hero-lbl { width: clamp(46px, 12dvw, 72px); flex: 0 0 auto; font-size: clamp(0.68rem, 1.8dvh, 0.82rem); }
.ow-title-form .ow-pill { padding: clamp(3px, 0.7dvh, 6px) clamp(7px, 1.4dvw, 11px); font-size: clamp(0.68rem, 1.8dvh, 0.82rem); }
.ow-title-form .ow-swatch { width: clamp(20px, 4.8dvh, 26px); height: clamp(20px, 4.8dvh, 26px); flex: 0 0 auto; }
.ow-title-footer {
  display: flex; align-items: center; justify-content: space-between; gap: clamp(6px, 1.5dvw, 10px);
  flex-wrap: wrap; font-size: clamp(0.62rem, 1.6dvh, 0.74rem); color: #64748b;
}
.ow-title-links { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ow-studio-link {
  color: #7dd3fc; font-weight: 700; text-decoration: none;
  padding: 3px 9px; border-radius: 999px; border: 1px solid rgba(56, 189, 248, 0.38);
  background: rgba(14, 116, 144, 0.22);
}
.ow-studio-link:hover { background: rgba(14, 116, 144, 0.38); }
@media (max-height: 520px) {
  .ow-title-card { width: 90dvw; height: 90dvh; padding: clamp(8px, 2dvh, 14px) clamp(10px, 2.2dvw, 18px); }
  .ow-title-sub { display: none; }
  .ow-title-appearance-view:not([hidden]) {
    display: grid; grid-template-columns: minmax(120px, 28%) minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto; gap: 6px 14px; align-items: center;
  }
  .ow-title-appearance-view .ow-title-subhead { grid-column: 1 / -1; }
  .ow-title-appearance-view .ow-title-hero-compact { flex-direction: column; text-align: center; gap: 4px; padding: 0; grid-row: 2; grid-column: 1; height: 100%; min-height: 0; overflow: hidden; box-sizing: border-box; justify-content: center; }
  .ow-title-appearance-view .ow-title-label { display: none; }
  .ow-title-appearance-view .ow-title-portrait-sm { flex: 1 1 0; width: 100%; height: 100%; min-height: 0; max-width: 100%; object-fit: contain; }
  .ow-title-appearance-view .ow-title-form { grid-column: 2; grid-row: 2 / span 2; height: 100%; }
  .ow-title-appearance-view .ow-title-done { grid-column: 1; grid-row: 3; }
}
`;

export function ensureTitleStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-title-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-title-styles";
  style.textContent = TITLE_CSS;
  document.head.appendChild(style);
}
