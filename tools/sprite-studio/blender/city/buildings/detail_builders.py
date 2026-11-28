"""High-craft 3D architectural wall, window, door & vine builders snapped cleanly to footprints."""

import hashlib
import math
from buildings.poly_helpers import (
    find_south_wall_edges,
    is_flat_south_segment,
    safe_interior_point,
    scale_poly,
    south_wall_y_at,
)


def hval(seed_str, salt=0):
    h = hashlib.md5(f"{seed_str}:{salt}".encode("utf-8")).hexdigest()
    return int(h[:8], 16) / 0xFFFFFFFF


def _edge_frame(x0, y0, x1, y1, rot_z):
    elen = math.hypot(x1 - x0, y1 - y0)
    ux = (x1 - x0) / max(1e-5, elen)
    uy = (y1 - y0) / max(1e-5, elen)
    nx, ny = uy, -ux  # Outward south-facing normal for left-to-right edge
    return elen, ux, uy, nx, ny, rot_z


def _add_segment_facade_ribs(b, edge, z0, floor_h, g_trim, u_main, u_trim):
    x0, y0, x1, y1, rot_z = edge
    seg_w, ux, uy, nx, ny, rot = _edge_frame(x0, y0, x1, y1, rot_z)
    z_mid = z0 + floor_h * 0.5
    posts = max(2, int(round(seg_w / 1.35)))
    for c in range(posts + 1):
        d_pos = 0.12 + c * (max(0.2, seg_w - 0.24) / posts)
        px, py = x0 + ux * d_pos + nx * 0.02, y0 + uy * d_pos + ny * 0.02
        b.box((0.09, 0.08, floor_h), (px, py, z_mid), u_trim, rot_deg=(0, 0, rot))
    dentils = max(3, int(round(seg_w / 0.72)))
    for c in range(dentils):
        d_pos = 0.16 + c * (max(0.2, seg_w - 0.32) / max(1, dentils - 1))
        dx, dy = x0 + ux * d_pos + nx * 0.05, y0 + uy * d_pos + ny * 0.05
        b.box((0.08, 0.10, 0.07), (dx, dy, z0 + floor_h - 0.06), u_trim, rot_deg=(0, 0, rot))
    if u_main == "plaster_warm" and seg_w >= 3.2 and abs(rot) < 1.0:
        for side_s, px in ((-1.0, x0 + seg_w * 0.14), (1.0, x1 - seg_w * 0.14)):
            b.box((0.08, 0.08, floor_h * 0.84), (px, y0 - 0.02, z_mid), u_trim, rot_deg=(0, side_s * 32.0, 0))
    for sz_i in range(3):
        qz = z0 + 0.16 + sz_i * (floor_h * 0.32)
        qw = 0.22 if sz_i % 2 == 0 else 0.16
        for d_pos in (0.12, seg_w - 0.12):
            b.box((qw, 0.20, 0.22), (x0 + ux * d_pos + nx * 0.01, y0 + uy * d_pos + ny * 0.01, qz), g_trim, bevel=0.01, rot_deg=(0, 0, rot))


def add_faceted_wall_timber(b, w, d, fl, floor_h, g_trim, u_main, u_trim, poly_xy=None, z0_override=None):
    z0 = z0_override if z0_override is not None else ((fl - 1) * floor_h + 0.08)
    z_mid = z0 + floor_h * 0.5
    if poly_xy and len(poly_xy) > 4:
        sc = scale_poly(poly_xy, 1.0 + 0.014 * (fl - 1))
        b.poly_prism(sc, z0, floor_h, u_main)
        b.poly_prism(scale_poly(sc, 1.018), z0, 0.09, u_trim)
        b.poly_prism(scale_poly(sc, 1.015), z0 + floor_h - 0.07, 0.07, u_trim)
        for edge in find_south_wall_edges(sc):
            _add_segment_facade_ribs(b, edge, z0, floor_h, g_trim, u_main, u_trim)
            if fl > 1:
                x0, y0, x1, y1, rot_z = edge
                seg_w, ux, uy, nx, ny, rot = _edge_frame(x0, y0, x1, y1, rot_z)
                cols = max(2, int(round(seg_w / 1.2)))
                for c in range(cols):
                    dp = 0.25 + c * (max(0.2, seg_w - 0.50) / max(1, cols - 1))
                    b.wedge((0.10, 0.16, 0.16), (x0 + ux * dp + nx * 0.04, y0 + uy * dp + ny * 0.04, z0 - 0.08), g_trim, rot_deg=(0, 0, 180 + rot))
        return

    off = 0.12 * (fl - 1)
    jw, jd = w + off, d + off
    jy = -0.03 * (fl - 1)
    b.box((jw, jd, floor_h), (0, jy, z_mid), u_main, bevel=0.02)
    b.box((jw + 0.08, jd + 0.08, 0.09), (0, jy, z0 + 0.04), u_trim)
    b.box((jw + 0.06, jd + 0.06, 0.07), (0, jy, z0 + floor_h - 0.03), u_trim)
    if fl > 1:
        cols = max(2, int(round(jw / 1.1)))
        for c in range(cols):
            cx = -jw * 0.42 + c * (jw * 0.84 / max(1, cols - 1))
            b.wedge((0.10, 0.16, 0.16), (cx, -jd * 0.5 + jy - 0.04, z0 - 0.08), g_trim, rot_deg=(0, 0, 180))
    _add_segment_facade_ribs(b, (-jw * 0.5, -jd * 0.5 + jy, jw * 0.5, -jd * 0.5 + jy, 0.0), z0, floor_h, g_trim, u_main, u_trim)


