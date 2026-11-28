"""Render every named asset from a kit_*.blend file at 4x (192 px/tile) + optional player-scale lineup [REQ-P14-08]."""

import argparse
import json
import os
import sys
import bpy
from mathutils import Vector

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from city_palette import RENDER_PX_PER_TILE, ensure_palette, render_city_pair, setup_kit_render_scene  # noqa: E402


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")
    ap.add_argument("--scale-turnaround", default="")
    return ap.parse_args(argv)


def world_bbox(obj):
    pts = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    zs = [p.z for p in pts]
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)


def compute_frame_size(obj):
    x0, x1, y0, y1, z0, z1 = world_bbox(obj)
    w_m = max(x1 - x0, y1 - y0, 1.0)
    h_m = max(z1 - z0 + (y1 - y0) * 0.65, 1.0)
    span_tiles = max(2, min(5, int(max(w_m, h_m) + 1.2)))
    px = span_tiles * RENDER_PX_PER_TILE
    target_z = max(0.35, (z0 + z1) * 0.45)
    return px, px, target_z


def category_map():
    out = {}
    for col in bpy.data.collections:
        for obj in col.objects:
            out[obj.name] = col.name
    return out


def render_turnaround(args, out_dir, cols):
    player_blend = args.scale_turnaround
    if not player_blend or not os.path.exists(player_blend):
        return
    with bpy.data.libraries.load(player_blend, link=False) as (data_from, data_to):
        data_to.objects = [n for n in data_from.objects if n in ("Body_Male", "Head", "Hair_Long", "Armor_Chest_Male", "Armor_Legs_Male", "Armor_Boots")]
    p_objs = [o for o in data_to.objects if o is not None]
    for o in p_objs:
        bpy.context.scene.collection.objects.link(o)
        o.hide_render = False
        o.location = (-1.1, -0.4, 0.0)

    sample_ids = ["door-arched", "door-shop-glass", "door-double-civic", "wall-plaster-timber-straight"]
    xs = [-0.2, 0.85, 2.05, 3.25]
    shown = []
    for sid, sx in zip(sample_ids, xs, strict=True):
        obj = bpy.data.objects.get(sid)
        if obj:
            obj.hide_render = False
            obj.location = (sx, 0.0, 0.0)
            shown.append(obj)

    scene = setup_kit_render_scene(width_px=RENDER_PX_PER_TILE * 6, height_px=RENDER_PX_PER_TILE * 3, target_z=0.65)
    scene.camera.location.x = 1.05
    bpy.context.scene.camera.data.ortho_scale = 6.0
    render_city_pair(out_dir, "scale-turnaround")
    for o in shown:
        o.hide_render = True
        o.location = (0.0, 0.0, 0.0)
    for o in p_objs:
        o.hide_render = True


def main():
    args = parse_args()
    os.makedirs(args.out, exist_ok=True)
    ensure_palette()
    only = {s.strip() for s in args.only.split(",") if s.strip()}
    cols = category_map()
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and (not only or o.name in only)]
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.hide_render = True

    index = {}
    for obj in sorted(meshes, key=lambda o: o.name):
        w_px, h_px, tz = compute_frame_size(obj)
        setup_kit_render_scene(w_px, h_px, tz)
        obj.hide_render = False
        render_city_pair(args.out, obj.name)
        obj.hide_render = True
        index[obj.name] = {
            "category": obj.get("city_category", cols.get(obj.name, "misc")),
            "collection": cols.get(obj.name, "misc"),
            "widthPx": w_px,
            "heightPx": h_px,
        }

    if args.scale_turnaround:
        render_turnaround(args, args.out, cols)

    with open(os.path.join(args.out, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=2)
    print(f"[render_city_asset] rendered {len(index)} assets -> {args.out}")


if __name__ == "__main__":
    main()
