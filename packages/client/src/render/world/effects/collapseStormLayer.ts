/** World-space Collapse Storm shrinking boundary ring + perimeter hazard shroud [REQ-P10-06]. */
import { TILE_PX, computeStormSafeRadius, isFloorCollapseDisabled, type FloorClockSnapshot } from "@dc2d/engine";
import { Container, Graphics } from "pixi.js";

export class CollapseStormLayer {
  readonly root = new Container();
  private readonly g = new Graphics();

  constructor() {
    this.root.addChild(this.g);
    this.root.visible = false;
  }

  sync(opts: { readonly clock: FloorClockSnapshot | undefined; readonly cameraX: number; readonly cameraY: number; readonly timeSec: number }): void {
    const { clock, cameraX, cameraY, timeSec } = opts;
    this.g.clear();
    if (!clock || isFloorCollapseDisabled(clock.floorNumber) || (clock.phase !== "storm" && clock.phase !== "collapsed")) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    const safeR = clock.phase === "collapsed" ? 0 : computeStormSafeRadius(clock.stormRemainingSec) * TILE_PX;
    const sx = clock.stairwellX * TILE_PX;
    const sy = clock.stairwellY * TILE_PX;
    const pulse = 0.72 + Math.sin(timeSec * 5) * 0.2;
    this.g.circle(cameraX * TILE_PX, cameraY * TILE_PX, 2600).fill({ color: 0x7f1d1d, alpha: clock.phase === "collapsed" ? 0.34 : 0.16 });
    if (safeR > 4) {
      this.g.circle(sx, sy, safeR).cut();
      this.g.circle(sx, sy, safeR).stroke({ color: 0xf87171, width: 3.5, alpha: pulse });
    }
  }
}
