"""Generate kit_architecture.blend with 150+ Piltover & Sump architectural modules [REQ-P14-08]."""

import math
import os
import sys
import bpy

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from city_palette import AssetBuilder, ensure_collection, ensure_palette  # noqa: E402
import studio_core  # noqa: E402

KIT_OUT = os.path.join(CITY_DIR, "kit", "kit_architecture.blend")

WALL_SPECS = [
    ("plaster-timber", "plaster_warm", "wood_dk"),
    ("red-brick", "brick_red", "limestone"),
    ("dressed-limestone", "limestone", "stone_md"),
    ("soot-brick", "brick_soot", "iron"),
    ("weathered-boards", "boards_sump", "wood_dk"),
    ("copper-clad", "copper", "brass"),
]

ROOF_MAT_KEYS = {
    "terracotta": ("roof_terra", "stone_lt"),
    "blue-slate": ("roof_slate", "iron"),
    "copper-verdigris": ("roof_copper", "brass"),
    "wood-shingle": ("roof_shingle", "wood_dk"),
    "patched-tin": ("roof_tin", "copper"),
}


def build_walls(mats, col):
    for slug, main_m, trim_m in WALL_SPECS:
        # 1. Straight wall (1.0 x 0.25 x 1.2)
        b = AssetBuilder(f"wall-{slug}-straight", mats, "wall", (1.0, 1.0))
        b.box((1.0, 0.24, 1.2), (0, 0, 0.6), main_m, bevel=0.01)
        b.box((1.02, 0.28, 0.14), (0, 0, 0.07), "stone_md", bevel=0.008)
        b.box((1.02, 0.27, 0.08), (0, 0, 1.16), trim_m, bevel=0.005)
        b.box((0.08, 0.27, 1.1), (-0.42, 0, 0.6), trim_m)
        b.box((0.08, 0.27, 1.1), (0.42, 0, 0.6), trim_m)
        b.build(col)

        # 2. Outer corner
        b = AssetBuilder(f"wall-{slug}-corner-out", mats, "wall", (1.0, 1.0))
        b.box((0.65, 0.24, 1.2), (-0.175, 0.2, 0.6), main_m)
        b.box((0.24, 0.65, 1.2), (0.2, -0.175, 0.6), main_m)
        b.box((0.30, 0.30, 1.24), (0.2, 0.2, 0.62), trim_m, bevel=0.015)
        b.box((0.34, 0.34, 0.16), (0.2, 0.2, 0.08), "stone_md")
        b.build(col)

        # 3. Inner corner
        b = AssetBuilder(f"wall-{slug}-corner-in", mats, "wall", (1.0, 1.0))
        b.box((0.65, 0.24, 1.2), (0.175, -0.2, 0.6), main_m)
        b.box((0.24, 0.65, 1.2), (-0.2, 0.175, 0.6), main_m)
        b.box((0.28, 0.28, 1.22), (-0.2, -0.2, 0.61), trim_m, bevel=0.01)
        b.build(col)

        # 4. Dressed stone plinth
        b = AssetBuilder(f"wall-{slug}-plinth", mats, "wall", (1.0, 1.0))
        b.box((1.02, 0.34, 0.36), (0, 0, 0.18), "stone_md", bevel=0.012)
        b.box((1.06, 0.38, 0.08), (0, 0, 0.34), trim_m, bevel=0.006)
        b.build(col)

        # 5. Upper floor overhang jetty + brackets
        b = AssetBuilder(f"wall-{slug}-jetty", mats, "wall", (1.0, 1.0))
        b.box((1.0, 0.36, 1.05), (0, -0.06, 0.72), main_m, bevel=0.01)
        b.box((1.04, 0.40, 0.10), (0, -0.06, 0.24), trim_m)
        for bx in (-0.36, 0.0, 0.36):
            b.wedge((0.08, 0.16, 0.18), (bx, -0.20, 0.06), trim_m, rot_deg=(0, 0, 180))
        b.build(col)

        # 6. End cap pilaster
        b = AssetBuilder(f"wall-{slug}-end-cap", mats, "wall", (1.0, 1.0))
        b.box((0.30, 0.32, 1.25), (0, 0, 0.625), trim_m, bevel=0.015)
        b.box((0.36, 0.38, 0.14), (0, 0, 1.24), "stone_lt", bevel=0.01)
        b.build(col)


