/** World-space feather flutter, splash, and heart bursts for Havenhold ambient critter interactions. */
import { TILE_PX } from "@dc2d/engine";
import { Container, Graphics } from "pixi.js";
import type { CritterAudioSpecies } from "../../../audio/creatures/synthAnimalSfx.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";

interface CritterParticle {
  readonly gfx: Graphics;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  life: number;
  readonly maxLife: number;
  readonly flutter: boolean;
}

const COLORS: Readonly<Record<CritterAudioSpecies, readonly [number, number]>> = {
  chicken: [0xfef3c7, 0xd97706],
  pigeon: [0xe2e8f0, 0x64748b],
  duck: [0x93c5fd, 0xfde047],
  cat: [0xfb7185, 0xfda4af],
};

function createParticleGraphic(species: CritterAudioSpecies, color: number): Graphics {
  const g = new Graphics();
  if (species === "cat") {
    g.rect(-2, -1, 4, 2).fill(color).rect(-1, 1, 2, 1).fill(color).rect(-2, -2, 1, 1).fill(color).rect(1, -2, 1, 1).fill(color);
    return g;
  }
  if (species === "duck") {
    g.rect(-1, -1, 2, 2).fill(color);
    return g;
  }
  g.rect(-2, -1, 4, 2).fill(color).rect(1, -2, 1, 1).fill(0xffffff);
  return g;
}

function buildReactionParticle(opts: {
  readonly species: CritterAudioSpecies;
  readonly index: number;
  readonly count: number;
  readonly baseX: number;
  readonly baseY: number;
}): CritterParticle {
  const [c0, c1] = COLORS[opts.species];
  const isCat = opts.species === "cat";
  const ang = (Math.PI * 2 * opts.index) / opts.count + (opts.index % 2) * 0.35;
  const spd = isCat ? 8 + (opts.index % 2) * 6 : 22 + (opts.index % 3) * 14;
  const gfx = createParticleGraphic(opts.species, opts.index % 2 === 0 ? c0 : c1);
  gfx.position.set(opts.baseX, opts.baseY - 6);
  return {
    gfx, x: opts.baseX, y: opts.baseY, z: 6 + (opts.index % 3) * 2,
    vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd * 0.45,
    vz: isCat ? 28 + opts.index * 4 : 52 + (opts.index % 3) * 16,
    spin: (opts.index % 2 === 0 ? 1 : -1) * (4 + opts.index),
    life: 0, maxLife: isCat ? 0.95 : 0.85,
    flutter: opts.species === "chicken" || opts.species === "pigeon",
  };
}

function stepSingleParticle(p: CritterParticle, idx: number, dt: number): boolean {
  p.life += dt;
  if (p.life >= p.maxLife) { p.gfx.destroy(); return false; }
  const drift = p.flutter ? Math.sin(p.life * 16 + idx) * 18 * dt : 0;
  p.x += p.vx * dt + drift;
  p.y += p.vy * dt;
  const grav = p.flutter ? 75 : (p.maxLife > 0.9 ? 10 : 120);
  p.vz -= grav * dt;
  p.z = Math.max(0, p.z + p.vz * dt);
  p.gfx.position.set(p.x, p.y - p.z);
  p.gfx.rotation += p.spin * dt;
  p.gfx.alpha = Math.max(0, 1 - Math.pow(p.life / p.maxLife, 1.8));
  return true;
}

export class CritterFxLayer {
  readonly container = new Container();
  private readonly items: CritterParticle[] = [];

  spawnReaction(opts: { readonly species: CritterAudioSpecies; readonly x: number; readonly y: number; readonly elevation: number }): void {
    const count = opts.species === "cat" ? 4 : 9;
    const baseX = opts.x * TILE_PX;
    const baseY = opts.y * TILE_PX - opts.elevation * ELEVATION_LIFT_PX;
    for (let i = 0; i < count; i++) {
      const item = buildReactionParticle({ species: opts.species, index: i, count, baseX, baseY });
      this.container.addChild(item.gfx);
      this.items.push(item);
    }
  }

  step(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      if (!stepSingleParticle(this.items[i]!, i, dt)) this.items.splice(i, 1);
    }
  }
}
