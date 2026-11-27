/** Shared crisp solid sel-out outline thickness config targeting an exact 0.50 world-px line across player, props & foliage. */

export const TARGET_OUTLINE_WORLD_PX = 0.5;

export interface OutlineStyleSpec {
  readonly id: "bold";
  /** Solid ink outline radius (texels @ 48 px/tile, scale 1/3) on Hero, Creatures & Held Gear. */
  readonly actorSolidPx: number;
  /** Solid ink outline radius (texels @ 48 px/tile, scale 1/3) on Trees, Bushes, Boulders & POIs. */
  readonly propSolidPx: number;
  /** Solid ink outline radius (texels @ 48 px/tile, scale 1/3) on Tall Grass & Wildflowers. */
  readonly foliageSolidPx: number;
}

export const ACTIVE_OUTLINE_STYLE: OutlineStyleSpec = {
  id: "bold",
  actorSolidPx: 1.5,
  propSolidPx: 1.5,
  foliageSolidPx: 1.5,
};

/** Computes texture-space outline radius (texels) so final rendered outline width matches `TARGET_OUTLINE_WORLD_PX` at any sprite scale. */
export function outlineTexelsForScale(spriteScale: number): number {
  const safeScale = Math.max(0.05, spriteScale);
  return Math.max(0.75, Math.min(4.0, TARGET_OUTLINE_WORLD_PX / safeScale));
}
