/** Manifest & PropKind registry parity tests for all 31 Blender 3D Havenhold City props [REQ-P9-20][REQ-P9-21]. */
import { getPropSpec } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import manifestJson from "../../../../public/assets/sprite-manifest.json";
import { REGISTERED_PROP_RENDER_KINDS } from "../propTextures.js";
import { CITY_PROP_KINDS } from "./citySpriteRegistry.js";

const CITY_WEBPS = import.meta.glob("../../../../public/assets/city/*.webp", { eager: false });

describe("Havenhold Blender 3D City Sprite Manifest", () => {
  it("[REQ-P9-20][REQ-P9-21] indexes all 31 City PropKinds in sprite-manifest.json, PROP_SPECS, and chunk renderer registry", () => {
    const assets = (manifestJson as {
      assets: Record<string, { path?: string; width: number; height: number; scale: number }>;
    }).assets;
    expect(CITY_PROP_KINDS).toHaveLength(31);
    for (const kind of CITY_PROP_KINDS) {
      const entry = assets[kind];
      expect(entry, `missing manifest entry for ${kind}`).toBeDefined();
      expect(entry!.path).toBe(`/assets/city/${kind}.webp`);
      expect(entry!.width).toBeGreaterThan(24);
      expect(entry!.height).toBeGreaterThan(24);
      expect(entry!.scale).toBeGreaterThan(0.1);
      const globKey = `../../../../public/assets/city/${kind}.webp`;
      expect(Object.hasOwn(CITY_WEBPS, globKey), `missing image file ${globKey}`).toBe(true);
      expect(REGISTERED_PROP_RENDER_KINDS.includes(kind), `missing prop renderer for ${kind}`).toBe(true);
      expect(getPropSpec(kind), `missing PROP_SPECS entry for ${kind}`).toBeDefined();
    }
  });
});
