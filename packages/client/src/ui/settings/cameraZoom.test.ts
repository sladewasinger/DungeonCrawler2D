import { describe, expect, it } from "vitest";
import {
  BASE_CAMERA_ZOOM, clampViewportZoom, formatRelativeZoom, normalizeViewportZoomToPref,
  resolveViewportZoomSpec, sanitizeCameraZoom, scalePrefZoomToViewport, stepViewportZoom, toRelativeZoom,
} from "./cameraZoom.js";

describe("cameraZoom", () => {
  it("normalizes 1280x720 desktop baseline to 100% and caps 4K zoom-out fairness", () => {
    const desk = resolveViewportZoomSpec({ width: 1280, height: 720, coarsePointer: false });
    expect(desk.baseline).toBe(BASE_CAMERA_ZOOM);
    expect(formatRelativeZoom(desk.baseline, desk.baseline)).toBe("100%");
    expect(formatRelativeZoom(desk.minZoom, desk.baseline)).toBe("75%");
    expect(formatRelativeZoom(desk.maxZoom, desk.baseline)).toBe("175%");

    const uhd = resolveViewportZoomSpec({ width: 3840, height: 2160, coarsePointer: false });
    expect(uhd.desktopBase).toBe(12.0);
    expect(uhd.baseline).toBe(12.0);
    expect(toRelativeZoom(uhd.baseline, uhd.baseline)).toBe(1);
    expect(formatRelativeZoom(uhd.minZoom, uhd.baseline)).toBe("75%");
  });

  it("sets mobile default baseline to 0.75x desktop and allows zooming out to 0.25x desktop", () => {
    const mob = resolveViewportZoomSpec({ width: 390, height: 844, coarsePointer: true });
    expect(mob.mobile).toBe(true);
    expect(mob.baseline).toBeCloseTo(3.0, 2);
    expect(mob.minZoom).toBeCloseTo(1.0, 2);
    expect(formatRelativeZoom(mob.baseline, mob.baseline)).toBe("100%");

    let z = mob.baseline;
    for (let i = 0; i < 6; i++) z = stepViewportZoom(z, 0.8, mob);
    expect(z).toBeCloseTo(mob.minZoom, 2);
    expect(clampViewportZoom(0.1, mob)).toBeCloseTo(mob.minZoom, 2);
    expect(sanitizeCameraZoom(undefined)).toBe(BASE_CAMERA_ZOOM);
    expect(sanitizeCameraZoom(Number.NaN)).toBe(BASE_CAMERA_ZOOM);
  });

  it("keeps zoom percentage invariant across window resizes for any chosen zoom preference", () => {
    const sizes = [
      { width: 800, height: 600, coarsePointer: false },
      { width: 1280, height: 720, coarsePointer: false },
      { width: 1920, height: 1080, coarsePointer: false },
      { width: 2560, height: 1440, coarsePointer: false },
      { width: 3840, height: 2160, coarsePointer: false },
    ] as const;

    for (const [pref, expectedPct] of [[3.0, "75%"], [4.0, "100%"], [5.0, "125%"]] as const) {
      for (const size of sizes) {
        const spec = resolveViewportZoomSpec(size);
        const internal = scalePrefZoomToViewport(pref, spec);
        expect(formatRelativeZoom(internal, spec.baseline)).toBe(expectedPct);
        expect(normalizeViewportZoomToPref(internal, spec)).toBeCloseTo(pref, 4);
      }
    }
  });
});