def build_roofs(mats, col):
    for rmat, (main_m, trim_m) in ROOF_MAT_KEYS.items():
        # gable
        b = AssetBuilder(f"roof-gable-{rmat}", mats, "roof", (1.6, 1.2))
        b.gable(1.45, 1.25, 0.75, (0, 0, 0.08), main_m)
        b.box((1.52, 0.08, 0.10), (0, 0, 0.84), trim_m)
        b.build(col)

        # hip
        b = AssetBuilder(f"roof-hip-{rmat}", mats, "roof", (1.6, 1.2))
        b.hip(1.45, 1.25, 0.72, (0, 0, 0.08), main_m, inset=0.4)
        b.box((0.68, 0.08, 0.08), (0, 0, 0.80), trim_m)
        b.build(col)

        # mansard
        b = AssetBuilder(f"roof-mansard-{rmat}", mats, "roof", (1.6, 1.2))
        b.hip(1.45, 1.25, 0.56, (0, 0, 0.06), main_m, inset=0.22)
        b.box((1.06, 0.84, 0.14), (0, 0, 0.62), trim_m, bevel=0.01)
        b.build(col)

        # cone-turret
        b = AssetBuilder(f"roof-cone-turret-{rmat}", mats, "roof", (1.2, 1.2))
        b.cyl(0.62, 0.03, 1.05, (0, 0, 0.58), main_m, segs=12)
        b.cyl(0.66, 0.66, 0.08, (0, 0, 0.08), trim_m, segs=12)
        b.sphere(0.08, (0, 0, 1.14), "brass")
        b.build(col)

        # sawtooth-skylight
        b = AssetBuilder(f"roof-sawtooth-skylight-{rmat}", mats, "roof", (1.6, 1.2))
        for sy in (-0.30, 0.30):
            b.wedge((1.42, 0.58, 0.55), (0, sy, 0.06), main_m)
            b.box((1.34, 0.04, 0.42), (0, sy + 0.28, 0.34), "window_glow")
        b.build(col)

        # flat-parapet
        b = AssetBuilder(f"roof-flat-parapet-{rmat}", mats, "roof", (1.6, 1.2))
        b.box((1.42, 1.22, 0.12), (0, 0, 0.10), main_m)
        for py in (-0.56, 0.56):
            b.box((1.46, 0.10, 0.26), (0, py, 0.24), trim_m, bevel=0.01)
        for px in (-0.68, 0.68):
            b.box((0.10, 1.22, 0.26), (px, 0, 0.24), trim_m, bevel=0.01)
        b.box((0.6, 0.4, 0.12), (0, 0, 0.22), "leaf_lush")
        b.build(col)

        # lean-to
        b = AssetBuilder(f"roof-lean-to-{rmat}", mats, "roof", (1.4, 1.2))
        b.wedge((1.40, 1.15, 0.62), (0, 0, 0.06), main_m)
        b.box((1.44, 0.08, 0.08), (0, 0.56, 0.68), trim_m)
        b.build(col)


def _add_window_base(b, w, h, frame_m="wood_dk", pane_m="window_glow"):
    b.box((w + 0.12, 0.10, h + 0.12), (0, 0, 0.56), frame_m, bevel=0.01)
    b.box((w, 0.11, h), (0, -0.01, 0.56), pane_m)
    b.box((w + 0.18, 0.16, 0.07), (0, -0.04, 0.56 - h * 0.5 - 0.04), "limestone", bevel=0.008)


