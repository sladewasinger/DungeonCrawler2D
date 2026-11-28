"""Civic, garden, and 42 interior furniture builders for kit_props.blend [REQ-P14-08]."""

from city_palette import AssetBuilder


def build_civic_props(mats, col):
    def mk(pid, fp=(1.0, 1.0)):
        return AssetBuilder(pid, mats, "prop-civic", fp)

    # 15 Civic & garden models
    b = mk("prop-bell-tower-top", (1.6, 1.6))
    b.box((1.2, 1.2, 0.35), (0, 0, 0.175), "limestone", bevel=0.02)
    for px in (-0.42, 0.42):
        for py in (-0.42, 0.42):
            b.box((0.16, 0.16, 0.90), (px, py, 0.80), "limestone")
    b.cyl(0.24, 0.14, 0.42, (0, 0, 0.85), "brass", segs=10)
    b.cyl(0.84, 0.04, 0.90, (0, 0, 1.68), "roof_copper", segs=8)
    b.build(col)

    for pid, shape in [("prop-topiary-cone", "cone"), ("prop-topiary-sphere", "sphere"), ("prop-topiary-spiral", "spiral")]:
        b = mk(pid, (0.9, 0.9))
        b.box((0.36, 0.36, 0.24), (0, 0, 0.12), "limestone", bevel=0.01)
        if shape == "cone":
            b.cyl(0.24, 0.04, 0.72, (0, 0, 0.60), "leaf_cypress", segs=9)
        elif shape == "sphere":
            b.cyl(0.06, 0.06, 0.24, (0, 0, 0.34), "wood_dk")
            b.sphere(0.28, (0, 0, 0.62), "leaf_lush")
        else:
            for k, r in enumerate([0.24, 0.18, 0.12]):
                b.sphere((r, r, 0.12), (0.03 * (k % 2 - 0.5), 0, 0.38 + k * 0.20), "leaf_forest")
        b.build(col)

    for pid, planted in [("prop-urn-limestone", False), ("prop-urn-planted", True)]:
        b = mk(pid, (0.8, 0.8))
        b.cyl(0.22, 0.14, 0.20, (0, 0, 0.10), "limestone", segs=10)
        b.cyl(0.14, 0.24, 0.28, (0, 0, 0.34), "limestone", segs=10)
        if planted:
            b.sphere(0.20, (0, 0, 0.56), "leaf_lush")
            b.sphere(0.09, (0, -0.06, 0.68), "blossom_cherry")
        b.build(col)

    b = mk("prop-garden-wall", (1.2, 0.6))
    b.box((1.0, 0.26, 0.52), (0, 0, 0.26), "limestone", bevel=0.01)
    b.box((1.06, 0.32, 0.08), (0, 0, 0.54), "stone_lt")
    b.build(col)

    for pid, mat in [("prop-trellis-wood", "wood_lt"), ("prop-trellis-iron", "iron")]:
        b = mk(pid, (1.0, 0.6))
        for rx in (-0.36, 0.36):
            b.box((0.06, 0.06, 1.05), (rx, 0, 0.525), mat)
        for rz in (0.30, 0.60, 0.90):
            b.box((0.80, 0.04, 0.05), (0, 0, rz), mat)
        b.sphere(0.16, (0.12, -0.04, 0.65), "blossom_cherry")
        b.build(col)

    b = mk("prop-arbor-vine", (1.4, 1.0))
    for ax in (-0.52, 0.52):
        b.box((0.10, 0.10, 1.15), (ax, 0, 0.575), "wood_dk")
    b.box((1.24, 0.50, 0.12), (0, 0, 1.18), "leaf_lush")
    b.sphere(0.18, (-0.25, -0.1, 1.24), "wisteria")
    b.build(col)

    b = mk("prop-birdbath", (0.8, 0.8))
    b.cyl(0.18, 0.10, 0.52, (0, 0, 0.26), "limestone", segs=10)
    b.cyl(0.32, 0.30, 0.10, (0, 0, 0.56), "stone_lt", segs=12)
    b.cyl(0.24, 0.24, 0.04, (0, 0, 0.60), "water", segs=10)
    b.build(col)

    b = mk("prop-statue-plinth", (0.9, 0.9))
    b.box((0.64, 0.64, 0.44), (0, 0, 0.22), "limestone", bevel=0.02)
    b.box((0.46, 0.46, 0.14), (0, 0, 0.50), "brass")
    b.build(col)

    b = mk("prop-lore-lectern", (0.8, 0.8))
    b.box((0.36, 0.36, 0.14), (0, 0, 0.07), "stone_md")
    b.cyl(0.08, 0.06, 0.58, (0, 0, 0.42), "wood_dk", segs=8)
    b.wedge((0.44, 0.34, 0.16), (0, 0, 0.72), "wood_md", rot_deg=(0, 0, 180))
    b.box((0.32, 0.24, 0.06), (0, -0.02, 0.84), "cream", rot_deg=(24, 0, 0))
    b.build(col)

    b = mk("prop-telescope-brass", (0.9, 0.9))
    for rx in (-0.20, 0.20):
        b.cyl(0.04, 0.03, 0.65, (rx, 0, 0.32), "wood_dk", rot_deg=(0, 12 if rx < 0 else -12, 0))
    b.cyl(0.09, 0.05, 0.72, (0, 0, 0.76), "brass", rot_deg=(62, 0, 0))
    b.build(col)

    b = mk("prop-sundial", (0.8, 0.8))
    b.cyl(0.20, 0.14, 0.62, (0, 0, 0.31), "limestone", segs=10)
    b.cyl(0.30, 0.30, 0.06, (0, 0, 0.65), "brass", segs=12)
    b.wedge((0.04, 0.20, 0.18), (0, 0.02, 0.68), "brass")
    b.build(col)


