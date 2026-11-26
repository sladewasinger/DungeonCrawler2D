"""Headless Blender generator rendering 11 3D cel-shaded Havenhold architectural assets."""

import os
import sys

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from city_materials import (  # noqa: E402
    add_box,
    add_cylinder,
    add_gable_roof,
    add_paned_window,
    add_sphere,
    parse_out_dir,
    render_city_pair,
    reset_city_studio,
)


def build_city_wall(out_dir):
    m = reset_city_studio(64, 80, target_z=0.55)
    add_box("Plinth", (1.28, 0.98, 0.28), (0.0, 0.0, 0.14), m["stone_dk"], bevel=0.015)
    for row in range(3):
        z = 0.38 + row * 0.28
        offset = 0.16 if row % 2 else -0.16
        for i in (-1, 0, 1):
            add_box(f"Brick_{row}_{i}", (0.40, 0.90, 0.25), (i * 0.41 + offset * 0.25, 0.0, z), m["stone_lt"], bevel=0.014)
    add_box("Walkway", (1.28, 0.94, 0.10), (0.0, 0.0, 1.12), m["stone_md"], bevel=0.01)
    for mx in (-0.42, 0.0, 0.42):
        add_box(f"MerlonF_{mx}", (0.28, 0.22, 0.28), (mx, -0.34, 1.28), m["stone_lt"], bevel=0.012)
        add_box(f"MerlonCap_{mx}", (0.32, 0.26, 0.07), (mx, -0.34, 1.44), m["stone_md"], bevel=0.008)
    add_box("ArrowSlit", (0.10, 0.14, 0.42), (0.0, -0.44, 0.72), m["iron"], bevel=0.0)
    add_box("MossTrim", (1.26, 0.99, 0.08), (0.0, 0.0, 0.04), m["roof_moss"], bevel=0.008)
    render_city_pair(out_dir, "city-wall")


def build_city_wall_tower(out_dir):
    m = reset_city_studio(96, 128, target_z=0.95)
    add_cylinder("BasePlinth", 0.92, 0.86, 0.36, (0.0, 0.0, 0.18), m["stone_dk"], segs=8, smooth=False)
    add_cylinder("Shaft", 0.82, 0.78, 1.18, (0.0, 0.0, 0.92), m["stone_lt"], segs=8, smooth=False)
    add_cylinder("Band", 0.86, 0.86, 0.12, (0.0, 0.0, 1.46), m["stone_md"], segs=8, smooth=False)
    add_cylinder("Hoarding", 0.96, 0.96, 0.36, (0.0, 0.0, 1.66), m["wood_md"], segs=8, smooth=False)
    for k in range(6):
        ang_x = -0.65 + k * 0.26
        add_box(f"Strut_{k}", (0.08, 0.18, 0.22), (ang_x, -0.78, 1.46), m["wood_dk"], bevel=0.006)
    add_box("Slit", (0.10, 0.14, 0.45), (0.0, -0.80, 0.95), m["iron"], bevel=0.0)
    add_cylinder("Spire", 1.08, 0.05, 0.88, (0.0, 0.0, 2.24), m["roof_slate"], segs=8, smooth=False)
    add_cylinder("Finial", 0.06, 0.02, 0.24, (0.0, 0.0, 2.74), m["brass"], segs=8)
    add_box("Banner", (0.28, 0.04, 0.56), (0.42, -0.88, 1.15), m["crimson"], bevel=0.004)
    render_city_pair(out_dir, "city-wall-tower")


def build_city_gate_tower(out_dir):
    m = reset_city_studio(128, 144, target_z=1.05)
    add_box("Plinth", (2.35, 1.35, 0.36), (0.0, 0.0, 0.18), m["stone_dk"], bevel=0.016)
    for sx in (-0.82, 0.82):
        add_box(f"Buttress_{sx}", (0.68, 1.24, 1.65), (sx, 0.0, 1.05), m["stone_lt"], bevel=0.018)
        add_box(f"ButtressCap_{sx}", (0.76, 1.32, 0.14), (sx, 0.0, 1.92), m["stone_md"], bevel=0.012)
        add_box(f"Sconce_{sx}", (0.14, 0.18, 0.20), (sx * 0.72, -0.68, 1.02), m["iron"], bevel=0.008)
        add_sphere(f"Flame_{sx}", (0.09, 0.09, 0.14), (sx * 0.72, -0.72, 1.16), m["ember_glow"])
        add_cylinder(f"Turret_{sx}", 0.46, 0.04, 0.68, (sx, 0.0, 2.30), m["roof_slate"], segs=8, smooth=False)
    add_box("ArchLintel", (1.20, 1.12, 0.56), (0.0, 0.0, 1.62), m["stone_lt"], bevel=0.016)
    for px in (-0.36, -0.18, 0.0, 0.18, 0.36):
        add_cylinder(f"Portcullis_{px}", 0.035, 0.035, 0.55, (px, -0.45, 1.10), m["iron"], segs=6, smooth=False)
    add_box("Crest", (0.42, 0.10, 0.48), (0.0, -0.60, 1.62), m["crimson"], bevel=0.01)
    add_box("CrestRim", (0.46, 0.08, 0.52), (0.0, -0.58, 1.62), m["brass"], bevel=0.01)
    render_city_pair(out_dir, "city-gate-tower")


