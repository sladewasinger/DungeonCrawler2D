/** Mobile-first auto-fullscreen on initial touch gesture and manual fullscreen toggle. */
import { isCoarsePrimaryDevice, isTouchInputActive } from "../input/inputMode.js";

let manualExit = false;

export function isFullscreenSupported(): boolean {
  return typeof document !== "undefined" && typeof document.documentElement.requestFullscreen === "function";
}

export function isFullscreenActive(): boolean {
  return typeof document !== "undefined" && Boolean(document.fullscreenElement);
}

function isCoarsePointerDevice(): boolean {
  return isCoarsePrimaryDevice();
}

function isStandaloneDisplayMode(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(display-mode: standalone)").matches);
}

export function shouldShowFullscreenPrompt(): boolean {
  const touchOrCoarse = isCoarsePointerDevice() || isTouchInputActive();
  return isFullscreenSupported() && touchOrCoarse && !isFullscreenActive() && !isStandaloneDisplayMode();
}

const LOCKED_GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ControlLeft", "ControlRight"];

function syncKeyboardLock(active: boolean): void {
  const kb = (navigator as Navigator & { readonly keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void } }).keyboard;
  if (!kb) return;
  if (active) { void kb.lock?.(LOCKED_GAME_KEYS).catch(() => undefined); return; }
  try { kb.unlock?.(); } catch { /* ignore */ }
}

export async function toggleFullscreen(): Promise<void> {
  if (!isFullscreenSupported()) return;
  try {
    if (isFullscreenActive()) {
      manualExit = true;
      syncKeyboardLock(false);
      await document.exitFullscreen();
    } else {
      manualExit = false;
      await document.documentElement.requestFullscreen();
      syncKeyboardLock(true);
    }
  } catch {
    // Fullscreen can be declined or unsupported in nested mobile WebViews.
  }
}

export function installMobileAutoFullscreen(target: HTMLElement = document.documentElement): void {
  if (!isFullscreenSupported() || !isCoarsePointerDevice()) return;
  void target.requestFullscreen().catch(() => undefined);
  const cleanup = (): void => {
    window.removeEventListener("touchend", onGesture);
    window.removeEventListener("click", onGesture);
  };
  const onGesture = (): void => {
    if (manualExit || isFullscreenActive()) { cleanup(); return; }
    void target.requestFullscreen().then(cleanup, () => undefined);
  };
  window.addEventListener("touchend", onGesture, { passive: true });
  window.addEventListener("click", onGesture, { passive: true });
}

export function onFullscreenChange(listener: () => void): void {
  document.addEventListener("fullscreenchange", () => {
    const active = Boolean(document.fullscreenElement);
    if (!active) manualExit = true;
    syncKeyboardLock(active);
    listener();
  });
}

export function onFullscreenStateChange(listener: () => void): () => void {
  const handleFs = (): void => {
    const active = Boolean(document.fullscreenElement);
    if (!active) manualExit = true;
    syncKeyboardLock(active);
    listener();
  };
  document.addEventListener("fullscreenchange", handleFs);
  document.addEventListener("visibilitychange", listener);
  window.addEventListener("pageshow", listener);
  window.addEventListener("focus", listener);
  return () => {
    document.removeEventListener("fullscreenchange", handleFs);
    document.removeEventListener("visibilitychange", listener);
    window.removeEventListener("pageshow", listener);
    window.removeEventListener("focus", listener);
  };
}
