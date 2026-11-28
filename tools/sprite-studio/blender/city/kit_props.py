"""Generate kit_props.blend with 169 distinct street, market, workshop, canal, Sump, civic, and interior props [REQ-P14-08]."""

import os
import sys
import bpy

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from city_palette import AssetBuilder, ensure_collection, ensure_palette  # noqa: E402
import studio_core  # noqa: E402
from kit_props_interiors import build_civic_props, build_interior_furniture  # noqa: E402

KIT_OUT = os.path.join(CITY_DIR, "kit", "kit_props.blend")


def build_street_props(mats, col):
    def mk(pid, fp=(1.0, 1.0)):
        return AssetBuilder(pid, mats, "prop-street", fp)

    # 28 Street furniture models
    for pid, post_m, glow_m, dbl in [
        ("prop-lamp-brass-tall", "iron", "window_glow", False),
        ("prop-lamp-brass-double", "brass", "window_glow", True),
        ("prop-lamp-chem-post", "roof_tin", "chem_glow", False),
        ("prop-lamp-harbor", "wood_dk", "ember_glow", False),
    ]:
        b = mk(pid, (0.8, 1.4))
        b.cyl(0.11, 0.06, 0.22, (0, 0, 0.11), "stone_dk", segs=8)
        b.cyl(0.05, 0.04, 1.15, (0, 0, 0.68), post_m, segs=8)
        xs = (-0.20, 0.20) if dbl else (0.0,)
        if dbl:
            b.box((0.44, 0.05, 0.05), (0, 0, 1.24), "brass")
        for lx in xs:
            b.box((0.18, 0.18, 0.24), (lx, 0, 1.32), "brass", bevel=0.01)
            b.box((0.12, 0.12, 0.16), (lx, 0, 1.32), glow_m)
        b.build(col)

    for pid, m1, m2 in [("prop-lamp-brass-wall", "brass", "window_glow"), ("prop-lamp-chem-hanging", "roof_tin", "chem_glow"), ("prop-lamp-sconce-iron", "iron", "ember_glow")]:
        b = mk(pid, (0.7, 0.8))
        b.box((0.06, 0.26, 0.06), (0, -0.10, 0.65), "iron")
        b.box((0.18, 0.18, 0.24), (0, -0.20, 0.48), m1)
        b.box((0.12, 0.12, 0.16), (0, -0.20, 0.48), m2)
        b.build(col)

    for pid, seat_m, leg_m in [("prop-bench-oak", "wood_md", "wood_dk"), ("prop-bench-iron-scroll", "wood_lt", "iron"), ("prop-bench-stone", "limestone", "stone_md")]:
        b = mk(pid, (1.2, 0.8))
        b.box((1.05, 0.42, 0.08), (0, 0, 0.30), seat_m, bevel=0.01)
        b.box((1.05, 0.08, 0.36), (0, 0.18, 0.50), leg_m)
        for lx in (-0.42, 0.42):
            b.box((0.10, 0.40, 0.30), (lx, 0, 0.15), leg_m)
        b.build(col)

    for pid, m in [("prop-bollard-brass", "brass"), ("prop-bollard-iron", "iron")]:
        b = mk(pid, (0.6, 0.6))
        b.cyl(0.11, 0.09, 0.52, (0, 0, 0.26), m, segs=8)
        b.sphere(0.10, (0, 0, 0.54), m)
        b.build(col)

    for pid, arm_m in [("prop-signpost-fork", "wood_lt"), ("prop-signpost-guild", "cobalt")]:
        b = mk(pid, (0.8, 0.8))
        b.cyl(0.06, 0.05, 1.05, (0, 0, 0.525), "wood_dk", segs=8)
        b.box((0.52, 0.06, 0.14), (0.14, 0, 0.88), arm_m)
        b.box((0.46, 0.06, 0.14), (-0.12, 0, 0.70), arm_m)
        b.build(col)

    for pid, w in [("prop-notice-board", 0.96), ("prop-bounty-board", 1.10)]:
        b = mk(pid, (1.2, 0.8))
        for px in (-w * 0.42, w * 0.42):
            b.box((0.09, 0.09, 1.05), (px, 0, 0.525), "wood_dk")
        b.box((w, 0.08, 0.58), (0, 0, 0.72), "wood_md", bevel=0.01)
        for nx in (-0.24, 0.0, 0.24):
            b.box((0.16, 0.10, 0.22), (nx, -0.02, 0.74), "cream")
        b.gable(w + 0.14, 0.22, 0.16, (0, 0, 1.02), "roof_terra")
        b.build(col)

    for pid, m in [("prop-mailbox-brass", "brass"), ("prop-mailbox-post", "crimson")]:
        b = mk(pid, (0.7, 0.8))
        b.cyl(0.06, 0.06, 0.55, (0, 0, 0.275), "iron")
        b.box((0.30, 0.24, 0.36), (0, 0, 0.68), m, bevel=0.02)
        b.build(col)

    for pid, m in [("prop-trashbin-wood", "wood_md"), ("prop-trashbin-iron", "iron")]:
        b = mk(pid, (0.7, 0.7))
        b.cyl(0.20, 0.24, 0.48, (0, 0, 0.24), m, segs=10)
        b.build(col)

    b = mk("prop-water-pump", (0.9, 0.9))
    b.box((0.34, 0.34, 0.22), (0, 0, 0.11), "stone_md")
    b.cyl(0.11, 0.09, 0.62, (0, 0, 0.52), "iron")
    b.box((0.28, 0.06, 0.08), (-0.16, 0, 0.62), "brass", rot_deg=(0, 20, 0))
    b.build(col)

    b = mk("prop-fountain-clock-tower", (2.8, 2.8))
    b.cyl(1.32, 1.38, 0.16, (0, 0, 0.08), "stone_md", segs=8)
    b.cyl(1.20, 1.15, 0.24, (0, 0, 0.26), "limestone", segs=8)
    b.cyl(1.05, 1.05, 0.06, (0, 0, 0.39), "water", segs=8)
    b.cyl(0.30, 0.22, 0.62, (0, 0, 0.66), "stone_lt", segs=8)
    b.cyl(0.72, 0.52, 0.18, (0, 0, 0.88), "limestone", segs=8)
    b.cyl(0.60, 0.60, 0.06, (0, 0, 0.94), "water", segs=8)
    b.cyl(0.24, 0.20, 0.52, (0, 0, 1.18), "stone_lt", segs=8)
    for sx, sy in [(-0.30, 0), (0.30, 0), (0, -0.30), (0, 0.30)]:
        b.box((0.18, 0.10, 0.08), (sx * 0.75, sy * 0.75, 1.10), "brass")
    b.box((0.46, 0.46, 0.42), (0, 0, 1.56), "brass", bevel=0.02)
    b.cyl(0.17, 0.17, 0.50, (0, 0, 1.56), "cream", segs=12, rot_deg=(90, 0, 0))
    b.cyl(0.17, 0.17, 0.50, (0, 0, 1.56), "cream", segs=12, rot_deg=(0, 90, 0))
    b.cyl(0.32, 0.04, 0.34, (0, 0, 1.94), "copper", segs=8)
    b.sphere(0.08, (0, 0, 2.12), "brass")
    b.build(col)

    for pid, r in [("prop-fountain-civic", 0.95), ("prop-fountain-garden", 0.75)]:
        b = mk(pid, (2.2, 2.2))
        b.cyl(r, r * 0.96, 0.32, (0, 0, 0.16), "limestone", segs=14)
        b.cyl(r * 0.84, r * 0.84, 0.06, (0, 0, 0.30), "water", segs=14)
        b.cyl(0.24, 0.16, 0.55, (0, 0, 0.62), "stone_lt", segs=10)
        b.build(col)

    for pid, acc in [("prop-statue-founder", "brass"), ("prop-statue-knight", "iron")]:
        b = mk(pid, (1.0, 1.0))
        b.box((0.58, 0.58, 0.42), (0, 0, 0.21), "limestone", bevel=0.02)
        b.cyl(0.16, 0.12, 0.68, (0, 0, 0.76), "stone_lt")
        b.sphere(0.14, (0, 0, 1.18), acc)
        b.build(col)

    b = mk("prop-gazebo-copper", (2.0, 2.0))
    b.cyl(0.95, 0.95, 0.12, (0, 0, 0.06), "limestone", segs=8)
    for gx, gy in [(-0.7, -0.7), (0.7, -0.7), (-0.7, 0.7), (0.7, 0.7)]:
        b.cyl(0.06, 0.06, 1.15, (gx, gy, 0.68), "cream", segs=6)
    b.cyl(1.12, 0.04, 0.76, (0, 0, 1.62), "roof_copper", segs=8)
    b.build(col)

    b = mk("prop-arbor-wisteria", (1.6, 1.2))
    for gx in (-0.62, 0.62):
        b.box((0.12, 0.12, 1.22), (gx, 0, 0.61), "wood_dk")
    b.box((1.42, 0.56, 0.14), (0, 0, 1.24), "wisteria")
    b.build(col)


