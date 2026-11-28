"""Headless Blender generator rendering 20 3D cel-shaded Havenhold city props & furnishings."""

import os
import sys

CITY_DIR = os.path.dirname(os.path.abspath(__file__))
if CITY_DIR not in sys.path:
    sys.path.insert(0, CITY_DIR)

from city_materials import (  # noqa: E402
    add_box,
    add_cylinder,
    add_gable_roof,
    add_sphere,
    parse_out_dir,
    render_city_pair,
    reset_city_studio,
)


def build_bar_counter(out_dir):
    m = reset_city_studio(128, 72, target_z=0.45)
    add_box("Base", (2.15, 0.72, 0.72), (0.0, 0.0, 0.36), m["wood_dk"], bevel=0.015)
    add_box("Top", (2.28, 0.84, 0.12), (0.0, 0.0, 0.76), m["wood_lt"], bevel=0.012)
    add_cylinder("FootRail", 0.03, 0.03, 2.08, (0.0, -0.44, 0.14), m["brass"], segs=8, rot_deg=(0.0, 90.0, 0.0))
    add_cylinder("Keg", 0.18, 0.18, 0.36, (-0.68, 0.0, 0.98), m["wood_md"], segs=10, rot_deg=(90.0, 0.0, 0.0))
    add_cylinder("Mug1", 0.06, 0.07, 0.16, (0.35, -0.10, 0.90), m["brass"], segs=8)
    add_cylinder("Mug2", 0.06, 0.07, 0.16, (0.62, -0.04, 0.90), m["cream"], segs=8)
    render_city_pair(out_dir, "bar-counter")


def build_tavern_table(out_dir):
    m = reset_city_studio(80, 72, target_z=0.42)
    add_box("TableTop", (1.22, 0.82, 0.10), (0.0, 0.0, 0.62), m["wood_lt"], bevel=0.012)
    for lx in (-0.44, 0.44):
        add_box(f"Leg_{lx}", (0.12, 0.64, 0.58), (lx, 0.0, 0.29), m["wood_dk"], bevel=0.008)
    add_box("BenchF", (1.16, 0.26, 0.10), (0.0, -0.56, 0.32), m["wood_md"], bevel=0.008)
    add_box("BenchB", (1.16, 0.26, 0.10), (0.0, 0.56, 0.32), m["wood_md"], bevel=0.008)
    add_cylinder("Plate", 0.14, 0.16, 0.04, (-0.25, 0.0, 0.69), m["cream"], segs=10)
    add_cylinder("Candle", 0.04, 0.04, 0.14, (0.20, 0.0, 0.74), m["window_glow"], segs=8)
    render_city_pair(out_dir, "tavern-table")


def build_ale_barrel(out_dir):
    m = reset_city_studio(64, 64, target_z=0.42)
    add_cylinder("Cask", 0.34, 0.32, 0.76, (0.0, 0.0, 0.44), m["wood_md"], segs=12)
    for hz in (0.18, 0.44, 0.70):
        add_cylinder(f"Hoop_{hz}", 0.355, 0.355, 0.06, (0.0, 0.0, hz), m["iron"], segs=12)
    add_box("Spigot", (0.08, 0.16, 0.08), (0.0, -0.38, 0.28), m["brass"], bevel=0.006)
    render_city_pair(out_dir, "ale-barrel")


def build_forge_hearth(out_dir):
    m = reset_city_studio(96, 88, target_z=0.58)
    add_box("Base", (1.42, 1.05, 0.62), (0.0, 0.0, 0.31), m["stone_dk"], bevel=0.015)
    add_box("Hood", (1.18, 0.85, 0.78), (0.0, 0.12, 1.02), m["stone_md"], bevel=0.016)
    add_box("Coals", (0.74, 0.34, 0.18), (0.0, -0.34, 0.52), m["ember_glow"], bevel=0.01)
    add_box("Trough", (0.48, 0.42, 0.36), (-0.72, -0.36, 0.18), m["wood_dk"], bevel=0.01)
    add_box("WaterTop", (0.40, 0.34, 0.06), (-0.72, -0.36, 0.34), m["water"], bevel=0.0)
    render_city_pair(out_dir, "forge-hearth")


