/** Renders Stardew-style single-north-wall pocket interiors aligned 1:1 with engine walkable floor bounds. */
import type { InteriorId } from "@dc2d/contracts";
import {
  CHUNK_SIZE, INTERIOR_NORTH_WALL_TILES, INTERIOR_SOUTH_WALL_TILES, INTERIOR_WALL_SIDE_TILES,
  TILE_PX, getInteriorSpec, type InteriorLayoutSpec,
} from "@dc2d/engine";
import { Sprite } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas } from "../../textures/pixelCanvas.js";
import type { WorldLayers } from "../chunkProps.js";

interface ShellTheme {
  readonly upper: string;
  readonly lower: string;
  readonly beam: string;
  readonly cap: string;
  readonly trim: string;
  readonly floorGlow: string;
}

const WOOD_BEAM = "#3d2414";
const VOID_DARK = "#06070a";

const SHELL_THEMES: Readonly<Record<InteriorId, ShellTheme>> = {
  "interior:tavern": { upper: "#7c5536", lower: "#4e311d", beam: WOOD_BEAM, cap: "#1c130e", trim: "#c9963f", floorGlow: "rgba(255,212,130,0.16)" },
  "interior:blacksmith": { upper: "#4b4f59", lower: "#31353e", beam: "#262932", cap: "#17191f", trim: "#d47c38", floorGlow: "rgba(255,152,72,0.15)" },
  "interior:merchant": { upper: "#c9b592", lower: "#6d482a", beam: "#4a2c16", cap: "#23160d", trim: "#e0b34a", floorGlow: "rgba(255,232,168,0.17)" },
  "interior:artisan": { upper: "#b79b76", lower: "#5e4128", beam: WOOD_BEAM, cap: "#1e140c", trim: "#6ec4a8", floorGlow: "rgba(218,244,232,0.15)" },
  "interior:guild": { upper: "#9e988c", lower: "#575a66", beam: "#343946", cap: "#191d27", trim: "#eab308", floorGlow: "rgba(253,230,138,0.18)" },
  "interior:player-cottage": { upper: "#cfb997", lower: "#6c482c", beam: WOOD_BEAM, cap: "#1f140d", trim: "#84cc16", floorGlow: "rgba(254,243,199,0.17)" },
};

const SIDE_PX = INTERIOR_WALL_SIDE_TILES * TILE_PX;
const NORTH_BOT_PX = INTERIOR_NORTH_WALL_TILES * TILE_PX;
const SOUTH_WALL_PX = INTERIOR_SOUTH_WALL_TILES * TILE_PX;

function paintNorthWallBand(ctx: CanvasRenderingContext2D, spec: InteriorLayoutSpec, t: ShellTheme): void {
  const x0 = SIDE_PX;
  const wallW = (spec.width - INTERIOR_WALL_SIDE_TILES * 2) * TILE_PX;
  ctx.fillStyle = t.upper;
  ctx.fillRect(x0, 14, wallW, 18);
  ctx.fillStyle = t.lower;
  ctx.fillRect(x0, 32, wallW, 13);
  ctx.fillStyle = t.beam;
  ctx.fillRect(x0, 31, wallW, 2);
  ctx.fillRect(x0, NORTH_BOT_PX - 3, wallW, 3);
  for (let tx = 2; tx < spec.width - 1; tx += 4) {
    ctx.fillRect(tx * TILE_PX - 1, 14, 2, NORTH_BOT_PX - 14);
  }
  ctx.fillStyle = t.trim;
  ctx.fillRect(x0, 30, wallW, 1);
  ctx.fillRect(x0, NORTH_BOT_PX - 4, wallW, 1);
}

function paintNorthWindowsAndRays(ctx: CanvasRenderingContext2D, spec: InteriorLayoutSpec, t: ShellTheme): void {
  for (let tx = 2; tx <= spec.width - 4; tx += 4) {
    const wx = tx * TILE_PX + 8;
    ctx.fillStyle = t.beam;
    ctx.fillRect(wx - 2, 16, 22, 14);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(wx, 18, 18, 10);
    ctx.fillStyle = t.beam;
    ctx.fillRect(wx + 8, 18, 2, 10);
    ctx.fillRect(wx, 22, 18, 2);
    ctx.fillStyle = t.floorGlow;
    ctx.beginPath();
    ctx.moveTo(wx, NORTH_BOT_PX);
    ctx.lineTo(wx + 18, NORTH_BOT_PX);
    ctx.lineTo(wx + 28, NORTH_BOT_PX + 42);
    ctx.lineTo(wx + 2, NORTH_BOT_PX + 42);
    ctx.closePath();
    ctx.fill();
  }
}

