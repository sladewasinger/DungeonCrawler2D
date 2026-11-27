/** Static guard enforcing all world-space Pixi Text uses crisp supersampled `createCrispWorldText` [REQ-P14-52]. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const RENDER_ROOT = path.resolve(import.meta.dirname, "../../packages/client/src/render");

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(full));
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

describe("Crisp World Text Guard [REQ-P14-52]", () => {
  it("forbids un-supersampled `new Text(` anywhere under client/src/render/ outside crispWorldText.ts", () => {
    const violations: string[] = [];
    for (const file of collectTsFiles(RENDER_ROOT)) {
      if (path.basename(file) === "crispWorldText.ts") continue;
      const src = readFileSync(file, "utf8");
      if (/\bnew\s+Text\s*\(/.test(src)) violations.push(path.relative(RENDER_ROOT, file));
    }
    expect(violations).toEqual([]);
  });
});
