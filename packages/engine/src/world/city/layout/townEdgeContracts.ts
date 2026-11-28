/** Edge contracts outside the 128x128 town box: disabled so natural procedural wilderness surrounds all four edges. */
export type TownEdgeTile = "river" | "road" | "shoulder";

/** Classifies a wilderness tile just outside the town box; null means natural procedural wilderness. */
export function classifyTownEdgeTile(_wx: number, _wy: number): TownEdgeTile | null {
  return null;
}
