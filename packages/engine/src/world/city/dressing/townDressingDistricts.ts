/** Outer district dressing props across Anvil Row, Civic Heights, Hearthstone Row, The Sump, and Gate Quarters [REQ-P14-14]. */
import type { KitPlacement } from "./townDressingTypes.js";

function outerProp(spec: { readonly id: string; readonly kit: string; readonly pos: readonly [number, number] }, elev: number, extra?: Partial<KitPlacement>): KitPlacement {
  return {
    id: spec.id,
    kitPath: spec.kit.startsWith("foliage") ? `kit/foliage/${spec.kit}` : `kit/props/${spec.kit}`,
    x: spec.pos[0],
    y: spec.pos[1],
    elevation: elev,
    layer: "ysort",
    ...extra,
  };
}

const WARM_LAMP = { color: 0xffc670, radiusPx: 148, intensity: 0.96, nightOnly: true } as const;
const CHEM_LAMP = { color: 0x2ee6b8, radiusPx: 138, intensity: 0.92, nightOnly: true } as const;
const KIT_LAMP_TALL = "prop-lamp-brass-tall";
const KIT_LAMP_CHEM = "prop-lamp-chem-post";
const KIT_MOORING_WOOD = "prop-mooring-post-wood";
const KIT_LAMP_HARBOR = "prop-lamp-harbor";

