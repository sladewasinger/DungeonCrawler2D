/** Deterministic client-side ambient townsfolk on A* street loops & critters inside Havenhold [REQ-P14-20][REQ-P14-25]. */
import {
  TILE_PX, buildClosedTownNavLoop, getHavenholdElevationAt,
  type ArmorEquipment, type CharacterAppearance, type NavCoord, type PlayerSnapshot, type WorldChunkCache,
} from "@dc2d/engine";
import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";
import { ELEVATION_LIFT_PX, playerVisualElevation } from "../cliffStrips.js";
import { PlayerView } from "../player/playerSprite.js";

export type CritterSpecies = "pigeon" | "duck" | "cat" | "butterfly" | "rat" | "chicken";

export interface AmbientWalkerSpec {
  readonly id: string;
  readonly name: string;
  readonly role: "shopper" | "porter" | "sweeper" | "flower" | "fisher" | "kid";
  readonly waypoints: readonly (readonly [number, number])[];
  readonly speed: number;
  readonly armor: ArmorEquipment;
  readonly appearance: CharacterAppearance;
}

export interface AmbientCritterSpec {
  readonly id: string;
  readonly species: CritterSpecies;
  readonly homeX: number;
  readonly homeY: number;
  readonly roamRadius: number;
}

export const GOLDEN_AMBIENT_WALKERS: readonly AmbientWalkerSpec[] = [];

export const GOLDEN_AMBIENT_CRITTERS: readonly AmbientCritterSpec[] = [
  { id: "pigeon-1", species: "pigeon", homeX: -5.5, homeY: -1.8, roamRadius: 1.4 },
  { id: "pigeon-2", species: "pigeon", homeX: -3.2, homeY: -2.4, roamRadius: 1.2 },
  { id: "pigeon-3", species: "pigeon", homeX: -6.2, homeY: 0.4, roamRadius: 1.3 },
  { id: "duck-1", species: "duck", homeX: 31.5, homeY: 10.5, roamRadius: 2.0 },
  { id: "duck-2", species: "duck", homeX: 36.5, homeY: 13.5, roamRadius: 1.8 },
  { id: "cat-1", species: "cat", homeX: -35.5, homeY: -37.2, roamRadius: 0.6 },
  { id: "cat-2", species: "cat", homeX: 21.5, homeY: -6.5, roamRadius: 0.7 },
  { id: "butterfly-1", species: "butterfly", homeX: 16.0, homeY: -35.0, roamRadius: 2.0 },
  { id: "butterfly-2", species: "butterfly", homeX: 24.0, homeY: -40.0, roamRadius: 1.8 },
  { id: "chicken-1", species: "chicken", homeX: -44.0, homeY: 20.5, roamRadius: 1.4 },
];

export interface SampledWalkerPose {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly facingX: number;
  readonly facingY: number;
  readonly moving: boolean;
}

const navLoopCache = new Map<string, readonly NavCoord[]>();

function getWalkerNavLoop(spec: AmbientWalkerSpec): readonly NavCoord[] {
  const cached = navLoopCache.get(spec.id);
  if (cached) return cached;
  const loop = buildClosedTownNavLoop(spec.waypoints.map(([x, y]) => ({ x, y })));
  navLoopCache.set(spec.id, loop);
  return loop;
}

function sampleWalkerPose(spec: AmbientWalkerSpec, worldTimeSec: number): SampledWalkerPose {
  const pts = getWalkerNavLoop(spec);
  const segLengths = pts.map((p, i) => {
    const next = pts[(i + 1) % pts.length]!;
    return Math.max(0.25, Math.hypot(next.x - p.x, next.y - p.y));
  });
  const walkDur = segLengths.reduce((a, b) => a + b, 0) / Math.max(0.3, spec.speed);
  const cycleDur = walkDur + 3.5;
  const phaseSec = ((worldTimeSec % cycleDur) + cycleDur) % cycleDur;
  if (phaseSec >= walkDur) {
    const first = pts[0]!;
    return { id: spec.id, x: first.x, y: first.y, facingX: 0, facingY: 1, moving: false };
  }
  let dist = phaseSec * spec.speed;
  for (let i = 0; i < pts.length; i++) {
    const seg = segLengths[i]!;
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    if (dist <= seg || i === pts.length - 1) {
      const t = Math.min(1, dist / seg);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.max(0.01, Math.hypot(dx, dy));
      return { id: spec.id, x: a.x + dx * t, y: a.y + dy * t, facingX: dx / len, facingY: dy / len, moving: true };
    }
    dist -= seg;
  }
  return { id: spec.id, x: pts[0]!.x, y: pts[0]!.y, facingX: 0, facingY: 1, moving: false };
}

const critterTexCache = new Map<CritterSpecies, Texture>();

const CRITTER_PALETTE: Readonly<Record<CritterSpecies, readonly [string, string, string]>> = {
  pigeon: ["#5a6375", "#8a94a6", "#e8a842"],
  duck: ["#5a3c24", "#266e46", "#f0a830"],
  cat: ["#d48844", "#f2c68a", "#2b1d12"],
  butterfly: ["#e45e8e", "#fba7c8", "#ffe066"],
  rat: ["#5c5954", "#8e887e", "#dc4c59"],
  chicken: ["#f5f0e6", "#dfd3b8", "#dc4c59"],
};

