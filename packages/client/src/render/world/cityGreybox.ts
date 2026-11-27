/** G1 greybox rendering helpers for extruded town buildings, roof colors, walls, and door markers. */
import { getActiveTownLayout, getActiveTownMap, getBuildingAsset, getHavenholdRaster, rasterIndexOf, type TownLayoutSource } from "@dc2d/content";
import { GroundKind, getBuildingAtTile, isGoldenBlockBuildingId, type WorldChunkCache } from "@dc2d/engine";
import { getLoadedSpriteAsset, getLoadedSpriteIds } from "../textures/spriteManifest.js";
import { TERRAIN_TEX_PX } from "../textures/terrainTextures.js";

function resolveBuildingSpriteKey(id: string): string {
  const placed = getActiveTownMap().buildings.find((b) => b.id === id);
  const assetKey = placed ? getBuildingAsset(placed.assetId)?.spriteKey : undefined;
  return assetKey ?? `kit/buildings/${id}`;
}

export function isGoldenSuppressedTile(wx: number, wy: number, ground: GroundKind): boolean {
  if (ground !== GroundKind.BuildingRoof) return false;
  const id = getBuildingAtTile(wx, wy);
  if (!id || !isGoldenBlockBuildingId(id)) return false;
  if (getLoadedSpriteIds().length === 0) return true;
  return Boolean(getLoadedSpriteAsset(resolveBuildingSpriteKey(id)));
}

export function paintGoldenBuildingPad(ctx: CanvasRenderingContext2D, px: number): void {
  ctx.fillStyle = "#3e4047";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, TERRAIN_TEX_PX);
  ctx.fillStyle = "#52555f";
  for (let row = 0; row < TERRAIN_TEX_PX; row += 8) {
    const off = ((row / 8) & 1) * 8;
    for (let col = 0; col < TERRAIN_TEX_PX; col += 16) {
      ctx.fillRect(px + ((col + off) % 24) + 1, row + 1, 14, 6);
    }
  }
  ctx.fillStyle = "#447335";
  ctx.fillRect(px + 2, TERRAIN_TEX_PX - 4, 6, 2);
  ctx.fillRect(px + 20, 2, 5, 2);
}

const RIM_DARK = "#1b202a";
const LIFT_TEX_PX = 20;

let cachedStoops: {
  readonly layout: TownLayoutSource;
  readonly south: ReadonlySet<string>;
  readonly enterableSouth: ReadonlySet<string>;
} | null = null;

function getStoopSets() {
  const layout = getActiveTownLayout();
  if (cachedStoops && cachedStoops.layout === layout) return cachedStoops;
  const south = new Set(
    layout.buildings.flatMap((b) => b.doors.filter((d) => d.facing === "south").map((d) => `${d.x},${d.y - 1}`)),
  );
  const enterableSouth = new Set(
    layout.buildings.flatMap((b) => (b.enterable ? b.doors : []).filter((d) => d.facing === "south").map((d) => `${d.x},${d.y - 1}`)),
  );
  cachedStoops = { layout, south, enterableSouth };
  return cachedStoops;
}

function buildingRoofColor(wx: number, wy: number): string {
  const r = getHavenholdRaster();
  const ri = rasterIndexOf(r, wx, wy);
  const bi = ri >= 0 ? (r.building[ri] ?? -1) : -1;
  return getActiveTownLayout().buildings[bi]?.roofColor ?? "#9c523b";
}

export function paintGreyboxTopCell(opts: {
  readonly ctx: CanvasRenderingContext2D;
  readonly px: number;
  readonly wx: number;
  readonly wy: number;
  readonly ground: GroundKind;
}): void {
  const { ctx, px, wx, wy, ground } = opts;
  ctx.fillStyle = ground === GroundKind.BuildingRoof ? buildingRoofColor(wx, wy) : "#8a8278";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, TERRAIN_TEX_PX);
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fillRect(px, 0, TERRAIN_TEX_PX, 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.fillRect(px, TERRAIN_TEX_PX - 2, TERRAIN_TEX_PX, 2);
}

