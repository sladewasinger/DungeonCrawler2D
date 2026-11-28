/** Live animated parabolic spout jets, basin ripple rings & mist shimmer for the clock-tower fountain [REQ-P14-44]. */
import { TILE_PX } from "@dc2d/engine";
import { Graphics } from "pixi.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";

export interface FountainFxEntry {
  readonly gfx: Graphics;
  readonly baseX: number;
  readonly baseY: number;
  step(timeSec: number): void;
}

const SPOUTS = [
  { sx: -6, sy: -14, dx: -11, dy: 5 },
  { sx: 6, sy: -14, dx: 11, dy: 5 },
  { sx: 0, sy: -11, dx: 0, dy: 9 },
  { sx: 0, sy: -17, dx: 0, dy: 2 },
] as const;

export function createFountainWaterFx(opts: {
  readonly wx: number;
  readonly wy: number;
  readonly elevation: number;
}): FountainFxEntry {
  const gfx = new Graphics();
  const baseX = opts.wx * TILE_PX;
  const baseY = opts.wy * TILE_PX - opts.elevation * ELEVATION_LIFT_PX;
  gfx.position.set(baseX, baseY);
  gfx.zIndex = Math.round(opts.wy * TILE_PX) + opts.elevation * 2 + 2;

  const step = (timeSec: number): void => {
    gfx.clear();
    const waveA = (timeSec * 0.75) % 1;
    const waveB = (timeSec * 0.75 + 0.5) % 1;
    gfx.ellipse(0, -6, 8 + waveA * 10, 4 + waveA * 5).stroke({ color: 0xe0f2fe, width: 1.1, alpha: (1 - waveA) * 0.55 });
    gfx.ellipse(0, -6, 8 + waveB * 10, 4 + waveB * 5).stroke({ color: 0xbae6fd, width: 1.0, alpha: (1 - waveB) * 0.45 });

    for (let s = 0; s < SPOUTS.length; s++) {
      const sp = SPOUTS[s]!;
      for (let d = 0; d < 4; d++) {
        const u = (timeSec * 1.45 + d * 0.25 + s * 0.12) % 1;
        const px = sp.sx + sp.dx * u;
        const py = sp.sy - Math.sin(u * Math.PI) * 5.5 + sp.dy * u * u;
        const col = d % 2 === 0 ? 0xe0f2fe : 0x38bdf8;
        gfx.circle(px, py, 1.35 - u * 0.35).fill({ color: col, alpha: 0.85 * (1 - u * 0.25) });
      }
    }
  };

  return { gfx, baseX, baseY, step };
}