def build_building_wall(out_dir):
    m = reset_city_studio(64, 72, target_z=0.52)
    add_box("Plinth", (1.24, 0.88, 0.24), (0.0, 0.0, 0.12), m["stone_md"], bevel=0.012)
    add_box("PlasterBody", (1.20, 0.84, 0.92), (0.0, 0.0, 0.68), m["plaster"], bevel=0.01)
    for sx in (-0.54, 0.0, 0.54):
        add_box(f"Post_{sx}", (0.12, 0.90, 0.96), (sx, 0.0, 0.68), m["wood_dk"], bevel=0.008)
    add_box("BeamTop", (1.24, 0.92, 0.12), (0.0, 0.0, 1.16), m["wood_dk"], bevel=0.008)
    add_box("BeamMid", (1.24, 0.90, 0.08), (0.0, 0.0, 0.70), m["wood_md"], bevel=0.006)
    add_paned_window("Win", (0.0, -0.44, 0.82), 0.36, 0.32, m)
    render_city_pair(out_dir, "building-wall")


def build_cottage_roof(out_dir):
    m = reset_city_studio(192, 144, target_z=0.80)
    add_gable_roof("MainRoof", 3.65, 2.45, 1.15, (0.0, 0.0, 0.38), m["roof_terra"])
    add_box("RidgeBeam", (3.74, 0.18, 0.14), (0.0, 0.0, 1.54), m["wood_dk"], bevel=0.012)
    for i in range(6):
        sx = -1.5 + i * 0.60
        add_box(f"ShingleBand_{i}", (0.52, 2.52, 0.08), (sx, 0.0, 0.44), m["roof_terra"], bevel=0.008)
    add_box("Chimney", (0.44, 0.44, 0.95), (1.05, 0.45, 1.25), m["stone_md"], bevel=0.014)
    add_box("ChimneyCap", (0.54, 0.54, 0.10), (1.05, 0.45, 1.74), m["stone_dk"], bevel=0.01)
    add_box("DormerBody", (0.85, 0.72, 0.48), (-0.55, -0.78, 0.74), m["plaster"], bevel=0.01)
    add_gable_roof("DormerRoof", 0.98, 0.84, 0.42, (-0.55, -0.78, 0.96), m["roof_slate"])
    add_paned_window("DormerWin", (-0.55, -1.16, 0.76), 0.34, 0.28, m)
    render_city_pair(out_dir, "cottage-roof")


def build_hero_shell(m, roof_mat, width=4.4, depth=2.6):
    """Build shared two-story medieval timber-and-stone facade shell."""
    add_box("Plinth", (width, depth, 0.34), (0.0, 0.0, 0.17), m["stone_dk"], bevel=0.016)
    add_box("LowerBody", (width - 0.12, depth - 0.12, 1.15), (0.0, 0.0, 0.90), m["stone_lt"], bevel=0.014)
    add_box("UpperBody", (width + 0.10, depth + 0.08, 1.05), (0.0, -0.06, 1.98), m["plaster"], bevel=0.014)
    for sx in (-width * 0.46, -width * 0.22, width * 0.22, width * 0.46):
        add_box(f"Timber_{sx:.2f}", (0.14, depth + 0.14, 1.08), (sx, -0.06, 1.98), m["wood_dk"], bevel=0.008)
    add_box("JettyBeam", (width + 0.22, depth + 0.18, 0.14), (0.0, -0.06, 1.48), m["wood_dk"], bevel=0.01)
    add_gable_roof("PitchedRoof", width + 0.48, depth + 0.56, 1.25, (0.0, -0.04, 2.50), roof_mat)
    add_box("RidgeCap", (width + 0.54, 0.20, 0.14), (0.0, -0.04, 3.74), m["wood_dk"], bevel=0.012)
    add_box("DoorFrame", (1.12, 0.24, 1.06), (0.0, -depth * 0.5 + 0.04, 0.76), m["wood_dk"], bevel=0.012)
    add_box("DoorLeaves", (0.92, 0.16, 0.94), (0.0, -depth * 0.5 + 0.02, 0.72), m["wood_md"], bevel=0.008)
    add_box("Doorstep", (1.36, 0.52, 0.12), (0.0, -depth * 0.5 - 0.18, 0.06), m["stone_md"], bevel=0.01)


