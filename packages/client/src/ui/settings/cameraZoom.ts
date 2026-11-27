/** Viewport-normalized camera zoom helpers (fair 1280x720 desktop span & mobile 0.75x/0.25x range). */

export const BASE_CAMERA_ZOOM = 4.0;
export const CAMERA_ZOOM_STOPS = [2.0, 3.0, 4.0, 5.0, 6.0, 8.0] as const;

export interface ViewportZoomSpec {
  readonly mobile: boolean;
  readonly desktopBase: number;
  readonly baseline: number;
  readonly minZoom: number;
  readonly maxZoom: number;
}

export function isMobileViewport(width: number, coarsePointer: boolean): boolean {
  return width <= 900 || coarsePointer;
}

export function resolveViewportZoomSpec(opts: {
  readonly width: number;
  readonly height: number;
  readonly coarsePointer: boolean;
}): ViewportZoomSpec {
  const mobile = isMobileViewport(opts.width, opts.coarsePointer);
  const wScale = Math.max(1, opts.width) / 1280;
  const hScale = Math.max(1, opts.height) / 720;
  const scale = Math.max(1, Math.min(wScale, hScale));
  const desktopBase = Math.min(12.0, BASE_CAMERA_ZOOM * scale);
  const baseline = mobile ? desktopBase * 0.75 : desktopBase;
  const minZoom = mobile ? desktopBase * 0.25 : desktopBase * 0.75;
  const maxZoom = desktopBase * 1.75;
  return { mobile, desktopBase, baseline, minZoom, maxZoom };
}

function nearestStopIndex(val: number, stops: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < stops.length; i++) {
    if (Math.abs(stops[i]! - val) < Math.abs(stops[best]! - val)) best = i;
  }
  return best;
}

export function sanitizeCameraZoom(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return BASE_CAMERA_ZOOM;
  return Math.max(1.0, Math.min(7.0, raw));
}

export function clampViewportZoom(internalZoom: number, spec: ViewportZoomSpec): number {
  if (!Number.isFinite(internalZoom)) return spec.baseline;
  return Math.max(spec.minZoom, Math.min(spec.maxZoom, internalZoom));
}

export function stepViewportZoom(currentInternalZoom: number, factor: number, spec: ViewportZoomSpec): number {
  const ratios = spec.mobile
    ? [0.25, 0.375, 0.5, 0.625, 0.75, 1.0, 1.25, 1.5, 1.75]
    : [0.75, 1.0, 1.25, 1.5, 1.75];
  const stops = ratios.map((r) => r * spec.desktopBase);
  const best = nearestStopIndex(currentInternalZoom, stops);
  const next = Math.max(0, Math.min(stops.length - 1, best + (factor > 1 ? 1 : -1)));
  return stops[next]!;
}

export function resolveScreenZoomSpec(screenW: number, screenH: number): ViewportZoomSpec {
  const coarse = typeof window !== "undefined" && Boolean(window.matchMedia?.("(hover: none), (pointer: coarse)")?.matches);
  return resolveViewportZoomSpec({ width: screenW, height: screenH, coarsePointer: coarse });
}

export function scalePrefZoomToViewport(prefZoom: number, spec: ViewportZoomSpec): number {
  return clampViewportZoom((sanitizeCameraZoom(prefZoom) / BASE_CAMERA_ZOOM) * spec.desktopBase, spec);
}

export function normalizeViewportZoomToPref(internalZoom: number, spec: ViewportZoomSpec): number {
  return (internalZoom / Math.max(1, spec.desktopBase)) * BASE_CAMERA_ZOOM;
}

export function stepCameraZoom(currentInternalZoom: number, factor: number): number {
  const best = nearestStopIndex(currentInternalZoom, CAMERA_ZOOM_STOPS);
  const next = Math.max(0, Math.min(CAMERA_ZOOM_STOPS.length - 1, best + (factor > 1 ? 1 : -1)));
  return CAMERA_ZOOM_STOPS[next]!;
}

export function toRelativeZoom(internalZoom: number, baseline = BASE_CAMERA_ZOOM): number {
  return internalZoom / Math.max(0.25, baseline);
}

export function formatRelativeZoom(internalZoom: number, baseline = BASE_CAMERA_ZOOM): string {
  const pct = Math.round(toRelativeZoom(internalZoom, baseline) * 100);
  return `${pct}%`;
}
