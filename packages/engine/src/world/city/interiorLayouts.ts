/** Deterministic Pocket Interior layouts and chunk generator for all 6 Havenhold buildings. */
import { GroundKind, PropKind, type InteriorId } from "@dc2d/contracts";
import { CHUNK_SIZE, worldTileIndex, type ChunkProp, type PointLightSpec, type WorldChunk } from "../types.js";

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
    id: "interior:tavern", title: "The Rusty Flagon", width: 24, height: 18,
    floorGround: GroundKind.CityWoodPlank, spawnX: 12.5, spawnY: 14.8, exitX: 12.5, exitY: 16.2,
    props: [
      { kind: PropKind.BarCounter, x: 9.5, y: 5.5, radius: 0.45, blocks: true },
      { kind: PropKind.BarCounter, x: 12.5, y: 5.5, radius: 0.45, blocks: true },
      { kind: PropKind.BarCounter, x: 15.5, y: 5.5, radius: 0.45, blocks: true },
      { kind: PropKind.Campfire, x: 20.5, y: 4.5, radius: 0.72, blocks: true, light: HEARTH_GLOW },
      { kind: PropKind.TavernTable, x: 5.5, y: 9.5, radius: 0.42, blocks: true },
      { kind: PropKind.TavernTable, x: 5.5, y: 13.5, radius: 0.42, blocks: true },
      { kind: PropKind.TavernTable, x: 18.5, y: 9.5, radius: 0.42, blocks: true },
      { kind: PropKind.TavernTable, x: 18.5, y: 13.5, radius: 0.42, blocks: true },
      { kind: PropKind.TavernTable, x: 11.5, y: 10.5, radius: 0.42, blocks: true },
      { kind: PropKind.AleBarrel, x: 3.0, y: 3.5, radius: 0.32, blocks: true },
      { kind: PropKind.AleBarrel, x: 3.0, y: 5.5, radius: 0.32, blocks: true },
      { kind: PropKind.LorePedestal, x: 3.5, y: 15.5, radius: 0.30, blocks: true },
      { kind: PropKind.CityLantern, x: 12.5, y: 3.0, radius: 0.18, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:blacksmith": {
    id: "interior:blacksmith", title: "The Iron Anvil", width: 20, height: 16,
    floorGround: GroundKind.CityPlazaStone, spawnX: 10.5, spawnY: 12.8, exitX: 10.5, exitY: 14.2,
    props: [
      { kind: PropKind.ForgeHearth, x: 6.5, y: 3.5, radius: 0.55, blocks: true, light: HEARTH_GLOW },
      { kind: PropKind.ForgeHearth, x: 14.5, y: 3.5, radius: 0.55, blocks: true, light: HEARTH_GLOW },
      { kind: PropKind.WeaponRack, x: 3.5, y: 7.5, radius: 0.35, blocks: true },
      { kind: PropKind.WeaponRack, x: 17.5, y: 7.5, radius: 0.35, blocks: true },
      { kind: PropKind.CrateStack, x: 4.5, y: 12.5, radius: 0.38, blocks: true },
      { kind: PropKind.LorePedestal, x: 3.5, y: 5.5, radius: 0.30, blocks: true },
      { kind: PropKind.CityLantern, x: 10.5, y: 4.0, radius: 0.18, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:merchant": {
    id: "interior:merchant", title: "The Gilded Scale", width: 22, height: 16,
    floorGround: GroundKind.CityWoodPlank, spawnX: 11.5, spawnY: 12.8, exitX: 11.5, exitY: 14.2,
    props: [
      { kind: PropKind.CottageRug, x: 11.5, y: 9.0, radius: 0, blocks: false },
      { kind: PropKind.MarketStall, x: 5.5, y: 6.5, radius: 0.45, blocks: true },
      { kind: PropKind.MarketStall, x: 11.5, y: 6.5, radius: 0.45, blocks: true },
      { kind: PropKind.MarketStall, x: 17.5, y: 6.5, radius: 0.45, blocks: true },
      { kind: PropKind.CottageBookshelf, x: 4.5, y: 3.2, radius: 0.35, blocks: true },
      { kind: PropKind.CrateStack, x: 18.5, y: 11.5, radius: 0.38, blocks: true },
      { kind: PropKind.StashChest, x: 16.5, y: 3.5, radius: 0.24, blocks: true },
      { kind: PropKind.LorePedestal, x: 18.5, y: 4.5, radius: 0.30, blocks: true },
      { kind: PropKind.CityLantern, x: 11.5, y: 3.2, radius: 0.18, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:artisan": {
    id: "interior:artisan", title: "The Artisan's Workshop", width: 20, height: 16,
    floorGround: GroundKind.CityWoodPlank, spawnX: 10.5, spawnY: 12.8, exitX: 10.5, exitY: 14.2,
    props: [
      { kind: PropKind.Workbench, x: 8.5, y: 7.5, radius: 0.35, blocks: true },
      { kind: PropKind.Workbench, x: 12.5, y: 7.5, radius: 0.35, blocks: true },
      { kind: PropKind.CraftRack, x: 4.5, y: 4.0, radius: 0.35, blocks: true },
      { kind: PropKind.CraftRack, x: 14.5, y: 4.0, radius: 0.35, blocks: true },
      { kind: PropKind.CrateStack, x: 4.0, y: 11.5, radius: 0.38, blocks: true },
      { kind: PropKind.LorePedestal, x: 16.5, y: 4.5, radius: 0.30, blocks: true },
      { kind: PropKind.CityLantern, x: 10.5, y: 3.5, radius: 0.18, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:guild": {
    id: "interior:guild", title: "Havenhold Guild Hall & Vault", width: 24, height: 18,
    floorGround: GroundKind.CityPlazaStone, spawnX: 12.5, spawnY: 14.8, exitX: 12.5, exitY: 16.2,
    props: [
      { kind: PropKind.CottageRug, x: 12.5, y: 10.0, radius: 0, blocks: false },
      { kind: PropKind.BountyBoard, x: 6.5, y: 5.5, radius: 0.34, blocks: true },
      { kind: PropKind.StashChest, x: 18.5, y: 5.5, radius: 0.24, blocks: true },
      { kind: PropKind.StashChest, x: 20.5, y: 5.5, radius: 0.24, blocks: true },
      { kind: PropKind.CottageBookshelf, x: 5.5, y: 3.2, radius: 0.35, blocks: true },
      { kind: PropKind.CottageBookshelf, x: 19.5, y: 3.2, radius: 0.35, blocks: true },
      { kind: PropKind.LorePedestal, x: 18.5, y: 13.5, radius: 0.30, blocks: true },
      { kind: PropKind.CityLantern, x: 12.5, y: 3.2, radius: 0.18, blocks: true, light: WARM_GLOW },
    ],
  },
  "interior:player-cottage": {
    id: "interior:player-cottage", title: "Your Havenhold Cottage", width: 18, height: 14,
    floorGround: GroundKind.CityWoodPlank, spawnX: 9.5, spawnY: 11.0, exitX: 9.5, exitY: 12.2,
    props: [
      { kind: PropKind.CityLantern, x: 9.5, y: 2.5, radius: 0.18, blocks: true, light: WARM_GLOW },
    ],
  },
};

export function getInteriorSpec(interiorId: InteriorId): InteriorLayoutSpec {
  return INTERIOR_SPECS[interiorId];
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
      const inside = lx >= 0 && lx < spec.width && ly >= 0 && ly < spec.height;
      ground[idx] = inside ? spec.floorGround : GroundKind.SlateRock;
      elevation[idx] = inside ? 0 : 2;
      variant[idx] = (lx + ly) % 4;
    }
  }
  return { ground, elevation, stairs, variant };
}

function pushPerimeterWalls(spec: InteriorLayoutSpec, props: ChunkProp[]): void {
  for (let y = 0; y < spec.height; y++) {
    for (let x = 0; x < spec.width; x++) {
      if (x !== 0 && x !== spec.width - 1 && y !== 0 && y !== spec.height - 1) continue;
      props.push({
        id: `intwall:${x},${y}`, kind: PropKind.BuildingWall,
        x: x + 0.5, y: y + 0.5, variant: 0, elevation: 0, radius: 0.48, blocksMovement: true,
      });
    }
  }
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
      cx, cy, ground: new Uint8Array(size).fill(GroundKind.SlateRock),
      elevation: new Uint8Array(size).fill(2), stairs: new Uint8Array(size), variant: new Uint8Array(size),
      props: [], lights: [], pois: [],
    };
  }
  const tiles = buildInteriorTiles(spec);
  const props: ChunkProp[] = [];
  const lights: PointLightSpec[] = [];
  pushPerimeterWalls(spec, props);
  appendInteriorPropsAndLights({ spec, furniture, props, lights });
  return { cx: 0, cy: 0, ...tiles, props, lights, pois: [] };
}