def build_facade_saloon(out_dir):
    m = reset_city_studio(240, 216, target_z=1.55)
    build_hero_shell(m, m["roof_terra"], width=4.4, depth=2.5)
    add_box("PorchAwning", (4.3, 0.78, 0.14), (0.0, -1.52, 1.38), m["crimson"], bevel=0.012, rot_deg=(18.0, 0.0, 0.0))
    for px in (-1.95, -0.85, 0.85, 1.95):
        add_cylinder(f"PorchPost_{px}", 0.07, 0.07, 1.35, (px, -1.82, 0.68), m["wood_dk"], segs=8)
    add_paned_window("WinL", (-1.35, -1.26, 0.95), 0.62, 0.48, m)
    add_paned_window("WinR", (1.35, -1.26, 0.95), 0.62, 0.48, m)
    add_paned_window("WinU1", (-1.20, -1.30, 2.02), 0.56, 0.46, m)
    add_paned_window("WinU2", (0.0, -1.30, 2.02), 0.56, 0.46, m)
    add_paned_window("WinU3", (1.20, -1.30, 2.02), 0.56, 0.46, m)
    add_box("Chimney", (0.58, 0.58, 1.20), (-1.45, 0.45, 3.25), m["stone_md"], bevel=0.015)
    add_box("SignBoard", (0.98, 0.10, 0.46), (0.0, -1.78, 1.72), m["wood_lt"], bevel=0.01)
    add_cylinder("SignMug", 0.12, 0.12, 0.24, (0.0, -1.86, 1.72), m["brass"], segs=8)
    render_city_pair(out_dir, "facade-saloon")


def build_facade_blacksmith(out_dir):
    m = reset_city_studio(240, 208, target_z=1.50)
    build_hero_shell(m, m["roof_slate"], width=4.3, depth=2.5)
    add_box("ForgeStack", (0.92, 0.92, 3.55), (1.55, 0.20, 1.78), m["stone_dk"], bevel=0.018)
    add_box("ForgeGlow", (0.58, 0.28, 0.52), (1.55, -1.16, 0.52), m["ember_glow"], bevel=0.01)
    add_box("PorchRoof", (2.6, 0.85, 0.12), (-0.75, -1.55, 1.35), m["roof_slate"], bevel=0.01, rot_deg=(16.0, 0.0, 0.0))
    add_box("AnvilBlock", (0.44, 0.32, 0.34), (-1.20, -1.55, 0.22), m["iron"], bevel=0.012)
    add_paned_window("WinL", (-1.35, -1.26, 1.98), 0.58, 0.44, m)
    add_paned_window("WinC", (0.0, -1.26, 1.98), 0.58, 0.44, m)
    add_box("SignPlate", (0.86, 0.10, 0.42), (0.0, -1.65, 1.62), m["iron"], bevel=0.01)
    add_box("SignHammer", (0.48, 0.12, 0.14), (0.0, -1.72, 1.66), m["brass"], bevel=0.008)
    render_city_pair(out_dir, "facade-blacksmith")


def build_facade_merchant(out_dir):
    m = reset_city_studio(240, 208, target_z=1.50)
    build_hero_shell(m, m["roof_terra"], width=4.3, depth=2.5)
    for i, sx in enumerate((-1.4, -0.7, 0.0, 0.7, 1.4)):
        mat = m["crimson"] if i % 2 == 0 else m["cream"]
        add_box(f"AwningStripe_{i}", (0.72, 0.84, 0.12), (sx, -1.52, 1.36), mat, bevel=0.008, rot_deg=(18.0, 0.0, 0.0))
    add_paned_window("BowWinL", (-1.38, -1.28, 0.88), 0.76, 0.54, m)
    add_paned_window("BowWinR", (1.38, -1.28, 0.88), 0.76, 0.54, m)
    add_paned_window("UpWinL", (-1.10, -1.30, 2.02), 0.56, 0.46, m)
    add_paned_window("UpWinR", (1.10, -1.30, 2.02), 0.56, 0.46, m)
    add_box("ScaleBeam", (0.78, 0.08, 0.08), (0.0, -1.70, 1.72), m["brass"], bevel=0.006)
    add_cylinder("ScaleL", 0.14, 0.16, 0.08, (-0.30, -1.70, 1.54), m["brass"], segs=8)
    add_cylinder("ScaleR", 0.14, 0.16, 0.08, (0.30, -1.70, 1.54), m["brass"], segs=8)
    render_city_pair(out_dir, "facade-merchant")


