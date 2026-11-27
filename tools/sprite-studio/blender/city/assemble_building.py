"""Assemble every Havenhold BuildingRecipe in Blender from rich 3D kit architecture, vines & emissive masks."""

import argparse
import json
import math
import os
import sys

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from buildings.detail_builders import (  # noqa: E402
    add_building_vines,
    add_faceted_wall_timber,
    add_openings_and_facade_props,
)
from buildings.roof_builders import add_detailed_roof  # noqa: E402
from city_palette import (  # noqa: E402
    PITCH_DEG,
    RENDER_PX_PER_TILE,
    AssetBuilder,
    ensure_palette,
    render_city_pair,
    render_emissive_mask,
    setup_kit_render_scene,
)
import studio_core  # noqa: E402
from kit_architecture import ROOF_MAT_KEYS  # noqa: E402

WALL_TO_PAL = {
    "wall-plaster-timber": ("plaster_warm", "wood_dk"),
    "wall-red-brick": ("brick_red", "limestone"),
    "wall-dressed-limestone": ("limestone", "stone_md"),
    "wall-soot-brick": ("brick_soot", "iron"),
    "wall-weathered-boards": ("boards_sump", "wood_dk"),
    "wall-copper-clad": ("copper", "brass"),
}


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--recipes", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--kit", default="")
    return ap.parse_args(argv)


def recipe_uses_kit(r, kit_id):
    if kit_id in (r["wallMaterial"], r["upperWallMaterial"], f"roof-{r['roofStyle']}-{r['roofMaterial']}"):
        return True
    if any(d["kitId"] == kit_id for d in r["doors"]):
        return True
    if any(w["kitId"] == kit_id for w in r["windows"]):
        return True
    return any(a["kitId"] == kit_id for a in r["attachments"]) or kit_id in r["chimneys"]


def collect_deps(recipes):
    deps = {}
    for r in recipes:
        bid = r["id"]
        keys = {
            r["wallMaterial"],
            r["upperWallMaterial"],
            f"roof-{r['roofStyle']}-{r['roofMaterial']}",
            *(d["kitId"] for d in r["doors"]),
            *(w["kitId"] for w in r["windows"]),
            *(a["kitId"] for a in r["attachments"]),
            *r["chimneys"],
        }
        for k in keys:
            deps.setdefault(k, []).append(bid)
    return {k: sorted(v) for k, v in deps.items()}


def assemble_and_render(r, out_dir, anchors_out):
    studio_core.clear_scene()
    mats = ensure_palette()
    xs = [p[0] for p in r["footprint"]]
    ys = [p[1] for p in r["footprint"]]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    w = float(max(2, max_x - min_x))
    d = float(max(2, max_y - min_y))
    y_scale = 1.0 / math.sin(math.radians(PITCH_DEG))
    d_3d = d * y_scale
    mid_x, mid_y = 0.5 * (min_x + max_x), 0.5 * (min_y + max_y)
    poly_3d = [(px - mid_x, -(py - mid_y) * y_scale) for px, py in r["footprint"]]
    poly_ctx = {"mid_x": mid_x, "mid_y": mid_y, "y_scale": y_scale}

    floors = int(r["floors"])
    ground_h = 2.40
    upper_h = 1.90
    g_main, g_trim = WALL_TO_PAL.get(r["wallMaterial"], ("plaster_warm", "wood_dk"))
    u_main, u_trim = WALL_TO_PAL.get(r["upperWallMaterial"], (g_main, g_trim))

    b = AssetBuilder(r["id"], mats, "building", (w, d))
    if len(poly_3d) > 4:
        b.poly_prism([(px * 1.02, py * 1.02) for px, py in poly_3d], 0.0, 0.38, "stone_md")
    else:
        b.box((w + 0.14, d_3d + 0.14, 0.38), (0, 0, 0.19), "stone_md", bevel=0.02)
    add_faceted_wall_timber(b, w, d_3d, 1, ground_h, g_trim, g_main, g_trim, poly_xy=poly_3d, z0_override=0.08)
    for fl in range(2, floors + 1):
        fl_z0 = 0.08 + ground_h + (fl - 2) * upper_h
        add_faceted_wall_timber(b, w, d_3d, fl, upper_h, u_trim, u_main, u_trim, poly_xy=poly_3d, z0_override=fl_z0)

    top_z = 0.08 + ground_h + (floors - 1) * upper_h
    peak_z = add_detailed_roof(b, w + 0.12 * (floors - 1), d_3d + 0.12 * (floors - 1), top_z, r, ROOF_MAT_KEYS, poly_xy=poly_3d)
    add_openings_and_facade_props(b, w, d_3d, floors, ground_h, r, poly_xy=poly_3d, poly_ctx=poly_ctx, upper_h=upper_h, top_z=top_z)
    add_building_vines(b, w, d_3d, floors, ground_h, r, poly_xy=poly_3d, top_z=top_z)

    b.build()
    proj_h = d + peak_z * math.cos(math.radians(PITCH_DEG)) + 2.6
    proj_w = w + 2.2
    span_tiles = max(6, min(28, int(math.ceil(max(proj_w, proj_h)))))
    px = span_tiles * RENDER_PX_PER_TILE
    target_z = peak_z * 0.44
    setup_kit_render_scene(width_px=px, height_px=px, target_z=target_z)
    render_city_pair(out_dir, r["id"])
    render_emissive_mask(out_dir, r["id"])
    south_base_raw_y = px * 0.5 + (0.5 * d + target_z * math.cos(math.radians(PITCH_DEG))) * RENDER_PX_PER_TILE
    anchors_out[r["id"]] = {"rawWidthPx": px, "rawHeightPx": px, "southBaseRawY": south_base_raw_y}


def main():
    args = parse_args()
    os.makedirs(args.out, exist_ok=True)
    with open(args.recipes, "r", encoding="utf-8") as f:
        recipes = json.load(f)
    only = {s.strip() for s in args.only.split(",") if s.strip()}
    selected = [
        r for r in recipes
        if (not only or r["id"] in only) and (not args.kit or recipe_uses_kit(r, args.kit))
    ]
    anchors = {}
    for r in selected:
        assemble_and_render(r, args.out, anchors)
    deps_path = os.path.join(args.out, "building_deps.json")
    with open(deps_path, "w", encoding="utf-8") as f:
        json.dump(collect_deps(recipes), f, indent=2)
    anchors_path = os.path.join(args.out, "building_anchors.json")
    with open(anchors_path, "w", encoding="utf-8") as f:
        json.dump(anchors, f, indent=2)
    print(f"[assemble_building] rendered {len(selected)}/{len(recipes)} buildings -> {args.out}")


if __name__ == "__main__":
    main()
