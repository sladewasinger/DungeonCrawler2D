/** Injected CSS styles for Biome Entry Banners, animated Discovery Toasts & full-screen Readable Modal. */

const DISCOVERY_STYLE_ID = "dc2d-discovery-styles";

const CSS = `
@keyframes ow-toast-pop {
  0% { opacity: 0; transform: translateX(-50%) translateY(-18px) scale(0.86); }
  65% { opacity: 1; transform: translateX(-50%) translateY(2px) scale(1.03); }
  100% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
}
.ow-biome-banner {
  position: fixed; top: 52px; left: 50%; transform: translateX(-50%) translateY(-6px); z-index: 42;
  pointer-events: none; padding: 9px 24px; border-radius: 10px;
  background: rgba(9, 13, 22, 0.86); border: 1px solid rgba(148, 163, 184, 0.35);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55); text-align: center; opacity: 0;
  transition: opacity 0.28s ease, transform 0.28s ease;
  font-family: "Trebuchet MS", "Segoe UI", system-ui, sans-serif;
}
.ow-biome-banner.visible { opacity: 1; transform: translateX(-50%) translateY(0); }
.ow-biome-title { font-size: 17px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
.ow-biome-sub { font-size: 12px; color: #cbd5e1; margin-top: 2px; letter-spacing: 0.04em; }

.ow-discovery-toast {
  position: fixed; top: 108px; left: 50%; transform: translateX(-50%) translateY(-14px) scale(0.9);
  z-index: 43; pointer-events: none; max-width: min(520px, 92vw);
  padding: 14px 26px; border-radius: 12px;
  background: rgba(15, 23, 42, 0.95); border: 2px solid rgba(250, 204, 21, 0.72);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65); text-align: center; opacity: 0;
  transition: opacity 0.22s ease, transform 0.26s cubic-bezier(0.22, 1.35, 0.36, 1);
  font-family: "Trebuchet MS", "Segoe UI", system-ui, sans-serif;
}
.ow-discovery-toast.visible {
  opacity: 1; transform: translateX(-50%) translateY(0) scale(1);
  animation: ow-toast-pop 0.38s cubic-bezier(0.22, 1.35, 0.36, 1);
}
.ow-discovery-toast.ow-discovery-relic {
  top: 22%; padding: 20px 36px; border: 3px solid #fde047;
  background: linear-gradient(180deg, rgba(48, 32, 12, 0.96) 0%, rgba(16, 12, 10, 0.97) 100%);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.85), 0 0 36px rgba(250, 204, 21, 0.4);
}
.ow-discovery-toast.ow-discovery-relic .ow-discovery-title { font-size: 24px; color: #fef08a; }
.ow-discovery-toast.ow-discovery-relic .ow-discovery-sub { font-size: 16px; color: #f5ebd6; }
.ow-discovery-title { font-size: 18px; font-weight: 800; color: #fde047; letter-spacing: 0.02em; }
.ow-discovery-sub { font-size: 14px; color: #e2e8f0; margin-top: 4px; line-height: 1.4; }

.ow-readable-backdrop {
  position: fixed; inset: 0; z-index: 55; display: flex; align-items: center; justify-content: center;
  padding: clamp(4px, 1.5dvh, 16px); background: rgba(5, 8, 14, 0.76); backdrop-filter: blur(4px);
}
.ow-readable-backdrop[hidden] { display: none; }
.ow-readable-modal {
  position: relative; width: min(90dvw, 880px); height: min(90dvh, 600px); max-height: 90dvh;
  box-sizing: border-box; overflow: hidden; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: clamp(6px, 1.6dvh, 16px);
  padding: clamp(10px, 2.5dvh, 24px) clamp(12px, 2.8dvw, 28px); border-radius: 14px;
  background: linear-gradient(180deg, #271e16 0%, #19130d 100%);
  border: 3px solid #caa04b; box-shadow: 0 28px 70px rgba(0, 0, 0, 0.88), inset 0 0 0 2px #47321f;
  color: #f8eed9; font-family: "Trebuchet MS", "Segoe UI", system-ui, sans-serif;
}
.ow-readable-head {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
  padding-bottom: clamp(6px, 1.4dvh, 12px); border-bottom: 1px solid rgba(202, 160, 75, 0.38);
}
.ow-readable-meta { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ow-readable-cat { font-size: clamp(10px, 1.8dvh, 12px); font-weight: 800; text-transform: uppercase; letter-spacing: 0.09em; color: #e2b866; }
.ow-readable-title { margin: 0; font-size: clamp(16px, 3.2dvh, 24px); font-weight: 800; color: #fde68a; line-height: 1.2; }
.ow-readable-close {
  min-width: clamp(34px, 7dvh, 44px); min-height: clamp(34px, 7dvh, 44px); border-radius: 10px; border: 1.5px solid #caa04b;
  background: rgba(20, 14, 9, 0.9); color: #fde68a; font-size: clamp(16px, 3dvh, 20px); font-weight: 800; cursor: pointer; flex: 0 0 auto;
}
.ow-readable-close:hover { background: rgba(84, 58, 28, 0.95); }
.ow-readable-body {
  margin: 0; min-height: 0; overflow: hidden; display: flex; align-items: center;
  padding: clamp(8px, 2dvh, 16px) clamp(10px, 2.2dvw, 20px); border-radius: 8px;
  background: rgba(12, 8, 5, 0.5); border: 1px solid rgba(202, 160, 75, 0.22);
  font-size: clamp(13px, 2.6dvh, 19px); line-height: 1.48; color: #fdf6e4;
}
.ow-readable-hint { text-align: right; font-size: clamp(10px, 1.8dvh, 12px); color: #b7a68a; }
@media (hover: none), (pointer: coarse), (max-width: 960px), (max-height: 520px) {
  .ow-biome-banner, .ow-discovery-toast, .ow-discovery-toast.ow-discovery-relic {
    top: max(6px, env(safe-area-inset-top)); padding: 2px 8px;
    background: transparent; border: none; box-shadow: none; backdrop-filter: none;
    max-width: min(360px, 68dvw); pointer-events: none;
  }
  .ow-biome-title, .ow-discovery-title, .ow-discovery-toast.ow-discovery-relic .ow-discovery-title {
    font-size: clamp(12px, 3.2dvh, 15px); text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95), 0 0 6px rgba(0, 0, 0, 0.85);
  }
  .ow-biome-sub, .ow-discovery-sub, .ow-discovery-toast.ow-discovery-relic .ow-discovery-sub {
    font-size: clamp(10px, 2.3dvh, 12px); margin-top: 1px; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95), 0 0 6px rgba(0, 0, 0, 0.85);
  }
}
`;

export function ensureDiscoveryStyles(): void {
  if (typeof document === "undefined" || document.getElementById(DISCOVERY_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = DISCOVERY_STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}
