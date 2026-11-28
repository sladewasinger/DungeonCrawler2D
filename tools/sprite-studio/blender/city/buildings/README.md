# Havenhold Building Assembly Helpers (`tools/sprite-studio/blender/city/buildings`)

Modular polygon-snapping and high-craft architectural builders imported by `../assemble_building.py`:

- `poly_helpers.py`: Pure polygon intersection, angled south edge discovery (`find_south_wall_edges`), L-wing rectangle decomposition (`decompose_ortho_l_rects`), and interior point checks.
- `detail_builders.py`: Half-timbering, mullioned windows with shutters/flower boxes, doors, awnings, hanging signs, chimneys, and anchored ivy/blossom vines.
- `roof_builders.py`: Multi-course shingle/barrel-tile builders for rectangular, L-shaped, chamfered, parapet, and turret Havenhold roofs.