def build_market_props(mats, col):
    def mk(pid, fp=(1.0, 1.0)):
        return AssetBuilder(pid, mats, "prop-market", fp)

    # 27 Market models
    for slug, cm, gm in [
        ("bakery", "crimson", "straw"), ("florist", "emerald", "blossom_cherry"),
        ("spices", "gold_cloth", "ember_glow"), ("cloth", "cobalt", "plum"),
        ("hardware", "roof_slate", "iron"), ("books", "plum", "cream"),
    ]:
        b = mk(f"prop-stall-{slug}", (1.6, 1.2))
        b.box((1.35, 0.72, 0.48), (0, 0, 0.24), "wood_md", bevel=0.01)
        b.box((1.12, 0.52, 0.14), (0, -0.02, 0.54), gm)
        for px in (-0.60, 0.60):
            b.box((0.08, 0.08, 1.05), (px, 0.24, 0.52), "wood_dk")
        b.wedge((1.42, 0.82, 0.28), (0, -0.04, 0.98), cm)
        b.build(col)

    for slug, mat, roof in [("wood", "wood_md", False), ("florist", "emerald", False), ("handbarrow", "wood_lt", False), ("covered", "wood_dk", True)]:
        b = mk(f"prop-cart-{slug}", (1.4, 1.0))
        b.box((1.10, 0.64, 0.34), (0, 0, 0.36), mat, bevel=0.01)
        for wx in (-0.34, 0.34):
            b.cyl(0.20, 0.20, 0.07, (wx, -0.34, 0.20), "wood_dk", segs=10, rot_deg=(90, 0, 0))
            b.cyl(0.20, 0.20, 0.07, (wx, 0.34, 0.20), "wood_dk", segs=10, rot_deg=(90, 0, 0))
        if roof:
            b.cyl(0.36, 0.36, 1.05, (0, 0, 0.68), "cream", segs=10, rot_deg=(0, 90, 0))
        b.build(col)

    for slug, item_m in [("apples", "crimson"), ("turnips", "wisteria"), ("citrus", "gold_cloth"), ("wine", "plum"), ("pottery", "roof_terra"), ("bread", "straw")]:
        b = mk(f"prop-crate-{slug}", (0.8, 0.8))
        b.box((0.54, 0.44, 0.32), (0, 0, 0.16), "wood_md", bevel=0.008)
        for ix in (-0.12, 0.12):
            b.sphere(0.11, (ix, 0, 0.35), item_m)
        b.build(col)

    for slug, fl_m in [("rose", "crimson"), ("lavender", "wisteria"), ("daisy", "cream")]:
        b = mk(f"prop-flower-bucket-{slug}", (0.7, 0.7))
        b.cyl(0.15, 0.20, 0.30, (0, 0, 0.15), "copper", segs=9)
        b.sphere((0.20, 0.20, 0.18), (0, 0, 0.38), fl_m)
        b.build(col)

    for pid, gm, style in [
        ("prop-bread-basket", "straw", "pile"), ("prop-fish-tray", "roof_slate", "flat"),
        ("prop-spice-sacks", "cream", "sack"), ("prop-garlic-braid", "cream", "hang"),
        ("prop-scale-brass", "brass", "scale"),
    ]:
        b = mk(pid, (0.8, 0.8))
        if style == "sack":
            b.sphere((0.20, 0.18, 0.26), (-0.12, 0, 0.24), gm)
            b.sphere((0.18, 0.18, 0.22), (0.14, 0, 0.20), "gold_cloth")
        elif style == "scale":
            b.cyl(0.12, 0.04, 0.42, (0, 0, 0.21), "brass")
            b.box((0.46, 0.05, 0.05), (0, 0, 0.42), "brass")
            b.cyl(0.11, 0.08, 0.06, (-0.20, 0, 0.28), "brass")
            b.cyl(0.11, 0.08, 0.06, (0.20, 0, 0.28), "brass")
        elif style == "hang":
            b.box((0.46, 0.06, 0.06), (0, 0, 0.62), "wood_dk")
            for gx in (-0.14, 0.14):
                b.cyl(0.08, 0.03, 0.34, (gx, 0, 0.42), gm)
        else:
            b.box((0.60, 0.42, 0.18), (0, 0, 0.12), "wood_lt")
            b.sphere((0.22, 0.14, 0.10), (0, 0, 0.24), gm)
        b.build(col)

    for pid, cols in [
        ("prop-bunting-festive", ["crimson", "gold_cloth", "emerald", "cobalt"]),
        ("prop-bunting-market", ["crimson", "cream", "crimson", "cream"]),
        ("prop-bunting-lanterns", ["window_glow", "ember_glow", "window_glow", "ember_glow"]),
    ]:
        b = mk(pid, (1.4, 0.6))
        b.box((1.24, 0.03, 0.03), (0, 0, 0.85), "wood_dk")
        for k, cm in enumerate(cols):
            b.wedge((0.22, 0.05, 0.22), (-0.42 + k * 0.28, 0, 0.64), cm, rot_deg=(180, 0, 0))
        b.build(col)