def build_windows(mats, col):
    specs = [
        ("window-shuttered", 0.55, 0.65, "wood_dk", "window_glow", "shutter"),
        ("window-leaded", 0.58, 0.72, "iron", "window_glow", "diamond"),
        ("window-stained-round", 0.62, 0.62, "brass", "stained_gold", "round"),
        ("window-bay", 0.82, 0.72, "wood_md", "window_glow", "bay"),
        ("window-dormer", 0.56, 0.60, "wood_dk", "window_glow", "dormer"),
        ("window-oriel", 0.66, 0.78, "brass", "window_glow", "oriel"),
        ("window-arched", 0.54, 0.78, "limestone", "stained_teal", "arch"),
        ("window-shop-display", 0.96, 0.76, "wood_md", "window_glow", "bay"),
        ("window-barred", 0.52, 0.56, "iron", "glass_dark", "bars"),
        ("window-porthole", 0.52, 0.52, "copper", "chem_glow", "round"),
        ("window-skylight", 0.74, 0.54, "iron", "window_glow", "tilt"),
        ("window-boarded", 0.54, 0.64, "boards_sump", "glass_dark", "boards"),
        ("window-attic", 0.44, 0.44, "wood_dk", "window_glow", "diamond"),
        ("window-tall-civic", 0.58, 0.96, "limestone", "stained_gold", "arch"),
    ]
    for wid, w, h, frame_m, pane_m, mode in specs:
        b = AssetBuilder(wid, mats, "window", (1.0, 0.6))
        if mode == "round":
            b.cyl(w * 0.54, w * 0.54, 0.12, (0, 0, 0.56), frame_m, segs=12, rot_deg=(90, 0, 0))
            b.cyl(w * 0.44, w * 0.44, 0.13, (0, -0.01, 0.56), pane_m, segs=12, rot_deg=(90, 0, 0))
            b.box((0.05, 0.15, w * 0.88), (0, -0.015, 0.56), frame_m)
        elif mode == "tilt":
            b.box((w + 0.10, h + 0.10, 0.14), (0, 0, 0.35), frame_m, rot_deg=(35, 0, 0))
            b.box((w, h, 0.15), (0, -0.01, 0.36), pane_m, rot_deg=(35, 0, 0))
        else:
            _add_window_base(b, w, h, frame_m, pane_m)
            b.box((0.04, 0.13, h), (0, -0.015, 0.56), frame_m)
            b.box((w, 0.13, 0.04), (0, -0.015, 0.56), frame_m)
        if mode == "shutter":
            for sx in (-w * 0.5 - 0.14, w * 0.5 + 0.14):
                b.box((0.18, 0.07, h + 0.04), (sx, -0.03, 0.56), "emerald")
        elif mode == "bay":
            b.box((w + 0.16, 0.24, h + 0.08), (0, -0.10, 0.56), frame_m, bevel=0.01)
            b.box((w, 0.25, h - 0.06), (0, -0.11, 0.56), pane_m)
            b.hip(w + 0.24, 0.34, 0.20, (0, -0.10, 0.56 + h * 0.5 + 0.02), "roof_copper", inset=0.08)
        elif mode == "dormer":
            b.box((w + 0.16, 0.36, h + 0.08), (0, 0.14, 0.56), "plaster_warm")
            b.gable(w + 0.24, 0.44, 0.28, (0, 0.14, 0.56 + h * 0.5 + 0.02), "roof_slate", rot_deg=(0, 0, 90))
        elif mode == "oriel":
            b.wedge((w + 0.16, 0.22, 0.22), (0, -0.08, 0.56 - h * 0.5 - 0.20), "stone_md", rot_deg=(180, 0, 0))
            b.box((w, 0.18, h), (0, -0.08, 0.56), frame_m)
            b.box((w - 0.10, 0.20, h - 0.08), (0, -0.09, 0.56), pane_m)
        elif mode == "arch":
            b.cyl(w * 0.5 + 0.06, w * 0.5 + 0.06, 0.10, (0, 0, 0.56 + h * 0.45), frame_m, segs=10, rot_deg=(90, 0, 0))
        elif mode == "bars":
            for bx in (-0.16, 0.0, 0.16):
                b.box((0.03, 0.14, h), (bx, -0.02, 0.56), "iron")
        elif mode == "boards":
            b.box((w + 0.18, 0.06, 0.11), (0, -0.06, 0.46), "wood_md", rot_deg=(0, 14, 0))
            b.box((w + 0.18, 0.06, 0.11), (0, -0.06, 0.68), "wood_dk", rot_deg=(0, -12, 0))
        b.build(col)


