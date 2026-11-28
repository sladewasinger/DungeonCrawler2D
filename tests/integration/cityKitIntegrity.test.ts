/** Static verification of Blender kit files & sprite-manifest prop/foliage minimums [REQ-P14-09][REQ-P14-13]. */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(process.cwd());

describe("Havenhold Blender Kit & Manifest Integrity [REQ-P14-09][REQ-P14-13]", () => {
  it("[REQ-P14-09][static] verifies architecture, props, and foliage .blend kit files exist", () => {
    expect(existsSync(resolve(ROOT, "tools/sprite-studio/blender/city/kit/kit_architecture.blend"))).toBe(true);
    expect(existsSync(resolve(ROOT, "tools/sprite-studio/blender/city/kit/kit_props.blend"))).toBe(true);
    expect(existsSync(resolve(ROOT, "tools/sprite-studio/blender/city/kit/kit_foliage.blend"))).toBe(true);
  });

  it("[REQ-P14-13][static] verifies >= 140 prop models and >= 35 foliage models exist in sprite-manifest.json", () => {
    const manifest = JSON.parse(readFileSync(resolve(ROOT, "packages/client/public/assets/sprite-manifest.json"), "utf8")) as {
      assets: Record<string, { path?: string; scale?: number }>;
    };
    const keys = Object.keys(manifest.assets);
    const propKeys = keys.filter((k) => k.startsWith("kit/props/"));
    const foliageKeys = keys.filter((k) => k.startsWith("kit/foliage/"));
    expect(propKeys.length).toBeGreaterThanOrEqual(140);
    expect(foliageKeys.length).toBeGreaterThanOrEqual(35);
  });
});
