"""Assemble every Havenhold BuildingRecipe in Blender from rich 3D kit architecture, vines & emissive masks."""

import argparse
import json
import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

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
    ap.add_argument("--blend-dir", default="")
    ap.add_argument("--save-blend", action="store_true")
    ap.add_argument("--force-procedural", action="store_true")
    ap.add_argument("--skip-render", action="store_true")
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


def _add_footprint_guide(poly_3d):
    if len(poly_3d) < 3:
        return
    mesh = bpy.data.meshes.new("Footprint_Guide")
    bm = bmesh.new()
    verts = [bm.verts.new((px, py, 0.01)) for px, py in poly_3d]
    for i in range(len(verts)):
        bm.edges.new((verts[i], verts[(i + 1) % len(verts)]))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Footprint_Guide", mesh)
    obj.hide_render = True
    obj.display_type = "WIRE"
    bpy.context.scene.collection.objects.link(obj)


def _mark_palette_fake_users(mats):
    for mat in mats.values():
        mat.use_fake_user = True


def _measure_scene_bounds(fallback_w, fallback_d):
    y_scale = 1.0 / math.sin(math.radians(PITCH_DEG))
    xs, ys, zs = [], [], []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.hide_render:
            continue
        for corner in obj.bound_box:
            wc = obj.matrix_world @ Vector(corner)
            xs.append(wc.x)
            ys.append(wc.y)
            zs.append(wc.z)
    if not xs:
        return fallback_w, fallback_d, 3.0
    w_world = max(fallback_w, max(xs) - min(xs))
    d_world = max(fallback_d, (max(ys) - min(ys)) / y_scale)
    peak_z = max(1.5, max(zs))
    return w_world, d_world, peak_z


def _add_door_and_chimney_empties(r, poly_ctx, w, d, y_scale):
    for idx, door in enumerate(r.get("doors") or []):
        dx = float(door["x"]) + 0.5 - poly_ctx["mid_x"]
        dy_3d = -(float(door["y"]) - poly_ctx["mid_y"]) * y_scale
        emp = bpy.data.objects.new(f"Door_{idx}", None)
        emp.empty_display_type = "ARROWS"
        emp.empty_display_size = 0.45
        emp.location = (dx, dy_3d, 0.05)
        emp["facing"] = door.get("facing", "south")
        bpy.context.scene.collection.objects.link(emp)
    if r.get("chimneys"):
        emp = bpy.data.objects.new("Chimney_0", None)
        emp.empty_display_type = "PLAIN_AXES"
        emp.empty_display_size = 0.4
        emp.location = (-w * 0.28, (d * 0.5 - 0.4) * y_scale, 3.0)
        bpy.context.scene.collection.objects.link(emp)


def _walk_footprint_loop(mesh):
    adj = {i: [] for i in range(len(mesh.vertices))}
    for e in mesh.edges:
        adj[e.vertices[0]].append(e.vertices[1])
        adj[e.vertices[1]].append(e.vertices[0])
    if not adj:
        return []
    ordered, seen, cur = [0], {0}, 0
    while len(ordered) < len(adj):
        nxt = next((n for n in adj[cur] if n not in seen), None)
        if nxt is None:
            break
        seen.add(nxt)
        ordered.append(nxt)
        cur = nxt
    return [(mesh.vertices[i].co.x, mesh.vertices[i].co.y) for i in ordered]


def _extract_blend_metadata(r, foot_w, foot_d, catalog_out):
    y_scale = 1.0 / math.sin(math.radians(PITCH_DEG))
    guide = bpy.data.objects.get("Footprint_Guide")
    local_poly = []
    if guide and guide.type == "MESH":
        pts_3d = _walk_footprint_loop(guide.data)
        local_poly = [[round(vx, 2), round(-vy / y_scale - 0.5 * foot_d, 2)] for vx, vy in pts_3d]
    if len(local_poly) < 3 and r.get("footprint"):
        xs = [p[0] for p in r["footprint"]]
        ys = [p[1] for p in r["footprint"]]
        cx, max_y = 0.5 * (min(xs) + max(xs)), max(ys)
        local_poly = [[round(p[0] - cx, 2), round(p[1] - max_y, 2)] for p in r["footprint"]]
    if len(local_poly) < 3:
        hw = round(foot_w * 0.5, 2)
        local_poly = [[-hw, -round(foot_d, 2)], [hw, -round(foot_d, 2)], [hw, 0.0], [-hw, 0.0]]
    xs = [p[0] for p in local_poly]
    ys = [p[1] for p in local_poly]
    doors = []
    for obj in sorted(bpy.context.scene.objects, key=lambda o: o.name):
        if obj.type == "EMPTY" and obj.name.startswith("Door_"):
            dx = round(float(obj.location.x), 2)
            dy = round(-float(obj.location.y) / y_scale - 0.5 * foot_d, 2)
            doors.append({"dx": dx, "dy": round(dy), "facing": str(obj.get("facing", "south"))})
    chimneys = []
    for obj in sorted(bpy.context.scene.objects, key=lambda o: o.name):
        if obj.type == "EMPTY" and obj.name.startswith("Chimney_"):
            dx = round(float(obj.location.x), 2)
            dy = round(-float(obj.location.y) / y_scale - 0.5 * foot_d, 2)
            chimneys.append([dx, dy])
    entry = {
        "assetId": r["id"],
        "widthTiles": round(max(xs) - min(xs), 2),
        "depthTiles": round(max(ys) - min(ys), 2),
        "floors": int(r.get("floors", 1)),
        "localPolygon": local_poly,
        "doors": doors,
    }
    if chimneys:
        entry["chimneys"] = chimneys
    catalog_out[r["id"]] = entry


