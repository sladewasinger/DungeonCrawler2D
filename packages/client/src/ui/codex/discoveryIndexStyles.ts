/** Scoped styles for the Discovery Index / Codex [K] modal cards and statistics grid. */
const CODEX_INDEX_CSS = `
.ow-codex-card {
  display: flex; align-items: center; gap: clamp(6px, 1.2dvw, 10px); min-height: 0; height: 100%; box-sizing: border-box;
  padding: clamp(4px, 1dvh, 10px) clamp(8px, 1.4dvw, 12px); border-radius: 6px;
  background: linear-gradient(90deg, rgba(44,32,22,0.92), rgba(24,17,12,0.94));
  border: 1px solid rgba(184,139,61,0.38); border-left: 3px solid #eab308;
}
.ow-codex-card[data-tier="locked"] { opacity: 0.62; border-left-color: #475569; }
.ow-codex-card[data-tier="spotted"] { border-left-color: #38bdf8; }
.ow-codex-sigil {
  width: 38px; height: 38px; border-radius: 6px; flex: 0 0 auto;
  display: flex; align-items: center; justify-content: center;
  background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(202,160,75,0.45);
  color: #fde68a; font-size: 16px; font-weight: 900; font-family: Georgia, serif;
}
.ow-codex-card[data-tier="locked"] .ow-codex-sigil { color: #64748b; border-color: rgba(100,116,139,0.4); }
.ow-codex-card[data-tier="spotted"] .ow-codex-sigil { color: #7dd3fc; border-color: rgba(56,189,248,0.5); filter: brightness(0.75); }
.ow-codex-stat-val { font-size: 18px; font-weight: 900; color: #fde047; font-variant-numeric: tabular-nums; }
`;

export function ensureDiscoveryIndexStyles(): void {
  if (typeof document === "undefined" || document.getElementById("ow-codex-index-css")) return;
  const style = document.createElement("style");
  style.id = "ow-codex-index-css";
  style.textContent = CODEX_INDEX_CSS;
  document.head.appendChild(style);
}
