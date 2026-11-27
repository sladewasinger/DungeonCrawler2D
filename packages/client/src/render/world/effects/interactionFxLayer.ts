/** World-space sensory VFX for door knocks, relic reveals, direct forage item arcs, tree landing dust & sparkles. */
import { TILE_PX } from "@dc2d/engine";
import { Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { getItemIconUrl } from "../../../ui/icons/itemIcons.js";
import { ELEVATION_LIFT_PX } from "../cliffStrips.js";

interface KnockWave { readonly g: Graphics; readonly baseX: number; readonly baseY: number; readonly delay: number; age: number; readonly ttl: number }
interface SparkItem { readonly g: Graphics; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; readonly ttl: number }
interface ArcIconFx {
  readonly sp: Sprite; readonly fromX: number; readonly fromY: number;
  readonly toX: number; readonly toY: number; age: number; readonly ttl: number;
}
interface RelicPillarFx {
  readonly pillar: Graphics; readonly icon: Graphics; readonly baseY: number; age: number; readonly ttl: number;
}
interface FloatingPopText { readonly label: Text; age: number; readonly ttl: number }

const iconTexCache = new Map<string, Texture>();

function getItemWorldTexture(itemId: string): Texture | null {
  const cached = iconTexCache.get(itemId);
  if (cached) return cached;
  if (typeof document === "undefined") return null;
  const tex = Texture.from(getItemIconUrl(itemId));
  tex.source.scaleMode = "nearest";
  iconTexCache.set(itemId, tex);
  return tex;
}

export class InteractionFxLayer {
  readonly container = new Container();
  private readonly knocks: KnockWave[] = [];
  private readonly sparks: SparkItem[] = [];
  private readonly arcs: ArcIconFx[] = [];
  private readonly relics: RelicPillarFx[] = [];
  private readonly pops: FloatingPopText[] = [];

  spawnDoorKnock(x: number, y: number, elev = 0): void {
    const px = x * TILE_PX;
    const py = y * TILE_PX - elev * ELEVATION_LIFT_PX - 12;
    for (let i = 0; i < 3; i++) {
      const g = new Graphics();
      this.container.addChild(g);
      this.knocks.push({ g, baseX: px, baseY: py, delay: i * 0.13, age: 0, ttl: 0.36 });
    }
    this.spawnPop({ px, py: py - 8, text: "Knock!", color: 0xfef3c7 });
  }

  spawnRelicReveal(opts: { readonly x: number; readonly y: number; readonly elevation: number }): void {
    const px = opts.x * TILE_PX;
    const py = opts.y * TILE_PX - opts.elevation * ELEVATION_LIFT_PX;
    const pillar = new Graphics();
    pillar.rect(-7, -96, 14, 96).fill({ color: 0xfef08a, alpha: 0.38 });
    pillar.rect(-3, -96, 6, 96).fill({ color: 0xffffff, alpha: 0.45 });
    pillar.position.set(px, py - 4);
    const icon = new Graphics();
    icon.circle(0, 0, 5.5).fill(0xf59e0b).circle(0, 0, 3.2).fill(0xfef9c3);
    icon.position.set(px, py - 24);
    this.container.addChild(pillar, icon);
    this.relics.push({ pillar, icon, baseY: py - 22, age: 0, ttl: 1.35 });
    this.spawnSparkBurst({ px, py: py - 12, count: 16, colors: [0xfde047, 0xfef08a, 0x38bdf8], upVel: 62 });
  }

  spawnForageArc(opts: {
    readonly fromX: number; readonly fromY: number; readonly toX: number; readonly toY: number;
    readonly elevation: number; readonly itemId?: string | undefined; readonly label?: string | undefined;
  }): void {
    const fx = opts.fromX * TILE_PX;
    const fy = opts.fromY * TILE_PX - opts.elevation * ELEVATION_LIFT_PX - 6;
    const tx = opts.toX * TILE_PX;
    const ty = opts.toY * TILE_PX - opts.elevation * ELEVATION_LIFT_PX - 14;
    const tex = opts.itemId ? getItemWorldTexture(opts.itemId) : null;
    if (tex) {
      const sp = new Sprite(tex);
      sp.anchor.set(0.5, 0.5); sp.scale.set(0.38); sp.position.set(fx, fy);
      this.container.addChild(sp);
      this.arcs.push({ sp, fromX: fx, fromY: fy, toX: tx, toY: ty, age: 0, ttl: 0.36 });
    }
    if (opts.label) this.spawnPop({ px: fx, py: fy - 8, text: opts.label, color: 0x86efac });
  }

  spawnTreeLandDust(x: number, y: number, elev = 0): void {
    this.spawnSparkBurst({ px: x * TILE_PX, py: y * TILE_PX - elev * ELEVATION_LIFT_PX, count: 10, colors: [0xd6d3d1, 0xa8a29e, 0x65a30d], upVel: 28 });
  }

  spawnUseComplete(opts: { readonly x: number; readonly y: number; readonly elevation?: number; readonly accent?: number }): void {
    const elev = opts.elevation ?? 0;
    const accent = opts.accent ?? 0x86efac;
    this.spawnSparkBurst({ px: opts.x * TILE_PX, py: opts.y * TILE_PX - elev * ELEVATION_LIFT_PX - 10, count: 10, colors: [accent, 0xfef9c3], upVel: 42 });
  }

  spawnDoorPuff(x: number, y: number, elev = 0): void {
    this.spawnSparkBurst({ px: x * TILE_PX, py: y * TILE_PX - elev * ELEVATION_LIFT_PX - 4, count: 7, colors: [0xe7e5e4, 0xfde68a], upVel: 24 });
  }

  private spawnSparkBurst(opts: {
    readonly px: number; readonly py: number; readonly count: number; readonly colors: readonly number[]; readonly upVel: number;
  }): void {
    for (let i = 0; i < opts.count; i++) {
      const g = new Graphics();
      const col = opts.colors[i % opts.colors.length]!;
      g.rect(-1.2, -1.2, 2.4, 2.4).fill(col);
      this.container.addChild(g);
      const ang = (Math.PI * 2 * i) / opts.count + (i % 2) * 0.25;
      const spd = 16 + (i % 3) * 14;
      this.sparks.push({
        g, x: opts.px, y: opts.py, z: 2,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd * 0.45, vz: opts.upVel + (i % 3) * 10,
        age: 0, ttl: 0.45 + (i % 3) * 0.12,
      });
    }
  }

  private spawnPop(opts: { readonly px: number; readonly py: number; readonly text: string; readonly color: number }): void {
    if (this.pops.length >= 8) this.pops.shift()?.label.destroy(true);
    const label = new Text({
      text: opts.text,
      style: { fontFamily: "Trebuchet MS, system-ui, sans-serif", fontSize: 11, fontWeight: "800", fill: opts.color, stroke: { color: 0x090d14, width: 3 } },
    });
    label.anchor.set(0.5, 1);
    label.position.set(opts.px, opts.py);
    this.container.addChild(label);
    this.pops.push({ label, age: 0, ttl: 1.05 });
  }

  step(dt: number): void {
    this.stepKnocks(dt);
    this.stepSparks(dt);
    this.stepArcs(dt);
    this.stepRelics(dt);
    this.stepPops(dt);
  }

  private stepKnocks(dt: number): void {
    for (let i = this.knocks.length - 1; i >= 0; i--) {
      const k = this.knocks[i]!;
      k.age += dt;
      const t = k.age - k.delay;
      if (t >= k.ttl) { k.g.destroy(); this.knocks.splice(i, 1); continue; }
      k.g.clear();
      if (t < 0) continue;
      const p = t / k.ttl;
      const r = 4 + p * 12;
      k.g.position.set(k.baseX, k.baseY);
      k.g.beginPath().arc(0, 0, r, -Math.PI * 0.85, -Math.PI * 0.15).stroke({ color: 0xfef3c7, width: 1.8, alpha: 1 - p });
    }
  }

  private stepSparks(dt: number): void {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.age += dt;
      if (s.age >= s.ttl) { s.g.destroy(); this.sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vz -= 120 * dt; s.z = Math.max(0, s.z + s.vz * dt);
      s.g.position.set(s.x, s.y - s.z);
      s.g.alpha = Math.max(0, 1 - s.age / s.ttl);
    }
  }

  private stepArcs(dt: number): void {
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i]!;
      a.age += dt;
      if (a.age >= a.ttl) { a.sp.destroy(); this.arcs.splice(i, 1); continue; }
      const p = a.age / a.ttl;
      const lift = Math.sin(p * Math.PI) * 18;
      a.sp.position.set(a.fromX + (a.toX - a.fromX) * p, a.fromY + (a.toY - a.fromY) * p - lift);
      a.sp.alpha = p > 0.78 ? (1 - p) / 0.22 : 1;
    }
  }

  private stepRelics(dt: number): void {
    for (let i = this.relics.length - 1; i >= 0; i--) {
      const r = this.relics[i]!;
      r.age += dt;
      if (r.age >= r.ttl) {
        r.pillar.destroy(); r.icon.destroy(); this.relics.splice(i, 1);
        continue;
      }
      const p = r.age / r.ttl;
      r.pillar.alpha = p > 0.6 ? Math.max(0, (1 - p) / 0.4) : 1;
      r.icon.y = r.baseY - Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * 14;
      r.icon.alpha = p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;
    }
  }

  private stepPops(dt: number): void {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i]!;
      p.age += dt;
      if (p.age >= p.ttl) { p.label.destroy(true); this.pops.splice(i, 1); continue; }
      p.label.position.y -= dt * 15;
      p.label.alpha = p.age > p.ttl * 0.65 ? Math.max(0, (p.ttl - p.age) / (p.ttl * 0.35)) : 1;
    }
  }
}
