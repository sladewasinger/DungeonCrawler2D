/** Cohesive multi-tile stair neighbor connectivity tests [REQ-P14-51]. */
import { GroundKind, type WorldChunkCache } from "@dc2d/engine";
import { describe, expect, it, vi } from "vitest";
import { detectStairEdgeFlags, paintStairCell } from "./stairPainter.js";

function mockStairCache(cells: Readonly<Record<string, { elev: number; stairs?: boolean }>>): WorldChunkCache {
  return {
    tileAt: (wx: number, wy: number) => {
      const c = cells[`${wx},${wy}`];
      return { ground: GroundKind.StairStone, elevation: c?.elev ?? 0, stairs: c?.stairs ?? false };
    },
  } as unknown as WorldChunkCache;
}

describe("Cohesive Multi-Tile Stairs [REQ-P14-51]", () => {
  it("suppresses interior seams on connected north/south/east/west stair spans", () => {
    const northRow = mockStairCache({
      "-1,-1": { elev: 2 }, "0,-1": { elev: 2 }, "1,-1": { elev: 2 },
      "-1,0": { elev: 1, stairs: true }, "0,0": { elev: 1, stairs: true }, "1,0": { elev: 1, stairs: true },
    });
    expect(detectStairEdgeFlags({ cache: northRow, wx: -1, wy: 0, baseElev: 1, dir: "north" }))
      .toEqual({ leftOpen: true, rightOpen: false, topOpen: true, bottomOpen: true });
    expect(detectStairEdgeFlags({ cache: northRow, wx: 0, wy: 0, baseElev: 1, dir: "north" }))
      .toEqual({ leftOpen: false, rightOpen: false, topOpen: true, bottomOpen: true });
    expect(detectStairEdgeFlags({ cache: northRow, wx: 1, wy: 0, baseElev: 1, dir: "north" }))
      .toEqual({ leftOpen: false, rightOpen: true, topOpen: true, bottomOpen: true });

    const eastCol = mockStairCache({
      "1,-1": { elev: 2 }, "1,0": { elev: 2 }, "1,1": { elev: 2 },
      "0,-1": { elev: 1, stairs: true }, "0,0": { elev: 1, stairs: true }, "0,1": { elev: 1, stairs: true },
    });
    expect(detectStairEdgeFlags({ cache: eastCol, wx: 0, wy: 0, baseElev: 1, dir: "east" }))
      .toEqual({ leftOpen: true, rightOpen: true, topOpen: false, bottomOpen: false });
  });

  it("omits the old top gray bar and draws no moss or side rim on connected interior edges", () => {
    const fills: string[] = [];
    let fs = "";
    const ctx = {
      get fillStyle() { return fs; },
      set fillStyle(v: string) { fs = v; },
      fillRect: vi.fn(() => { fills.push(fs); }),
    } as unknown as CanvasRenderingContext2D;
    paintStairCell({ ctx, px: 0, dir: "east", edges: { leftOpen: true, rightOpen: true, topOpen: false, bottomOpen: false } });
    expect(fills).not.toContain("#8a929c");

    const rects: [number, number][] = [];
    const ctxNorth = {
      fillStyle: "",
      fillRect: vi.fn((x: number, _y: number, w: number) => { rects.push([x, w]); }),
    } as unknown as CanvasRenderingContext2D;
    paintStairCell({ ctx: ctxNorth, px: 0, dir: "north", edges: { leftOpen: false, rightOpen: false, topOpen: true, bottomOpen: true } });
    // Center interior north stair draws zero 1px outer borders and zero 2px side curbs.
    expect(rects.some(([x, w]) => w === 1 && (x === 0 || x === 31))).toBe(false);
    expect(rects.some(([x, w]) => w === 2 && (x === 1 || x === 29))).toBe(false);
  });
});
