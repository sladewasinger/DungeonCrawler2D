"""Roof & shingle course builders supporting rectangular, ortho-L, and chamfered Havenhold buildings."""

import math
from buildings.detail_builders import hval
from buildings.poly_helpers import (
    decompose_ortho_l_rects,
    point_in_poly,
    safe_interior_point,
    scale_poly,
    south_wall_y_at,
)


def _add_roof_shingle_courses(b, rw, rd, top_z, rh, rmat, trim, seed_id, full_depth=False, x_offset=0.0, y_offset=0.0):
    """Build stepped 3D overlapping shingle/barrel-tile courses across slopes."""
    y_start = -rd * 0.5
    y_end = rd * 0.5 if full_depth else 0.0
    slope_run = max(0.5, y_end - y_start)
    tilt_deg = math.degrees(math.atan2(rh, slope_run))
    courses = max(5, min(12, int(round(slope_run * 1.45))))
    cols = max(6, int(round(rw / 0.26)))
    tile_w = (rw * 0.96) / cols
    course_d = slope_run / courses
    for i in range(courses):
        t = (i + 0.5) / courses
        cy = y_offset + y_start + slope_run * t
        cz = top_z + rh * t + 0.055
        b.box((rw, course_d * 1.06, 0.07), (x_offset, cy, cz), trim if i == 0 else rmat, rot_deg=(tilt_deg, 0, 0))
        stagger = 0.5 if (i % 2 == 1) else 0.0
        for c in range(cols):
            rx = x_offset - rw * 0.48 + ((c + stagger + 0.5) / cols) * (rw * 0.96)
            if abs(rx - x_offset) > rw * 0.485:
                continue
            lift = 0.045 if (c + i) % 2 == 0 else 0.015
            tmat = "copper" if (rmat == "roof_tin" and int(hval(seed_id, i * 17 + c) * 9) == 0) else rmat
            b.box((tile_w * 0.84, course_d * 0.96, 0.06 + lift), (rx, cy - 0.01, cz + 0.02 + lift * 0.5), tmat, rot_deg=(tilt_deg, 0, 0))


def _add_eave_moss_cluster(b, x, y, z):
    b.sphere((0.24, 0.18, 0.11), (x, y, z), "moss")
    b.sphere((0.18, 0.14, 0.09), (x + 0.14, y - 0.04, z + 0.02), "leaf_forest")
    b.sphere((0.15, 0.13, 0.09), (x - 0.11, y + 0.05, z + 0.03), "leaf_lush")


def _add_parapet_merlons(b, rw, rd, top_z, trim, rmat, cx=0.0, cy=0.0):
    cols = max(4, int(round(rw / 0.48)))
    bw = (rw * 0.96) / cols
    for py in (cy - rd * 0.48, cy + rd * 0.48):
        b.box((rw, 0.15, 0.14), (cx, py, top_z + 0.15), trim)
        for c in range(cols):
            bx = cx - rw * 0.48 + (c + 0.5) * bw
            mh = 0.24 if c % 2 == 0 else 0.14
            b.box((bw * 0.84, 0.18, mh), (bx, py, top_z + 0.22 + mh * 0.5), trim if c % 2 == 0 else rmat, bevel=0.01)
    for px in (cx - rw * 0.47, cx + rw * 0.47):
        for py in (cy - rd * 0.47, cy + rd * 0.47):
            b.box((0.24, 0.24, 0.42), (px, py, top_z + 0.30), trim, bevel=0.015)
            b.sphere(0.075, (px, py, top_z + 0.55), "brass")


def _deck_mat_pair(rmat):
    pairs = {
        "roof_terra": ("stone_md", "limestone"),
        "roof_slate": ("stone_md", "stone_dk"),
        "roof_shingle": ("wood_md", "wood_lt"),
        "roof_tin": ("stone_dk", "stone_md"),
        "roof_copper": ("stone_md", "roof_copper"),
    }
    return pairs.get(rmat, ("stone_md", "stone_dk"))