def build_weapon_rack(out_dir):
    m = reset_city_studio(80, 80, target_z=0.55)
    for sx in (-0.48, 0.48):
        add_box(f"Post_{sx}", (0.12, 0.16, 1.12), (sx, 0.0, 0.56), m["wood_dk"], bevel=0.008)
    add_box("BarTop", (1.12, 0.14, 0.10), (0.0, 0.0, 0.96), m["wood_md"], bevel=0.008)
    add_box("BarBot", (1.12, 0.24, 0.10), (0.0, 0.0, 0.22), m["wood_md"], bevel=0.008)
    for bx in (-0.28, 0.0, 0.28):
        add_box(f"Blade_{bx}", (0.08, 0.06, 0.78), (bx, -0.06, 0.64), m["stone_lt"], bevel=0.004)
        add_box(f"Hilt_{bx}", (0.20, 0.08, 0.06), (bx, -0.06, 0.98), m["brass"], bevel=0.004)
    render_city_pair(out_dir, "weapon-rack")


def build_market_stall(out_dir):
    m = reset_city_studio(112, 96, target_z=0.72)
    add_box("Counter", (1.84, 0.78, 0.62), (0.0, -0.10, 0.31), m["wood_md"], bevel=0.014)
    for sx in (-0.82, 0.82):
        add_box(f"Post_{sx}", (0.10, 0.10, 1.38), (sx, -0.36, 0.72), m["wood_dk"], bevel=0.008)
        add_box(f"BackPost_{sx}", (0.10, 0.10, 1.52), (sx, 0.42, 0.76), m["wood_dk"], bevel=0.008)
    for i, sx in enumerate((-0.72, -0.36, 0.0, 0.36, 0.72)):
        mat = m["crimson"] if i % 2 == 0 else m["cream"]
        add_box(f"Canopy_{i}", (0.38, 1.05, 0.10), (sx, 0.0, 1.44), mat, bevel=0.006, rot_deg=(14.0, 0.0, 0.0))
    add_sphere("Apples", (0.18, 0.16, 0.12), (-0.42, -0.12, 0.68), m["crimson"])
    add_sphere("Greens", (0.18, 0.16, 0.12), (0.36, -0.12, 0.68), m["leaf"])
    render_city_pair(out_dir, "market-stall")


def build_craft_rack(out_dir):
    m = reset_city_studio(80, 80, target_z=0.55)
    add_box("Board", (1.16, 0.16, 1.06), (0.0, 0.10, 0.62), m["wood_md"], bevel=0.01)
    add_box("Bench", (1.22, 0.52, 0.42), (0.0, -0.10, 0.21), m["wood_dk"], bevel=0.01)
    add_box("Saw", (0.18, 0.06, 0.56), (-0.32, -0.02, 0.76), m["stone_lt"], bevel=0.004)
    add_cylinder("HideRoll", 0.12, 0.12, 0.48, (0.28, -0.14, 0.50), m["wood_lt"], segs=8, rot_deg=(0.0, 90.0, 0.0))
    render_city_pair(out_dir, "craft-rack")


def build_crate_stack(out_dir):
    m = reset_city_studio(72, 72, target_z=0.45)
    add_box("CrateA", (0.62, 0.62, 0.56), (-0.22, 0.08, 0.28), m["wood_md"], bevel=0.012)
    add_box("CrateB", (0.52, 0.52, 0.48), (0.28, -0.14, 0.24), m["wood_lt"], bevel=0.012)
    add_box("CrateTop", (0.44, 0.44, 0.42), (-0.08, 0.04, 0.74), m["wood_lt"], bevel=0.01, rot_deg=(0.0, 0.0, 14.0))
    render_city_pair(out_dir, "crate-stack")


def build_city_fountain(out_dir):
    m = reset_city_studio(128, 112, target_z=0.65)
    add_cylinder("OuterRim", 1.12, 1.06, 0.42, (0.0, 0.0, 0.21), m["stone_lt"], segs=8, smooth=False)
    add_cylinder("BasinWater", 0.96, 0.96, 0.30, (0.0, 0.0, 0.28), m["water"], segs=8, smooth=False)
    add_cylinder("Pillar", 0.28, 0.24, 0.86, (0.0, 0.0, 0.68), m["stone_md"], segs=8, smooth=False)
    add_cylinder("UpperBowl", 0.56, 0.44, 0.22, (0.0, 0.0, 1.02), m["stone_lt"], segs=8, smooth=False)
    add_cylinder("UpperWater", 0.44, 0.44, 0.08, (0.0, 0.0, 1.11), m["water"], segs=8, smooth=False)
    add_sphere("SpoutFinial", (0.14, 0.14, 0.20), (0.0, 0.0, 1.32), m["brass"])
    render_city_pair(out_dir, "city-fountain")


