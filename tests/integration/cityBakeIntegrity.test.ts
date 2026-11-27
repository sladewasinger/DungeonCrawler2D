/** Static verification of deterministic city building & portrait parity integrity [REQ-P14-11][REQ-P14-29]. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CITY_NPC_ROSTER, HAVENHOLD_LAYOUT } from "@dc2d/content";
import { describe, expect, it } from "vitest";
import { computeNpcAppearanceHash } from "../../packages/client/src/ui/dialogue/dialoguePortrait.js";

const ROOT = resolve(process.cwd());

describe("Havenhold Bake & Portrait Atlas Integrity [REQ-P14-11][REQ-P14-29]", () => {
  it("[REQ-P14-11][static] verifies all Havenhold buildings are emitted at 48 px/tile (scale 0.3333) in sprite-manifest.json", () => {
    const manifest = JSON.parse(readFileSync(resolve(ROOT, "packages/client/public/assets/sprite-manifest.json"), "utf8")) as {
      assets: Record<string, { path?: string; scale?: number }>;
    };
    for (const b of HAVENHOLD_LAYOUT.buildings) {
      const entry = manifest.assets[`kit/buildings/${b.id}`];
      expect(entry, `missing manifest entry for building ${b.id}`).toBeDefined();
      expect(entry?.scale).toBeCloseTo(0.3333, 3);
    }
  });

  it("[REQ-P14-29][static] verifies every named NPC has a distinct rig appearance fingerprint for 3D portraits", () => {
    expect(CITY_NPC_ROSTER.length).toBeGreaterThanOrEqual(30);
    const hashes = new Set(CITY_NPC_ROSTER.map((npc) => computeNpcAppearanceHash(npc)));
    expect(hashes.size).toBe(CITY_NPC_ROSTER.length);
  });
});
