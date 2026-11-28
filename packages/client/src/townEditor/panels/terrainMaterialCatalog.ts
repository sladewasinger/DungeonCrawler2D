/** Catalog of paintable Town Editor terrain materials with live pixel-art 2x2 tile swatch rendering. */
import type { TownSurface } from "@dc2d/content";
import { GroundKind } from "@dc2d/engine";
import { TERRAIN_TEX_PX, type TerrainTileAtlas } from "../../render/textures/terrainTextures.js";

export type MaterialCategory = "paved" | "natural" | "structure";

export interface TerrainMaterialSpec {
  readonly surface: TownSurface;
  readonly label: string;
  readonly ground: GroundKind;
  readonly category: MaterialCategory;
}

export const TERRAIN_MATERIALS: readonly TerrainMaterialSpec[] = [
  { surface: "high-street-cobble", label: "High St Cobble", ground: GroundKind.HighStreetCobble, category: "paved" },
  { surface: "lane-cobble", label: "Lane Cobble", ground: GroundKind.LaneCobble, category: "paved" },
  { surface: "plaza-flagstone", label: "Plaza Flagstone", ground: GroundKind.PlazaFlagstone, category: "paved" },
  { surface: "herringbone-brick", label: "Brickwork", ground: GroundKind.HerringboneBrick, category: "paved" },
  { surface: "boardwalk", label: "Boardwalk", ground: GroundKind.Boardwalk, category: "paved" },
  { surface: "iron-grate", label: "Iron Grate", ground: GroundKind.IronGrate, category: "paved" },
  { surface: "stair-stone", label: "Stair Stone", ground: GroundKind.StairStone, category: "paved" },
  { surface: "garden-lawn", label: "Garden Lawn", ground: GroundKind.GardenLawn, category: "natural" },
  { surface: "garden-gravel", label: "Garden Gravel", ground: GroundKind.GardenGravel, category: "natural" },
  { surface: "packed-dirt", label: "Packed Dirt", ground: GroundKind.PackedDirt, category: "natural" },
  { surface: "flower-bed", label: "Flower Bed", ground: GroundKind.FlowerBed, category: "natural" },
  { surface: "canal-water", label: "Canal Water", ground: GroundKind.DeepWater, category: "structure" },
  { surface: "embankment", label: "Embankment", ground: GroundKind.Embankment, category: "structure" },
  { surface: "town-wall", label: "Town Wall", ground: GroundKind.TownWall, category: "structure" },
];

const MATERIAL_BY_SURFACE = new Map<TownSurface, TerrainMaterialSpec>(
  TERRAIN_MATERIALS.map((m) => [m.surface, m]),
);

const swatchDataCache = new Map<string, string>();

export function isPaintableTownSurface(name: string): name is TownSurface {
  return MATERIAL_BY_SURFACE.has(name as TownSurface);
}

export function terrainSurfaceLabel(surface: TownSurface | "keep"): string {
  if (surface === "keep") return "Keep Surface";
  return MATERIAL_BY_SURFACE.get(surface)?.label ?? surface;
}

function renderKeepSurfaceSwatch(): string {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  for (let y = 0; y < 64; y += 16) {
    for (let x = 0; x < 64; x += 16) {
      ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? "#182234" : "#111827";
      ctx.fillRect(x, y, 16, 16);
    }
  }
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(5, 5, 54, 54);
  return c.toDataURL();
}

export function renderMaterialSwatchDataUrl(atlas: TerrainTileAtlas, surface: TownSurface | "keep"): string {
  const key = String(surface);
  const hit = swatchDataCache.get(key);
  if (hit) return hit;
  if (surface === "keep") {
    const url = renderKeepSurfaceSwatch();
    swatchDataCache.set(key, url);
    return url;
  }
  const spec = MATERIAL_BY_SURFACE.get(surface);
  const bank = spec ? atlas.variants.get(spec.ground) : undefined;
  const size = TERRAIN_TEX_PX * 2;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx && bank && bank.length > 0) {
    ctx.imageSmoothingEnabled = false;
    const coords = [[0, 0], [TERRAIN_TEX_PX, 0], [0, TERRAIN_TEX_PX], [TERRAIN_TEX_PX, TERRAIN_TEX_PX]] as const;
    coords.forEach(([dx, dy], idx) => {
      const tile = bank[idx % bank.length];
      if (tile) ctx.drawImage(tile, dx, dy);
    });
  }
  const url = c.toDataURL();
  swatchDataCache.set(key, url);
  return url;
}