def _add_flat_deck_detail(b, dw, dd, deck_z, trim, rmat, seed_id, cx=0.0, cy=0.0, clip_poly=None):
    """Cohesive same-family flagstone/timber flat roof deck with rooftop monitor & planters."""
    deck_mat, alt_mat = _deck_mat_pair(rmat)
    joint_mat = "iron" if deck_mat == "stone_dk" else "stone_dk"
    if not clip_poly:
        b.box((dw, dd, 0.12), (cx, cy, deck_z), joint_mat, bevel=0.02)
    min_x, max_x = cx - dw * 0.5, cx + dw * 0.5
    min_y, max_y = cy - dd * 0.5, cy + dd * 0.5
    cols = max(5, int(round(dw / 0.32)))
    rows = max(4, int(round(dd / 0.32)))
    pw, pd = (dw * 0.96) / cols, (dd * 0.96) / rows
    for ry in range(rows):
        off = 0.35 if ry % 2 == 1 else 0.0
        for rx in range(cols):
            px = min_x + 0.02 * dw + ((rx + off + 0.5) % cols) * pw
            py = min_y + 0.02 * dd + (ry + 0.5) * pd
            if clip_poly and not point_in_poly(px, py, clip_poly):
                continue
            ph = 0.09 if (rx + ry * 2) % 3 == 0 else 0.06
            pmat = deck_mat if (rx + ry) % 3 != 0 else alt_mat
            b.box((pw * 0.86, pd * 0.86, ph), (px, py, deck_z + 0.06 + ph * 0.5), pmat, bevel=0.01)
    mx, my = safe_interior_point(clip_poly, cx + 0.08, cy + 0.04) if clip_poly else (cx + 0.08, cy + 0.04)
    is_botanical = any(k in seed_id for k in ("herbarium", "conservatory", "garden", "florist", "dyer"))
    if is_botanical:
        mw, md = min(1.20, dw * 0.42), min(1.00, dd * 0.42)
        b.box((mw, md, 0.30), (mx, my, deck_z + 0.22), "iron")
        b.gable(mw + 0.08, md + 0.08, 0.32, (mx, my, deck_z + 0.37), "glass_dark")
    else:
        mw, md = min(0.90, dw * 0.34), min(0.80, dd * 0.34)
        b.box((mw, md, 0.26), (mx, my, deck_z + 0.20), "wood_dk")
        b.hip(mw + 0.12, md + 0.12, 0.26, (mx, my, deck_z + 0.33), rmat, inset=0.16)
        b.sphere(0.07, (mx, my, deck_z + 0.62), "brass")


def _add_cone_spire(b, cx, cy, top_z, rh, rmat, trim, rad):
    tz = top_z + rh * 0.56
    b.cyl(rad, 0.04, rh * 1.18, (cx, cy, tz), trim, segs=16)
    for ring in range(5):
        rt = ring / 5.0
        r0 = rad * (1.0 - rt * 0.82)
        r1 = max(0.04, rad * (1.0 - (rt + 0.19) * 0.82))
        b.cyl(r0 + 0.03, r1 + 0.01, rh * 0.20, (cx, cy, tz + rt * rh * 1.12), rmat if ring % 2 == 0 else trim, segs=16)
    b.sphere(0.11, (cx, cy, top_z + rh * 1.24), "brass")


def _add_rect_roof(b, rect, top_z, rh, style, rmat, trim, seed_id, add_finials=True):
    cx, cy, w, d = rect
    rw, rd = w + 0.32, d + 0.32
    if style == "gable":
        b.gable(rw, rd, rh, (cx, cy, top_z), rmat)
        _add_roof_shingle_courses(b, rw, rd, top_z, rh, rmat, trim, seed_id, x_offset=cx, y_offset=cy)
        b.box((rw + 0.10, 0.16, 0.16), (cx, cy, top_z + rh + 0.05), trim, bevel=0.02)
        if add_finials:
            for rx in (cx - rw * 0.46, cx + rw * 0.46):
                b.sphere(0.085, (rx, cy, top_z + rh + 0.15), "brass")
    elif style == "hip":
        b.hip(rw, rd, rh, (cx, cy, top_z), rmat, inset=min(w, d) * 0.24)
        _add_roof_shingle_courses(b, rw * 0.86, rd, top_z, rh, rmat, trim, seed_id, x_offset=cx, y_offset=cy)
        b.box((max(0.35, w * 0.48), 0.14, 0.13), (cx, cy, top_z + rh + 0.04), trim, bevel=0.02)
    elif style == "mansard":
        inset = min(w, d) * 0.24
        b.hip(rw, rd, rh * 0.72, (cx, cy, top_z), rmat, inset=inset)
        _add_roof_shingle_courses(b, rw * 0.88, rd, top_z, rh * 0.72, rmat, trim, seed_id, x_offset=cx, y_offset=cy)
        deck_w, deck_d = max(1.0, rw - inset * 1.85), max(1.0, rd - inset * 1.85)
        cap_z, cap_h = top_z + rh * 0.71, rh * 0.44
        b.hip(deck_w, deck_d, cap_h, (cx, cy, cap_z), rmat, inset=min(deck_w, deck_d) * 0.22)
        _add_roof_shingle_courses(b, deck_w * 0.90, deck_d, cap_z, cap_h, rmat, trim, seed_id, full_depth=True, x_offset=cx, y_offset=cy)
        b.box((max(0.40, deck_w * 0.52), 0.14, 0.13), (cx, cy, cap_z + cap_h + 0.04), trim, bevel=0.02)
        b.sphere(0.08, (cx, cy, cap_z + cap_h + 0.14), "brass")
    elif style == "cone-turret":
        b.hip(rw, rd, rh * 0.72, (cx, cy, top_z), rmat, inset=0.55)
        _add_roof_shingle_courses(b, rw * 0.85, rd, top_z, rh * 0.72, rmat, trim, seed_id, x_offset=cx, y_offset=cy)
        _add_cone_spire(b, cx + w * 0.18, cy, top_z, rh, rmat, trim, min(w, d) * 0.30)
    elif style == "sawtooth-skylight":
        strips = max(2, int(round(d / 1.8)))
        step_d = d / strips
        for s in range(strips):
            sy = cy - d * 0.5 + (s + 0.5) * step_d
            b.wedge((rw, step_d * 0.92, rh * 0.75), (cx, sy, top_z), rmat)
            _add_roof_shingle_courses(b, rw * 0.96, step_d * 0.92, top_z, rh * 0.75, rmat, trim, seed_id, full_depth=True, x_offset=cx, y_offset=sy)
            b.box((w * 0.88, 0.06, rh * 0.52), (cx, sy + step_d * 0.44, top_z + rh * 0.44), "window_glow")
    elif style == "flat-parapet":
        b.box((rw, rd, 0.18), (cx, cy, top_z + 0.08), "stone_dk", bevel=0.02)
        _add_parapet_merlons(b, rw, rd, top_z, trim, rmat, cx=cx, cy=cy)
        _add_flat_deck_detail(b, rw * 0.92, rd * 0.88, top_z + 0.18, trim, rmat, seed_id, cx=cx, cy=cy)
    else:
        b.wedge((rw, rd, rh * 0.85), (cx, cy, top_z), rmat)
        _add_roof_shingle_courses(b, rw, rd, top_z, rh * 0.85, rmat, trim, seed_id, full_depth=True, x_offset=cx, y_offset=cy)


