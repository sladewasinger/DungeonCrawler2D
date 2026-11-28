/** Living 3D animated Havenhold City NPC renderer reusing PlayerView rigs & role-varied outfits [REQ-P9-25]. */
import { getCityNpcDef } from "@dc2d/content";
import { DEFAULT_APPEARANCE, type CityNpcSnapshot, type PlayerSnapshot, type WorldChunkCache } from "@dc2d/engine";
import type { Container } from "pixi.js";
import { armorForNpcPortrait } from "../../../ui/dialogue/dialoguePortrait.js";
import { playerVisualElevation } from "../cliffStrips.js";
import { PlayerView } from "../player/playerSprite.js";

function toNpcPlayerSnapshot(npc: CityNpcSnapshot, baseElev: number): PlayerSnapshot {
  const def = getCityNpcDef(npc.id);
  return {
    id: `npc-view:${npc.id}`, name: def?.name ?? npc.id,
    appearance: def?.appearance ?? npc.appearance ?? DEFAULT_APPEARANCE,
    x: npc.x, y: npc.y, elevation: baseElev, facingX: npc.facingX, facingY: npc.facingY,
    moving: npc.moving, sprinting: false, torchLit: false, inWater: false, lastAckSeq: 0,
    armor: armorForNpcPortrait(npc.role, npc.id),
    ...(npc.ambientLine ? { chatBubble: npc.ambientLine } : {}),
  };
}

interface NpcViewBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

function isNpcInView(npc: CityNpcSnapshot, bounds?: NpcViewBounds | undefined): boolean {
  if (!bounds) return true;
  return npc.x >= bounds.minX - 4 && npc.x <= bounds.maxX + 4 && npc.y >= bounds.minY - 4 && npc.y <= bounds.maxY + 4;
}

function pruneMissingNpcViews(views: Map<string, PlayerView>, npcs: readonly CityNpcSnapshot[]): void {
  const activeIds = new Set(npcs.map((n) => n.id));
  for (const [id, view] of views) {
    if (activeIds.has(id)) continue;
    view.root.removeFromParent(); view.dispose(); views.delete(id);
  }
}

export class CityNpcRenderer {
  private readonly views = new Map<string, PlayerView>();

  sync(opts: {
    readonly ysortLayer: Container; readonly cache: WorldChunkCache;
    readonly npcs: readonly CityNpcSnapshot[]; readonly timeSec: number; readonly viewBounds?: NpcViewBounds | undefined;
  }): void {
    pruneMissingNpcViews(this.views, opts.npcs);
    for (const npc of opts.npcs) this.syncNpcEntry(npc, opts);
  }

  private syncNpcEntry(npc: CityNpcSnapshot, opts: {
    readonly ysortLayer: Container; readonly cache: WorldChunkCache;
    readonly timeSec: number; readonly viewBounds?: NpcViewBounds | undefined;
  }): void {
    let view = this.views.get(npc.id);
    if (!isNpcInView(npc, opts.viewBounds)) {
      if (view) view.root.visible = false;
      return;
    }
    const baseElev = opts.cache.tileAt(Math.floor(npc.x), Math.floor(npc.y)).elevation;
    const snap = toNpcPlayerSnapshot(npc, baseElev);
    if (!view) { view = new PlayerView(snap, { showNameLabel: false }); this.views.set(npc.id, view); opts.ysortLayer.addChild(view.root); }
    view.root.visible = true;
    const { visualElev, sortBoost } = playerVisualElevation({ cache: opts.cache, x: snap.x, y: snap.y, baseElev });
    view.sync({ snap, timeSec: opts.timeSec, visualElev, sortBoost });
  }
}
