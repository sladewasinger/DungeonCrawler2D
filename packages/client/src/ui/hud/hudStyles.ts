/** Styles for bottom hotbar, inventory modal, crafting panel, hero customizer, and drag ghost. */

const HUD_CSS = `
:root {
  --ow-slot-size: clamp(30px, calc((100vw - 82px) / 11), 54px);
  --ow-bag-slot: clamp(32px, calc((100vw - 88px) / 9), 50px);
}
.ow-hotbar {
  position: fixed; left: 50%; bottom: max(12px, env(safe-area-inset-bottom));
  transform: translateX(-50%); z-index: 40;
  display: grid; grid-template-columns: repeat(9, var(--ow-slot-size)) repeat(2, var(--ow-slot-size)); gap: 6px; padding: 8px 10px;
  border-radius: 14px; background: rgba(12, 18, 26, 0.86);
  border: 1px solid rgba(148, 163, 184, 0.28); backdrop-filter: blur(8px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
}
.ow-map-btn, .ow-lantern-btn { cursor: pointer; transition: border-color 140ms ease, box-shadow 140ms ease, background 140ms ease; }
.ow-map-btn[data-active="true"] {
  border-color: rgba(251, 191, 36, 0.9);
  background: rgba(120, 53, 15, 0.65);
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.4);
}
.ow-lantern-btn[data-lit="true"] {
  border-color: rgba(251, 191, 36, 0.85);
  background: rgba(120, 53, 15, 0.55);
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.35);
}
.ow-lantern-btn[data-lit="false"] { opacity: 0.72; }
.ow-use-held-btn {
  position: fixed; left: 50%;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size) + 102px);
  transform: translateX(-50%); z-index: 42;
  padding: 6px 14px; min-height: 36px; border-radius: 999px;
  background: rgba(20, 83, 45, 0.92); color: #bbf7d0;
  border: 2px solid rgba(74, 222, 128, 0.72); font-size: 13px; font-weight: 800;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); cursor: pointer; touch-action: manipulation;
}
.ow-use-held-btn[hidden] { display: none; }
.ow-use-progress {
  position: fixed; left: 50%;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size) + 144px);
  transform: translateX(-50%); z-index: 43; pointer-events: none;
  display: flex; align-items: center; gap: 10px; padding: 7px 14px; border-radius: 999px;
  background: rgba(12, 18, 26, 0.94); border: 2px solid rgba(250, 204, 21, 0.72);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65); min-width: 220px;
}
.ow-use-progress[hidden] { display: none; }
.ow-use-progress-icon { width: 22px; height: 22px; image-rendering: pixelated; flex: 0 0 auto; }
.ow-use-progress-body { display: flex; flex-direction: column; gap: 3px; flex: 1; }
.ow-use-progress-lbl { font-size: 12px; font-weight: 800; color: #fef3c7; white-space: nowrap; }
.ow-use-progress-track { width: 100%; height: 6px; border-radius: 999px; background: #0f172a; overflow: hidden; }
.ow-use-progress-fill { height: 100%; width: 0%; border-radius: 999px; transition: width 40ms linear; }
.ow-slot--using::after {
  content: ""; position: absolute; left: 2px; right: 2px; bottom: 2px; height: 4px;
  border-radius: 999px; background: linear-gradient(90deg, #4ade80, #fde047);
  transform-origin: left center; transform: scaleX(var(--use-pct, 0)); pointer-events: none;
}
.ow-vitals {
  position: fixed; left: 50%;
  bottom: calc(max(12px, env(safe-area-inset-bottom)) + var(--ow-slot-size) + 18px);
  transform: translateX(-50%); z-index: 38;
  display: flex; flex-direction: column; gap: 5px;
  width: clamp(276px, 44vw, 356px); padding: 6px 9px; border-radius: 12px;
  background: rgba(12, 18, 26, 0.84); border: 1px solid rgba(148, 163, 184, 0.26);
  backdrop-filter: blur(6px); pointer-events: none;
}
.ow-vitals-status {
  display: grid; grid-template-columns: 126px 82px minmax(60px, 1fr); align-items: center; gap: 6px; width: 100%;
}
.ow-vbar { position: relative; width: 100%; height: 15px; border-radius: 999px; background: rgba(15, 23, 42, 0.94); overflow: hidden; border: 1px solid rgba(148, 163, 184, 0.24); }
.ow-vbar-stam { height: 13px; }
.ow-vbar-fill { height: 100%; width: 100%; border-radius: 999px; transition: width 90ms linear, background 160ms ease; }
.ow-vbar-hp .ow-vbar-fill { background: linear-gradient(90deg, #b91c1c, #ef4444); }
.ow-stamina-fill { background: linear-gradient(90deg, #2563eb, #38bdf8); }
.ow-stamina-fill[data-tier="mid"] { background: linear-gradient(90deg, #d97706, #fde047); }
.ow-stamina-fill[data-tier="low"] { background: linear-gradient(90deg, #dc2626, #fb7185); }
.ow-vbar-tag {
  position: absolute; left: 3px; top: 50%; transform: translateY(-50%);
  padding: 0 6px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.35);
  background: rgba(8, 12, 18, 0.72); color: #f8fafc;
  font-size: 9px; font-weight: 800; letter-spacing: 0.03em; line-height: 11px;
}
.ow-vbar-text { position: absolute; right: 8px; top: 0; bottom: 0; display: flex; align-items: center; font-size: 9px; font-weight: 800; color: #f8fafc; text-shadow: 0 1px 2px #000; font-variant-numeric: tabular-nums; }
.ow-sanctuary-pill {
  display: inline-flex; align-items: center; justify-content: center;
  width: 82px; height: 20px; border-radius: 999px; font-size: 10px; font-weight: 800; box-sizing: border-box;
  color: #86efac; background: rgba(20, 83, 45, 0.65); border: 1px solid rgba(74, 222, 128, 0.45);
}
.ow-sanctuary-pill[data-safe="false"] {
  color: #94a3b8; background: rgba(30, 41, 59, 0.65); border-color: rgba(148, 163, 184, 0.25); opacity: 0.65;
}
.ow-gold-slot {
  height: 20px; justify-content: center; padding: 0 7px !important; border-radius: 999px !important;
  font-family: system-ui, sans-serif !important; font-size: 11px !important;
}
.ow-gold-coin { width: 13px; height: 13px; flex: 0 0 auto; }
.ow-gold-num { font-variant-numeric: tabular-nums; line-height: 1; }
.ow-buff-pill[hidden] { display: none; }
.ow-buff-pill {
  padding: 1px 6px; border-radius: 999px; font-size: 9px; font-weight: 800; letter-spacing: 0.02em;
}
.ow-buff-fed { color: #fde68a; background: rgba(120, 53, 15, 0.78); border: 1px solid rgba(251, 191, 36, 0.45); }
.ow-buff-rested { color: #bae6fd; background: rgba(12, 74, 110, 0.78); border: 1px solid rgba(56, 189, 248, 0.45); }
.ow-buff-web { color: #e2e8f0; background: rgba(51, 65, 85, 0.85); border: 1px solid rgba(148, 163, 184, 0.55); }
.ow-buff-poison { color: #bbf7d0; background: rgba(20, 83, 45, 0.88); border: 1px solid rgba(74, 222, 128, 0.65); }
.ow-buff-burn { color: #ffedd5; background: rgba(154, 52, 18, 0.88); border: 1px solid rgba(251, 146, 60, 0.65); }
.ow-buff-god { color: #fef08a; background: rgba(161, 98, 7, 0.85); border: 1px solid rgba(250, 204, 21, 0.75); }
.ow-buff-shrine { color: #a5f3fc; background: rgba(14, 116, 144, 0.85); border: 1px solid rgba(56, 189, 248, 0.7); }
.ow-buff-shrine[data-kind="vigor"] { color: #bbf7d0; background: rgba(21, 128, 61, 0.85); border-color: rgba(74, 222, 128, 0.7); }
.ow-buff-shrine[data-kind="shadow"] { color: #e9d5ff; background: rgba(88, 28, 135, 0.85); border-color: rgba(192, 132, 252, 0.7); }
.ow-stealth-pill {
  display: inline-flex; align-items: center; justify-content: space-between;
  width: 126px; height: 20px; padding: 0 6px; box-sizing: border-box; flex: 0 0 auto;
  border-radius: 999px;
  color: #6ee7b7; background: rgba(6, 78, 59, 0.78); border: 1px solid rgba(52, 211, 153, 0.45);
}
.ow-stealth-lbl { font-size: 9px; font-weight: 800; letter-spacing: 0.01em; white-space: nowrap; }
.ow-stealth-eye { width: 17px; height: 12px; flex: 0 0 auto; }
.ow-stealth-pip { width: 10px; height: 10px; flex: 0 0 auto; transition: opacity 120ms ease; }
.ow-stealth-pip[data-on="false"] { opacity: 0.14; filter: grayscale(1); }
.ow-stealth-pip[data-on="true"] { opacity: 1; }
.ow-stealth-pill[data-tier="shaded"] { color: #bae6fd; background: rgba(12, 74, 110, 0.78); border-color: rgba(56, 189, 248, 0.45); }
.ow-stealth-pill[data-tier="exposed"] { color: #fde68a; background: rgba(120, 53, 15, 0.78); border-color: rgba(251, 191, 36, 0.55); }
.ow-stealth-pill[data-tier="spotted"] { color: #fecaca; background: rgba(127, 29, 29, 0.85); border-color: rgba(248, 113, 113, 0.7); }
.ow-slot {
  position: relative; width: var(--ow-slot-size); height: var(--ow-slot-size); padding: 0;
  border-radius: 10px; border: 2px solid rgba(148, 163, 184, 0.25); background: rgba(15, 23, 42, 0.9);
  display: flex; align-items: center; justify-content: center;
  cursor: grab; touch-action: none; color: #f8fafc;
}
.ow-bag-slot { width: var(--ow-bag-slot); height: var(--ow-bag-slot); }
.ow-slot[data-selected="true"] { border-color: #f59e0b; background: rgba(120, 53, 15, 0.45); box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.55); }
.ow-slot-img { width: 72%; height: 72%; image-rendering: pixelated; pointer-events: none; }
.ow-slot-key { position: absolute; left: 4px; top: 2px; font-size: 10px; font-weight: 700; color: rgba(203, 213, 225, 0.65); pointer-events: none; }
.ow-slot-hint { font-size: 10px; font-weight: 700; text-transform: uppercase; color: rgba(148, 163, 184, 0.72); pointer-events: none; }
.ow-slot-count { position: absolute; right: 4px; bottom: 2px; font-size: 11px; font-weight: 800; color: #f8fafc; text-shadow: 0 1px 2px #000, 0 0 2px #000; pointer-events: none; }
.ow-modal {
  position: fixed; left: 50%; top: 50%; bottom: auto; transform: translate(-50%, -50%); z-index: 46;
  width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh;
  --ow-bag-slot: clamp(22px, min(calc((min(880px, 90dvw) - 118px) / 11.5), calc((min(600px, 90dvh) - 104px) / 4.3)), 48px);
  box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column;
  padding: clamp(8px, 1.8dvh, 14px) clamp(10px, 2dvw, 18px); border-radius: 14px;
  background: rgba(12, 18, 26, 0.94); border: 1px solid rgba(148, 163, 184, 0.28);
  backdrop-filter: blur(10px); box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55); color: #f1f5f9;
}
.ow-modal[hidden] { display: none; }
.ow-modal-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: clamp(4px, 1.2dvh, 10px); font-size: clamp(13px, 2.5dvh, 16px); font-weight: 700; }
.ow-inv-body { flex: 1 1 0; min-height: 0; display: grid; grid-template-columns: auto 1fr; gap: clamp(8px, 1.5dvw, 14px); align-items: start; overflow: hidden; }
.ow-armor-wrap { display: flex; flex-direction: column; gap: clamp(4px, 1dvh, 8px); }
.ow-armor-grid { display: grid; grid-template-columns: repeat(2, var(--ow-bag-slot)); gap: 4px; }
.ow-stats-box { display: flex; flex-direction: column; gap: 2px; padding: clamp(4px, 1dvh, 8px); border-radius: 8px; background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(148, 163, 184, 0.18); font-size: clamp(10px, 2dvh, 12px); color: #cbd5e1; }
.ow-backpack-grid { display: grid; grid-template-columns: repeat(9, var(--ow-bag-slot)); gap: 4px; }
.ow-craft-list, .ow-hero-form { display: flex; flex-direction: column; gap: clamp(4px, 1dvh, 8px); min-height: 0; }
.ow-craft-list { flex: 1 1 0; min-height: 0; overflow: hidden; }
.ow-craft-row { display: flex; align-items: center; gap: clamp(6px, 1.2dvw, 10px); min-height: 0; height: 100%; box-sizing: border-box; padding: clamp(4px, 1dvh, 8px) clamp(8px, 1.4dvw, 10px); border-radius: 10px; background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(148, 163, 184, 0.2); }
.ow-craft-info { flex: 1; min-width: 0; }
.ow-craft-title { font-size: clamp(11px, 2.3dvh, 13px); font-weight: 700; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ow-craft-sub { font-size: clamp(10px, 2dvh, 12px); color: #94a3b8; }
.ow-hero-modal { width: min(90dvw, 880px); height: min(90dvh, 600px); justify-content: space-between; }
.ow-hero-top { flex: 0 0 auto; display: flex; align-items: center; gap: clamp(8px, 1.8dvw, 12px); margin-bottom: clamp(4px, 1dvh, 8px); }
.ow-hero-preview { width: clamp(72px, 18dvh, 116px); height: clamp(72px, 18dvh, 116px); object-fit: contain; image-rendering: pixelated; border-radius: 0; border: none; background: transparent; padding: 0; }
.ow-hero-input { width: 100%; box-sizing: border-box; padding: clamp(4px, 1dvh, 7px) 10px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.35); background: rgba(15, 23, 42, 0.9); color: #f8fafc; font-size: clamp(12px, 2.3dvh, 14px); font-weight: 600; }
.ow-hero-form { flex: 1 1 0; display: grid; grid-template-rows: repeat(5, minmax(0, 1fr)); align-items: center; }
.ow-hero-row { display: flex; flex-wrap: nowrap; align-items: center; gap: clamp(4px, 1dvw, 6px); min-height: 0; }
.ow-hero-lbl { width: clamp(46px, 12dvw, 72px); flex: 0 0 auto; font-size: clamp(10px, 2dvh, 12px); font-weight: 700; color: #94a3b8; }
.ow-hero-modal .ow-pill { padding: clamp(3px, 0.7dvh, 6px) clamp(7px, 1.3dvw, 11px); font-size: clamp(10px, 2dvh, 12px); }
.ow-swatch { width: clamp(20px, 4.6dvh, 26px); height: clamp(20px, 4.6dvh, 26px); border-radius: 999px; border: 2px solid rgba(148, 163, 184, 0.35); cursor: pointer; padding: 0; flex: 0 0 auto; }
.ow-swatch[data-active="true"] { border-color: #f59e0b; box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.45); }
.ow-chest-modal, .ow-stash-modal { width: min(90dvw, 880px); height: min(90dvh, 600px); --ow-bag-slot: clamp(20px, min(calc((min(880px, 90dvw) / 2 - 54px) / 9), calc((min(600px, 90dvh) - 110px) / 4.4)), 40px); }
.ow-chest-body { flex: 1 1 0; min-height: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(8px, 1.8dvw, 16px); align-items: start; overflow: hidden; }
.ow-chest-pane { display: flex; flex-direction: column; gap: clamp(4px, 1dvh, 6px); min-width: 0; }
.ow-chest-lbl { font-size: clamp(10px, 1.9dvh, 11px); font-weight: 700; color: #cbd5e1; text-transform: uppercase; letter-spacing: 0.04em; }
.ow-minimap {
  position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh; box-sizing: border-box;
  z-index: 46; padding: clamp(8px, 1.8dvh, 14px); border-radius: 14px; pointer-events: none; overflow: hidden;
  background: rgba(24, 19, 13, 0.94); border: 2px solid rgba(217, 179, 106, 0.72);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.68); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; align-items: center; justify-items: center; gap: clamp(4px, 1dvh, 8px);
}
.ow-minimap[hidden] { display: none; }
.ow-minimap-head, .ow-minimap-foot { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: clamp(10px, 2dvh, 12px); font-weight: 800; color: #fde68a; letter-spacing: 0.04em; }
.ow-minimap-controls { display: flex; gap: 6px; pointer-events: auto; }
.ow-minimap-canvas { width: auto; height: 100%; max-width: 100%; max-height: 100%; aspect-ratio: 1; border-radius: 6px; border: 2px solid rgba(148, 120, 74, 0.65); image-rendering: pixelated; display: block; }
.ow-compass-pill { font-variant-numeric: tabular-nums; cursor: default; }
.ow-compass-coords { font-size: 12px; font-weight: 800; color: #fde047; }
.ow-drag-ghost { position: fixed; width: 44px; height: 44px; pointer-events: none; z-index: 60; transform: translate(-50%, -50%) scale(1.1); image-rendering: pixelated; filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.65)); }
@media (max-width: 580px) {
  .ow-chest-body { grid-template-columns: 1fr; }
  .ow-chest-modal, .ow-stash-modal { --ow-bag-slot: clamp(22px, min(calc((90dvw - 64px) / 9), calc((90dvh - 144px) / 8)), 34px); }
}
@media (hover: none), (pointer: coarse), (max-width: 900px) {
  :root {
    --ow-slot-size: clamp(26px, calc((100vw - 58px) / 11), 40px);
  }
  .ow-hotbar {
    bottom: env(safe-area-inset-bottom);
    gap: 3px;
    padding: 4px 6px;
    border-radius: 12px 12px 0 0;
    border-bottom: 0;
  }
  .ow-vitals {
    bottom: calc(env(safe-area-inset-bottom) + var(--ow-slot-size) + 10px);
    width: min(330px, calc(100vw - 16px));
    padding: 4px 7px;
    gap: 3px;
  }
  .ow-use-held-btn {
    bottom: calc(env(safe-area-inset-bottom) + var(--ow-slot-size) + 86px);
  }
}
@media (max-height: 520px) {
  .ow-hero-modal { display: grid; grid-template-columns: minmax(150px, 34%) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; gap: 6px 14px; }
  .ow-hero-modal .ow-modal-head { grid-column: 1 / -1; margin-bottom: 0; }
  .ow-hero-modal .ow-hero-top { grid-column: 1; grid-row: 2; margin-bottom: 0; flex-direction: column; height: 100%; min-height: 0; overflow: hidden; justify-content: center; }
  .ow-hero-modal .ow-hero-preview { flex: 1 1 0; width: 100%; height: 100%; min-height: 0; object-fit: contain; }
  .ow-hero-modal .ow-craft-info { flex: 0 0 auto; width: 100%; }
  .ow-hero-modal .ow-hero-form { grid-column: 2; grid-row: 2 / span 2; }
  .ow-hero-modal > .ow-craft-sub { grid-column: 1; grid-row: 3; margin-top: 0 !important; }
}
@media (max-width: 560px) {
  .ow-inv-body { grid-template-columns: 1fr; }
  .ow-armor-grid { grid-template-columns: repeat(5, var(--ow-bag-slot)); }
  .ow-modal { --ow-bag-slot: clamp(22px, min(calc((90dvw - 58px) / 9), calc((90dvh - 148px) / 6.2)), 38px); }
}
`;

export function ensureHudStyles(): void {
  if (document.getElementById("ow-phase2-hud-styles")) return;
  const style = document.createElement("style");
  style.id = "ow-phase2-hud-styles";
  style.textContent = HUD_CSS;
  document.head.appendChild(style);
}