def _frame_scene(w_frame, d_frame, peak_z):
    proj_h = d_frame + peak_z * math.cos(math.radians(PITCH_DEG)) + 2.6
    proj_w = w_frame + 2.2
    span_tiles = max(6, min(28, int(math.ceil(max(proj_w, proj_h)))))
    px = span_tiles * RENDER_PX_PER_TILE
    target_z = peak_z * 0.44
    setup_kit_render_scene(width_px=px, height_px=px, target_z=target_z)
    return px, target_z


def _render_framed_scene(r, out_dir, anchors_out, foot_d, px, target_z):
    render_city_pair(out_dir, r["id"])
    render_emissive_mask(out_dir, r["id"])
    south_base_raw_y = px * 0.5 + (0.5 * foot_d + target_z * math.cos(math.radians(PITCH_DEG))) * RENDER_PX_PER_TILE
    anchors_out[r["id"]] = {"rawWidthPx": px, "rawHeightPx": px, "southBaseRawY": south_base_raw_y}


def _footprint_span(r):
    fp = r.get("footprint") or []
    if fp:
        xs = [p[0] for p in fp]
        ys = [p[1] for p in fp]
        return float(max(2, max(xs) - min(xs))), float(max(2, max(ys) - min(ys)))
    sc = bpy.context.scene
    return float(sc.get("dc2d_footprint_w", 6.0)), float(sc.get("dc2d_footprint_d", 4.0))


def render_from_blend(r, blend_path, out_dir, anchors_out, catalog_out):
    bpy.ops.wm.open_mainfile(filepath=blend_path)
    w, d = _footprint_span(r)
    w_frame, d_frame, peak_z = _measure_scene_bounds(w, d)
    _extract_blend_metadata(r, w, d, catalog_out)
    px, target_z = _frame_scene(w_frame, d_frame, peak_z)
    _render_framed_scene(r, out_dir, anchors_out, d, px, target_z)


def assemble_and_render(r, out_dir, anchors_out, catalog_out, args):
    blend_path = os.path.join(args.blend_dir, f"{r['id']}.blend") if args.blend_dir else ""
    if blend_path and os.path.exists(blend_path) and not args.force_procedural:
        if not args.skip_render:
            render_from_blend(r, blend_path, out_dir, anchors_out, catalog_out)
        return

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
    _add_footprint_guide(poly_3d)
    _add_door_and_chimney_empties(r, poly_ctx, w, d, y_scale)
    bpy.context.scene["dc2d_building_id"] = r["id"]
    bpy.context.scene["dc2d_footprint_w"] = w
    bpy.context.scene["dc2d_footprint_d"] = d
    px, target_z = _frame_scene(w, d, peak_z)
    _mark_palette_fake_users(mats)
    _extract_blend_metadata(r, w, d, catalog_out)
    if args.save_blend and blend_path:
        os.makedirs(args.blend_dir, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
    if not args.skip_render:
        _render_framed_scene(r, out_dir, anchors_out, d, px, target_z)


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
    seen_ids = {r["id"] for r in selected}
    for bid in sorted(only):
        if bid not in seen_ids and args.blend_dir and os.path.exists(os.path.join(args.blend_dir, f"{bid}.blend")):
            selected.append({"id": bid, "footprint": [], "floors": 1})
    anchors, catalog_patch = {}, {}
    for r in selected:
        assemble_and_render(r, args.out, anchors, catalog_patch, args)
    if not args.skip_render:
        deps_path = os.path.join(args.out, "building_deps.json")
        with open(deps_path, "w", encoding="utf-8") as f:
            json.dump(collect_deps(recipes), f, indent=2)
        anchors_path = os.path.join(args.out, "building_anchors.json")
        with open(anchors_path, "w", encoding="utf-8") as f:
            json.dump(anchors, f, indent=2)
        patch_path = os.path.join(args.out, "building_catalog_patch.json")
        with open(patch_path, "w", encoding="utf-8") as f:
            json.dump(catalog_patch, f, indent=2)
    mode = "saved/verified" if args.skip_render else "rendered"
    print(f"[assemble_building] {mode} {len(selected)}/{len(recipes)} buildings -> {args.blend_dir if args.skip_render else args.out}")


if __name__ == "__main__":
    main()
