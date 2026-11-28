"""Locked Havenhold Arcane/Piltover + Sump palette, 192 px/tile 4x studio setup, and multi-material bmesh asset builders."""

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

PX_PER_TILE = 48
SUPERSAMPLE = 4
RENDER_PX_PER_TILE = PX_PER_TILE * SUPERSAMPLE  # 192 px/tile at 4x before pixelPost downsample
PITCH_DEG = 38.0

# Master Havenhold Town Palette (all swatches exported to G2 contact sheets and pixelPost palette lock)
TOWN_PALETTE_SPECS = {
    # Forest-matched greens & foliage
    "leaf_forest": ("#244d21", "#3e7832", "#65a846"),
    "leaf_lush": ("#2d5c2a", "#4a8c3c", "#74bd54"),
    "leaf_cypress": ("#1c3f28", "#2d643e", "#468956"),
    "blossom_cherry": ("#9e3156", "#e45e8e", "#fba7c8"),
    "wisteria": ("#4d2e75", "#7c4eb5", "#b282e6"),
    "olive": ("#3c4e29", "#607a42", "#8ba665"),
    "moss": ("#2a4a24", "#447335", "#6aa14d"),
    # Piltover warm masonry, plaster & timber
    "plaster_warm": ("#b8aa92", "#e8ddc6", "#fbf5e8"),
    "limestone": ("#8c8475", "#c8beaa", "#ebe2cf"),
    "stone_md": ("#5c5954", "#8e887e", "#bab2a5"),
    "stone_dk": ("#383b44", "#565b66", "#7e8492"),
    "brick_red": ("#6e2c20", "#a64532", "#cf664b"),
    "brick_soot": ("#2b2726", "#443d3b", "#645a56"),
    "wood_dk": ("#3a2212", "#59351c", "#7c4c2a"),
    "wood_md": ("#59361c", "#87532c", "#ae7242"),
    "wood_lt": ("#7a4c28", "#ad713f", "#cfa068"),
    "boards_sump": ("#2c2620", "#463d34", "#66594c"),
    # Roofs & Piltover/Arcane metals
    "roof_terra": ("#752c1d", "#b54931", "#da6b49"),
    "roof_slate": ("#2c384a", "#475870", "#6c829e"),
    "roof_copper": ("#1d4f44", "#2f7c6b", "#52ad96"),
    "roof_shingle": ("#472f1e", "#6d482f", "#946545"),
    "roof_tin": ("#3b4244", "#586264", "#7b8789"),
    "brass": ("#784c12", "#c88a22", "#f5c44e"),
    "copper": ("#733920", "#b25932", "#de8152"),
    "iron": ("#202630", "#3a4454", "#66748a"),
    # Cloths, markets, Sump chem & water
    "crimson": ("#6b1b24", "#a82b38", "#dc4c59"),
    "emerald": ("#1a4d34", "#2b7a52", "#47a872"),
    "cobalt": ("#1e3666", "#3158a6", "#5983d4"),
    "gold_cloth": ("#8a5d14", "#cc8f24", "#f5be4c"),
    "cream": ("#9c8f78", "#dfd3b8", "#f7efe0"),
    "plum": ("#4a1f4d", "#75337a", "#a352a8"),
    "water": ("#246082", "#3fa4cc", "#8ce2fa"),
    "soil": ("#2d1d12", "#473020", "#694932"),
    "straw": ("#7a5e22", "#ba943c", "#e6c35c"),
    "glass_dark": ("#1d2c38", "#2d4558", "#4f7490"),
}

EMISSIVE_SPECS = {
    "window_glow": ("#ffcf66", 1.15),
    "ember_glow": ("#ff6b1a", 1.25),
    "chem_glow": ("#2ee6b8", 1.20),
    "stained_gold": ("#ffe066", 1.10),
    "stained_teal": ("#4de0d0", 1.10),
}


def get_flat_palette_hexes():
    """Return every unique hex color in TOWN_PALETTE_SPECS + EMISSIVE_SPECS."""
    seen = []
    for sh, ba, hi in TOWN_PALETTE_SPECS.values():
        for h in (sh, ba, hi):
            if h not in seen:
                seen.append(h)
    for h, _ in EMISSIVE_SPECS.values():
        if h not in seen:
            seen.append(h)
    seen.extend(["#12161c", "#f5f0e6"])
    return seen