def add_mullioned_window(b, wx, wy, wz, shutter_mat, flower_mat, edge_rot=0.0):
    rad = math.radians(edge_rot)
    nx, ny = math.sin(rad), -math.cos(rad)
    rot = (0, 0, edge_rot)
    b.box((0.72, 0.14, 0.96), (wx, wy, wz), "wood_dk", bevel=0.01, rot_deg=rot)
    b.box((0.82, 0.20, 0.12), (wx + nx * 0.02, wy + ny * 0.02, wz - 0.50), "limestone", rot_deg=rot)
    b.box((0.76, 0.16, 0.11), (wx + nx * 0.01, wy + ny * 0.01, wz + 0.50), "wood_dk", rot_deg=rot)
    b.box((0.56, 0.16, 0.76), (wx + nx * 0.01, wy + ny * 0.01, wz), "window_glow", rot_deg=rot)
    b.box((0.06, 0.18, 0.78), (wx + nx * 0.02, wy + ny * 0.02, wz), "wood_dk", rot_deg=rot)
    b.box((0.58, 0.18, 0.06), (wx + nx * 0.02, wy + ny * 0.02, wz), "wood_dk", rot_deg=rot)
    tx, ty = math.cos(rad), math.sin(rad)
    b.box((0.18, 0.11, 0.82), (wx - tx * 0.42 + nx * 0.02, wy - ty * 0.42 + ny * 0.02, wz), shutter_mat, rot_deg=rot)
    b.box((0.18, 0.11, 0.82), (wx + tx * 0.42 + nx * 0.02, wy + ty * 0.42 + ny * 0.02, wz), shutter_mat, rot_deg=rot)
    if flower_mat:
        b.box((0.68, 0.20, 0.16), (wx + nx * 0.12, wy + ny * 0.12, wz - 0.54), "wood_md", rot_deg=rot)
        b.sphere((0.28, 0.14, 0.14), (wx + nx * 0.14, wy + ny * 0.14, wz - 0.43), "leaf_lush")
        b.sphere(0.09, (wx - tx * 0.17 + nx * 0.17, wy - ty * 0.17 + ny * 0.17, wz - 0.39), flower_mat)
        b.sphere(0.09, (wx + tx * 0.15 + nx * 0.16, wy + ty * 0.15 + ny * 0.16, wz - 0.38), flower_mat)


def _add_juliet_balcony(b, wx, y_face, wz):
    b.box((0.84, 0.26, 0.09), (wx, y_face - 0.11, wz - 0.46), "wood_dk")
    b.box((0.86, 0.06, 0.28), (wx, y_face - 0.22, wz - 0.30), "iron")
    for rx in (-0.34, -0.17, 0.0, 0.17, 0.34):
        b.box((0.04, 0.06, 0.28), (wx + rx, y_face - 0.22, wz - 0.30), "iron")


