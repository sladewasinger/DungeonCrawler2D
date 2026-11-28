/** Manifest-backed Blender 3D sprite registry + Canvas2D fallbacks for all 31 Havenhold City PropKinds. */
import { PropKind } from "@dc2d/contracts";
import type { Texture } from "pixi.js";
import { canvasToNearestTexture, createPixelCanvas, stampSelOutOutline } from "../pixelCanvas.js";
import { getLoadedSpriteAsset } from "../spriteManifest.js";

export interface CitySpriteSpec {
  readonly scale: number;
  readonly anchorX: number;
  readonly anchorY: number;
}

export const CITY_PROP_KINDS: readonly PropKind[] = [
  PropKind.CityWall, PropKind.CityWallTower, PropKind.CityGateTower, PropKind.BuildingWall, PropKind.CottageRoof,
  PropKind.FacadeSaloon, PropKind.FacadeBlacksmith, PropKind.FacadeMerchant, PropKind.FacadeArtisan,
  PropKind.FacadeGuild, PropKind.FacadeCottage, PropKind.BarCounter, PropKind.TavernTable, PropKind.AleBarrel,
  PropKind.ForgeHearth, PropKind.WeaponRack, PropKind.MarketStall, PropKind.CraftRack, PropKind.CrateStack,
  PropKind.CityFountain, PropKind.CityLantern, PropKind.CityBench, PropKind.PlanterBox, PropKind.TownWell,
  PropKind.CottageBookshelf, PropKind.CottageRug, PropKind.TrophyRack, PropKind.LorePedestal,
  PropKind.ArcheryTarget, PropKind.InteriorDoor, PropKind.CottageForSaleSign,
];

const DEFAULT_FALLBACK_COLORS: Readonly<Partial<Record<PropKind, readonly [string, string, number, number]>>> = {
  [PropKind.CityWall]: ["#64748b", "#475569", 64, 76],
  [PropKind.CityWallTower]: ["#475569", "#94a3b8", 96, 120],
  [PropKind.CityGateTower]: ["#78716c", "#facc15", 120, 120],
  [PropKind.BuildingWall]: ["#94a3b8", "#78350f", 64, 70],
  [PropKind.CottageRoof]: ["#9a3412", "#7c2d12", 160, 104],
  [PropKind.CottageRug]: ["#991b1b", "#fde047", 96, 56],
  [PropKind.CityFountain]: ["#cbd5e1", "#38bdf8", 104, 88],
  [PropKind.ArcheryTarget]: ["#f8fafc", "#dc2626", 48, 48],
  [PropKind.InteriorDoor]: ["#78350f", "#fde047", 60, 72],
};

function makeFallbackCityTexture(kind: PropKind): Texture {
  const [fill, trim, w, h] = DEFAULT_FALLBACK_COLORS[kind] ?? ["#78716c", "#d97706", 64, 64];
  const { canvas, ctx } = createPixelCanvas(w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = trim;
  ctx.fillRect(6, 6, w - 12, Math.max(4, Math.floor(h * 0.16)));
  stampSelOutOutline(ctx, { w, h });
  return canvasToNearestTexture(canvas);
}

function makeThresholdMatTexture(): Texture {
  const { canvas, ctx } = createPixelCanvas(48, 24);
  ctx.fillStyle = "#8c8475";
  ctx.fillRect(4, 2, 40, 20);
  ctx.fillStyle = "#5c574f";
  ctx.fillRect(6, 4, 36, 16);
  ctx.fillStyle = "#8f2424";
  ctx.fillRect(8, 6, 32, 12);
  ctx.fillStyle = "#e6b84d";
  ctx.fillRect(10, 8, 28, 8);
  ctx.fillStyle = "#a32f2f";
  ctx.fillRect(12, 10, 24, 4);
  stampSelOutOutline(ctx, { w: 48, h: 24 });
  return canvasToNearestTexture(canvas);
}

function makeArcheryTargetTexture(): Texture {
  const { canvas, ctx } = createPixelCanvas(48, 56);
  // Wooden tripod stand
  ctx.fillStyle = "#59351c";
  ctx.fillRect(10, 32, 4, 20);
  ctx.fillRect(34, 32, 4, 20);
  ctx.fillRect(22, 34, 4, 18);
  ctx.fillStyle = "#7c4c2a";
  ctx.fillRect(12, 36, 24, 3);
  // Straw bale ring & concentric crisp bullseye
  const rings: readonly [number, string][] = [
    [17, "#c9a24a"],
    [14, "#f5f0e6"],
    [10, "#2563eb"],
    [6, "#dc2626"],
    [3, "#facc15"],
  ];
  for (const [r, col] of rings) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(24, 22, r, 0, Math.PI * 2);
    ctx.fill();
  }
  stampSelOutOutline(ctx, { w: 48, h: 56 });
  return canvasToNearestTexture(canvas);
}

export function createCityPropTextures(): Readonly<Record<string, Texture>> {
  const out: Record<string, Texture> = {};
  for (const kind of CITY_PROP_KINDS) {
    if (kind === PropKind.InteriorDoor) {
      out[kind] = makeThresholdMatTexture();
      continue;
    }
    if (kind === PropKind.ArcheryTarget) {
      out[kind] = makeArcheryTargetTexture();
      continue;
    }
    const asset = getLoadedSpriteAsset(kind);
    out[kind] = asset ? asset.texture : makeFallbackCityTexture(kind);
  }
  return out;
}

export function getCityPropSpriteSpec(kind: PropKind): CitySpriteSpec | null {
  if (!CITY_PROP_KINDS.includes(kind)) return null;
  if (kind === PropKind.InteriorDoor) return { scale: 1 / 3, anchorX: 0.5, anchorY: 0.5 };
  const asset = getLoadedSpriteAsset(kind);
  if (asset) return { scale: asset.scale, anchorX: asset.anchorX, anchorY: asset.anchorY };
  const isRug = kind === PropKind.CottageRug;
  return { scale: 1 / 3, anchorX: 0.5, anchorY: isRug ? 0.5 : 0.9 };
}
