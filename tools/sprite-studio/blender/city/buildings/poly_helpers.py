"""Pure polygon-snapping & L-wing/chamfer decomposition helpers for Havenhold buildings."""

import math


def point_in_poly(x, y, poly):
    inside = False
    n = len(poly)
    for i in range(n):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % n]
        if ((y0 > y) != (y1 > y)) and (x < (x1 - x0) * (y - y0) / ((y1 - y0) or 1e-9) + x0):
            inside = not inside
    return inside


def scale_poly(poly, factor):
    return [(px * factor, py * factor) for px, py in poly]


def south_wall_y_at(poly_xy, wx):
    """Return southernmost (minimum Y) wall crossing wx, or None if wx misses polygon."""
    if not poly_xy:
        return None
    hits = []
    n = len(poly_xy)
    for i in range(n):
        x0, y0 = poly_xy[i]
        x1, y1 = poly_xy[(i + 1) % n]
        dx = x1 - x0
        if abs(dx) < 1e-5:
            continue
        if min(x0, x1) - 1e-4 <= wx <= max(x0, x1) + 1e-4:
            t = max(0.0, min(1.0, (wx - x0) / dx))
            hits.append(y0 + t * (y1 - y0))
    return min(hits) if hits else None


def is_flat_south_segment(poly_xy, wx, span=0.40):
    """True when (wx-span .. wx+span) sits continuously on one straight or gently sloped south wall."""
    yl = south_wall_y_at(poly_xy, wx - span)
    yc = south_wall_y_at(poly_xy, wx)
    yr = south_wall_y_at(poly_xy, wx + span)
    if yl is None or yc is None or yr is None:
        return False
    # True straight segment has collinear points: |(yl + yr)*0.5 - yc| < 0.04
    return abs((yl + yr) * 0.5 - yc) < 0.05


def find_south_wall_edges(poly_xy):
    """Return front-facing flat south & south-chamfer edges [(x0, y0, x1, y1, rot_deg_z)] sorted flat-then-widest."""
    flat = []
    diagonal = []
    n = len(poly_xy)
    for i in range(n):
        x0, y0 = poly_xy[i]
        x1, y1 = poly_xy[(i + 1) % n]
        if x1 < x0:
            x0, y0, x1, y1 = x1, y1, x0, y0
        dx = x1 - x0
        dy = y1 - y0
        elen = math.hypot(dx, dy)
        if dx < 0.35 or elen < 1.2:
            continue
        xm, ym = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        # Normal pointing south (negative Y) for left->right edge
        ny = -dx / max(1e-5, elen)
        if abs(dy) <= 0.06:
            if point_in_poly(xm, ym + 0.18, poly_xy) and not point_in_poly(xm, ym - 0.18, poly_xy):
                flat.append((x0, y0, x1, y1, 0.0))
        elif ny < -0.25 and abs(dy) / dx <= 1.65:
            ux, uy = dx / max(1e-5, elen), dy / max(1e-5, elen)
            nx, nny = uy, -ux
            if point_in_poly(xm - nx * 0.25, ym - nny * 0.25, poly_xy) and not point_in_poly(xm + nx * 0.25, ym + nny * 0.25, poly_xy):
                diagonal.append((x0, y0, x1, y1, math.degrees(math.atan2(dy, dx))))
    flat.sort(key=lambda e: -math.hypot(e[2] - e[0], e[3] - e[1]))
    diagonal.sort(key=lambda e: -math.hypot(e[2] - e[0], e[3] - e[1]))
    return flat + diagonal


def find_south_wall_segments(poly_xy):
    """Compatibility wrapper returning [(x0, x1, y_mid)] for horizontal segments."""
    return [(x0, x1, 0.5 * (y0 + y1)) for x0, y0, x1, y1, rz in find_south_wall_edges(poly_xy) if abs(rz) < 1.0]


def _band_x_range(poly_xy, y_mid):
    xs = []
    n = len(poly_xy)
    for i in range(n):
        x0, y0 = poly_xy[i]
        x1, y1 = poly_xy[(i + 1) % n]
        if (y0 > y_mid) != (y1 > y_mid):
            xs.append(x0 + (y_mid - y0) * (x1 - x0) / ((y1 - y0) or 1e-9))
    if len(xs) < 2:
        return None
    return min(xs), max(xs)


def decompose_ortho_l_rects(poly_xy):
    """Split a 6-vertex orthogonal L-shape into (main_rect, wing_rect) tuples (cx, cy, w, d)."""
    if len(poly_xy) != 6:
        return None
    n = len(poly_xy)
    for i in range(n):
        x0, y0 = poly_xy[i]
        x1, y1 = poly_xy[(i + 1) % n]
        if abs(x1 - x0) > 1e-3 and abs(y1 - y0) > 1e-3:
            return None
    ys = sorted({round(p[1], 3) for p in poly_xy})
    if len(ys) != 3:
        return None
    bands = []
    for ya, yb in ((ys[0], ys[1]), (ys[1], ys[2])):
        xr = _band_x_range(poly_xy, 0.5 * (ya + yb))
        if not xr:
            return None
        bands.append((xr[0], xr[1], ya, yb))
    (ax0, ax1, ay0, ay1), (bx0, bx1, by0, by1) = bands
    area_a = (ax1 - ax0) * (ay1 - ay0)
    area_b = (bx1 - bx0) * (by1 - by0)
    wide, narrow = (bands[0], bands[1]) if area_a >= area_b else (bands[1], bands[0])
    wx0, wx1, wy0, wy1 = wide
    nx0, nx1, ny0, ny1 = narrow
    ov = 0.42
    if ny1 <= wy0 + 1e-3:
        ny1 = min(wy1, wy0 + ov)
    else:
        ny0 = max(wy0, wy1 - ov)
    main = (0.5 * (wx0 + wx1), 0.5 * (wy0 + wy1), wx1 - wx0, wy1 - wy0)
    wing = (0.5 * (nx0 + nx1), 0.5 * (ny0 + ny1), nx1 - nx0, ny1 - ny0)
    return main, wing


def safe_interior_point(poly_xy, cx, cy):
    """Return (cx, cy) if comfortably inside polygon, else centroid of largest interior band."""
    if not poly_xy:
        return cx, cy
    if point_in_poly(cx, cy, scale_poly(poly_xy, 0.78)):
        return cx, cy
    rects = decompose_ortho_l_rects(poly_xy)
    if rects:
        return rects[0][0], rects[0][1]
    n = len(poly_xy)
    return sum(p[0] for p in poly_xy) / n, sum(p[1] for p in poly_xy) / n