ROOF_KEYS = {"roof_terra", "roof_slate", "roof_copper", "roof_shingle", "roof_tin"}
MASONRY_KEYS = {"brick_red", "brick_soot", "limestone", "stone_md", "stone_dk"}
WOOD_KEYS = {"plaster_warm", "wood_dk", "wood_md", "wood_lt", "boards_sump"}
FOLIAGE_KEYS = {"leaf_forest", "leaf_lush", "leaf_cypress", "blossom_cherry", "wisteria", "olive", "moss"}


def _material_kind(key):
    if key in ROOF_KEYS:
        return "roof"
    if key in MASONRY_KEYS:
        return "masonry"
    if key in FOLIAGE_KEYS:
        return "foliage"
    return "wood" if key in WOOD_KEYS else "generic"


def _add_surface_detail_node(nodes, links, tc, mat_kind):
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 24.0 if mat_kind == "wood" else 18.0
    noise.inputs["Detail"].default_value = 6.0 if mat_kind == "wood" else 5.0
    noise.inputs["Roughness"].default_value = 0.72 if mat_kind == "wood" else 0.65
    links.new(tc.outputs["Object"], noise.inputs["Vector"])
    if mat_kind in ("roof", "masonry"):
        sep = nodes.new("ShaderNodeSeparateXYZ")
        comb = nodes.new("ShaderNodeCombineXYZ")
        links.new(tc.outputs["Object"], sep.inputs["Vector"])
        if mat_kind == "masonry":
            ym = nodes.new("ShaderNodeMath")
            ym.operation = "MULTIPLY"
            ym.inputs[1].default_value = 0.35
            xy = nodes.new("ShaderNodeMath")
            xy.operation = "ADD"
            links.new(sep.outputs["Y"], ym.inputs[0])
            links.new(sep.outputs["X"], xy.inputs[0])
            links.new(ym.outputs["Value"], xy.inputs[1])
            zm = nodes.new("ShaderNodeMath")
            zm.operation = "MULTIPLY"
            zm.inputs[1].default_value = 0.65
            yz = nodes.new("ShaderNodeMath")
            yz.operation = "ADD"
            links.new(sep.outputs["Z"], zm.inputs[0])
            links.new(sep.outputs["Y"], yz.inputs[0])
            links.new(zm.outputs["Value"], yz.inputs[1])
            links.new(xy.outputs["Value"], comb.inputs["X"])
            links.new(yz.outputs["Value"], comb.inputs["Y"])
        else:
            zs = nodes.new("ShaderNodeMath")
            zs.operation = "MULTIPLY"
            zs.inputs[1].default_value = 0.55
            yz = nodes.new("ShaderNodeMath")
            yz.operation = "ADD"
            links.new(sep.outputs["Z"], zs.inputs[0])
            links.new(sep.outputs["Y"], yz.inputs[0])
            links.new(zs.outputs["Value"], yz.inputs[1])
            links.new(sep.outputs["X"], comb.inputs["X"])
            links.new(yz.outputs["Value"], comb.inputs["Y"])
        brick = nodes.new("ShaderNodeTexBrick")
        brick.offset = 0.5
        brick.inputs["Scale"].default_value = 6.2 if mat_kind == "roof" else 6.8
        brick.inputs["Brick Width"].default_value = 0.44
        brick.inputs["Row Height"].default_value = 0.26 if mat_kind == "roof" else 0.22
        brick.inputs["Mortar Size"].default_value = 0.045
        brick.inputs["Mortar Smooth"].default_value = 0.05
        brick.inputs["Color1"].default_value = (0.88, 0.88, 0.88, 1.0)
        brick.inputs["Color2"].default_value = (0.42, 0.42, 0.42, 1.0)
        brick.inputs["Mortar"].default_value = (0.04, 0.04, 0.04, 1.0)
        links.new(comb.outputs["Vector"], brick.inputs["Vector"])
        mix = nodes.new("ShaderNodeMath")
        mix.operation = "ADD"
        m2 = nodes.new("ShaderNodeMath")
        m2.operation = "MULTIPLY"
        m2.inputs[1].default_value = 0.35
        links.new(noise.outputs["Fac"], m2.inputs[0])
        links.new(brick.outputs["Fac"], mix.inputs[0])
        links.new(m2.outputs["Value"], mix.inputs[1])
        return mix.outputs["Value"]
    if mat_kind == "foliage":
        vor = nodes.new("ShaderNodeTexVoronoi")
        vor.inputs["Scale"].default_value = 14.0
        links.new(tc.outputs["Object"], vor.inputs["Vector"])
        return vor.outputs["Distance"]
    return noise.outputs["Fac"]