export const OUTER_DISTRICTS_DRESSING: readonly KitPlacement[] = [
  // Anvil Row (elev 1)
  outerProp({ id: "anvil-yard-1", kit: "prop-anvil-iron", pos: [-30.0, 11.2] }, 1),
  outerProp({ id: "anvil-grind-1", kit: "prop-grindstone", pos: [-28.2, 11.8] }, 1),
  outerProp({ id: "anvil-lumber-1", kit: "prop-lumber-stack-a", pos: [-32.0, 13.5] }, 1),
  outerProp({ id: "anvil-gears-1", kit: "prop-gear-pile-brass", pos: [-29.0, 1.5] }, 1),
  outerProp({ id: "anvil-dye-1", kit: "prop-dye-rack-plum", pos: [-41.2, 11.2] }, 1),
  outerProp({ id: "anvil-dye-2", kit: "prop-dye-rack-teal", pos: [-38.5, 13.5] }, 1),
  outerProp({ id: "anvil-lamp-1", kit: KIT_LAMP_TALL, pos: [-37.0, -5.0] }, 1, { light: WARM_LAMP }),
  outerProp({ id: "anvil-lamp-2", kit: KIT_LAMP_TALL, pos: [-47.0, -7.0] }, 1, { light: WARM_LAMP }),
  outerProp({ id: "mill-cart-1", kit: "prop-cart-wood", pos: [-54.5, -5.0] }, 1),
  outerProp({ id: "mill-sacks-1", kit: "prop-spice-sacks", pos: [-51.5, -2.5] }, 1),
  // Civic Heights & Terraced Gardens (elev 2)
  outerProp({ id: "elara-herb-stall", kit: "prop-stall-spices", pos: [11.0, -39.5] }, 3),
  outerProp({ id: "civic-statue-1", kit: "prop-statue-founder", pos: [-2.0, -41.0] }, 3),
  outerProp({ id: "civic-statue-2", kit: "prop-statue-knight", pos: [14.5, -39.5] }, 2),
  outerProp({ id: "civic-fountain-1", kit: "prop-fountain-garden", pos: [-16.0, -44.5] }, 2),
  outerProp({ id: "civic-urn-1", kit: "foliage-pot-olive-urn", pos: [-5.5, -45.5] }, 2),
  outerProp({ id: "civic-urn-2", kit: "foliage-pot-olive-urn", pos: [1.5, -45.5] }, 2),
  outerProp({ id: "civic-topiary-1", kit: "prop-topiary-sphere", pos: [21.5, -45.5] }, 2),
  outerProp({ id: "civic-topiary-2", kit: "prop-topiary-spiral", pos: [27.5, -45.5] }, 2),
  outerProp({ id: "civic-topiary-3", kit: "prop-topiary-cone", pos: [24.5, -51.5] }, 2),
  outerProp({ id: "civic-sundial-1", kit: "prop-sundial", pos: [25.0, -42.0] }, 2),
  outerProp({ id: "civic-scope-1", kit: "prop-telescope-brass", pos: [9.5, -34.5] }, 2),
  outerProp({ id: "civic-gazebo-1", kit: "prop-gazebo-copper", pos: [25.0, -54.0] }, 2),
  outerProp({ id: "civic-tree-1", kit: "foliage-cypress-large", pos: [18.5, -48.0] }, 2, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "civic-tree-2", kit: "foliage-olive-large", pos: [-9.0, -45.5] }, 2, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "civic-lamp-1", kit: "prop-lamp-brass-double", pos: [-2.0, -37.2] }, 2, { light: WARM_LAMP }),
  outerProp({ id: "civic-lamp-2", kit: KIT_LAMP_TALL, pos: [12.0, -38.5] }, 2, { light: WARM_LAMP }),
  // Hearthstone Row (elev 2)
  outerProp({ id: "hearth-laundry-1", kit: "prop-laundry-line-a", pos: [-56.8, -34.5] }, 2, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "hearth-laundry-2", kit: "prop-laundry-line-b", pos: [-31.5, -34.0] }, 2, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "hearth-tree-1", kit: "foliage-apple-tree-large", pos: [-44.5, -44.0] }, 2, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "hearth-tree-2", kit: "foliage-cherry-tree-large", pos: [-29.0, -44.5] }, 2, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "hearth-bench-1", kit: "prop-bench-oak", pos: [-39.5, -34.0] }, 2),
  outerProp({ id: "hearth-lamp-1", kit: KIT_LAMP_TALL, pos: [-36.0, -45.5] }, 2, { light: WARM_LAMP }),
  outerProp({ id: "garrison-lamp-1", kit: KIT_LAMP_TALL, pos: [41.5, -45.0] }, 2, { light: WARM_LAMP }),
  // The Sump (elev 0)
  outerProp({ id: "sump-chem-1", kit: KIT_LAMP_CHEM, pos: [-22.0, 26.5] }, 0, { light: CHEM_LAMP }),
  outerProp({ id: "sump-chem-2", kit: KIT_LAMP_CHEM, pos: [-2.0, 27.0] }, 0, { light: CHEM_LAMP }),
  outerProp({ id: "sump-chem-3", kit: KIT_LAMP_CHEM, pos: [16.0, 26.5] }, 0, { light: CHEM_LAMP }),
  outerProp({ id: "sump-barrel-1", kit: "prop-chem-barrel-teal", pos: [10.0, 26.2] }, 0),
  outerProp({ id: "sump-barrel-2", kit: "prop-chem-barrel-rusted", pos: [-35.0, 24.5] }, 0),
  outerProp({ id: "sump-vent-1", kit: "prop-steam-vent-stack", pos: [-31.0, 28.0] }, 0),
  outerProp({ id: "sump-vent-2", kit: "prop-steam-vent-grate", pos: [-16.0, 31.0] }, 0),
  outerProp({ id: "sump-pipe-1", kit: "prop-pipe-arched", pos: [-43.0, 28.5] }, 0),
  outerProp({ id: "sump-laundry-1", kit: "prop-laundry-line-c", pos: [-33.0, 32.0] }, 0, { layer: "canopy", anim: "sway" }),
  outerProp({ id: "sump-crates-1", kit: "prop-sump-crates-a", pos: [-3.5, 39.2] }, 0),
  outerProp({ id: "sump-cart-1", kit: "prop-broken-cart", pos: [-25.0, 34.0] }, 0),
  outerProp({ id: "sump-boat-1", kit: "prop-boat-skiff", pos: [8.0, 42.5] }, 0, { anim: "bob" }),
  outerProp({ id: "sump-baywalk-post-1", kit: KIT_MOORING_WOOD, pos: [-40.0, 44.5] }, 0),
  outerProp({ id: "sump-baywalk-post-2", kit: KIT_MOORING_WOOD, pos: [-28.0, 45.2] }, 0),
  outerProp({ id: "sump-baywalk-post-3", kit: KIT_MOORING_WOOD, pos: [0.0, 44.8] }, 0),
  outerProp({ id: "sump-baywalk-lamp-w", kit: KIT_LAMP_HARBOR, pos: [-35.0, 44.5] }, 0, { light: WARM_LAMP }),
  outerProp({ id: "sump-baywalk-lamp-e", kit: KIT_LAMP_HARBOR, pos: [14.0, 42.2] }, 0, { light: WARM_LAMP }),
];
