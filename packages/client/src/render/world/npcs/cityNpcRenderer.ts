/** Living 3D animated Havenhold City NPC renderer reusing PlayerView rigs & ambient bubbles [REQ-P9-25]. */
import { getCityNpcDef } from "@dc2d/content";
import { DEFAULT_APPEARANCE, type CityNpcSnapshot, type PlayerSnapshot, type WorldChunkCache } from "@dc2d/engine";
import type { Container } from "pixi.js";
import { playerVisualElevation } from "../cliffStrips.js";
import { PlayerView } from "../player/playerSprite.js";

function armorForNpcRole(role: string): PlayerSnapshot["armor"] {
  const isGuard = role === "guard";
  return { head: null, chest: isGuard ? "iron-cuirass" : "leather-tunic", legs: null, feet: "leather-boots", offhand: isGuard ? "wooden-shield" : null };
}

function toNpcPlayerSnapshot(npc: CityNpcSnapshot): PlayerSnapshot {
  const def = getCityNpcDef(npc.id);
  return {
    id: `npc-view:${npc.id}`, name: def?.name ?? npc.id,
    appearance: def?.appearance ?? npc.appearance ?? DEFAULT_APPEARANCE,
    x: npc.x, y: npc.y, elevation: 0, facingX: npc.facingX, facingY: npc.facingY,
    moving: npc.moving, sprinting: false, torchLit: false, inWater: false, lastAckSeq: 0, armor: armorForNpcRole(npc.role),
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

export class CityNpcRenderer {
  private readonly views = new Map<string, PlayerView>();

  sync(opts: {
    readonly ysortLayer: Container;
    readonly cache: WorldChunkCache;
    readonly npcs: readonly CityNpcSnapshot[];
    readonly timeSec: number;
    readonly viewBounds?: NpcViewBounds | undefined;
  }): void {
    const visible = opts.npcs.filter((n) => isNpcInView(n, opts.viewBounds));
    const activeIds = new Set(visible.map((n) => n.id));
    for (const [id, view] of this.views) {
      if (activeIds.has(id)) continue;
      view.root.removeFromParent();
      view.dispose();
      this.views.delete(id);
    }
    for (const npc of visible) {
      const snap = toNpcPlayerSnapshot(npc);
      let view = this.views.get(npc.id);
      if (!view) {
        view = new PlayerView(snap);
        this.views.set(npc.id, view);
        opts.ysortLayer.addChild(view.root);
      }
      const { visualElev, sortBoost } = playerVisualElevation({ cache: opts.cache, x: snap.x, y: snap.y, baseElev: 0 });
      view.sync({ snap, timeSec: opts.timeSec, visualElev, sortBoost });
    }
  }
}