export function sampleCritterPosition(critter: AmbientCritterSpec, index: number, timeSec: number): { readonly x: number; readonly y: number } {
  return {
    x: critter.homeX + Math.sin(timeSec * 0.7 + index * 1.9) * critter.roamRadius,
    y: critter.homeY + Math.cos(timeSec * 0.6 + index * 1.3) * (critter.roamRadius * 0.65),
  };
}

function getCritterTexture(species: CritterSpecies): Texture {
  const cached = critterTexCache.get(species);
  if (cached) return cached;
  const { canvas, ctx } = createPixelCanvas(16, 16);
  const [c1, c2, c3] = CRITTER_PALETTE[species];
  ctx.fillStyle = "#141820"; ctx.fillRect(4, 7, 8, 6);
  ctx.fillStyle = c1; ctx.fillRect(5, 8, 6, 4);
  ctx.fillStyle = c2; ctx.fillRect(8, 6, 4, 3);
  ctx.fillStyle = c3; ctx.fillRect(11, 6, 2, 2);
  if (species === "pigeon" || species === "chicken") {
    ctx.fillStyle = c3; ctx.fillRect(6, 13, 1, 2); ctx.fillRect(9, 13, 1, 2);
  }
  const tex = canvasToNearestTexture(canvas);
  critterTexCache.set(species, tex);
  return tex;
}

interface CritterVisual {
  readonly root: Container;
  readonly shadow: Graphics;
  readonly sprite: Sprite;
}

export class AmbientTownsfolkLayer {
  private readonly walkers = new Map<string, PlayerView>();
  private readonly critters = new Map<string, CritterVisual>();

  sync(opts: {
    readonly ysortLayer: Container;
    readonly cache: WorldChunkCache;
    readonly localPlayer: PlayerSnapshot | undefined;
    readonly timeSec: number;
    readonly inTown: boolean;
  }): void {
    if (!opts.inTown) {
      for (const v of this.walkers.values()) v.root.visible = false;
      for (const s of this.critters.values()) s.root.visible = false;
      return;
    }
    this.syncWalkers(opts);
    this.syncCritters(opts);
  }

  private syncWalkers(opts: { readonly ysortLayer: Container; readonly cache: WorldChunkCache; readonly timeSec: number }): void {
    for (const w of GOLDEN_AMBIENT_WALKERS) {
      const pose = sampleWalkerPose(w, opts.timeSec);
      const baseElev = getHavenholdElevationAt(pose.x, pose.y);
      const snap: PlayerSnapshot = {
        id: w.id, name: w.name, appearance: w.appearance, x: pose.x, y: pose.y, elevation: baseElev,
        facingX: pose.facingX, facingY: pose.facingY, moving: pose.moving, sprinting: false, torchLit: false,
        inWater: false, lastAckSeq: 0, armor: w.armor,
      };
      let view = this.walkers.get(w.id);
      if (!view) {
        view = new PlayerView(snap, { showNameLabel: false });
        this.walkers.set(w.id, view);
        opts.ysortLayer.addChild(view.root);
      }
      view.root.visible = true;
      const { visualElev, sortBoost } = playerVisualElevation({ cache: opts.cache, x: pose.x, y: pose.y, baseElev });
      view.sync({ snap, timeSec: opts.timeSec, visualElev, sortBoost });
    }
  }

  private createCritterVisual(c: AmbientCritterSpec, ysortLayer: Container): CritterVisual {
    const root = new Container();
    const shadow = new Graphics();
    shadow.ellipse(0, 0, 4.8, 1.9).fill({ color: 0x0c1018, alpha: 0.34 });
    shadow.visible = c.species !== "duck";
    const sprite = new Sprite(getCritterTexture(c.species));
    sprite.anchor.set(0.5, 0.90);
    root.addChild(shadow, sprite);
    ysortLayer.addChild(root);
    return { root, shadow, sprite };
  }

  private syncCritters(opts: {
    readonly ysortLayer: Container; readonly cache: WorldChunkCache;
    readonly localPlayer: PlayerSnapshot | undefined; readonly timeSec: number;
  }): void {
    for (let i = 0; i < GOLDEN_AMBIENT_CRITTERS.length; i++) {
      const c = GOLDEN_AMBIENT_CRITTERS[i]!;
      let vis = this.critters.get(c.id);
      if (!vis) {
        vis = this.createCritterVisual(c, opts.ysortLayer);
        this.critters.set(c.id, vis);
      }
      vis.root.visible = true;
      const { x: wx, y: wy } = sampleCritterPosition(c, i, opts.timeSec);
      const elev = c.species === "duck" ? 0 : opts.cache.tileAt(Math.floor(wx), Math.floor(wy)).elevation;
      const scatter = c.species === "pigeon" && opts.localPlayer && Math.hypot(opts.localPlayer.x - wx, opts.localPlayer.y - wy) < 3.0;
      const hopPx = scatter ? Math.abs(Math.sin(opts.timeSec * 14 + i)) * 2.4 : 0;
      vis.root.position.set(wx * TILE_PX, wy * TILE_PX - elev * ELEVATION_LIFT_PX);
      vis.sprite.position.y = -hopPx;
      vis.sprite.scale.x = Math.cos(opts.timeSec * 0.7 + i * 1.9) >= 0 ? 1 : -1;
      vis.shadow.scale.set(Math.max(0.7, 1 - hopPx * 0.08));
      vis.root.zIndex = Math.round(wy * TILE_PX) + elev * 2;
    }
  }
}
