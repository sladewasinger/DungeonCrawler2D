"""Shared Blender 4.x/5.x toon-textured materials and 3D architectural geometry helpers."""

import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

BLENDER_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BLENDER_DIR not in sys.path:
    sys.path.insert(0, BLENDER_DIR)

import studio_core  # noqa: E402

PX_PER_METER = 48.0


def parse_out_dir(argv):
    args = argv[argv.index("--") + 1 :] if "--" in argv else []
    for i in range(0, len(args) - 1, 2):
        if args[i] == "--out":
            return args[i + 1]
    raise ValueError("Missing --out")


def make_textured_toon_mat(name, shadow_hex, base_hex, highlight_hex, noise_scale=14.0, grain=0.14):
    """Create a 3-band toon shader modulated by subtle procedural surface grain."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    ramp = nodes.new("ShaderNodeValToRGB")
    bw = nodes.new("ShaderNodeRGBToBW")
    s2rgb = nodes.new("ShaderNodeShaderToRGB")
    diff = nodes.new("ShaderNodeBsdfDiffuse")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    math_sub = nodes.new("ShaderNodeMath")
    math_mul = nodes.new("ShaderNodeMath")
    math_add = nodes.new("ShaderNodeMath")

    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    diff.inputs["Roughness"].default_value = 1.0
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 4.0
    noise.inputs["Roughness"].default_value = 0.6

    math_sub.operation = "SUBTRACT"
    math_sub.inputs[1].default_value = 0.5
    math_mul.operation = "MULTIPLY"
    math_mul.inputs[1].default_value = grain
    math_add.operation = "ADD"
    math_add.use_clamp = True

    cr = ramp.color_ramp
    cr.interpolation = studio_core.resolve_enum_choice(
        bpy.types.ColorRamp.bl_rna.properties["interpolation"], ["CONSTANT"]
    )
    cr.elements[0].position = 0.0
    cr.elements[0].color = studio_core.hex_to_linear_rgba(shadow_hex)
    cr.elements[1].position = 0.28
    cr.elements[1].color = studio_core.hex_to_linear_rgba(base_hex)
    hi = cr.elements.new(0.70)
    hi.color = studio_core.hex_to_linear_rgba(highlight_hex)

    emit.inputs["Strength"].default_value = 1.0
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], math_sub.inputs[0])
    links.new(math_sub.outputs["Value"], math_mul.inputs[0])
    links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    links.new(s2rgb.outputs["Color"], bw.inputs["Color"])
    links.new(bw.outputs["Val"], math_add.inputs[0])
    links.new(math_mul.outputs["Value"], math_add.inputs[1])
    links.new(math_add.outputs["Value"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_emissive_mat(name, hex_color, strength=1.15):
    """Create a bright warm glowing material for lantern panes, embers, and signs."""
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = studio_core.hex_to_linear_rgba(hex_color)
    emit.inputs["Strength"].default_value = strength
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def make_city_palette():
    """Return Havenhold warm medieval-frontier material library."""
    return {
        "stone_lt": make_textured_toon_mat("City_StoneLt", "#8c8475", "#c8beaa", "#ebe2cf", 18.0, 0.16),
        "stone_md": make_textured_toon_mat("City_StoneMd", "#65615c", "#989288", "#c2baad", 16.0, 0.18),
        "stone_dk": make_textured_toon_mat("City_StoneDk", "#3d3f47", "#5c606b", "#848996", 20.0, 0.18),
        "plaster": make_textured_toon_mat("City_Plaster", "#b8ab96", "#eadfc9", "#fbf6ea", 12.0, 0.12),
        "wood_dk": make_textured_toon_mat("City_WoodDk", "#3a2212", "#59351c", "#7c4c2a", 24.0, 0.16),
        "wood_md": make_textured_toon_mat("City_WoodMd", "#59361c", "#87532c", "#ae7242", 22.0, 0.16),
        "wood_lt": make_textured_toon_mat("City_WoodLt", "#7a4c28", "#ad713f", "#cfa068", 22.0, 0.14),
        "roof_terra": make_textured_toon_mat("City_Terra", "#752c1d", "#b54931", "#da6b49", 26.0, 0.20),
        "roof_slate": make_textured_toon_mat("City_Slate", "#2c384a", "#475870", "#6c829e", 26.0, 0.18),
        "roof_moss": make_textured_toon_mat("City_MossRoof", "#3a5c2d", "#568042", "#7aa65a", 22.0, 0.20),
        "iron": make_textured_toon_mat("City_Iron", "#202630", "#3a4454", "#66748a", 18.0, 0.12),
        "brass": make_textured_toon_mat("City_Brass", "#784c12", "#c88a22", "#f5c44e", 16.0, 0.10),
        "crimson": make_textured_toon_mat("City_Crimson", "#6b1b24", "#a82b38", "#dc4c59", 18.0, 0.15),
        "emerald": make_textured_toon_mat("City_Emerald", "#1a4d34", "#2b7a52", "#47a872", 18.0, 0.15),
        "cream": make_textured_toon_mat("City_Cream", "#9c8f78", "#dfd3b8", "#f7efe0", 18.0, 0.12),
        "water": make_textured_toon_mat("City_Water", "#246082", "#3fa4cc", "#8ce2fa", 14.0, 0.16),
        "leaf": make_textured_toon_mat("City_Leaf", "#2d5c2a", "#4a8c3c", "#74bd54", 24.0, 0.22),
        "blossom": make_textured_toon_mat("City_Blossom", "#a1325a", "#e85d90", "#fca5c6", 20.0, 0.18),
        "soil": make_textured_toon_mat("City_Soil", "#2d1d12", "#473020", "#694932", 26.0, 0.20),
        "straw": make_textured_toon_mat("City_Straw", "#7a5e22", "#ba943c", "#e6c35c", 28.0, 0.22),
        "window_glow": make_emissive_mat("City_WindowGlow", "#ffcf66", 1.15),
        "ember_glow": make_emissive_mat("City_EmberGlow", "#ff6b1a", 1.25),
        "magic_glow": make_emissive_mat("City_MagicGlow", "#60d4ff", 1.2),
    }


def reset_city_studio(width_px, height_px, pitch_deg=38.0, target_z=0.55):
    """Reset scene for orthographic 48 px/m top-down RPG architecture & prop rendering."""
    studio_core.clear_scene()
    scene = bpy.context.scene
    studio_core.configure_color_and_render(scene, width_px)
    scene.render.resolution_x = width_px
    scene.render.resolution_y = height_px
    studio_core.setup_world_black(scene)

    cam_data = bpy.data.cameras.new("CityCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(width_px, height_px) / PX_PER_METER
    cam_data.sensor_fit = "AUTO"
    cam_data.clip_start = 0.1
    cam_data.clip_end = 80.0
    cam_obj = bpy.data.objects.new("CityCam", cam_data)
    scene.collection.objects.link(cam_obj)

    pitch_rad = math.radians(pitch_deg)
    dist = 16.0
    cam_obj.location = (0.0, -dist * math.cos(pitch_rad), target_z + dist * math.sin(pitch_rad))
    studio_core.look_at(cam_obj, (0.0, 0.0, target_z))
    scene.camera = cam_obj

    sun_data = bpy.data.lights.new("CitySun", type="SUN")
    sun_data.energy = 2.7
    sun_data.use_shadow = False
    sun_obj = bpy.data.objects.new("CitySun", sun_data)
    scene.collection.objects.link(sun_obj)
    sun_obj.location = (-4.0, -5.0, 7.5)
    studio_core.look_at(sun_obj, (0.0, 0.0, target_z))

    studio_core.make_depth_override_material(near_dist=dist - 3.5, far_dist=dist + 3.5)
    return make_city_palette()


def render_city_pair(out_dir, tag):
    """Render RGBA color and linear depth PNG pair for pixelPost sel-out + depth creases."""
    scene = bpy.context.scene
    vl = scene.view_layers[0]
    vl.material_override = None
    scene.render.filepath = os.path.join(out_dir, f"{tag}.png")
    bpy.ops.render.render(write_still=True)
    vl.material_override = bpy.data.materials["StudioDepthMat"]
    scene.render.filepath = os.path.join(out_dir, f"{tag}_depth.png")
    bpy.ops.render.render(write_still=True)
    vl.material_override = None


def link_bmesh(name, bm, center, mat, rot_deg=(0.0, 0.0, 0.0), smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ")
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    bpy.context.scene.collection.objects.link(obj)
    return obj


def add_box(name, size_xyz, center, mat, bevel=0.012, rot_deg=(0.0, 0.0, 0.0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*size_xyz, 1.0)), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
    return link_bmesh(name, bm, center, mat, rot_deg=rot_deg, smooth=False)


def add_cylinder(name, r1, r2, height, center, mat, segs=10, rot_deg=(0.0, 0.0, 0.0), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=height)
    return link_bmesh(name, bm, center, mat, rot_deg=rot_deg, smooth=smooth)


def add_sphere(name, rad_xyz, center, mat, segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.transform(bm, matrix=Matrix.Diagonal((*rad_xyz, 1.0)), verts=bm.verts)
    return link_bmesh(name, bm, center, mat, smooth=True)


def add_gable_roof(name, width, depth, height, center, mat):
    """Build a pitched 3D triangular gable roof prism oriented along X."""
    bm = bmesh.new()
    hw, hd = width * 0.5, depth * 0.5
    v = [
        bm.verts.new((-hw, -hd, 0.0)),
        bm.verts.new((hw, -hd, 0.0)),
        bm.verts.new((hw, hd, 0.0)),
        bm.verts.new((-hw, hd, 0.0)),
        bm.verts.new((-hw, 0.0, height)),
        bm.verts.new((hw, 0.0, height)),
    ]
    bm.faces.new((v[0], v[1], v[5], v[4]))
    bm.faces.new((v[2], v[3], v[4], v[5]))
    bm.faces.new((v[3], v[0], v[4]))
    bm.faces.new((v[1], v[2], v[5]))
    bm.faces.new((v[3], v[2], v[1], v[0]))
    return link_bmesh(name, bm, center, mat, smooth=False)


def add_paned_window(prefix, center, w, h, m):
    """Add a recessed timber-framed window with glowing amber glass and cross-mullions."""
    cx, cy, cz = center
    add_box(f"{prefix}_Frame", (w + 0.08, 0.08, h + 0.08), (cx, cy, cz), m["wood_dk"], bevel=0.008)
    add_box(f"{prefix}_Glass", (w, 0.09, h), (cx, cy - 0.01, cz), m["window_glow"], bevel=0.0)
    add_box(f"{prefix}_MullV", (0.04, 0.11, h), (cx, cy - 0.015, cz), m["wood_dk"], bevel=0.0)
    add_box(f"{prefix}_MullH", (w, 0.11, 0.04), (cx, cy - 0.015, cz), m["wood_dk"], bevel=0.0)
    add_box(f"{prefix}_Sill", (w + 0.14, 0.14, 0.06), (cx, cy - 0.04, cz - h * 0.5 - 0.03), m["stone_lt"], bevel=0.008)