def build_city_lantern(out_dir):
    m = reset_city_studio(56, 84, target_z=0.65)
    add_cylinder("Base", 0.20, 0.14, 0.26, (0.0, 0.0, 0.13), m["iron"], segs=8, smooth=False)
    add_cylinder("Post", 0.07, 0.06, 1.12, (0.0, 0.0, 0.76), m["iron"], segs=8)
    add_box("Cage", (0.28, 0.28, 0.34), (0.0, 0.0, 1.44), m["window_glow"], bevel=0.01)
    add_cylinder("Cap", 0.26, 0.04, 0.22, (0.0, 0.0, 1.70), m["iron"], segs=6, smooth=False)
    render_city_pair(out_dir, "city-lantern")


def build_city_bench(out_dir):
    m = reset_city_studio(80, 64, target_z=0.35)
    add_box("Seat", (1.28, 0.46, 0.10), (0.0, -0.04, 0.34), m["wood_lt"], bevel=0.008)
    add_box("Back", (1.28, 0.10, 0.44), (0.0, 0.18, 0.58), m["wood_md"], bevel=0.008)
    for sx in (-0.54, 0.54):
        add_box(f"Arm_{sx}", (0.10, 0.50, 0.48), (sx, 0.0, 0.24), m["iron"], bevel=0.008)
    render_city_pair(out_dir, "city-bench")


def build_planter_box(out_dir):
    m = reset_city_studio(72, 64, target_z=0.35)
    add_box("StoneBox", (1.08, 0.72, 0.38), (0.0, 0.0, 0.19), m["stone_lt"], bevel=0.014)
    add_box("Soil", (0.92, 0.56, 0.12), (0.0, 0.0, 0.36), m["soil"], bevel=0.0)
    for sx in (-0.28, 0.0, 0.28):
        add_sphere(f"Shrub_{sx}", (0.22, 0.20, 0.20), (sx, 0.0, 0.52), m["leaf"])
    add_sphere("FlowerA", (0.10, 0.10, 0.10), (-0.24, -0.10, 0.66), m["blossom"])
    add_sphere("FlowerB", (0.10, 0.10, 0.10), (0.24, -0.08, 0.66), m["blossom"])
    render_city_pair(out_dir, "planter-box")


def build_town_well(out_dir):
    m = reset_city_studio(96, 104, target_z=0.72)
    add_cylinder("Curb", 0.68, 0.66, 0.52, (0.0, 0.0, 0.26), m["stone_lt"], segs=12, smooth=False)
    add_cylinder("Water", 0.52, 0.52, 0.12, (0.0, 0.0, 0.46), m["water"], segs=12)
    for sx in (-0.54, 0.54):
        add_box(f"Post_{sx}", (0.12, 0.12, 1.05), (sx, 0.0, 0.94), m["wood_dk"], bevel=0.008)
    add_cylinder("Axle", 0.05, 0.05, 1.02, (0.0, 0.0, 1.15), m["wood_md"], segs=8, rot_deg=(0.0, 90.0, 0.0))
    add_cylinder("Bucket", 0.14, 0.12, 0.24, (0.0, -0.10, 0.72), m["wood_lt"], segs=8)
    add_gable_roof("WellRoof", 1.48, 1.12, 0.56, (0.0, 0.0, 1.42), m["roof_terra"])
    render_city_pair(out_dir, "town-well")


def build_cottage_bookshelf(out_dir):
    m = reset_city_studio(80, 80, target_z=0.58)
    add_box("Case", (1.14, 0.46, 1.24), (0.0, 0.0, 0.62), m["wood_dk"], bevel=0.012)
    for sz in (0.34, 0.74):
        add_box(f"Shelf_{sz}", (1.02, 0.42, 0.08), (0.0, -0.02, sz), m["wood_lt"], bevel=0.006)
        add_box(f"BooksL_{sz}", (0.34, 0.32, 0.26), (-0.28, -0.05, sz + 0.16), m["crimson"], bevel=0.004)
        add_box(f"BooksR_{sz}", (0.36, 0.32, 0.24), (0.24, -0.05, sz + 0.15), m["emerald"], bevel=0.004)
    render_city_pair(out_dir, "cottage-bookshelf")


def build_cottage_rug(out_dir):
    m = reset_city_studio(112, 80, pitch_deg=55.0, target_z=0.08)
    add_box("Outer", (1.96, 1.32, 0.05), (0.0, 0.0, 0.03), m["crimson"], bevel=0.006)
    add_box("Border", (1.62, 1.02, 0.06), (0.0, 0.0, 0.04), m["brass"], bevel=0.004)
    add_box("Inner", (1.32, 0.78, 0.07), (0.0, 0.0, 0.045), m["cream"], bevel=0.004)
    render_city_pair(out_dir, "cottage-rug")


