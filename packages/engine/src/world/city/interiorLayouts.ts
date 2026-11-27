/** Deterministic Pocket Interior layouts and chunk generator for all 6 Havenhold buildings. */
import { GroundKind, INTERIOR_IDS, PropKind, type InteriorId } from "@dc2d/contracts";
import { clamp } from "../../math/noise.js";
import { CHUNK_SIZE, worldTileIndex, type ChunkProp, type PointLightSpec, type WorldChunk } from "../types.js";

/** Walkable interior floor inset constants (single source of truth shared with shell & furnishing layers). */
export const INTERIOR_WALL_SIDE_TILES = 1;
export const INTERIOR_NORTH_WALL_TILES = 3;
export const INTERIOR_SOUTH_WALL_TILES = 1;

export interface InteriorPropPlacement {
  readonly kind: PropKind;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly blocks: boolean;
  readonly light?: { readonly color: number; readonly radiusPx: number; readonly intensity: number } | undefined;
}

export interface InteriorLayoutSpec {
  readonly id: InteriorId;
  readonly title: string;
  readonly width: number;
  readonly height: number;
  readonly floorGround: GroundKind;
  readonly spawnX: number;
  readonly spawnY: number;
  readonly exitX: number;
  readonly exitY: number;
  readonly props: readonly InteriorPropPlacement[];
}

export interface PlacedFurnitureItem {
  readonly instanceId: string;
  readonly decorId: string;
  readonly propKind: PropKind;
  readonly x: number;
  readonly y: number;
}

const WARM_GLOW = { color: 0xffb357, radiusPx: 200, intensity: 1.1 } as const;
const HEARTH_GLOW = { color: 0xff8c38, radiusPx: 230, intensity: 1.25 } as const;