def _add_facade_bay_accent(b, wx, y_face, wz, variant):
    if variant == 0:
        b.box((0.58, 0.08, 0.72), (wx, y_face - 0.01, wz), "wood_dk", rot_deg=(0, 38, 0))
        b.box((0.58, 0.08, 0.72), (wx, y_face - 0.01, wz), "wood_dk", rot_deg=(0, -38, 0))
    elif variant == 1:
        b.box((0.52, 0.16, 1.15), (wx, y_face - 0.04, wz), "stone_md", bevel=0.02)
        b.box((0.60, 0.20, 0.12), (wx, y_face - 0.05, wz + 0.56), "limestone")
    else:
        b.box((0.12, 0.38, 0.08), (wx, y_face - 0.18, wz + 0.24), "iron")
        b.box((0.42, 0.08, 0.34), (wx, y_face - 0.30, wz + 0.10), "brass", bevel=0.01)


def _resolve_door_spot(r, sample_poly, door_w, poly_ctx):
    edges = find_south_wall_edges(sample_poly)
    if not edges:
        return None
    flat_edges = [e for e in edges if abs(e[4]) < 1.0]
    pool = flat_edges if flat_edges else edges
    south_door = next((dr for dr in r.get("doors", []) if dr.get("facing") == "south"), None)
    if south_door and poly_ctx:
        tx = float(south_door["x"]) + 0.5 - poly_ctx["mid_x"]
        edge = min(pool, key=lambda e: max(0.0, e[0] - tx, tx - e[2]))
    else:
        edge = pool[0]
    x0, y0, x1, y1, rot_z = edge
    elen, ux, uy, nx, ny, _ = _edge_frame(x0, y0, x1, y1, rot_z)
    if elen < door_w + 0.35:
        edge = max(pool, key=lambda e: math.hypot(e[2] - e[0], e[3] - e[1]))
        x0, y0, x1, y1, rot_z = edge
        elen, ux, uy, nx, ny, _ = _edge_frame(x0, y0, x1, y1, rot_z)
    if elen < door_w + 0.25:
        return None
    pad = door_w * 0.5 + 0.24
    d_along = elen * 0.5
    if south_door and poly_ctx:
        d_along = (float(south_door["x"]) + 0.5 - poly_ctx["mid_x"] - x0) * ux + (-(float(south_door["y"]) - poly_ctx["mid_y"]) * poly_ctx["y_scale"] - y0) * uy
    d_along = max(pad, min(elen - pad, d_along))
    return (x0 + ux * d_along, y0 + uy * d_along, edge, d_along, elen, ux, uy, nx, ny)


def _add_door_and_signage(b, sample_poly, door_spot, floor_h, r):
    if not door_spot:
        return
    dx, dy, edge, d_along, elen, ux, uy, nx, ny = door_spot
    rot_z = edge[4]
    rot = (0, 0, rot_z)
    bid = r["id"]
    door_mat = "iron" if "vault" in (r["doors"][0]["kitId"] if r["doors"] else "") else "crimson" if bid == "rusty-flagon" else "wood_dk"
    door_w = 1.32 if r["doors"] and "double" in r["doors"][0]["kitId"] else 1.02
    door_h = 2.04
    b.box((door_w + 0.36, 0.56, 0.22), (dx + nx * 0.22, dy + ny * 0.22, 0.11), "limestone", bevel=0.02, rot_deg=rot)
    b.box((door_w + 0.24, 0.22, door_h + 0.16), (dx + nx * 0.02, dy + ny * 0.02, (door_h + 0.16) * 0.5), "limestone", bevel=0.02, rot_deg=rot)
    b.box((door_w, 0.24, door_h), (dx + nx * 0.04, dy + ny * 0.04, door_h * 0.5), door_mat, rot_deg=rot)
    for p_off in (-door_w * 0.25, 0.0, door_w * 0.25):
        b.box((0.055, 0.26, door_h - 0.08), (dx + ux * p_off + nx * 0.055, dy + uy * p_off + ny * 0.055, door_h * 0.5), "wood_md" if door_mat == "wood_dk" else "iron", rot_deg=rot)
    for hz in (0.56, 1.54):
        b.box((door_w * 0.44, 0.27, 0.08), (dx - ux * door_w * 0.22 + nx * 0.06, dy - uy * door_w * 0.22 + ny * 0.06, hz), "iron", rot_deg=rot)
    b.sphere(0.075, (dx + ux * door_w * 0.28 + nx * 0.17, dy + uy * door_w * 0.28 + ny * 0.17, 0.96), "brass")
    b.box((0.15, 0.20, 0.26), (dx - ux * door_w * 0.68 + nx * 0.16, dy - uy * door_w * 0.68 + ny * 0.16, 1.78), "iron", rot_deg=rot)
    b.sphere(0.09, (dx - ux * door_w * 0.68 + nx * 0.22, dy - uy * door_w * 0.68 + ny * 0.22, 1.74), "window_glow")

    if r.get("signage") and abs(rot_z) < 1.0:
        aw_w = min(elen - 0.40, 2.4)
        if aw_w >= 1.1:
            aw_cx = max(edge[0] + aw_w * 0.5 + 0.18, min(edge[2] - aw_w * 0.5 - 0.18, dx))
            stripes = max(4, int(round(aw_w / 0.34)))
            sw = aw_w / stripes
            cloth_a = "emerald" if "tea" in bid or "apothecary" in bid else "cobalt" if "guild" in bid else "crimson"
            for s in range(stripes):
                sx = aw_cx - aw_w * 0.5 + (s + 0.5) * sw
                b.wedge((sw * 0.98, 0.60, 0.26), (sx, dy - 0.28, floor_h + 0.04), cloth_a if s % 2 == 0 else "cream")
        sign_x = dx - 1.35 if dx - 1.35 >= edge[0] + 0.40 else (dx + 1.35 if dx + 1.35 <= edge[2] - 0.40 else None)
        if sign_x is not None and is_flat_south_segment(sample_poly, sign_x, 0.28):
            sy = south_wall_y_at(sample_poly, sign_x)
            if sy is not None:
                b.box((0.14, 0.48, 0.09), (sign_x, sy - 0.24, floor_h * 0.90), "iron")
                b.box((0.52, 0.11, 0.38), (sign_x, sy - 0.40, floor_h * 0.78), "brass", bevel=0.015)