def _configure_toon(mat, sh, ba, hi=None, mat_kind="generic"):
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
    tc = nodes.new("ShaderNodeTexCoord")
    sub = nodes.new("ShaderNodeMath")
    mul = nodes.new("ShaderNodeMath")
    add = nodes.new("ShaderNodeMath")

    diff.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    diff.inputs["Roughness"].default_value = 1.0
    detail_sock = _add_surface_detail_node(nodes, links, tc, mat_kind)
    sub.operation = "SUBTRACT"
    sub.inputs[1].default_value = 0.5
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = (
        0.68 if mat_kind in ("roof", "masonry", "foliage")
        else (0.44 if mat_kind == "wood" else 0.38)
    )
    add.operation = "ADD"
    add.use_clamp = True

    cr = ramp.color_ramp
    cr.interpolation = studio_core.resolve_enum_choice(
        bpy.types.ColorRamp.bl_rna.properties["interpolation"], ["CONSTANT"]
    )
    # Rich 3-tone textured toon shader (shadow + base + sunlit highlight)
    cr.elements[0].position = 0.0
    cr.elements[0].color = studio_core.hex_to_linear_rgba(sh)
    cr.elements[1].position = 0.32
    cr.elements[1].color = studio_core.hex_to_linear_rgba(ba)
    if hi:
        e2 = cr.elements.new(0.60)
        e2.color = studio_core.hex_to_linear_rgba(hi)

    emit.inputs["Strength"].default_value = 1.0
    links.new(detail_sock, sub.inputs[0])
    links.new(sub.outputs["Value"], mul.inputs[0])
    links.new(diff.outputs["BSDF"], s2rgb.inputs["Shader"])
    links.new(s2rgb.outputs["Color"], bw.inputs["Color"])
    links.new(bw.outputs["Val"], add.inputs[0])
    links.new(mul.outputs["Value"], add.inputs[1])
    links.new(add.outputs["Value"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], emit.inputs["Color"])
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def _make_emissive(name, hex_col, strength):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = studio_core.hex_to_linear_rgba(hex_col)
    emit.inputs["Strength"].default_value = strength
    links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


def ensure_palette():
    """Return cached or freshly created Havenhold Blender 3-tone textured cel materials."""
    mats = {}
    for key, (sh, ba, hi) in TOWN_PALETTE_SPECS.items():
        name = f"HH_{key}"
        mat = bpy.data.materials.get(name) or bpy.data.materials.new(name=name)
        mats[key] = _configure_toon(mat, sh, ba, hi, _material_kind(key))
    for key, (hex_col, st) in EMISSIVE_SPECS.items():
        name = f"HH_{key}"
        mats[key] = bpy.data.materials.get(name) or _make_emissive(name, hex_col, st)
    mats["stone_lt"] = mats["limestone"]
    return mats


def setup_kit_render_scene(width_px=RENDER_PX_PER_TILE * 2, height_px=RENDER_PX_PER_TILE * 2, target_z=0.5):
    """Initialize locked 38-deg orthographic camera + upper-left sun + depth override at 192 px/tile."""
    scene = bpy.context.scene
    studio_core.configure_color_and_render(scene, width_px)
    scene.render.resolution_x = width_px
    scene.render.resolution_y = height_px
    studio_core.setup_world_black(scene)

    cam_obj = bpy.data.objects.get("CityCam")
    if not cam_obj:
        cam_data = bpy.data.cameras.new("CityCam")
        cam_obj = bpy.data.objects.new("CityCam", cam_data)
        scene.collection.objects.link(cam_obj)
    cam_data = cam_obj.data
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(width_px, height_px) / float(RENDER_PX_PER_TILE)
    cam_data.sensor_fit = "AUTO"
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    pitch_rad = math.radians(PITCH_DEG)
    dist = 20.0
    cam_obj.location = (0.0, -dist * math.cos(pitch_rad), target_z + dist * math.sin(pitch_rad))
    studio_core.look_at(cam_obj, (0.0, 0.0, target_z))
    scene.camera = cam_obj

    sun_obj = bpy.data.objects.get("CitySun")
    if not sun_obj:
        sun_data = bpy.data.lights.new("CitySun", type="SUN")
        sun_data.energy = 3.1
        sun_data.use_shadow = True
        sun_data.angle = math.radians(8.0)
        sun_obj = bpy.data.objects.new("CitySun", sun_data)
        scene.collection.objects.link(sun_obj)
    else:
        sun_obj.data.energy = 3.1
        sun_obj.data.use_shadow = True
    sun_obj.location = (-4.5, -5.5, 8.0)
    studio_core.look_at(sun_obj, (0.0, 0.0, target_z))
    studio_core.make_depth_override_material(near_dist=dist - 5.0, far_dist=dist + 5.0)
    return scene