def build_doors(mats, col):
    # Doors are 1.35m tall (~1.35x player height) with base sitting cleanly at z = 0.0!
    specs = [
        ("door-plain-oak", 0.68, 1.28, "wood_md", "stone_md", "plain"),
        ("door-studded", 0.72, 1.32, "wood_dk", "iron", "studs"),
        ("door-double-civic", 1.04, 1.44, "wood_dk", "limestone", "double"),
        ("door-shop-glass", 0.78, 1.34, "emerald", "wood_lt", "glass"),
        ("door-arched", 0.74, 1.36, "wood_md", "limestone", "arch"),
        ("door-stable-split", 0.74, 1.30, "wood_lt", "iron", "split"),
        ("door-iron-vault", 0.80, 1.38, "iron", "brass", "vault"),
        ("door-boarded", 0.70, 1.28, "wood_dk", "boards_sump", "boarded"),
        ("door-sump-metal", 0.72, 1.30, "roof_tin", "brick_soot", "metal"),
        ("door-cellar-hatch", 0.92, 0.34, "wood_dk", "stone_dk", "hatch"),
        ("door-tavern-double", 1.00, 1.38, "crimson", "brass", "double"),
        ("door-garden-gate", 0.84, 1.16, "iron", "limestone", "gate"),
    ]
    for did, w, h, body_m, frame_m, style in specs:
        b = AssetBuilder(did, mats, "door", (1.0, 0.8))
        if style == "hatch":
            b.box((w + 0.16, 0.86, 0.14), (0, 0, 0.07), frame_m, bevel=0.01)
            b.wedge((w, 0.76, 0.24), (0, 0, 0.10), body_m)
            b.box((0.05, 0.78, 0.26), (0, 0, 0.10), "iron")
        elif style == "gate":
            b.box((0.18, 0.22, h), (-w * 0.5, 0, h * 0.5), frame_m, bevel=0.015)
            b.box((0.18, 0.22, h), (w * 0.5, 0, h * 0.5), frame_m, bevel=0.015)
            for gx in (-0.26, -0.12, 0.0, 0.12, 0.26):
                b.box((0.04, 0.05, h * 0.88), (gx, 0, h * 0.46), body_m)
            b.box((w - 0.1, 0.07, 0.06), (0, 0, 0.55), "brass")
        else:
            b.box((w + 0.16, 0.18, 0.08), (0, -0.02, 0.04), "stone_lt", bevel=0.008)
            b.box((w + 0.14, 0.16, h), (0, 0, h * 0.5), frame_m, bevel=0.01)
            b.box((w, 0.18, h - 0.08), (0, -0.01, h * 0.5 - 0.02), body_m)
            b.sphere(0.045, (w * 0.30, -0.11, h * 0.44), "brass")
            if style == "double":
                b.box((0.04, 0.20, h - 0.08), (0, -0.015, h * 0.5), "brass")
                b.sphere(0.045, (-w * 0.22, -0.11, h * 0.44), "brass")
            elif style == "glass":
                b.box((w * 0.62, 0.20, h * 0.44), (0, -0.02, h * 0.68), "window_glow")
            elif style == "arch":
                b.cyl(w * 0.52, w * 0.52, 0.16, (0, 0, h), frame_m, segs=10, rot_deg=(90, 0, 0))
            elif style == "split":
                b.box((w + 0.02, 0.20, 0.05), (0, -0.02, h * 0.52), frame_m)
            elif style == "vault":
                b.cyl(0.20, 0.20, 0.22, (0, -0.02, h * 0.52), "brass", segs=8, rot_deg=(90, 0, 0))
            elif style == "boarded":
                b.box((w + 0.22, 0.06, 0.11), (0, -0.12, h * 0.36), "boards_sump", rot_deg=(0, 12, 0))
                b.box((w + 0.22, 0.06, 0.11), (0, -0.12, h * 0.68), "boards_sump", rot_deg=(0, -10, 0))
            elif style == "studs":
                for sy in (0.35, 0.65, 0.95):
                    for sx in (-0.18, 0.18):
                        b.sphere(0.03, (sx, -0.10, sy), "iron")
        b.build(col)