def add_openings_and_facade_props(b, w, d, floors, floor_h, r, poly_xy=None, poly_ctx=None, upper_h=None, top_z=None):
    bid = r["id"]
    uh = upper_h if upper_h is not None else floor_h
    tz = top_z if top_z is not None else (0.08 + floor_h + max(0, floors - 1) * uh)
    shutter_mat = ("emerald", "cobalt", "crimson", "wood_md")[int(hval(bid, 1) * 4) % 4]
    flower_mat = ("blossom_cherry", "gold_cloth", "wisteria", "crimson")[int(hval(bid, 2) * 4) % 4]
    sample_poly = poly_xy if poly_xy else [(-w * 0.5, -d * 0.5), (w * 0.5, -d * 0.5), (w * 0.5, d * 0.5), (-w * 0.5, d * 0.5)]
    door_w = 1.32 if r["doors"] and "double" in r["doors"][0]["kitId"] else 1.02
    door_spot = _resolve_door_spot(r, sample_poly, door_w, poly_ctx)
    _add_door_and_signage(b, sample_poly, door_spot, floor_h, r)

    wide_multi = w >= 5.5 and floors >= 2
    edges = find_south_wall_edges(sample_poly)
    for fl in range(1, floors + 1):
        wz = (0.08 + floor_h * 0.54) if fl == 1 else (0.08 + floor_h + (fl - 2) * uh + uh * 0.52)
        fl_poly = scale_poly(sample_poly, 1.0 + 0.014 * (fl - 1)) if len(sample_poly) > 4 else sample_poly
        for edge in find_south_wall_edges(fl_poly):
            x0, y0, x1, y1, rot_z = edge
            seg_w, ux, uy, nx, ny, _ = _edge_frame(x0, y0, x1, y1, rot_z)
            if seg_w < 1.35:
                continue
            win_cols = max(1, min(3 if wide_multi else 4, int(round(seg_w / (2.35 if wide_multi else 1.95)))))
            step = min(2.30 if wide_multi else 1.85, (seg_w * 0.72) / max(1, win_cols - 1)) if win_cols > 1 else 0.0
            for c in range(win_cols):
                dp = seg_w * 0.5 + (c - (win_cols - 1) * 0.5) * step
                if dp < 0.45 or dp > seg_w - 0.45:
                    continue
                wx, wy = x0 + ux * dp + nx * 0.03, y0 + uy * dp + ny * 0.03
                if abs(rot_z) < 1.0 and not is_flat_south_segment(fl_poly, wx, 0.36):
                    continue
                if fl == 1 and door_spot and math.hypot(wx - door_spot[0], wy - door_spot[1]) < 1.15:
                    continue
                if wide_multi and fl >= 2 and abs(rot_z) < 1.0 and int(hval(bid, fl * 19 + c * 7) * 5) == 0 and len(edges) == 1:
                    _add_facade_bay_accent(b, wx, wy, wz, (fl + c) % 3)
                    continue
                add_mullioned_window(b, wx, wy, wz, shutter_mat, flower_mat if fl > 1 or hval(bid, c + 3) > 0.35 else None, edge_rot=rot_z)
                if wide_multi and fl >= 2 and abs(rot_z) < 1.0 and c == win_cols - 1 and hval(bid, fl * 11) > 0.45:
                    _add_juliet_balcony(b, wx, wy, wz)

    if r["chimneys"]:
        cmat = "roof_tin" if "tin" in r["chimneys"][0] else "brick_red"
        cx, cy = safe_interior_point(sample_poly, -w * 0.24, d * 0.14)
        cz = tz + 0.85
        b.box((0.52, 0.52, 1.15), (cx, cy, cz), cmat, bevel=0.02)
        b.box((0.60, 0.60, 0.12), (cx, cy, cz + 0.60), "limestone")
        b.cyl(0.12, 0.10, 0.22, (cx, cy, cz + 0.74), "roof_terra", segs=8)