def build_interior_furniture(mats, col):
    def mk(fid, fp=(1.0, 1.0)):
        return AssetBuilder(fid, mats, "furniture", fp)

    # 42 Interior furniture items
    b = mk("furn-bar-counter", (1.4, 0.8))
    b.box((1.25, 0.52, 0.72), (0, 0, 0.36), "wood_dk", bevel=0.015)
    b.box((1.32, 0.58, 0.08), (0, 0, 0.74), "wood_lt", bevel=0.01)
    b.build(col)

    b = mk("furn-bar-taps", (0.8, 0.8))
    b.box((0.50, 0.34, 0.42), (0, 0, 0.21), "wood_md")
    for tx in (-0.12, 0.0, 0.12):
        b.cyl(0.05, 0.04, 0.32, (tx, 0, 0.58), "brass")
    b.build(col)

    b = mk("furn-bottle-shelf", (1.2, 0.6))
    b.box((1.05, 0.28, 1.15), (0, 0, 0.575), "wood_dk")
    for sz in (0.35, 0.72):
        for bx in (-0.34, -0.10, 0.14, 0.36):
            b.cyl(0.05, 0.04, 0.22, (bx, -0.06, sz + 0.12), "emerald" if bx < 0 else "crimson")
    b.build(col)

    for fid, round_t in [("furn-tavern-table", False), ("furn-round-table", True), ("furn-tea-table", True)]:
        b = mk(fid, (1.0, 1.0))
        h = 0.34 if fid == "furn-tea-table" else 0.56
        if round_t:
            b.cyl(0.10, 0.10, h, (0, 0, h * 0.5), "wood_dk")
            b.cyl(0.46, 0.46, 0.08, (0, 0, h + 0.04), "wood_lt", segs=12)
        else:
            b.box((0.92, 0.58, 0.08), (0, 0, h + 0.04), "wood_md", bevel=0.01)
            for lx, ly in [(-0.36, -0.20), (0.36, -0.20), (-0.36, 0.20), (0.36, 0.20)]:
                b.box((0.08, 0.08, h), (lx, ly, h * 0.5), "wood_dk")
        b.build(col)

    b = mk("furn-desk-scribe", (1.2, 0.8))
    b.box((1.02, 0.56, 0.58), (0, 0, 0.29), "wood_dk", bevel=0.01)
    b.box((0.36, 0.26, 0.05), (-0.12, -0.05, 0.61), "cream")
    b.cyl(0.04, 0.03, 0.14, (0.30, -0.08, 0.65), "brass")
    b.build(col)

    for fid, m in [("furn-chair-wood", "wood_md"), ("furn-chair-cushion", "crimson")]:
        b = mk(fid, (0.7, 0.7))
        b.box((0.40, 0.38, 0.07), (0, 0, 0.32), m)
        b.box((0.40, 0.07, 0.42), (0, 0.16, 0.56), "wood_dk")
        for lx, ly in [(-0.15, -0.14), (0.15, -0.14), (-0.15, 0.14), (0.15, 0.14)]:
            b.box((0.06, 0.06, 0.32), (lx, ly, 0.16), "wood_dk")
        b.build(col)

    b = mk("furn-stool-bar", (0.6, 0.6))
    b.cyl(0.05, 0.05, 0.42, (0, 0, 0.21), "wood_dk")
    b.cyl(0.18, 0.18, 0.07, (0, 0, 0.44), "wood_lt", segs=10)
    b.build(col)

    for fid, w, bm in [("furn-bed-single", 0.74, "cobalt"), ("furn-bed-double", 1.15, "crimson"), ("furn-bunk-bed", 0.76, "boards_sump")]:
        b = mk(fid, (1.2, 1.4))
        b.box((w, 1.18, 0.28), (0, 0, 0.22), "wood_dk", bevel=0.01)
        b.box((w - 0.10, 0.88, 0.14), (0, -0.10, 0.40), bm, bevel=0.02)
        b.box((w - 0.16, 0.24, 0.10), (0, 0.40, 0.42), "cream", bevel=0.02)
        b.box((w + 0.06, 0.08, 0.64), (0, 0.56, 0.32), "wood_dk")
        if fid == "furn-bunk-bed":
            b.box((w, 1.18, 0.22), (0, 0, 0.82), "wood_dk")
            b.box((w - 0.10, 0.88, 0.12), (0, -0.10, 0.96), "emerald")
        b.build(col)

    for fid, h in [("furn-bookshelf-tall", 1.25), ("furn-bookshelf-low", 0.72)]:
        b = mk(fid, (1.0, 0.7))
        b.box((0.92, 0.36, h), (0, 0, h * 0.5), "wood_dk", bevel=0.01)
        for sz in ([0.30, 0.68, 1.02] if h > 1.0 else [0.24, 0.52]):
            for bx, bm in [(-0.28, "crimson"), (-0.12, "emerald"), (0.08, "cobalt"), (0.26, "gold_cloth")]:
                b.box((0.12, 0.28, 0.20), (bx, -0.06, sz), bm)
        b.build(col)

    for fid, m1, m2, rnd in [("furn-rug-crimson", "crimson", "gold_cloth", False), ("furn-rug-emerald", "emerald", "cream", False), ("furn-rug-round", "plum", "gold_cloth", True)]:
        b = mk(fid, (1.4, 1.2))
        if rnd:
            b.cyl(0.60, 0.60, 0.03, (0, 0, 0.015), m1, segs=14)
            b.cyl(0.42, 0.42, 0.035, (0, 0, 0.018), m2, segs=14)
        else:
            b.box((1.28, 0.92, 0.03), (0, 0, 0.015), m1)
            b.box((1.00, 0.68, 0.035), (0, 0, 0.018), m2)
        b.build(col)

    for fid, mat, glow in [("furn-hearth-stone", "limestone", "ember_glow"), ("furn-forge-hearth", "brick_soot", "ember_glow"), ("furn-oven-bakery", "brick_red", "ember_glow")]:
        b = mk(fid, (1.2, 1.0))
        b.box((1.05, 0.62, 0.96), (0, 0, 0.48), mat, bevel=0.02)
        b.box((0.52, 0.40, 0.40), (0, -0.18, 0.32), glow)
        b.box((0.54, 0.44, 0.70), (0, 0.06, 1.25), mat)
        b.build(col)

    for fid, mat in [("furn-counter-shop", "wood_lt"), ("furn-display-case", "glass_dark")]:
        b = mk(fid, (1.2, 0.8))
        b.box((1.05, 0.50, 0.64), (0, 0, 0.32), "wood_dk")
        b.box((1.00, 0.46, 0.24), (0, 0, 0.72), mat)
        b.build(col)

    b = mk("furn-book-stack", (0.7, 0.7))
    for k, m in enumerate(["crimson", "emerald", "cobalt", "gold_cloth"]):
        b.box((0.30, 0.22, 0.08), (0.02 * (k - 1), 0, 0.04 + k * 0.08), m, rot_deg=(0, 0, k * 14))
    b.build(col)

    b = mk("furn-bottle-cluster", (0.7, 0.7))
    for dx, dy, bm in [(-0.10, -0.08, "emerald"), (0.10, -0.06, "crimson"), (0.0, 0.10, "chem_glow")]:
        b.cyl(0.07, 0.04, 0.24, (dx, dy, 0.12), bm)
    b.build(col)

    for fid, m1, m2 in [("furn-cabinet-apothecary", "wood_md", "chem_glow"), ("furn-cabinet-curio", "wood_dk", "brass")]:
        b = mk(fid, (1.0, 0.7))
        b.box((0.88, 0.38, 1.15), (0, 0, 0.575), m1, bevel=0.01)
        b.box((0.72, 0.40, 0.56), (0, -0.02, 0.80), m2)
        b.build(col)

    b = mk("furn-painting-landscape", (0.8, 0.6))
    b.box((0.68, 0.06, 0.52), (0, 0, 0.55), "brass")
    b.box((0.56, 0.07, 0.40), (0, -0.01, 0.55), "water")
    b.build(col)

    b = mk("furn-banner-interior", (0.8, 0.6))
    b.box((0.46, 0.05, 0.88), (0, 0, 0.60), "crimson")
    b.box((0.54, 0.07, 0.06), (0, 0, 1.04), "brass")
    b.build(col)

    b = mk("furn-alembic-still", (0.9, 0.9))
    b.cyl(0.24, 0.16, 0.38, (-0.12, 0, 0.19), "copper")
    b.cyl(0.06, 0.06, 0.38, (0.04, 0, 0.48), "brass", rot_deg=(0, 62, 0))
    b.cyl(0.16, 0.12, 0.28, (0.22, 0, 0.14), "chem_glow")
    b.build(col)

    b = mk("furn-herb-bundles", (0.8, 0.6))
    b.box((0.76, 0.05, 0.05), (0, 0, 0.88), "wood_dk")
    for hx, hm in [(-0.22, "leaf_lush"), (0.0, "wisteria"), (0.22, "olive")]:
        b.cyl(0.04, 0.11, 0.34, (hx, -0.04, 0.66), hm)
    b.build(col)

    b = mk("furn-clock-pendulum", (0.8, 0.7))
    b.box((0.44, 0.32, 1.32), (0, 0, 0.66), "wood_dk", bevel=0.015)
    b.cyl(0.14, 0.14, 0.06, (0, -0.17, 1.10), "cream", segs=12, rot_deg=(90, 0, 0))
    b.box((0.12, 0.06, 0.34), (0, -0.16, 0.52), "brass")
    b.build(col)

    for fid, mat in [("furn-tinkering-bench", "brass"), ("furn-workbench", "wood_lt")]:
        b = mk(fid, (1.2, 0.8))
        b.box((1.08, 0.56, 0.62), (0, 0, 0.31), "wood_md")
        b.box((0.30, 0.24, 0.14), (-0.28, 0, 0.68), mat)
        b.cyl(0.12, 0.12, 0.08, (0.26, 0, 0.66), "iron", segs=8)
        b.build(col)

    for fid, rmat in [("furn-weapon-rack", "iron"), ("furn-armor-stand", "brass")]:
        b = mk(fid, (0.8, 0.8))
        if fid == "furn-weapon-rack":
            b.box((0.78, 0.22, 0.82), (0, 0, 0.41), "wood_dk")
            for sx in (-0.22, 0.0, 0.22):
                b.box((0.06, 0.05, 0.70), (sx, -0.12, 0.52), rmat)
        else:
            b.cyl(0.06, 0.05, 0.90, (0, 0, 0.45), "wood_dk")
            b.box((0.46, 0.24, 0.44), (0, 0, 0.76), rmat, bevel=0.02)
            b.sphere(0.14, (0, 0, 1.10), "iron")
        b.build(col)

    b = mk("furn-stash-chest", (1.6, 0.9))
    b.box((1.36, 0.62, 0.36), (0, 0, 0.18), "wood_dk", bevel=0.02)
    b.box((1.38, 0.60, 0.18), (0, 0, 0.44), "wood_md", bevel=0.04)
    for bx in (-0.46, 0.0, 0.46):
        b.box((0.09, 0.64, 0.42), (bx, 0, 0.30), "brass")
    b.box((1.40, 0.64, 0.05), (0, 0, 0.36), "brass")
    b.box((0.18, 0.06, 0.16), (0, -0.32, 0.33), "brass")
    b.box((0.10, 0.05, 0.12), (-0.66, 0, 0.24), "iron")
    b.box((0.10, 0.05, 0.12), (0.66, 0, 0.24), "iron")
    b.build(col)

    b = mk("furn-mannequin", (0.7, 0.7))
    b.cyl(0.05, 0.05, 0.60, (0, 0, 0.30), "wood_lt")
    b.cyl(0.18, 0.13, 0.52, (0, 0, 0.80), "plum", segs=10)
    b.build(col)

    b = mk("furn-steam-tub", (1.2, 1.0))
    b.cyl(0.56, 0.48, 0.44, (0, 0, 0.22), "wood_md", segs=12)
    b.cyl(0.46, 0.46, 0.05, (0, 0, 0.42), "water", segs=12)
    b.build(col)

    b = mk("furn-ice-fish-tray", (1.0, 0.8))
    b.box((0.92, 0.54, 0.52), (0, 0, 0.26), "wood_dk")
    b.box((0.84, 0.46, 0.08), (0, 0, 0.54), "water")
    for fx in (-0.22, 0.18):
        b.sphere((0.18, 0.07, 0.06), (fx, 0, 0.60), "roof_slate")
    b.build(col)

    b = mk("furn-tea-kettle", (0.7, 0.7))
    b.sphere((0.16, 0.16, 0.14), (0, 0, 0.14), "copper")
    b.cyl(0.06, 0.08, 0.08, (0, 0, 0.28), "brass")
    b.build(col)

    b = mk("furn-chandelier-brass", (1.6, 1.6))
    for lz in (0.84, 0.96, 1.08, 1.20):
        b.box((0.04, 0.07, 0.14), (0, 0, lz), "iron", rot_deg=(0, 0, 45 if int(lz * 10) % 2 else 0))
    b.cyl(0.16, 0.08, 0.28, (0, 0, 0.60), "brass", segs=10)
    b.sphere(0.11, (0, 0, 0.42), "brass")
    b.cyl(0.03, 0.07, 0.14, (0, 0, 0.28), "brass", segs=8)
    import math
    for i in range(16):
        ang = i * (math.pi / 8.0)
        rx, ry = 0.56 * math.cos(ang), 0.56 * math.sin(ang)
        b.box((0.045, 0.24, 0.045), (rx, ry, 0.55), "brass", rot_deg=(0, 0, math.degrees(ang)))
        if i % 2 == 0:
            ix, iy = 0.28 * math.cos(ang), 0.28 * math.sin(ang)
            b.box((0.52, 0.03, 0.035), (ix, iy, 0.56), "brass", rot_deg=(0, 0, math.degrees(ang)))
            b.box((0.26, 0.025, 0.025), (ix * 0.65, iy * 0.65, 0.66), "iron", rot_deg=(0, 22, math.degrees(ang)))
            b.cyl(0.09, 0.06, 0.03, (rx, ry, 0.58), "brass", segs=8)
            b.cyl(0.032, 0.036, 0.14, (rx, ry, 0.66), "cream", segs=8)
            b.sphere(0.055, (rx, ry, 0.77), "window_glow")
    b.build(col)
