/** Prop specifications for Havenhold city walls, hero facades, pocket interiors, and furnishings. */
import { PropKind, type PropSpec } from "@dc2d/contracts";

const CAT_STRUCT = "structure" as const;
const CAT_LIGHT = "lighting" as const;
const CAT_FURN = "furniture" as const;
const CAT_PORTAL = "portal" as const;
const SHAPE_CIRCLE = "circle" as const;
const SHAPE_AABB = "aabb" as const;
const SHAPE_NONE = "none" as const;
const SURF_NONE = "none" as const;
const SURF_WOOD = "wood" as const;
const SURF_STONE = "stone" as const;
const STEALTH_NONE = { groundCoverBonus: 0, canopyShadeBonus: 0 } as const;
const STEALTH_WARM = { groundCoverBonus: 0, canopyShadeBonus: 0, lightMaxRadius: 4.5, lightIntensity: 0.45 } as const;

const solidAabb = (halfX: number, halfY: number, offsetY = -0.15) => ({
  shape: SHAPE_AABB, offsetY, halfX, halfY, radius: Math.min(halfX, halfY) * 0.5,
});

function facadeSpec(kind: PropKind): PropSpec {
  return {
    kind, category: CAT_STRUCT, collision: solidAabb(1.85, 0.72, -0.35),
    blocksLineOfSight: true, stealth: STEALTH_NONE, combatSurface: SURF_STONE, spiderWebAnchor: false,
  };
}