class AssetBuilder:
    """Builds a single multi-material mesh object marked as a Blender Asset."""

    def __init__(self, asset_id, mats, category="misc", footprint=(1.0, 1.0)):
        self.asset_id = asset_id
        self.mats = mats
        self.category = category
        self.footprint = footprint
        self.bm = bmesh.new()
        self.mat_list = []
        self.mat_idx = {}

    def _slot(self, mat_key):
        if mat_key not in self.mat_idx:
            self.mat_idx[mat_key] = len(self.mat_list)
            self.mat_list.append(self.mats[mat_key])
        return self.mat_idx[mat_key]

    def _merge(self, tmp_bm, mat_key, center=(0.0, 0.0, 0.0), rot_deg=(0.0, 0.0, 0.0)):
        slot = self._slot(mat_key)
        rot_m = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ").to_matrix().to_4x4()
        xf = Matrix.Translation(Vector(center)) @ rot_m
        bmesh.ops.transform(tmp_bm, matrix=xf, verts=tmp_bm.verts)
        vmap = {}
        for v in tmp_bm.verts:
            vmap[v] = self.bm.verts.new(v.co)
        for f in tmp_bm.faces:
            try:
                nf = self.bm.faces.new([vmap[v] for v in f.verts])
                nf.material_index = slot
            except ValueError:
                pass
        tmp_bm.free()

    def box(self, size, center, mat_key, rot_deg=(0.0, 0.0, 0.0), bevel=0.0):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.transform(tmp, matrix=Matrix.Diagonal((*size, 1.0)), verts=tmp.verts)
        if bevel > 0.0:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES")
        self._merge(tmp, mat_key, center, rot_deg)
        return self

    def cyl(self, r1, r2, depth, center, mat_key, segs=10, rot_deg=(0.0, 0.0, 0.0)):
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
        self._merge(tmp, mat_key, center, rot_deg)
        return self

    def sphere(self, rad, center, mat_key, segs=10, rings=7, rot_deg=(0.0, 0.0, 0.0)):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=segs, v_segments=rings, radius=1.0)
        sx, sy, sz = rad if isinstance(rad, (tuple, list)) else (rad, rad, rad)
        bmesh.ops.transform(tmp, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)), verts=tmp.verts)
        self._merge(tmp, mat_key, center, rot_deg)
        return self

    def wedge(self, size, center, mat_key, rot_deg=(0.0, 0.0, 0.0)):
        """Sloped ramp/lean-to prism highest at +Y."""
        w, d, h = size
        hw, hd = w * 0.5, d * 0.5
        tmp = bmesh.new()
        vs = [
            tmp.verts.new((-hw, -hd, 0)), tmp.verts.new((hw, -hd, 0)),
            tmp.verts.new((hw, hd, 0)), tmp.verts.new((-hw, hd, 0)),
            tmp.verts.new((-hw, hd, h)), tmp.verts.new((hw, hd, h)),
        ]
        for f in [(vs[0], vs[1], vs[5], vs[4]), (vs[2], vs[3], vs[4], vs[5]), (vs[0], vs[3], vs[4]), (vs[1], vs[2], vs[5]), (vs[3], vs[2], vs[1], vs[0])]:
            tmp.faces.new(f)
        self._merge(tmp, mat_key, center, rot_deg)
        return self

    def gable(self, width, depth, height, center, mat_key, rot_deg=(0.0, 0.0, 0.0)):
        hw, hd = width * 0.5, depth * 0.5
        tmp = bmesh.new()
        vs = [
            tmp.verts.new((-hw, -hd, 0)), tmp.verts.new((hw, -hd, 0)),
            tmp.verts.new((hw, hd, 0)), tmp.verts.new((-hw, hd, 0)),
            tmp.verts.new((-hw, 0, height)), tmp.verts.new((hw, 0, height)),
        ]
        for f in [(vs[0], vs[1], vs[5], vs[4]), (vs[2], vs[3], vs[4], vs[5]), (vs[3], vs[0], vs[4]), (vs[1], vs[2], vs[5]), (vs[3], vs[2], vs[1], vs[0])]:
            tmp.faces.new(f)
        self._merge(tmp, mat_key, center, rot_deg)
        return self

    def hip(self, width, depth, height, center, mat_key, inset=0.35):
        hw, hd = width * 0.5, depth * 0.5
        rw = max(0.05, hw - inset)
        tmp = bmesh.new()
        vs = [
            tmp.verts.new((-hw, -hd, 0)), tmp.verts.new((hw, -hd, 0)),
            tmp.verts.new((hw, hd, 0)), tmp.verts.new((-hw, hd, 0)),
            tmp.verts.new((-rw, 0, height)), tmp.verts.new((rw, 0, height)),
        ]
        for f in [(vs[0], vs[1], vs[5], vs[4]), (vs[2], vs[3], vs[4], vs[5]), (vs[0], vs[3], vs[4]), (vs[1], vs[2], vs[5]), (vs[3], vs[2], vs[1], vs[0])]:
            tmp.faces.new(f)
        self._merge(tmp, mat_key, center)
        return self

    def poly_prism(self, poly_xy, z0, height, mat_key):
        if len(poly_xy) < 3:
            return self
        tmp = bmesh.new()
        verts = [tmp.verts.new((px, py, z0)) for px, py in poly_xy]
        try:
            face = tmp.faces.new(verts)
        except ValueError:
            tmp.free()
            return self
        bmesh.ops.recalc_face_normals(tmp, faces=[face])
        ret = bmesh.ops.extrude_face_region(tmp, geom=[face])
        top_verts = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
        bmesh.ops.translate(tmp, verts=top_verts, vec=(0.0, 0.0, height))
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
        self._merge(tmp, mat_key)
        return self

    def build(self, col=None):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.asset_id)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in self.mat_list:
            mesh.materials.append(m)
        obj = bpy.data.objects.new(self.asset_id, mesh)
        obj["city_category"] = self.category
        obj["city_footprint"] = list(self.footprint)
        target_col = col or bpy.context.scene.collection
        target_col.objects.link(obj)
        obj.asset_mark()
        return obj