def build_facade_artisan(out_dir):
    m = reset_city_studio(240, 208, target_z=1.50)
    build_hero_shell(m, m["roof_moss"], width=4.3, depth=2.5)
    add_box("Skylight", (2.10, 0.65, 0.42), (0.0, -0.55, 3.05), m["window_glow"], bevel=0.01)
    add_box("LumberRack", (1.15, 0.56, 0.52), (-1.45, -1.48, 0.42), m["wood_lt"], bevel=0.012)
    add_cylinder("Wheel", 0.56, 0.56, 0.22, (2.15, 0.0, 0.72), m["wood_md"], segs=12, rot_deg=(0.0, 90.0, 0.0), smooth=False)
    add_paned_window("WinL", (-1.35, -1.28, 1.98), 0.62, 0.46, m)
    add_paned_window("WinR", (1.35, -1.28, 1.98), 0.62, 0.46, m)
    add_box("CraftSign", (0.86, 0.10, 0.44), (0.0, -1.62, 1.66), m["emerald"], bevel=0.01)
    render_city_pair(out_dir, "facade-artisan")


def build_facade_guild(out_dir):
    m = reset_city_studio(256, 224, target_z=1.65)
    build_hero_shell(m, m["roof_slate"], width=4.6, depth=2.6)
    for px in (-1.05, 1.05):
        add_cylinder(f"Column_{px}", 0.16, 0.14, 1.52, (px, -1.46, 0.88), m["stone_lt"], segs=10)
    add_box("VaultAnnex", (1.25, 2.0, 1.45), (2.05, 0.1, 0.85), m["stone_dk"], bevel=0.018)
    add_box("VaultDoor", (0.64, 0.16, 0.84), (2.05, -0.92, 0.62), m["iron"], bevel=0.012)
    add_paned_window("WinL", (-1.55, -1.32, 1.02), 0.58, 0.52, m)
    add_paned_window("WinU1", (-1.20, -1.34, 2.05), 0.58, 0.48, m)
    add_paned_window("WinU2", (0.0, -1.34, 2.05), 0.62, 0.48, m)
    add_paned_window("WinU3", (1.20, -1.34, 2.05), 0.58, 0.48, m)
    add_box("CrestBanner", (0.56, 0.08, 0.92), (0.0, -1.42, 1.72), m["emerald"], bevel=0.008)
    add_box("CrestTrim", (0.62, 0.06, 0.98), (0.0, -1.40, 1.72), m["brass"], bevel=0.006)
    render_city_pair(out_dir, "facade-guild")


def build_facade_cottage(out_dir):
    m = reset_city_studio(224, 200, target_z=1.40)
    build_hero_shell(m, m["roof_terra"], width=3.8, depth=2.3)
    add_paned_window("WinL", (-1.15, -1.16, 0.92), 0.56, 0.44, m)
    add_paned_window("WinR", (1.15, -1.16, 0.92), 0.56, 0.44, m)
    add_box("FlowerBoxL", (0.66, 0.24, 0.18), (-1.15, -1.26, 0.60), m["wood_md"], bevel=0.008)
    add_sphere("BloomL", (0.14, 0.12, 0.12), (-1.15, -1.28, 0.74), m["blossom"])
    add_box("FlowerBoxR", (0.66, 0.24, 0.18), (1.15, -1.26, 0.60), m["wood_md"], bevel=0.008)
    add_sphere("BloomR", (0.14, 0.12, 0.12), (1.15, -1.28, 0.74), m["leaf"])
    add_box("Chimney", (0.48, 0.48, 1.05), (1.15, 0.40, 3.15), m["stone_md"], bevel=0.014)
    render_city_pair(out_dir, "facade-cottage")


def main():
    out_dir = parse_out_dir(sys.argv)
    os.makedirs(out_dir, exist_ok=True)
    build_city_wall(out_dir)
    build_city_wall_tower(out_dir)
    build_city_gate_tower(out_dir)
    build_building_wall(out_dir)
    build_cottage_roof(out_dir)
    build_facade_saloon(out_dir)
    build_facade_blacksmith(out_dir)
    build_facade_merchant(out_dir)
    build_facade_artisan(out_dir)
    build_facade_guild(out_dir)
    build_facade_cottage(out_dir)
    print(f"Rendered 11 Havenhold architecture assets to {out_dir}")


if __name__ == "__main__":
    main()