function paintVoidAndCutawayBorder(ctx: CanvasRenderingContext2D, spec: InteriorLayoutSpec, t: ShellTheme): void {
  const wPx = spec.width * TILE_PX;
  const hPx = spec.height * TILE_PX;
  const doorMid = Math.floor(spec.exitX) * TILE_PX;
  const innerRight = wPx - SIDE_PX;
  const innerBot = hPx - SOUTH_WALL_PX;

  ctx.fillStyle = VOID_DARK;
  ctx.fillRect(0, 0, wPx, 8);
  ctx.fillRect(0, 0, 8, hPx);
  ctx.fillRect(wPx - 8, 0, 8, hPx);
  ctx.fillRect(0, hPx - 8, wPx, 8);

  ctx.fillStyle = t.cap;
  ctx.fillRect(8, 8, wPx - 16, 6);
  ctx.fillRect(8, 8, SIDE_PX - 8, hPx - 16);
  ctx.fillRect(innerRight, 8, SIDE_PX - 8, hPx - 16);
  ctx.fillRect(8, innerBot, Math.max(0, doorMid - 24), SOUTH_WALL_PX - 8);
  ctx.fillRect(doorMid + 16, innerBot, Math.max(0, wPx - 8 - (doorMid + 16)), SOUTH_WALL_PX - 8);

  ctx.fillStyle = t.trim;
  ctx.fillRect(SIDE_PX - 1, 14, innerRight - SIDE_PX + 2, 1);
  ctx.fillRect(SIDE_PX - 1, 14, 1, innerBot - 14);
  ctx.fillRect(innerRight, 14, 1, innerBot - 14);
  ctx.fillRect(SIDE_PX - 1, innerBot, Math.max(0, doorMid - SIDE_PX - 15), 1);
  ctx.fillRect(doorMid + 16, innerBot, Math.max(0, innerRight - (doorMid + 16)), 1);
}

function paintSouthExitDoorway(ctx: CanvasRenderingContext2D, spec: InteriorLayoutSpec, t: ShellTheme): void {
  const hPx = spec.height * TILE_PX;
  const doorMid = Math.floor(spec.exitX) * TILE_PX;
  const innerBot = hPx - SOUTH_WALL_PX;
  ctx.fillStyle = "#5a3d24";
  ctx.fillRect(doorMid - 20, innerBot, 4, SOUTH_WALL_PX - 4);
  ctx.fillRect(doorMid + 16, innerBot, 4, SOUTH_WALL_PX - 4);
  ctx.fillStyle = "#8a623c";
  ctx.fillRect(doorMid - 16, innerBot + 2, 32, SOUTH_WALL_PX - 6);
  ctx.fillStyle = "#9f1239";
  ctx.fillRect(doorMid - 14, innerBot - 12, 28, 12);
  ctx.fillStyle = t.trim;
  ctx.fillRect(doorMid - 14, innerBot - 12, 28, 1);

  const grad = ctx.createLinearGradient(0, innerBot - 68, 0, innerBot);
  grad.addColorStop(0, "rgba(255, 244, 188, 0)");
  grad.addColorStop(1, "rgba(255, 244, 188, 0.34)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(doorMid - 24, innerBot - 68);
  ctx.lineTo(doorMid + 24, innerBot - 68);
  ctx.lineTo(doorMid + 16, innerBot);
  ctx.lineTo(doorMid - 16, innerBot);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fef08a";
  ctx.fillRect(doorMid - 1, innerBot + 3, 2, 4);
  ctx.fillRect(doorMid - 4, innerBot + 7, 8, 2);
  ctx.fillRect(doorMid - 2, innerBot + 9, 4, 2);
}

export interface InteriorShellMount {
  readonly sprite: Sprite;
  destroy(): void;
}

export function mountInteriorShell(interiorId: InteriorId, layers: WorldLayers): InteriorShellMount {
  const spec = getInteriorSpec(interiorId);
  const { canvas, ctx } = createPixelCanvas(CHUNK_SIZE * TILE_PX, CHUNK_SIZE * TILE_PX);
  const theme = SHELL_THEMES[interiorId];
  paintNorthWallBand(ctx, spec, theme);
  paintNorthWindowsAndRays(ctx, spec, theme);
  paintVoidAndCutawayBorder(ctx, spec, theme);
  paintSouthExitDoorway(ctx, spec, theme);
  const sprite = new Sprite(canvasToNearestTexture(canvas));
  sprite.zIndex = -850;
  layers.ground.addChild(sprite);
  return {
    sprite,
    destroy: () => { sprite.destroy({ texture: true, textureSource: true }); },
  };
}