def add_building_vines(b, w, d, floors, floor_h, r, poly_xy=None, top_z=None):
    """Drape rich multi-cluster 3D ivy, moss & blossoms anchored along actual south edges."""
    bid = r["id"]
    if hval(bid, 9) < 0.18:
        return
    sample_poly = poly_xy if poly_xy else [(-w * 0.5, -d * 0.5), (w * 0.5, -d * 0.5), (w * 0.5, d * 0.5), (-w * 0.5, d * 0.5)]
    edges = find_south_wall_edges(sample_poly)
    if not edges:
        return
    x0, y0, x1, y1, rot_z = edges[0]
    elen, ux, uy, nx, ny, _ = _edge_frame(x0, y0, x1, y1, rot_z)
    top_h = (top_z if top_z is not None else floors * floor_h) + 0.08
    vine_side = -1.0 if hval(bid, 10) < 0.5 else 1.0
    v_along = 0.26 if vine_side < 0 else (elen - 0.26)
    fl_m = ("blossom_cherry", "wisteria", "gold_cloth", "crimson")[int(hval(bid, 11) * 4) % 4]
    for step in range(9):
        t = step / 8.0
        pz = 0.22 + t * (top_h - 0.25)
        da = max(0.12, min(elen - 0.12, v_along + (0.20 if step % 2 == 0 else -0.14) * (-vine_side)))
        px = x0 + ux * da + nx * (0.09 + 0.05 * t)
        py = y0 + uy * da + ny * (0.09 + 0.05 * t)
        b.sphere((0.20, 0.14, 0.18), (px, py, pz), "leaf_lush" if step % 2 == 0 else "leaf_forest")
        if step % 3 == 1:
            b.sphere((0.11, 0.10, 0.11), (px + nx * 0.05, py + ny * 0.05, pz + 0.05), fl_m)

    for g_idx, e in enumerate(edges):
        el, eux, euy, enx, eny, _ = _edge_frame(*e)
        gn = max(3, int(round(el * 1.3)))
        for i in range(gn):
            da = 0.25 + i * (max(0.2, el - 0.50) / max(1, gn - 1))
            gx = e[0] + eux * da + enx * 0.12
            gy = e[1] + euy * da + eny * 0.12
            gz = top_h - (0.08 if i % 2 == 0 else 0.16)
            b.sphere((0.18, 0.14, 0.14), (gx, gy, gz), "leaf_lush" if (i + g_idx) % 2 == 0 else "moss")
            if i % 3 == 0:
                b.sphere(0.08, (gx + enx * 0.06, gy + eny * 0.06, gz - 0.04), fl_m)

    left_e = min(edges, key=lambda e: e[0])
    right_e = max(edges, key=lambda e: e[2])
    _, lux, luy, lnx, lny, _ = _edge_frame(*left_e)
    _, rux, ruy, rnx, rny, _ = _edge_frame(*right_e)
    b.sphere((0.28, 0.22, 0.20), (left_e[0] + lux * 0.28 + lnx * 0.12, left_e[1] + luy * 0.28 + lny * 0.12, 0.16), "leaf_forest")
    b.sphere((0.26, 0.22, 0.18), (right_e[2] - rux * 0.28 + rnx * 0.12, right_e[3] - ruy * 0.28 + rny * 0.12, 0.15), "moss")
