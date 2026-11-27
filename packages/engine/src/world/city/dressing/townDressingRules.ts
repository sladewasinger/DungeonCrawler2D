/** Curated landmark props, market stalls, harbor boats, bunting, and street lamps for Havenhold [REQ-P14-14]. */
import type { KitPlacement } from "./townDressingTypes.js";

function prop(spec: { readonly id: string; readonly kit: string; readonly pos: readonly [number, number] }, extra?: Partial<KitPlacement>): KitPlacement {
  return {
    id: spec.id,
    kitPath: spec.kit.startsWith("foliage") ? `kit/foliage/${spec.kit}` : `kit/props/${spec.kit}`,
    x: spec.pos[0],
    y: spec.pos[1],
    elevation: 1,
    layer: "ysort",
    ...extra,
  };
}

const NIGHT_LAMP = { color: 0xffc670, radiusPx: 148, intensity: 0.96, nightOnly: true } as const;
const CHERRY_SMALL = "foliage-cherry-tree-small";
const LAMP_BRASS_TALL = "prop-lamp-brass-tall";
const LAMP_HARBOR = "prop-lamp-harbor";
const BENCH_OAK = "prop-bench-oak";
const STALL_BAKERY = "prop-stall-bakery";
const STALL_FLORIST = "prop-stall-florist";