function paintSouthDoorwayUpper(ctx: CanvasRenderingContext2D, px: number, enterable: boolean): void {
  ctx.fillStyle = RIM_DARK;
  ctx.fillRect(px + 5, TERRAIN_TEX_PX + 4, 22, LIFT_TEX_PX - 4);
  ctx.fillStyle = enterable ? "#c99536" : "#5a3820";
  ctx.fillRect(px + 7, TERRAIN_TEX_PX + 6, 18, LIFT_TEX_PX - 6);
  ctx.fillStyle = enterable ? "#fde047" : "#7c5032";
  ctx.fillRect(px + 9, TERRAIN_TEX_PX + 8, 14, LIFT_TEX_PX - 8);
}

function paintSouthDoorwayLower(ctx: CanvasRenderingContext2D, px: number, enterable: boolean): void {
  ctx.fillStyle = RIM_DARK;
  ctx.fillRect(px + 5, TERRAIN_TEX_PX, 22, LIFT_TEX_PX);
  ctx.fillStyle = enterable ? "#e8b44c" : "#6e472b";
  ctx.fillRect(px + 7, TERRAIN_TEX_PX, 18, LIFT_TEX_PX - 2);
  ctx.fillStyle = enterable ? "#facc15" : "#8b5a36";
  ctx.fillRect(px + 9, TERRAIN_TEX_PX, 14, LIFT_TEX_PX - 3);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(px + 20, TERRAIN_TEX_PX + 6, 3, 3);
  ctx.fillStyle = "#5c5346";
  ctx.fillRect(px + 6, TERRAIN_TEX_PX + LIFT_TEX_PX - 2, 20, 2);
}

function paintUpperWindows(ctx: CanvasRenderingContext2D, px: number): void {
  ctx.fillStyle = "#323a4a";
  ctx.fillRect(px + 5, TERRAIN_TEX_PX + 5, 7, 8);
  ctx.fillRect(px + 20, TERRAIN_TEX_PX + 5, 7, 8);
  ctx.fillStyle = "#e8c47a";
  ctx.fillRect(px + 6, TERRAIN_TEX_PX + 6, 5, 6);
  ctx.fillRect(px + 21, TERRAIN_TEX_PX + 6, 5, 6);
}

function paintSouthFacadeDetail(opts: {
  readonly ctx: CanvasRenderingContext2D;
  readonly isTopFloor: boolean;
  readonly key: string;
  readonly px: number;
}): void {
  const { ctx, isTopFloor, key, px } = opts;
  const stoops = getStoopSets();
  const open = stoops.enterableSouth.has(key);
  if (stoops.south.has(key)) {
    if (isTopFloor) paintSouthDoorwayUpper(ctx, px, open);
    else paintSouthDoorwayLower(ctx, px, open);
    return;
  }
  if (isTopFloor) paintUpperWindows(ctx, px);
}

export function paintGreyboxSouthWall(opts: {
  readonly ctx: CanvasRenderingContext2D;
  readonly cache: WorldChunkCache;
  readonly wx: number;
  readonly wy: number;
  readonly px: number;
  readonly elev: number;
  readonly ground: GroundKind;
}): void {
  const { ctx, cache, wx, wy, px, elev, ground } = opts;
  const south = cache.tileAt(wx, wy + 1);
  if (south.elevation >= elev || south.stairs) return;
  const isWall = ground === GroundKind.TownWall;
  ctx.fillStyle = isWall ? "#787066" : "#d4c8b2";
  ctx.fillRect(px, TERRAIN_TEX_PX, TERRAIN_TEX_PX, LIFT_TEX_PX);
  ctx.fillStyle = isWall ? "#5a534b" : "#b8aa92";
  ctx.fillRect(px, TERRAIN_TEX_PX + 10, TERRAIN_TEX_PX, 8);
  ctx.fillStyle = RIM_DARK;
  ctx.fillRect(px, TERRAIN_TEX_PX + LIFT_TEX_PX - 2, TERRAIN_TEX_PX, 2);
  if (isWall) return;
  const isTopFloor = elev === cache.tileAt(wx, wy).elevation;
  paintSouthFacadeDetail({ ctx, isTopFloor, key: `${wx},${wy}`, px });
}