export const CITY_PROP_SPECS = {
  [PropKind.CityWall]: {
    kind: PropKind.CityWall, category: CAT_STRUCT, collision: solidAabb(0.50, 0.50, -0.05),
    blocksLineOfSight: true, stealth: STEALTH_NONE, combatSurface: SURF_STONE, spiderWebAnchor: false,
  },
  [PropKind.CityWallTower]: {
    kind: PropKind.CityWallTower, category: CAT_STRUCT, collision: solidAabb(0.82, 0.75, -0.12),
    blocksLineOfSight: true, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false,
  },
  [PropKind.CityGateTower]: {
    kind: PropKind.CityGateTower, category: CAT_STRUCT, collision: solidAabb(0.95, 0.75, -0.12),
    blocksLineOfSight: true, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false,
  },
  [PropKind.BuildingWall]: {
    kind: PropKind.BuildingWall, category: CAT_STRUCT, collision: solidAabb(0.50, 0.46, -0.08),
    blocksLineOfSight: true, stealth: STEALTH_NONE, combatSurface: SURF_STONE, spiderWebAnchor: false,
  },
  [PropKind.CottageRoof]: {
    kind: PropKind.CottageRoof, category: CAT_STRUCT, collision: { shape: SHAPE_NONE, offsetY: 0 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_NONE, spiderWebAnchor: false,
  },
  [PropKind.FacadeSaloon]: facadeSpec(PropKind.FacadeSaloon),
  [PropKind.FacadeBlacksmith]: facadeSpec(PropKind.FacadeBlacksmith),
  [PropKind.FacadeMerchant]: facadeSpec(PropKind.FacadeMerchant),
  [PropKind.FacadeArtisan]: facadeSpec(PropKind.FacadeArtisan),
  [PropKind.FacadeGuild]: facadeSpec(PropKind.FacadeGuild),
  [PropKind.FacadeCottage]: {
    kind: PropKind.FacadeCottage, category: CAT_STRUCT, collision: solidAabb(1.65, 0.68, -0.32),
    blocksLineOfSight: true, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.BarCounter]: {
    kind: PropKind.BarCounter, category: CAT_FURN, collision: solidAabb(0.85, 0.34, -0.18),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.TavernTable]: {
    kind: PropKind.TavernTable, category: CAT_FURN, collision: solidAabb(0.52, 0.34, -0.14),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.AleBarrel]: {
    kind: PropKind.AleBarrel, category: CAT_FURN, collision: { shape: SHAPE_CIRCLE, offsetY: -0.14, radius: 0.32 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.ForgeHearth]: {
    kind: PropKind.ForgeHearth, category: CAT_FURN, collision: solidAabb(0.62, 0.38, -0.18),
    blocksLineOfSight: true, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false, interactionKind: "forge",
  },
  [PropKind.WeaponRack]: {
    kind: PropKind.WeaponRack, category: CAT_FURN, collision: solidAabb(0.46, 0.22, -0.16),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.MarketStall]: {
    kind: PropKind.MarketStall, category: CAT_STRUCT, collision: solidAabb(0.82, 0.38, -0.16),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.CraftRack]: {
    kind: PropKind.CraftRack, category: CAT_FURN, collision: solidAabb(0.48, 0.24, -0.16),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.CrateStack]: {
    kind: PropKind.CrateStack, category: CAT_FURN, collision: solidAabb(0.38, 0.30, -0.14),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.CityFountain]: {
    kind: PropKind.CityFountain, category: CAT_STRUCT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.16, radius: 0.92 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_STONE, spiderWebAnchor: false,
  },
  [PropKind.CityLantern]: {
    kind: PropKind.CityLantern, category: CAT_LIGHT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.12, radius: 0.18 },
    blocksLineOfSight: false, stealth: STEALTH_WARM, combatSurface: SURF_NONE, spiderWebAnchor: false,
  },
  [PropKind.CityBench]: {
    kind: PropKind.CityBench, category: CAT_FURN, collision: solidAabb(0.52, 0.22, -0.12),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.PlanterBox]: {
    kind: PropKind.PlanterBox, category: CAT_FURN, collision: solidAabb(0.42, 0.26, -0.12),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_STONE, spiderWebAnchor: false,
  },
  [PropKind.TownWell]: {
    kind: PropKind.TownWell, category: CAT_STRUCT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.16, radius: 0.60 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_STONE, spiderWebAnchor: false, interactionKind: "lore",
  },
  [PropKind.CottageBookshelf]: {
    kind: PropKind.CottageBookshelf, category: CAT_FURN, collision: solidAabb(0.46, 0.22, -0.16),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.CottageRug]: {
    kind: PropKind.CottageRug, category: CAT_FURN, collision: { shape: SHAPE_NONE, offsetY: 0 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_NONE, spiderWebAnchor: false,
  },
  [PropKind.TrophyRack]: {
    kind: PropKind.TrophyRack, category: CAT_FURN, collision: solidAabb(0.42, 0.20, -0.14),
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false,
  },
  [PropKind.LorePedestal]: {
    kind: PropKind.LorePedestal, category: CAT_STRUCT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.14, radius: 0.30 },
    blocksLineOfSight: false, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false, interactionKind: "lore",
  },
  [PropKind.ArcheryTarget]: {
    kind: PropKind.ArcheryTarget, category: CAT_STRUCT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.16, radius: 0.38 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false, interactionKind: "target",
  },
  [PropKind.InteriorDoor]: {
    kind: PropKind.InteriorDoor, category: CAT_PORTAL, collision: { shape: SHAPE_NONE, offsetY: 0 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_NONE, spiderWebAnchor: false, interactionKind: "door",
  },
  [PropKind.CottageForSaleSign]: {
    kind: PropKind.CottageForSaleSign, category: CAT_STRUCT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.12, radius: 0.24 },
    blocksLineOfSight: false, stealth: STEALTH_NONE, combatSurface: SURF_WOOD, spiderWebAnchor: false, interactionKind: "housing",
  },
  [PropKind.StairwellSealed]: {
    kind: PropKind.StairwellSealed, category: CAT_PORTAL, collision: solidAabb(0.95, 0.72, -0.12),
    blocksLineOfSight: false, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false, interactionKind: "door",
  },
  [PropKind.StairwellOpen]: {
    kind: PropKind.StairwellOpen, category: CAT_PORTAL, collision: { shape: SHAPE_NONE, offsetY: 0 },
    blocksLineOfSight: false, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false, interactionKind: "door",
  },
  [PropKind.SealPedestal]: {
    kind: PropKind.SealPedestal, category: CAT_STRUCT, collision: { shape: SHAPE_CIRCLE, offsetY: -0.14, radius: 0.34 },
    blocksLineOfSight: false, stealth: STEALTH_WARM, combatSurface: SURF_STONE, spiderWebAnchor: false, interactionKind: "lore",
  },
} as const satisfies Partial<Record<PropKind, PropSpec>>;