export const CURATED_GOLDEN_DRESSING: readonly KitPlacement[] = [
  prop({ id: "sera-outdoor-stall", kit: STALL_BAKERY, pos: [-20.5, -3.5] }),
  prop({ id: "sera-outdoor-cart", kit: "prop-cart-wood", pos: [-22.8, -3.5] }),
  prop({ id: "posy-outdoor-stall", kit: STALL_FLORIST, pos: [-20.8, 10.6] }),
  prop({ id: "posy-outdoor-cart", kit: "prop-cart-florist", pos: [-15.2, 10.6] }),
  prop({ id: "stall-bakery-1", kit: STALL_BAKERY, pos: [-4.8, -12.0] }),
  prop({ id: "stall-florist-1", kit: STALL_FLORIST, pos: [-0.6, -13.5] }),
  prop({ id: "stall-cloth-1", kit: "prop-stall-cloth", pos: [-4.6, -16.8] }),
  prop({ id: "stall-books-1", kit: "prop-stall-books", pos: [-0.6, -18.5] }),
  prop({ id: "stall-spices-1", kit: "prop-stall-spices", pos: [5.2, -13.0] }),
  prop({ id: "stall-hardware-1", kit: "prop-stall-hardware", pos: [9.2, -15.5] }),
  prop({ id: "stall-bakery-2", kit: STALL_BAKERY, pos: [5.0, -18.5] }),
  prop({ id: "stall-florist-2", kit: STALL_FLORIST, pos: [9.4, -20.2] }),
  prop({ id: "stall-cloth-2", kit: "prop-stall-cloth", pos: [-9.0, -6.2] }),
  prop({ id: "stall-spices-2", kit: "prop-stall-spices", pos: [0.8, -6.2] }),
  prop({ id: "cart-florist-1", kit: "prop-cart-florist", pos: [-10.2, -2.5] }),
  prop({ id: "cart-covered-1", kit: "prop-cart-covered", pos: [2.6, -3.5] }),
  prop({ id: "crate-apples-m1", kit: "prop-crate-apples", pos: [-6.2, -11.5] }),
  prop({ id: "crate-bread-m1", kit: "prop-crate-bread", pos: [-15.2, -3.4] }),
  prop({ id: "flower-daisy-m1", kit: "prop-flower-bucket-daisy", pos: [-19.2, -0.5] }),
  prop({ id: "flower-lav-m1", kit: "prop-flower-bucket-lavender", pos: [-15.2, -0.5] }),
  prop({ id: "flower-rose-m1", kit: "prop-flower-bucket-rose", pos: [-1.5, -12.8] }),
  prop({ id: "bunting-stall-1", kit: "prop-bunting-festive", pos: [-8.0, -13.5] }, { layer: "canopy", anim: "sway", span: { x1: 1.0, y1: -13.5, needsPosts: false, palette: "festive" } }),
  prop({ id: "bunting-stall-2", kit: "prop-bunting-lanterns", pos: [-8.0, -18.5] }, { layer: "canopy", anim: "sway", span: { x1: -3.0, y1: -18.5, needsPosts: false, palette: "lantern" } }),
  prop({ id: "bunting-east-1", kit: "prop-bunting-market", pos: [8.0, -14.0] }, { layer: "canopy", anim: "sway", span: { x1: 13.0, y1: -14.0, needsPosts: false, palette: "market" } }),
  prop({ id: "bunting-plaza-1", kit: "prop-bunting-festive", pos: [-8.2, -7.2] }, { layer: "canopy", anim: "sway", span: { x1: 2.2, y1: -7.2, needsPosts: true, palette: "festive" } }),
  prop({ id: "bench-plaza-nw", kit: "prop-bench-iron-scroll", pos: [-7.5, -5.2] }),
  prop({ id: "bench-plaza-ne", kit: "prop-bench-iron-scroll", pos: [-1.2, -5.2] }),
  prop({ id: "bench-plaza-sw", kit: BENCH_OAK, pos: [-7.6, 1.5] }),
  prop({ id: "tree-plaza-cherry-nw", kit: CHERRY_SMALL, pos: [-8.8, -5.8] }, { layer: "canopy", anim: "sway" }),
  prop({ id: "tree-plaza-cherry-ne", kit: CHERRY_SMALL, pos: [0.6, -5.5] }, { layer: "canopy", anim: "sway" }),
  prop({ id: "tree-plaza-linden-se", kit: "foliage-linden-large", pos: [0.8, 3.8] }, { layer: "canopy", anim: "sway" }),
  prop({ id: "tree-tea-cherry", kit: "foliage-cherry-tree-large", pos: [16.0, 11.5] }, { layer: "canopy", anim: "sway" }),
  prop({ id: "arbor-tea-1", kit: "prop-arbor-wisteria", pos: [15.8, 9.2] }),
  prop({ id: "signpost-plaza", kit: "prop-signpost-fork", pos: [3.2, 1.2] }),
  prop({ id: "lamp-plaza-nw", kit: "prop-lamp-brass-double", pos: [-8.6, -0.5] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-plaza-ne", kit: "prop-lamp-brass-double", pos: [1.4, -0.5] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-stall-mid", kit: LAMP_BRASS_TALL, pos: [-2.5, -11.0] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-high-w1", kit: LAMP_BRASS_TALL, pos: [-19.5, -1.8] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-high-e1", kit: LAMP_BRASS_TALL, pos: [10.8, 1.2] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-quay-flagon", kit: LAMP_HARBOR, pos: [27.5, -9.2] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-quay-east", kit: LAMP_HARBOR, pos: [35.5, -9.2] }, { light: NIGHT_LAMP }),
  prop({ id: "lamp-dock-south", kit: LAMP_HARBOR, pos: [29.5, 6.8] }, { light: NIGHT_LAMP }),
  prop({ id: "flagon-bench-1", kit: BENCH_OAK, pos: [26.2, -9.5] }),
  prop({ id: "flagon-bench-2", kit: BENCH_OAK, pos: [33.5, -9.5] }),
  prop({ id: "flagon-barrel-1", kit: "prop-barrel-ale", pos: [29.0, -10.5] }),
  prop({ id: "flagon-barrel-2", kit: "prop-barrel-oak", pos: [34.8, -10.5] }),
  prop({ id: "flagon-sign-notice", kit: "prop-notice-board", pos: [25.6, -8.2] }),
  prop({ id: "boat-harbor-skiff", kit: "prop-boat-skiff", pos: [29.5, -5.0] }, { elevation: 0, anim: "bob" }),
  prop({ id: "boat-harbor-launch", kit: "prop-boat-launch", pos: [35.8, -4.5] }, { elevation: 0, anim: "bob" }),
  prop({ id: "boat-harbor-barge", kit: "prop-boat-barge", pos: [30.0, 2.8] }, { elevation: 0, anim: "bob" }),
  prop({ id: "boat-harbor-drift", kit: "prop-boat-drifting", pos: [36.5, 0.2] }, { elevation: 0, anim: "drift" }),
  prop({ id: "mooring-1", kit: "prop-mooring-post-wood", pos: [26.5, -7.8] }),
  prop({ id: "mooring-2", kit: "prop-mooring-post-wood", pos: [34.5, -7.8] }),
  prop({ id: "mooring-3", kit: "prop-mooring-post-iron", pos: [39.2, -6.2] }),
  prop({ id: "rope-coil-1", kit: "prop-rope-coil", pos: [39.5, -7.2] }),
  prop({ id: "fish-net-1", kit: "prop-fishing-net", pos: [39.8, 5.4] }),
  prop({ id: "buoy-brass-1", kit: "prop-buoy-brass", pos: [44.5, 0.0] }, { elevation: 0, anim: "bob" }),
  prop({ id: "willow-canal-1", kit: "foliage-willow-large", pos: [12.5, -23.0] }, { layer: "canopy", anim: "sway" }),
  prop({ id: "willow-canal-2", kit: "foliage-willow-small", pos: [23.5, -23.0] }, { layer: "canopy", anim: "sway" }),
  prop({ id: "linden-canal-arch", kit: "foliage-wisteria-plane-large", pos: [3.0, -23.2] }, { layer: "canopy", anim: "sway" }),
];