def _add_chamfer_parapet_rim(b, poly, top_z, trim, rmat):
    n = len(poly)
    for i in range(n):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % n]
        elen = math.hypot(x1 - x0, y1 - y0)
        rot_z = math.degrees(math.atan2(y1 - y0, x1 - x0))
        b.box((elen, 0.16, 0.14), (0.5 * (x0 + x1), 0.5 * (y0 + y1), top_z + 0.21), trim, rot_deg=(0, 0, rot_z))
        b.box((0.22, 0.22, 0.34), (x0, y0, top_z + 0.31), trim, bevel=0.015)
        b.sphere(0.065, (x0, y0, top_z + 0.51), "brass")
        merlons = max(2, int(round(elen / 0.52)))
        for c in range(merlons):
            t = (c + 0.5) / merlons
            mx = x0 + t * (x1 - x0)
            my = y0 + t * (y1 - y0)
            mh = 0.22 if c % 2 == 0 else 0.13
            b.box((min(0.36, elen / merlons * 0.78), 0.18, mh), (mx, my, top_z + 0.28 + mh * 0.5), trim if c % 2 == 0 else rmat, rot_deg=(0, 0, rot_z))


def _add_chamfer_poly_roof(b, sc_poly, w, d, top_z, rh, style, rmat, trim, seed_id):
    """Polygon-clipped parapet flagstones OR full-coverage staggered 3D shingles over tapered core."""
    xs = [p[0] for p in sc_poly]
    ys = [p[1] for p in sc_poly]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)
    cx, cy = safe_interior_point(sc_poly, 0.0, 0.0)
    if style == "flat-parapet":
        b.poly_prism(scale_poly(sc_poly, 1.03), top_z, 0.16, "stone_dk")
        _add_chamfer_parapet_rim(b, scale_poly(sc_poly, 1.01), top_z, trim, rmat)
        _add_flat_deck_detail(
            b, (max_x - min_x) * 0.96, (max_y - min_y) * 0.96, top_z + 0.16,
            trim, rmat, seed_id, cx=0.5 * (min_x + max_x), cy=0.5 * (min_y + max_y),
            clip_poly=scale_poly(sc_poly, 0.96),
        )
        return

    layers = 9
    lh = rh / layers
    poly_tiers = []
    for k in range(layers):
        t = k / max(1, layers - 1)
        sc_k = 1.03 - t * 0.76
        pk = [(cx + (px - cx) * sc_k, cy + (py - cy) * sc_k) for px, py in sc_poly]
        poly_tiers.append(pk)
        b.poly_prism(pk, top_z + k * lh, lh * 1.04, trim if k == 0 else rmat)

    dx, dy = 0.26, 0.36
    nx = max(4, int(round((max_x - min_x + 0.2) / dx)))
    ny = max(4, int(round((max_y - min_y + 0.2) / dy)))
    eave_poly = poly_tiers[0]
    for ri in range(ny):
        ry = min_y - 0.05 + (ri + 0.5) * dy
        stagger = 0.5 * dx if ri % 2 == 1 else 0.0
        tilt_deg = 11.0 if ry < cy else -11.0
        for ci in range(nx):
            rx = min_x - 0.05 + ci * dx + stagger
            if not point_in_poly(rx, ry, eave_poly):
                continue
            k_top = 0
            for k in range(1, layers):
                if point_in_poly(rx, ry, poly_tiers[k]):
                    k_top = k
                else:
                    break
            lift = 0.045 if (ci + ri) % 2 == 0 else 0.015
            tmat = trim if k_top == 0 else ("copper" if (rmat == "roof_tin" and int(hval(seed_id, ri * 17 + ci) * 8) == 0) else rmat)
            tz = top_z + (k_top + 0.9) * lh + lift * 0.4
            b.box((0.21, 0.30, 0.06 + lift), (rx, ry, tz), tmat, rot_deg=(tilt_deg, 0, 0))

    b.box((max(0.35, w * 0.34), 0.14, 0.13), (cx, cy, top_z + rh + 0.04), trim, bevel=0.02)
    if style == "cone-turret":
        _add_cone_spire(b, cx + w * 0.10, cy, top_z + rh * 0.15, rh * 0.90, rmat, trim, min(w, d) * 0.24)


