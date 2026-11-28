"""Generate kit_foliage.blend with 44 species, shrubs, vines, flowers, planters, and tufts [REQ-P14-08]."""

import os
import sys
import bpy

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from city_palette import AssetBuilder, ensure_collection, ensure_palette  # noqa: E402
import studio_core  # noqa: E402

KIT_OUT = os.path.join(CITY_DIR, "kit", "kit_foliage.blend")


def _tree(b, trunk_h, crown_r, bark_m, leaf_m, accent_m=None, style="round"):
    # Flared root buttresses + main trunk + angled boughs
    b.cyl(0.24, 0.14, trunk_h * 0.35, (0, 0, trunk_h * 0.18), bark_m, segs=8)
    b.cyl(0.16, 0.09, trunk_h, (0, 0, trunk_h * 0.52), bark_m, segs=8)
    for bx, by, ang in [(-0.22, -0.08, (22, 18, 0)), (0.24, 0.06, (-18, -22, 0)), (0.04, 0.22, (24, -12, 0))]:
        b.cyl(0.08, 0.04, crown_r * 0.85, (bx * crown_r, by * crown_r, trunk_h * 0.88), bark_m, segs=6, rot_deg=ang)
    z0 = trunk_h + crown_r * 0.42
    if style == "cypress":
        for tier, (rad, h, dz) in enumerate([(0.56, 0.9, -0.15), (0.48, 1.0, 0.45), (0.32, 0.95, 1.05), (0.14, 0.65, 1.55)]):
            b.sphere((crown_r * rad, crown_r * rad, crown_r * h), (0.04 * (tier % 2 - 0.5), 0, z0 + crown_r * dz), leaf_m)
        return
    if style == "willow":
        b.sphere((crown_r, crown_r, crown_r * 0.72), (0, 0, z0), leaf_m)
        for i in range(8):
            ang = i * 0.785
            dx, dy = 0.52 * __import__("math").cos(ang), 0.52 * __import__("math").sin(ang)
            b.cyl(0.11, 0.04, crown_r * 1.05, (dx * crown_r, dy * crown_r, z0 - crown_r * 0.48), leaf_m, segs=6)
        return
    # Multi-cluster Stardew/Tiny-Glade organic canopy (14 overlapping lobes)
    lobes = [
        (0.0, 0.0, 0.0, 0.68, "leaf_forest" if leaf_m == "leaf_lush" else leaf_m),
        (-0.42, -0.18, 0.16, 0.54, leaf_m), (0.42, -0.16, 0.10, 0.54, leaf_m),
        (0.0, 0.36, 0.12, 0.52, leaf_m), (-0.28, 0.24, 0.28, 0.44, leaf_m),
        (0.30, 0.22, 0.26, 0.44, leaf_m), (0.0, -0.34, -0.06, 0.46, leaf_m),
        (-0.56, 0.04, -0.08, 0.38, leaf_m), (0.56, 0.04, -0.10, 0.38, leaf_m),
        (-0.18, -0.12, 0.48, 0.42, leaf_m), (0.18, 0.10, 0.44, 0.38, leaf_m),
    ]
    for lx, ly, lz, sc, mat in lobes:
        b.sphere((crown_r * sc, crown_r * sc, crown_r * sc * 0.86), (lx * crown_r, ly * crown_r, z0 + lz * crown_r), mat)
    if accent_m:
        for ax, ay, az in [(-0.44, -0.26, 0.20), (0.36, -0.32, 0.14), (0.0, 0.20, 0.46), (-0.18, 0.32, 0.18), (0.44, 0.10, 0.24)]:
            b.sphere(crown_r * 0.20, (ax * crown_r, ay * crown_r, z0 + az * crown_r), accent_m)