def render_city_pair(out_dir, tag):
    """Render RGBA color and linear depth PNG pair at 4x resolution."""
    scene = bpy.context.scene
    vl = scene.view_layers[0]
    vl.material_override = None
    scene.render.filepath = os.path.join(out_dir, f"{tag}.png")
    bpy.ops.render.render(write_still=True)
    vl.material_override = bpy.data.materials["StudioDepthMat"]
    scene.render.filepath = os.path.join(out_dir, f"{tag}_depth.png")
    bpy.ops.render.render(write_still=True)
    vl.material_override = None


def render_emissive_mask(out_dir, tag):
    """Render foreground-occluded emissive window/lantern/ember mask PNG using holdout swaps."""
    scene = bpy.context.scene
    vl = scene.view_layers[0]
    vl.material_override = None
    swapped = []
    for mat in bpy.data.materials:
        if not mat.name.startswith("HH_"):
            continue
        if mat.name in {f"HH_{k}" for k in EMISSIVE_SPECS}:
            continue
        nt = mat.node_tree
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not out or not out.inputs["Surface"].links:
            continue
        orig_from = out.inputs["Surface"].links[0].from_socket
        hold = nt.nodes.get("__HoldoutTmp") or nt.nodes.new("ShaderNodeHoldout")
        hold.name = "__HoldoutTmp"
        nt.links.new(hold.outputs["Holdout"], out.inputs["Surface"])
        swapped.append((nt, out, orig_from))
    scene.render.filepath = os.path.join(out_dir, f"{tag}_emissive.png")
    bpy.ops.render.render(write_still=True)
    for nt, out, orig_from in swapped:
        nt.links.new(orig_from, out.inputs["Surface"])


def ensure_collection(name):
    col = bpy.data.collections.get(name)
    if not col:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col