def add_detailed_roof(b, w, d, top_z, r, roof_mat_keys, poly_xy=None):
    style = r["roofStyle"]
    rmat, trim = roof_mat_keys.get(r["roofMaterial"], ("roof_terra", "stone_lt"))
    rh = max(0.75, min(1.48, min(w, d) * 0.31))
    l_rects = decompose_ortho_l_rects(poly_xy) if poly_xy and len(poly_xy) > 4 else None
    sc_poly = scale_poly(poly_xy, 1.0 + 0.014 * (int(r["floors"]) - 1)) if poly_xy else None
    if l_rects:
        main_r, wing_r = l_rects
        pad_fl = 0.12 * (int(r["floors"]) - 1)
        m_box = (main_r[0], main_r[1], main_r[2] + pad_fl, main_r[3] + pad_fl)
        w_box = (wing_r[0], wing_r[1], wing_r[2] + pad_fl, wing_r[3] + pad_fl)
        rh_m = max(0.75, min(1.42, min(m_box[2], m_box[3]) * 0.31))
        rh_w = max(0.55, min(rh_m * 0.86, min(w_box[2], w_box[3]) * 0.35))
        _add_rect_roof(b, m_box, top_z, rh_m, style, rmat, trim, r["id"], add_finials=True)
        wing_style = "hip" if style in ("cone-turret", "sawtooth-skylight", "mansard") else style
        _add_rect_roof(b, w_box, top_z, rh_w, wing_style, rmat, trim, r["id"], add_finials=False)
        rh = rh_m
    elif poly_xy and len(poly_xy) > 4:
        _add_chamfer_poly_roof(b, sc_poly, w, d, top_z, rh, style, rmat, trim, r["id"])
    else:
        _add_rect_roof(b, (0.0, 0.0, w, d), top_z, rh, style, rmat, trim, r["id"], add_finials=True)

    sample_poly = sc_poly if poly_xy and len(poly_xy) > 4 else [(-w * 0.5, -d * 0.5), (w * 0.5, -d * 0.5), (w * 0.5, d * 0.5), (-w * 0.5, d * 0.5)]
    for mx in (-w * 0.32, w * 0.30):
        my = south_wall_y_at(sample_poly, mx)
        if my is not None:
            _add_eave_moss_cluster(b, mx, my - 0.12, top_z + 0.08)
    rafter_n = max(3, int(round(w / 0.72)))
    for i in range(rafter_n):
        rx = -w * 0.44 + i * (w * 0.88 / max(1, rafter_n - 1))
        ry = south_wall_y_at(sample_poly, rx)
        if ry is not None:
            b.box((0.08, 0.20, 0.09), (rx, ry - 0.14, top_z - 0.02), "wood_dk")
    if int(r["floors"]) >= 2 and style in ("gable", "hip", "mansard") and w >= 4.0 and not l_rects:
        dx, dy = safe_interior_point(sample_poly, w * 0.14, -d * 0.20)
        dz = top_z + rh * 0.56
        b.box((0.86, 0.92, 0.72), (dx, dy, dz), "plaster_warm")
        b.gable(0.96, 1.02, 0.38, (dx, dy, dz + 0.36), trim)
        b.box((0.52, 0.12, 0.44), (dx, dy - 0.44, dz), "wood_dk")
        b.box((0.40, 0.14, 0.34), (dx, dy - 0.46, dz), "window_glow")
    return top_z + rh + 0.22