def build_trophy_rack(out_dir):
    m = reset_city_studio(80, 72, target_z=0.52)
    add_box("Plinth", (1.10, 0.36, 0.34), (0.0, 0.0, 0.17), m["wood_dk"], bevel=0.01)
    add_box("ShieldPlate", (0.72, 0.14, 0.68), (0.0, 0.08, 0.66), m["wood_lt"], bevel=0.012)
    add_cylinder("CupBase", 0.14, 0.08, 0.24, (0.0, -0.06, 0.62), m["brass"], segs=10)
    add_sphere("CupRim", (0.16, 0.16, 0.12), (0.0, -0.06, 0.80), m["brass"])
    render_city_pair(out_dir, "trophy-rack")


def build_lore_pedestal(out_dir):
    m = reset_city_studio(64, 72, target_z=0.48)
    add_box("Base", (0.64, 0.64, 0.22), (0.0, 0.0, 0.11), m["stone_dk"], bevel=0.012)
    add_box("Column", (0.42, 0.42, 0.62), (0.0, 0.0, 0.52), m["stone_lt"], bevel=0.01)
    add_box("Lectern", (0.68, 0.52, 0.12), (0.0, -0.04, 0.86), m["wood_md"], bevel=0.008, rot_deg=(22.0, 0.0, 0.0))
    add_box("Tome", (0.42, 0.32, 0.10), (0.0, -0.06, 0.96), m["magic_glow"], bevel=0.006, rot_deg=(22.0, 0.0, 0.0))
    render_city_pair(out_dir, "lore-pedestal")


def build_archery_target(out_dir):
    m = reset_city_studio(72, 72, target_z=0.52)
    for sx in (-0.34, 0.34):
        add_cylinder(f"Leg_{sx}", 0.05, 0.05, 0.96, (sx, 0.08, 0.48), m["wood_dk"], segs=6, rot_deg=(12.0, 0.0, 0.0))
    add_cylinder("Bale", 0.44, 0.44, 0.26, (0.0, -0.04, 0.66), m["straw"], segs=14, rot_deg=(90.0, 0.0, 0.0))
    add_cylinder("RingWhite", 0.36, 0.36, 0.28, (0.0, -0.05, 0.66), m["cream"], segs=14, rot_deg=(90.0, 0.0, 0.0))
    add_cylinder("Bullseye", 0.18, 0.18, 0.30, (0.0, -0.06, 0.66), m["crimson"], segs=12, rot_deg=(90.0, 0.0, 0.0))
    render_city_pair(out_dir, "archery-target")


def build_interior_door(out_dir):
    m = reset_city_studio(72, 72, target_z=0.45)
    add_box("RugMat", (1.16, 0.86, 0.06), (0.0, -0.18, 0.03), m["crimson"], bevel=0.006)
    add_box("Frame", (1.12, 0.24, 1.12), (0.0, 0.16, 0.56), m["wood_dk"], bevel=0.012)
    add_box("DoorPanel", (0.88, 0.16, 0.98), (0.0, 0.14, 0.52), m["wood_lt"], bevel=0.008)
    add_sphere("Handle", (0.06, 0.06, 0.06), (0.28, 0.04, 0.52), m["brass"])
    render_city_pair(out_dir, "interior-door")


def build_cottage_for_sale(out_dir):
    m = reset_city_studio(64, 76, target_z=0.52)
    add_box("Post", (0.14, 0.14, 1.08), (0.0, 0.0, 0.54), m["wood_dk"], bevel=0.008)
    add_box("Arm", (0.72, 0.10, 0.10), (0.22, 0.0, 1.02), m["wood_dk"], bevel=0.006)
    add_box("Board", (0.64, 0.08, 0.48), (0.24, -0.02, 0.72), m["cream"], bevel=0.008)
    add_sphere("WaxSeal", (0.08, 0.06, 0.08), (0.24, -0.07, 0.64), m["crimson"])
    render_city_pair(out_dir, "cottage-for-sale")


def main():
    out_dir = parse_out_dir(sys.argv)
    os.makedirs(out_dir, exist_ok=True)
    for fn in (
        build_bar_counter, build_tavern_table, build_ale_barrel, build_forge_hearth,
        build_weapon_rack, build_market_stall, build_craft_rack, build_crate_stack,
        build_city_fountain, build_city_lantern, build_city_bench, build_planter_box,
        build_town_well, build_cottage_bookshelf, build_cottage_rug, build_trophy_rack,
        build_lore_pedestal, build_archery_target, build_interior_door, build_cottage_for_sale,
    ):
        fn(out_dir)
    print(f"Rendered 20 Havenhold city prop assets to {out_dir}")


if __name__ == "__main__":
    main()