def build_workshop_canal_sump(mats, col_w, col_c, col_s):
    # 16 Workshop props
    def mkw(pid, fp=(1.0, 1.0)):
        return AssetBuilder(pid, mats, "prop-workshop", fp)

    b = mkw("prop-anvil-iron")
    b.cyl(0.24, 0.22, 0.32, (0, 0, 0.16), "wood_dk", segs=10)
    b.box((0.52, 0.26, 0.24), (0, 0, 0.44), "iron", bevel=0.015)
    b.build(col_w)

    b = mkw("prop-grindstone")
    b.box((0.46, 0.32, 0.34), (0, 0, 0.17), "wood_dk")
    b.cyl(0.24, 0.24, 0.12, (0, 0, 0.42), "stone_lt", segs=12, rot_deg=(0, 90, 0))
    b.build(col_w)

    for pid, col_m in [("prop-lumber-stack-a", "wood_lt"), ("prop-lumber-stack-b", "wood_md"), ("prop-pipe-bundle", "copper")]:
        b = mkw(pid, (1.2, 0.9))
        for lz in (0.10, 0.24):
            for ly in (-0.12, 0.12):
                b.cyl(0.08, 0.08, 0.96, (0, ly, lz), col_m, rot_deg=(0, 90, 0))
        b.build(col_w)

    for pid, gm in [("prop-gear-pile-brass", "brass"), ("prop-gear-pile-iron", "iron")]:
        b = mkw(pid)
        b.cyl(0.28, 0.28, 0.08, (-0.06, 0, 0.04), gm, segs=10)
        b.cyl(0.22, 0.22, 0.08, (0.10, -0.04, 0.14), gm, segs=10, rot_deg=(24, 0, 0))
        b.build(col_w)

    for pid, cm in [("prop-dye-rack-plum", "plum"), ("prop-dye-rack-teal", "roof_copper")]:
        b = mkw(pid, (1.1, 0.9))
        for rx in (-0.40, 0.40):
            b.box((0.08, 0.08, 0.96), (rx, 0, 0.48), "wood_dk")
        b.box((0.92, 0.06, 0.06), (0, 0, 0.92), "wood_dk")
        b.box((0.68, 0.04, 0.56), (0, -0.02, 0.58), cm)
        b.build(col_w)

    for pid, m1, m2 in [("prop-barrel-oak", "wood_md", "iron"), ("prop-barrel-ironbound", "wood_dk", "iron"), ("prop-barrel-ale", "wood_lt", "brass")]:
        b = mkw(pid, (0.8, 0.8))
        b.cyl(0.24, 0.24, 0.54, (0, 0, 0.27), m1, segs=10)
        b.cyl(0.26, 0.26, 0.06, (0, 0, 0.14), m2, segs=10)
        b.cyl(0.26, 0.26, 0.06, (0, 0, 0.42), m2, segs=10)
        b.build(col_w)

    b = mkw("prop-toolboard")
    b.box((0.86, 0.08, 0.64), (0, 0, 0.58), "wood_dk")
    for tx in (-0.22, 0.0, 0.22):
        b.box((0.06, 0.10, 0.38), (tx, -0.03, 0.58), "iron")
    b.build(col_w)

    for pid, cm in [("prop-coal-heap", "brick_soot"), ("prop-crate-ore", "iron"), ("prop-crate-parts", "brass")]:
        b = mkw(pid, (0.9, 0.9))
        if pid == "prop-coal-heap":
            b.sphere((0.40, 0.36, 0.24), (0, 0, 0.14), cm)
        else:
            b.box((0.56, 0.46, 0.36), (0, 0, 0.18), "wood_dk")
            b.sphere(0.14, (0, 0, 0.38), cm)
        b.build(col_w)

    # 16 Canal & dock props
    def mkc(pid, fp=(1.2, 1.0)):
        return AssetBuilder(pid, mats, "prop-canal", fp)

    for pid, w, hull_m, cabin in [
        ("prop-boat-skiff", 1.5, "wood_md", False),
        ("prop-boat-barge", 2.0, "wood_dk", True),
        ("prop-boat-launch", 1.6, "brass", True),
        ("prop-boat-drifting", 1.4, "wood_lt", False),
    ]:
        b = mkc(pid, (2.2, 1.2))
        b.box((w, 0.64, 0.28), (0, 0, 0.16), hull_m, bevel=0.04)
        b.wedge((0.42, 0.64, 0.28), (-w * 0.5 - 0.16, 0, 0.04), hull_m, rot_deg=(0, 0, 90))
        if cabin:
            b.box((0.68, 0.46, 0.34), (0.14, 0, 0.44), "cream", bevel=0.01)
            b.box((0.72, 0.50, 0.08), (0.14, 0, 0.62), "roof_terra")
        b.build(col_c)

    for pid, mat in [("prop-mooring-post-wood", "wood_dk"), ("prop-mooring-post-iron", "iron")]:
        b = mkc(pid, (0.7, 0.7))
        b.cyl(0.12, 0.10, 0.58, (0, 0, 0.29), mat, segs=8)
        b.cyl(0.16, 0.16, 0.08, (0, 0, 0.22), "straw", segs=8)
        b.build(col_c)

    b = mkc("prop-rope-coil", (0.7, 0.7))
    b.cyl(0.24, 0.22, 0.14, (0, 0, 0.07), "straw", segs=12)
    b.build(col_c)

    b = mkc("prop-lilypad-cluster", (0.9, 0.9))
    for lx, ly in [(-0.18, -0.10), (0.14, -0.06), (0.0, 0.16)]:
        b.cyl(0.14, 0.14, 0.03, (lx, ly, 0.02), "leaf_lush", segs=10)
    b.sphere(0.06, (0.14, -0.06, 0.06), "blossom_cherry")
    b.build(col_c)

    for pid, h, fl in [("prop-reeds-tall", 0.75, True), ("prop-reeds-short", 0.48, False), ("prop-reeds-flowering", 0.66, True)]:
        b = mkc(pid, (0.8, 0.8))
        for rx, ry in [(-0.12, -0.06), (0.06, 0.08), (0.14, -0.08)]:
            b.cyl(0.025, 0.02, h, (rx, ry, h * 0.5), "olive", segs=6)
            if fl:
                b.cyl(0.04, 0.04, 0.12, (rx, ry, h - 0.06), "wood_md", segs=6)
        b.build(col_c)

    b = mkc("prop-lock-gate", (1.6, 1.0))
    b.box((1.35, 0.22, 0.90), (0, 0, 0.45), "wood_dk", bevel=0.01)
    b.box((1.40, 0.26, 0.12), (0, 0, 0.76), "iron")
    b.cyl(0.16, 0.16, 0.10, (0, -0.16, 0.76), "brass", segs=8, rot_deg=(90, 0, 0))
    b.build(col_c)

    b = mkc("prop-dock-ladder", (0.7, 0.7))
    for lx in (-0.18, 0.18):
        b.box((0.06, 0.06, 0.90), (lx, 0, 0.45), "wood_md")
    for lz in (0.20, 0.44, 0.68):
        b.box((0.36, 0.06, 0.05), (0, 0, lz), "wood_lt")
    b.build(col_c)

    b = mkc("prop-fishing-net", (1.0, 0.9))
    b.box((0.76, 0.54, 0.12), (0, 0, 0.06), "straw")
    b.sphere((0.18, 0.18, 0.16), (-0.16, 0, 0.16), "roof_copper")
    b.build(col_c)

    for pid, g in [("prop-buoy-brass", "ember_glow"), ("prop-buoy-bell", "brass")]:
        b = mkc(pid, (0.8, 0.8))
        b.cyl(0.22, 0.10, 0.56, (0, 0, 0.28), "crimson", segs=10)
        b.sphere(0.09, (0, 0, 0.60), g)
        b.build(col_c)

    # 25 Sump props
    def mks(pid, fp=(1.0, 1.0)):
        return AssetBuilder(pid, mats, "prop-sump", fp)

    for pslug, rot in [
        ("pipe-elbow", (0, 0, 0)), ("pipe-straight", (0, 90, 0)), ("pipe-tee", (0, 0, 0)),
        ("pipe-valve", (0, 90, 0)), ("pipe-chimney", (0, 0, 0)), ("pipe-arched", (0, 0, 0)),
    ]:
        b = mks(f"prop-{pslug}")
        b.cyl(0.14, 0.14, 0.85, (0, 0, 0.42), "copper", segs=8, rot_deg=rot)
        b.cyl(0.18, 0.18, 0.12, (0, 0, 0.42), "iron", segs=8, rot_deg=rot)
        if pslug == "pipe-valve":
            b.cyl(0.16, 0.16, 0.05, (0, -0.18, 0.42), "crimson", segs=8, rot_deg=(90, 0, 0))
        b.build(col_s)

    for pid, gm in [("prop-steam-vent-grate", "cream"), ("prop-steam-vent-stack", "iron"), ("prop-drain-grate", "stone_dk")]:
        b = mks(pid, (0.9, 0.9))
        b.box((0.76, 0.76, 0.08), (0, 0, 0.04), "iron")
        for gx in (-0.22, 0.0, 0.22):
            b.box((0.06, 0.64, 0.10), (gx, 0, 0.05), gm)
        if pid == "prop-steam-vent-stack":
            b.cyl(0.16, 0.14, 0.64, (0, 0, 0.36), "roof_tin")
        b.build(col_s)

    for pid, bm in [("prop-chem-barrel-teal", "chem_glow"), ("prop-chem-barrel-rusted", "roof_terra")]:
        b = mks(pid, (0.8, 0.8))
        b.cyl(0.24, 0.24, 0.54, (0, 0, 0.27), "roof_tin", segs=10)
        b.cyl(0.25, 0.25, 0.10, (0, 0, 0.28), bm, segs=10)
        b.build(col_s)

    b = mks("prop-broken-cart", (1.2, 1.0))
    b.box((0.92, 0.56, 0.28), (0, 0, 0.22), "boards_sump", rot_deg=(0, 14, 6))
    b.cyl(0.20, 0.20, 0.07, (-0.30, -0.28, 0.20), "wood_dk", segs=10, rot_deg=(90, 0, 0))
    b.build(col_s)

    for pid in ("prop-sump-crates-a", "prop-sump-crates-b"):
        b = mks(pid)
        b.box((0.46, 0.42, 0.36), (-0.12, 0, 0.18), "boards_sump")
        b.box((0.36, 0.34, 0.30), (0.16, -0.06, 0.34), "wood_dk", rot_deg=(0, 0, 18))
        b.build(col_s)

    for pid, pm in [("prop-puddle-mud", "soil"), ("prop-puddle-oil", "stone_dk"), ("prop-puddle-chem", "chem_glow")]:
        b = mks(pid, (1.0, 0.8))
        b.cyl(0.38, 0.38, 0.02, (0, 0, 0.01), pm, segs=12)
        b.build(col_s)

    for pid, gm in [("prop-graffiti-gear", "chem_glow"), ("prop-graffiti-moth", "blossom_cherry"), ("prop-graffiti-arrows", "gold_cloth"), ("prop-graffiti-crown", "crimson")]:
        b = mks(pid, (0.8, 0.6))
        b.box((0.58, 0.04, 0.46), (0, 0, 0.52), "brick_soot")
        b.cyl(0.16, 0.16, 0.06, (0, -0.02, 0.52), gm, segs=8, rot_deg=(90, 0, 0))
        b.build(col_s)

    for pid, cols in [("prop-laundry-line-a", ["cream", "cobalt", "crimson"]), ("prop-laundry-line-b", ["straw", "plum", "cream"]), ("prop-laundry-line-c", ["emerald", "cream", "gold_cloth"])]:
        b = mks(pid, (1.3, 0.6))
        b.box((1.16, 0.03, 0.03), (0, 0, 0.88), "wood_dk")
        for k, cm in enumerate(cols):
            b.box((0.24, 0.04, 0.36), (-0.34 + k * 0.34, 0, 0.68), cm)
        b.build(col_s)

    b = mks("prop-rat-hole", (0.6, 0.6))
    b.cyl(0.16, 0.16, 0.10, (0, 0, 0.14), "stone_dk", segs=8, rot_deg=(90, 0, 0))
    b.build(col_s)


def build_all():
    os.makedirs(os.path.dirname(KIT_OUT), exist_ok=True)
    studio_core.clear_scene()
    mats = ensure_palette()
    build_street_props(mats, ensure_collection("Street"))
    build_market_props(mats, ensure_collection("Market"))
    build_workshop_canal_sump(mats, ensure_collection("Workshop"), ensure_collection("Canal"), ensure_collection("Sump"))
    build_civic_props(mats, ensure_collection("Civic"))
    build_interior_furniture(mats, ensure_collection("Interiors"))
    bpy.ops.wm.save_as_mainfile(filepath=KIT_OUT)
    print(f"[kit_props] saved {len(bpy.data.objects)} assets -> {KIT_OUT}")


if __name__ == "__main__":
    build_all()