def build_balconies_awnings_chimneys(mats, col):
    # 8 Balconies & railings
    bal_specs = [
        ("balcony-iron-nouveau", "iron", "brass", "fancy"),
        ("balcony-iron-curved", "iron", "iron", "curved"),
        ("balcony-wood-flower", "wood_md", "leaf_lush", "flower"),
        ("balcony-stone-parapet", "limestone", "stone_md", "stone"),
        ("railing-stair-iron", "iron", "brass", "rail"),
        ("railing-stair-wood", "wood_md", "wood_dk", "rail"),
        ("railing-bridge-brass", "brass", "iron", "rail"),
        ("railing-sump-pipe", "copper", "roof_tin", "rail"),
    ]
    for bid, m1, m2, kind in bal_specs:
        b = AssetBuilder(bid, mats, "balcony", (1.2, 0.6))
        if kind == "rail":
            b.box((1.0, 0.06, 0.06), (0, 0, 0.55), m2)
            for rx in (-0.42, 0.0, 0.42):
                b.box((0.06, 0.06, 0.55), (rx, 0, 0.275), m1)
        else:
            b.box((1.10, 0.48, 0.08), (0, -0.18, 0.04), "stone_md", bevel=0.01)
            b.box((1.10, 0.06, 0.42), (0, -0.40, 0.28), m1)
            for rx in (-0.48, 0.0, 0.48):
                b.box((0.06, 0.06, 0.44), (rx, -0.40, 0.28), m2)
            if kind == "flower":
                b.box((0.92, 0.14, 0.14), (0, -0.46, 0.42), m2)
                b.sphere(0.07, (-0.25, -0.46, 0.52), "blossom_cherry")
                b.sphere(0.07, (0.22, -0.46, 0.52), "gold_cloth")
        b.build(col)

    # 10 Awnings
    awn_specs = [
        ("awning-crimson-cream", "crimson", "cream", "stripe"),
        ("awning-emerald-cream", "emerald", "cream", "stripe"),
        ("awning-cobalt-cream", "cobalt", "cream", "stripe"),
        ("awning-gold-plum", "gold_cloth", "plum", "stripe"),
        ("awning-copper-scallop", "copper", "brass", "scallop"),
        ("awning-terracotta-wide", "roof_terra", "cream", "wide"),
        ("awning-rolled-slate", "roof_slate", "iron", "rolled"),
        ("awning-market-arched", "crimson", "gold_cloth", "scallop"),
        ("awning-sump-tattered", "boards_sump", "roof_tin", "scallop"),
        ("awning-bakery-striped", "gold_cloth", "cream", "stripe"),
    ]
    for aid, m1, m2, mode in awn_specs:
        w = 1.45 if mode == "wide" else 1.10
        b = AssetBuilder(aid, mats, "awning", (1.2, 0.8))
        if mode == "rolled":
            b.cyl(0.09, 0.09, w, (0, -0.10, 0.45), m1, segs=10, rot_deg=(0, 90, 0))
            b.box((0.06, 0.18, 0.06), (-w * 0.45, -0.05, 0.45), m2)
            b.box((0.06, 0.18, 0.06), (w * 0.45, -0.05, 0.45), m2)
        else:
            b.wedge((w, 0.58, 0.26), (0, -0.25, 0.20), m1)
            for sx in (-0.30, 0.0, 0.30):
                b.wedge((0.18, 0.59, 0.27), (sx, -0.25, 0.205), m2)
            b.box((w, 0.04, 0.10), (0, -0.54, 0.16), m2)
        b.build(col)

    # 6 Chimneys
    chim_specs = [
        ("chimney-brick", "brick_red", "stone_lt", "std"),
        ("chimney-stone", "limestone", "stone_md", "std"),
        ("chimney-tin-pipe", "roof_tin", "iron", "pipe"),
        ("chimney-forge-stack", "brick_soot", "iron", "forge"),
        ("chimney-crooked", "brick_red", "brick_soot", "crook"),
        ("chimney-double", "limestone", "brick_red", "double"),
    ]
    for cid, m1, m2, style in chim_specs:
        b = AssetBuilder(cid, mats, "chimney", (0.8, 0.8))
        if style == "pipe":
            b.cyl(0.11, 0.09, 1.35, (0, 0, 0.675), m1, segs=10)
            b.cyl(0.16, 0.12, 0.16, (0, 0, 1.38), m2, segs=10)
        elif style == "crook":
            b.box((0.36, 0.36, 0.75), (0, 0, 0.375), m1)
            b.box((0.30, 0.30, 0.65), (0.06, 0, 0.95), m1, rot_deg=(0, 8, 0))
            b.box((0.40, 0.40, 0.10), (0.10, 0, 1.28), m2)
        elif style == "double":
            b.box((0.58, 0.36, 1.10), (0, 0, 0.55), m1, bevel=0.01)
            b.cyl(0.09, 0.08, 0.28, (-0.15, 0, 1.22), m2, segs=8)
            b.cyl(0.09, 0.08, 0.28, (0.15, 0, 1.22), m2, segs=8)
        else:
            sz = 0.48 if style == "forge" else 0.38
            h = 1.45 if style == "forge" else 1.15
            b.box((sz, sz, h), (0, 0, h * 0.5), m1, bevel=0.01)
            b.box((sz + 0.10, sz + 0.10, 0.12), (0, 0, h + 0.04), m2, bevel=0.008)
        b.build(col)