export const INTERIOR_SPECS: Readonly<Record<InteriorId, InteriorLayoutSpec>> = {
  "interior:tavern": {
    id: "interior:tavern", title: "The Rusty Flagon", width: 16, height: 12,
    floorGround: GroundKind.CityWoodPlank, spawnX: 8, spawnY: 9.8, exitX: 8, exitY: 11.5,
    props: [
      { kind: PropKind.BarCounter, x: 5.5, y: 4.9, radius: 0.45, blocks: true },
      { kind: PropKind.BarCounter, x: 8.0, y: 4.9, radius: 0.45, blocks: true },
      { kind: PropKind.BarCounter, x: 10.5, y: 4.9, radius: 0.45, blocks: true },
      { kind: PropKind.TavernTable, x: 3.5, y: 7.7, radius: 0.42, blocks: true },
      { kind: PropKind.TavernTable, x: 12.5, y: 7.7, radius: 0.42, blocks: true },
      { kind: PropKind.TavernTable, x: 5.5, y: 9.3, radius: 0.42, blocks: true },
      { kind: PropKind.AleBarrel, x: 2.0, y: 4.1, radius: 0.34, blocks: true },
      { kind: PropKind.AleBarrel, x: 2.0, y: 5.3, radius: 0.34, blocks: true },
      { kind: PropKind.LorePedestal, x: 2.5, y: 9.5, radius: 0.30, blocks: true, light: HEARTH_GLOW },
    ],
  },
  "interior:blacksmith": {
    id: "interior:blacksmith", title: "The Iron Anvil", width: 14, height: 12,
    floorGround: GroundKind.CityPlazaStone, spawnX: 7, spawnY: 9.8, exitX: 7, exitY: 11.5,
    props: [
      { kind: PropKind.ForgeHearth, x: 4.4, y: 3.8, radius: 0.55, blocks: true, light: HEARTH_GLOW },
      { kind: PropKind.ForgeHearth, x: 9.6, y: 3.8, radius: 0.55, blocks: true, light: HEARTH_GLOW },
      { kind: PropKind.WeaponRack, x: 2.2, y: 7.4, radius: 0.35, blocks: true },
      { kind: PropKind.WeaponRack, x: 11.8, y: 7.4, radius: 0.35, blocks: true },
      { kind: PropKind.CrateStack, x: 11.0, y: 9.5, radius: 0.38, blocks: true },
      { kind: PropKind.LorePedestal, x: 2.5, y: 5.5, radius: 0.30, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:merchant": {
    id: "interior:merchant", title: "The Gilded Scale", width: 14, height: 12,
    floorGround: GroundKind.CityWoodPlank, spawnX: 7, spawnY: 9.8, exitX: 7, exitY: 11.5,
    props: [
      { kind: PropKind.CottageRug, x: 7.0, y: 7.2, radius: 0, blocks: false },
      { kind: PropKind.MarketStall, x: 4.5, y: 5.4, radius: 0.45, blocks: true },
      { kind: PropKind.MarketStall, x: 9.5, y: 5.4, radius: 0.45, blocks: true },
      { kind: PropKind.CottageBookshelf, x: 3.2, y: 3.8, radius: 0.35, blocks: true, light: WARM_GLOW },
      { kind: PropKind.CrateStack, x: 11.2, y: 8.5, radius: 0.38, blocks: true },
      { kind: PropKind.StashChest, x: 10.5, y: 3.8, radius: 0.24, blocks: true },
      { kind: PropKind.LorePedestal, x: 11.5, y: 5.2, radius: 0.30, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:artisan": {
    id: "interior:artisan", title: "The Artisan's Workshop", width: 14, height: 12,
    floorGround: GroundKind.CityWoodPlank, spawnX: 7, spawnY: 9.8, exitX: 7, exitY: 11.5,
    props: [
      { kind: PropKind.Workbench, x: 5.5, y: 6.2, radius: 0.35, blocks: true, light: WARM_GLOW },
      { kind: PropKind.Workbench, x: 8.8, y: 6.2, radius: 0.35, blocks: true },
      { kind: PropKind.CraftRack, x: 3.5, y: 3.9, radius: 0.35, blocks: true },
      { kind: PropKind.CraftRack, x: 10.0, y: 3.9, radius: 0.35, blocks: true },
      { kind: PropKind.CrateStack, x: 3.0, y: 9.0, radius: 0.38, blocks: true },
      { kind: PropKind.LorePedestal, x: 11.5, y: 5.2, radius: 0.30, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:guild": {
    id: "interior:guild", title: "Havenhold Guild Hall & Vault", width: 16, height: 12,
    floorGround: GroundKind.CityPlazaStone, spawnX: 8, spawnY: 9.8, exitX: 8, exitY: 11.5,
    props: [
      { kind: PropKind.CottageRug, x: 8.0, y: 7.2, radius: 0, blocks: false },
      { kind: PropKind.BountyBoard, x: 4.5, y: 4.5, radius: 0.34, blocks: true, light: WARM_GLOW },
      { kind: PropKind.StashChest, x: 11.5, y: 4.5, radius: 0.24, blocks: true },
      { kind: PropKind.StashChest, x: 13.0, y: 4.5, radius: 0.24, blocks: true },
      { kind: PropKind.CottageBookshelf, x: 3.2, y: 3.8, radius: 0.35, blocks: true },
      { kind: PropKind.CottageBookshelf, x: 12.8, y: 3.8, radius: 0.35, blocks: true },
      { kind: PropKind.LorePedestal, x: 13.5, y: 8.5, radius: 0.30, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:player-cottage": {
    id: "interior:player-cottage", title: "Your Havenhold Cottage", width: 12, height: 10,
    floorGround: GroundKind.CityWoodPlank, spawnX: 6, spawnY: 8.2, exitX: 6, exitY: 9.5,
    props: [
      { kind: PropKind.CottageRug, x: 6.0, y: 5.8, radius: 0, blocks: false },
      { kind: PropKind.CottageBookshelf, x: 2.5, y: 3.8, radius: 0.35, blocks: true, light: HEARTH_GLOW },
    ],
  },
};

export function getInteriorSpec(interiorId: InteriorId): InteriorLayoutSpec {
  return INTERIOR_SPECS[interiorId];
}

function resolveInteriorIdForZone(zoneId: string): InteriorId | null {
  for (const id of INTERIOR_IDS) {
    if (zoneId === id || zoneId.startsWith(`${id}:`)) return id;
  }
  return null;
}

export function clampInteriorPosition(zoneId: string, pos: { readonly x: number; readonly y: number }, radius: number): { readonly x: number; readonly y: number } {
  const id = resolveInteriorIdForZone(zoneId);
  if (!id) return pos;
  const spec = INTERIOR_SPECS[id];
  const x = clamp(pos.x, INTERIOR_WALL_SIDE_TILES + radius, spec.width - INTERIOR_WALL_SIDE_TILES - radius);
  const inDoorway = Math.abs(x - spec.exitX) <= 0.85;
  const maxY = inDoorway ? spec.height - 0.52 - Math.min(0.15, radius * 0.4) : spec.height - INTERIOR_SOUTH_WALL_TILES - radius;
  const y = clamp(pos.y, INTERIOR_NORTH_WALL_TILES + radius, maxY);
  return { x, y };
}

function isSouthDoorCutout(x: number, y: number, spec: InteriorLayoutSpec): boolean {
  const doorMid = Math.floor(spec.exitX);
  return y === spec.height - 1 && (x === doorMid - 1 || x === doorMid);
}

function isInteriorWalkableTile(lx: number, ly: number, spec: InteriorLayoutSpec): boolean {
  if (
    lx >= INTERIOR_WALL_SIDE_TILES
    && lx < spec.width - INTERIOR_WALL_SIDE_TILES
    && ly >= INTERIOR_NORTH_WALL_TILES
    && ly < spec.height - INTERIOR_SOUTH_WALL_TILES
  ) {
    return true;
  }
  return isSouthDoorCutout(lx, ly, spec);
}

function buildInteriorTiles(spec: InteriorLayoutSpec): {
  readonly ground: Uint8Array;
  readonly elevation: Uint8Array;
  readonly stairs: Uint8Array;
  readonly variant: Uint8Array;
} {
  const size = CHUNK_SIZE * CHUNK_SIZE;
  const ground = new Uint8Array(size);
  const elevation = new Uint8Array(size);
  const stairs = new Uint8Array(size);
  const variant = new Uint8Array(size);
  for (let ly = 0; ly < CHUNK_SIZE; ly++) {
    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      const idx = worldTileIndex(lx, ly);
      ground[idx] = isInteriorWalkableTile(lx, ly, spec) ? spec.floorGround : GroundKind.InteriorVoid;
      elevation[idx] = 0;
      variant[idx] = (lx + ly) % 4;
    }
  }
  return { ground, elevation, stairs, variant };
}

function appendInteriorPropsAndLights(opts: {
  readonly spec: InteriorLayoutSpec;
  readonly furniture: readonly PlacedFurnitureItem[];
  readonly props: ChunkProp[];
  readonly lights: PointLightSpec[];
}): void {
  const { spec, furniture, props, lights } = opts;
  props.push({
    id: `exit:${spec.id}`, kind: PropKind.InteriorDoor,
    x: spec.exitX, y: spec.exitY, variant: 0, elevation: 0, radius: 0, blocksMovement: false,
  });
  for (const p of spec.props) {
    props.push({
      id: `${p.kind}:${Math.round(p.x * 10)},${Math.round(p.y * 10)}`,
      kind: p.kind, x: p.x, y: p.y, variant: 0, elevation: 0, radius: p.radius, blocksMovement: p.blocks,
    });
    if (p.light) lights.push({ id: `intlight:${p.x},${p.y}`, kind: "torch", x: p.x, y: p.y, ...p.light });
  }
  for (const f of furniture) {
    props.push({
      id: `furn:${f.instanceId}`, kind: f.propKind, x: f.x, y: f.y, variant: 0, elevation: 0,
      radius: f.propKind === PropKind.CottageRug ? 0 : 0.35, blocksMovement: f.propKind !== PropKind.CottageRug,
    });
    if (f.propKind === PropKind.Campfire || f.propKind === PropKind.CityLantern) {
      lights.push({ id: `furnlight:${f.instanceId}`, kind: "torch", x: f.x, y: f.y, ...WARM_GLOW });
    }
  }
}

export function generateInteriorChunk(opts: {
  readonly interiorId: InteriorId;
  readonly cx: number;
  readonly cy: number;
  readonly furniture?: readonly PlacedFurnitureItem[] | undefined;
}): WorldChunk {
  const { interiorId, cx, cy, furniture = [] } = opts;
  const spec = getInteriorSpec(interiorId);
  if (cx !== 0 || cy !== 0) {
    const size = CHUNK_SIZE * CHUNK_SIZE;
    return {
      cx, cy, ground: new Uint8Array(size).fill(GroundKind.InteriorVoid),
      elevation: new Uint8Array(size).fill(0), stairs: new Uint8Array(size), variant: new Uint8Array(size),
      props: [], lights: [], pois: [],
    };
  }
  const tiles = buildInteriorTiles(spec);
  const props: ChunkProp[] = [];
  const lights: PointLightSpec[] = [];
  appendInteriorPropsAndLights({ spec, furniture, props, lights });
  return { cx: 0, cy: 0, ...tiles, props, lights, pois: [] };
}