def build_all():
    os.makedirs(os.path.dirname(KIT_OUT), exist_ok=True)
    studio_core.clear_scene()
    mats = ensure_palette()

    col_trees = ensure_collection("Trees")
    tree_species = [
        ("cherry-tree", "wood_dk", "blossom_cherry", "leaf_lush", "round"),
        ("wisteria-plane", "wood_lt", "leaf_lush", "wisteria", "round"),
        ("linden", "wood_md", "leaf_forest", "leaf_lush", "round"),
        ("cypress", "wood_dk", "leaf_cypress", None, "cypress"),
        ("apple-tree", "wood_md", "leaf_lush", "crimson", "round"),
        ("willow", "wood_dk", "olive", None, "willow"),
        ("olive", "wood_lt", "olive", None, "round"),
    ]
    for slug, bark_m, leaf_m, acc_m, style in tree_species:
        for sz, th, cr in [("small", 0.9, 0.62), ("large", 1.35, 0.92)]:
            b = AssetBuilder(f"foliage-{slug}-{sz}", mats, "foliage-tree", (1.6, 1.6))
            _tree(b, th, cr, bark_m, leaf_m, acc_m, style)
            b.build(col_trees)

    col_shrub = ensure_collection("Shrubs")
    for slug, m1, m2, box_shape in [
        ("boxwood-hedge", "leaf_forest", "leaf_lush", True),
        ("boxwood-round", "leaf_lush", "leaf_forest", False),
        ("flowering-shrub", "leaf_lush", "blossom_cherry", False),
        ("fern-cluster", "leaf_forest", "moss", False),
        ("lavender-bush", "olive", "wisteria", False),
        ("laurel-hedge", "leaf_cypress", "leaf_lush", True),
    ]:
        b = AssetBuilder(f"foliage-{slug}", mats, "foliage", (1.0, 1.0))
        if box_shape:
            b.box((0.92, 0.46, 0.56), (0, 0, 0.28), m1, bevel=0.05)
            b.box((0.80, 0.36, 0.14), (0, 0, 0.58), m2, bevel=0.03)
        else:
            b.sphere((0.40, 0.38, 0.32), (0, 0, 0.28), m1)
            b.sphere((0.26, 0.26, 0.22), (-0.18, -0.10, 0.36), m2)
            b.sphere((0.24, 0.24, 0.20), (0.18, 0.08, 0.32), m2)
        b.build(col_shrub)

    col_vines = ensure_collection("Vines")
    for slug, m1, m2 in [
        ("ivy-wall-drip", "leaf_forest", "leaf_lush"),
        ("ivy-corner", "leaf_lush", "moss"),
        ("wisteria-vine", "leaf_lush", "wisteria"),
        ("sump-weed-vine", "moss", "chem_glow"),
    ]:
        b = AssetBuilder(f"foliage-{slug}", mats, "foliage", (0.8, 0.8))
        # Natural cascading vine tendrils tapered toward the bottom (no boxy slab!)
        strands = [(-0.26, 0.92, 0.38), (-0.09, 0.96, 0.16), (0.09, 0.95, 0.24), (0.25, 0.90, 0.44)]
        for sx, top_z, bot_z in strands:
            b.cyl(0.02, 0.03, top_z - bot_z, (sx, 0, (top_z + bot_z) * 0.5), m1, segs=5)
            for k in range(5):
                pz = bot_z + (top_z - bot_z) * (k / 4.0)
                r = 0.09 + (k / 4.0) * 0.07
                b.sphere((r * 1.1, r * 0.8, r), (sx + ((k % 2 - 0.5) * 0.06), -0.04, pz), m2 if (k % 2 == 0) else m1)
        b.build(col_vines)

    col_fl = ensure_collection("Flowers")
    for slug, fl_m in [
        ("flower-rose", "crimson"), ("flower-sunflower", "gold_cloth"), ("flower-lavender", "wisteria"),
        ("flower-marigold", "ember_glow"), ("flower-bluebell", "cobalt"), ("flower-geranium", "blossom_cherry"),
        ("flower-daisy", "cream"), ("flower-clover", "emerald"),
    ]:
        b = AssetBuilder(f"foliage-{slug}", mats, "foliage", (0.8, 0.8))
        b.cyl(0.32, 0.34, 0.08, (0, 0, 0.04), "leaf_lush", segs=8)
        for fx, fy in [(-0.14, -0.10), (0.14, -0.08), (0.0, 0.12), (-0.06, 0.02), (0.12, 0.10)]:
            b.cyl(0.025, 0.025, 0.22, (fx, fy, 0.14), "leaf_forest", segs=5)
            b.sphere(0.085, (fx, fy, 0.26), fl_m)
        b.build(col_fl)

    col_pots = ensure_collection("Pots")
    for slug, pot_m, plant_m, fl_m, hang in [
        ("pot-terracotta-fern", "roof_terra", "leaf_lush", None, False),
        ("pot-brass-topiary", "brass", "leaf_forest", None, False),
        ("pot-sump-geranium", "roof_tin", "leaf_lush", "crimson", False),
        ("pot-olive-urn", "limestone", "olive", None, False),
        ("basket-hanging-pink", "wood_md", "leaf_lush", "blossom_cherry", True),
        ("basket-hanging-gold", "wood_md", "leaf_lush", "gold_cloth", True),
        ("planter-herbs", "wood_lt", "olive", "emerald", False),
        ("planter-flowers", "wood_md", "leaf_lush", "wisteria", False),
    ]:
        b = AssetBuilder(f"foliage-{slug}", mats, "foliage", (0.8, 0.8))
        z_base = 0.45 if hang else 0.0
        b.cyl(0.18, 0.24, 0.30, (0, 0, z_base + 0.15), pot_m, segs=8)
        if hang:
            b.cyl(0.02, 0.02, 0.45, (0, 0, z_base + 0.48), "iron", segs=5)
        b.sphere((0.24, 0.24, 0.22), (0, 0, z_base + 0.38), plant_m)
        if fl_m:
            b.sphere(0.10, (-0.10, -0.08, z_base + 0.50), fl_m)
            b.sphere(0.10, (0.12, 0.06, z_base + 0.48), fl_m)
        b.build(col_pots)

    col_tufts = ensure_collection("Tufts")
    for slug, m1, m2 in [
        ("grass-tuft-a", "leaf_lush", "leaf_forest"),
        ("grass-tuft-b", "leaf_forest", "olive"),
        ("moss-patch", "moss", "leaf_lush"),
        ("grate-weed", "iron", "moss"),
    ]:
        b = AssetBuilder(f"foliage-{slug}", mats, "foliage", (0.8, 0.8))
        if slug == "grate-weed":
            b.box((0.55, 0.55, 0.06), (0, 0, 0.03), m1)
            b.wedge((0.12, 0.12, 0.30), (0.08, 0, 0.05), m2)
        else:
            b.cyl(0.28, 0.30, 0.06, (0, 0, 0.03), m1, segs=8)
            for bx, ang in [(-0.10, -14), (0.0, 4), (0.11, 16)]:
                b.wedge((0.08, 0.08, 0.28), (bx, 0, 0.05), m2, rot_deg=(0, ang, 0))
        b.build(col_tufts)

    bpy.ops.wm.save_as_mainfile(filepath=KIT_OUT)
    print(f"[kit_foliage] saved {len(bpy.data.objects)} assets -> {KIT_OUT}")


if __name__ == "__main__":
    build_all()