def build_attachments(mats, col):
    # 32 Attachments
    def mk(aid):
        return AssetBuilder(aid, mats, "attachment", (0.8, 0.8))

    for aid, mat_g in [("attach-wall-lantern", "window_glow"), ("attach-wall-lamp-brass", "ember_glow")]:
        b = mk(aid)
        b.box((0.06, 0.22, 0.06), (0, -0.10, 0.55), "iron")
        b.box((0.18, 0.18, 0.26), (0, -0.22, 0.40), "brass", bevel=0.01)
        b.box((0.12, 0.12, 0.18), (0, -0.22, 0.40), mat_g)
        b.build(col)

    for aid, fl_m in [("attach-flower-box", "blossom_cherry"), ("attach-flower-box-geranium", "crimson")]:
        b = mk(aid)
        b.box((0.68, 0.22, 0.20), (0, -0.11, 0.35), "wood_md", bevel=0.008)
        b.box((0.62, 0.16, 0.08), (0, -0.11, 0.46), "leaf_lush")
        for fx in (-0.20, 0.0, 0.20):
            b.sphere(0.075, (fx, -0.11, 0.52), fl_m)
        b.build(col)

    for aid, h, w in [("attach-ivy-small", 0.55, 0.45), ("attach-ivy-medium", 0.90, 0.65), ("attach-ivy-tall", 1.25, 0.72)]:
        b = mk(aid)
        b.box((w, 0.08, h), (0, -0.04, 0.2 + h * 0.45), "leaf_forest", bevel=0.01)
        b.sphere((w * 0.35, 0.10, h * 0.32), (0.08, -0.06, 0.25 + h * 0.4), "leaf_lush")
        b.build(col)

    for aid, m1, m2 in [
        ("attach-drainpipe", "roof_tin", "iron"),
        ("attach-downspout-barrel", "copper", "wood_md"),
        ("attach-wall-pipe", "copper", "brass"),
        ("attach-wall-pipe-valve", "roof_tin", "crimson"),
    ]:
        b = mk(aid)
        b.cyl(0.06, 0.06, 1.15, (0, -0.06, 0.60), m1, segs=8)
        b.box((0.14, 0.12, 0.06), (0, -0.06, 0.95), m2)
        if aid == "attach-downspout-barrel":
            b.cyl(0.22, 0.20, 0.46, (0, -0.16, 0.23), m2, segs=10)
        elif aid == "attach-wall-pipe-valve":
            b.cyl(0.14, 0.14, 0.05, (0, -0.14, 0.60), m2, segs=8, rot_deg=(90, 0, 0))
        b.build(col)

    b = mk("attach-gas-meter")
    b.box((0.30, 0.18, 0.36), (0, -0.09, 0.50), "copper", bevel=0.01)
    b.cyl(0.09, 0.09, 0.06, (0, -0.18, 0.54), "cream", segs=10, rot_deg=(90, 0, 0))
    b.build(col)

    b = mk("attach-wall-clock")
    b.cyl(0.30, 0.30, 0.10, (0, -0.06, 0.65), "brass", segs=14, rot_deg=(90, 0, 0))
    b.cyl(0.24, 0.24, 0.12, (0, -0.07, 0.65), "cream", segs=14, rot_deg=(90, 0, 0))
    b.build(col)

    b = mk("attach-weathervane")
    b.cyl(0.03, 0.03, 0.70, (0, 0, 0.35), "iron", segs=8)
    b.box((0.52, 0.04, 0.14), (0, 0, 0.68), "brass")
    b.build(col)

    for aid, m1, m2 in [("attach-banner", "crimson", "gold_cloth"), ("attach-banner-guild", "cobalt", "brass")]:
        b = mk(aid)
        b.box((0.52, 0.06, 0.06), (0, -0.10, 0.96), m2)
        b.box((0.40, 0.05, 0.72), (0, -0.10, 0.56), m1)
        b.build(col)

    b = mk("attach-laundry-anchor")
    b.box((0.92, 0.05, 0.04), (0, -0.12, 0.85), "wood_dk")
    for lx, lm in [(-0.26, "cream"), (0.02, "cobalt"), (0.28, "crimson")]:
        b.box((0.20, 0.04, 0.34), (lx, -0.12, 0.66), lm)
    b.build(col)

    b = mk("attach-poster")
    b.box((0.36, 0.04, 0.46), (0, -0.03, 0.55), "cream")
    b.box((0.24, 0.05, 0.14), (0, -0.035, 0.64), "crimson")
    b.build(col)

    b = mk("attach-scaffolding")
    for sx in (-0.42, 0.42):
        b.cyl(0.04, 0.04, 1.30, (sx, -0.22, 0.65), "wood_lt", segs=6)
    for sz in (0.45, 0.95):
        b.box((1.05, 0.34, 0.06), (0, -0.20, sz), "wood_md")
    b.build(col)

    b = mk("attach-stair-railing")
    b.wedge((0.12, 0.95, 0.55), (0, 0, 0.25), "iron")
    b.build(col)

    b = mk("attach-birdhouse")
    b.box((0.26, 0.24, 0.26), (0, -0.12, 0.55), "wood_lt")
    b.gable(0.32, 0.30, 0.16, (0, -0.12, 0.68), "roof_terra")
    b.build(col)

    b = mk("attach-bunting")
    for k, bm in enumerate(["crimson", "gold_cloth", "emerald", "cobalt"]):
        b.wedge((0.22, 0.05, 0.22), (-0.33 + k * 0.22, -0.05, 0.68), bm, rot_deg=(180, 0, 0))
    b.build(col)

    for aid, m1, m2 in [
        ("attach-wall-shrine", "limestone", "window_glow"),
        ("attach-carved-crest", "limestone", "brass"),
        ("attach-gear-crest", "brass", "iron"),
        ("attach-mailbox", "wood_dk", "brass"),
        ("attach-vent-hood", "roof_tin", "brick_soot"),
    ]:
        b = mk(aid)
        if aid == "attach-gear-crest":
            b.cyl(0.28, 0.28, 0.08, (0, -0.06, 0.60), m1, segs=8, rot_deg=(90, 0, 0))
            b.cyl(0.14, 0.14, 0.10, (0, -0.07, 0.60), m2, segs=8, rot_deg=(90, 0, 0))
        elif aid == "attach-vent-hood":
            b.hip(0.62, 0.36, 0.34, (0, -0.14, 0.42), m1, inset=0.14)
        else:
            b.box((0.36, 0.18, 0.44), (0, -0.09, 0.52), m1, bevel=0.01)
            b.box((0.20, 0.20, 0.20), (0, -0.10, 0.54), m2)
        b.build(col)

    # 5 Hanging shop signs
    sign_colors = ["crimson", "emerald", "cobalt", "gold_cloth", "plum"]
    for idx, sm in enumerate(sign_colors, 1):
        b = mk(f"attach-sign-{idx}")
        b.box((0.06, 0.54, 0.06), (0, -0.26, 0.85), "iron")
        b.box((0.10, 0.44, 0.34), (0, -0.34, 0.58), sm, bevel=0.01)
        b.box((0.12, 0.28, 0.18), (0, -0.34, 0.58), "brass")
        b.build(col)


def build_all():
    os.makedirs(os.path.dirname(KIT_OUT), exist_ok=True)
    studio_core.clear_scene()
    mats = ensure_palette()
    build_walls(mats, ensure_collection("Walls"))
    build_roofs(mats, ensure_collection("Roofs"))
    build_windows(mats, ensure_collection("Windows"))
    build_doors(mats, ensure_collection("Doors"))
    build_balconies_awnings_chimneys(mats, ensure_collection("Details"))
    build_attachments(mats, ensure_collection("Attachments"))
    bpy.ops.wm.save_as_mainfile(filepath=KIT_OUT)
    count = len(bpy.data.objects)
    print(f"[kit_architecture] saved {count} assets -> {KIT_OUT}")


if __name__ == "__main__":
    build_all()
