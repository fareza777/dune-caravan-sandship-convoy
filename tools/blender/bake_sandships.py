"""
Dune Caravan: Sandship Convoy — Flagship Blender 4.5 2.5D PBR Sprite Bake Pipeline
Models 23 distinct Arabian-Industrial Desert Engineering 3D assets (Locomotives,
Modular Carriages, Rotating Turrets, Enemy Raiders, Boss Dreadnought, Desert Props)
and bakes pixel-aligned Albedo, Normal, Ambient Occlusion, and PBR Roughness/Metallic/Emissive
maps in a single Cycles pass per asset.

Strict Prinsip Salaf: 100% mechanical engineering vehicles, hulls, geometry, and desert rock.
Zero humans, zero animals, zero creatures, zero faces.
"""

import bpy
import bmesh
import math
import os
import sys
import json
from mathutils import Vector, Euler, Matrix

# Parse output directory from CLI args after '--'
argv = sys.argv
if "--" in argv:
    args = argv[argv.index("--") + 1:]
    OUT_DIR = args[0]
else:
    OUT_DIR = r"e:\Dune Caravan\tools\blender\renders"

os.makedirs(OUT_DIR, exist_ok=True)
for sub in ("albedo", "normal", "ao", "mask"):
    os.makedirs(os.path.join(OUT_DIR, sub), exist_ok=True)


# ---------------------------------------------------------------------------
# Material Factory with Guaranteed Shader AOVs (Normal, AO, Rough/Metal/Emit)
# ---------------------------------------------------------------------------
MAT_CACHE = {}


def make_pbr_material(
    name: str,
    base_color: tuple,
    metallic: float = 0.0,
    roughness: float = 0.5,
    bump_scale: float = 18.0,
    bump_strength: float = 0.14,
    emit_strength: float = 0.0,
    emit_color: tuple = (1.0, 0.65, 0.2),
    pattern: str = "hammered",  # hammered | geometric_sail | planks | stone | tread | smooth
):
    if name in MAT_CACHE:
        return MAT_CACHE[name]

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (920, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (560, 0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emit_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_strength

    # Texture coordinates
    texcoord = nodes.new("ShaderNodeTexCoord")
    texcoord.location = (-980, 0)

    # High-detail fine micro-grain noise (brushed metal, sand grit, hammered dimples)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-680, -160)
    noise.inputs["Scale"].default_value = bump_scale
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.72
    links.new(texcoord.outputs["Object"], noise.inputs["Vector"])

    # Rich color contrast palette (bright burnished highlight vs deep oxidized patina/grime)
    c_hi = (
        min(1.0, base_color[0] * 1.12),
        min(1.0, base_color[1] * 1.10),
        min(1.0, base_color[2] * 1.08),
        1.0,
    )
    c_lo = (
        max(0.0, base_color[0] * 0.56),
        max(0.0, base_color[1] * 0.52),
        max(0.0, base_color[2] * 0.48),
        1.0,
    )
    c_seam = (
        max(0.0, base_color[0] * 0.24),
        max(0.0, base_color[1] * 0.20),
        max(0.0, base_color[2] * 0.16),
        1.0,
    )

    mix_col = nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.location = (-160, 220)
    mix_col.inputs["A"].default_value = c_lo
    mix_col.inputs["B"].default_value = c_hi

    height_out = noise.outputs["Fac"]
    raw_albedo = mix_col.outputs["Result"]

    if pattern == "geometric_sail":
        # Pure geometric architectural Arabian lattice weave + linen thread grain (100% Prinsip Salaf!)
        vor = nodes.new("ShaderNodeTexVoronoi")
        vor.location = (-680, 260)
        vor.feature = "DISTANCE_TO_EDGE"
        vor.inputs["Scale"].default_value = 7.2
        vor.inputs["Randomness"].default_value = 0.0
        links.new(texcoord.outputs["Object"], vor.inputs["Vector"])

        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.location = (-400, 260)
        ramp.color_ramp.elements[0].position = 0.035
        ramp.color_ramp.elements[0].color = (0.72, 0.36, 0.12, 1.0)  # deep copper geometric trim
        el_mid = ramp.color_ramp.elements.new(0.095)
        el_mid.color = (0.14, 0.56, 0.56, 1.0)  # oasis-teal geometric accent
        ramp.color_ramp.elements[2].position = 0.16
        ramp.color_ramp.elements[2].color = (*base_color, 1.0)
        links.new(vor.outputs["Distance"], ramp.inputs["Fac"])

        # Add subtle linen weave height
        mix_h = nodes.new("ShaderNodeMath")
        mix_h.operation = "MULTIPLY_ADD"
        mix_h.location = (-180, -140)
        mix_h.inputs[1].default_value = 0.65
        links.new(vor.outputs["Distance"], mix_h.inputs[0])
        links.new(noise.outputs["Fac"], mix_h.inputs[2])
        height_out = mix_h.outputs["Value"]
        raw_albedo = ramp.outputs["Color"]

    elif pattern == "hammered":
        # Riveted/seamed armor plating + hammered dimples + crisp metallic edge variation
        vor_panel = nodes.new("ShaderNodeTexVoronoi")
        vor_panel.location = (-680, 240)
        vor_panel.feature = "DISTANCE_TO_EDGE"
        vor_panel.inputs["Scale"].default_value = 3.8
        vor_panel.inputs["Randomness"].default_value = 0.06
        links.new(texcoord.outputs["Object"], vor_panel.inputs["Vector"])

        seam_ramp = nodes.new("ShaderNodeValToRGB")
        seam_ramp.location = (-440, 240)
        seam_ramp.color_ramp.elements[0].position = 0.025
        seam_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)  # crisp dark armor plate seam
        seam_ramp.color_ramp.elements[1].position = 0.085
        seam_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        links.new(vor_panel.outputs["Distance"], seam_ramp.inputs["Fac"])

        # Mix base grain (c_lo..c_hi), then darken plate seams cleanly
        links.new(noise.outputs["Fac"], mix_col.inputs["Factor"])
        mix_seam = nodes.new("ShaderNodeMix")
        mix_seam.data_type = "RGBA"
        mix_seam.location = (40, 220)
        mix_seam.inputs["A"].default_value = c_seam
        links.new(seam_ramp.outputs["Color"], mix_seam.inputs["Factor"])
        links.new(mix_col.outputs["Result"], mix_seam.inputs["B"])
        raw_albedo = mix_seam.outputs["Result"]

        # Combine crisp seam groove + fine hammered dimples into bump height
        h_mix = nodes.new("ShaderNodeMath")
        h_mix.operation = "MULTIPLY_ADD"
        h_mix.location = (-160, -140)
        h_mix.inputs[1].default_value = 0.55
        links.new(seam_ramp.outputs["Color"], h_mix.inputs[0])
        links.new(noise.outputs["Fac"], h_mix.inputs[2])
        height_out = h_mix.outputs["Value"]

    elif pattern == "planks":
        # Crisp cedar deck planking with dark caulk seams & organic wood grain
        brick = nodes.new("ShaderNodeTexBrick")
        brick.location = (-680, 260)
        brick.offset = 0.5
        brick.inputs["Scale"].default_value = 4.6
        brick.inputs["Mortar Size"].default_value = 0.028
        brick.inputs["Mortar Smooth"].default_value = 0.08
        brick.inputs["Brick Width"].default_value = 0.34
        brick.inputs["Row Height"].default_value = 1.45
        brick.inputs["Color1"].default_value = c_hi
        brick.inputs["Color2"].default_value = c_lo
        brick.inputs["Mortar"].default_value = c_seam
        links.new(texcoord.outputs["Object"], brick.inputs["Vector"])

        wave = nodes.new("ShaderNodeTexWave")
        wave.location = (-680, 40)
        wave.wave_type = "BANDS"
        wave.bands_direction = "X"
        wave.inputs["Scale"].default_value = 8.0
        wave.inputs["Distortion"].default_value = 2.6
        links.new(texcoord.outputs["Object"], wave.inputs["Vector"])

        mix_grain = nodes.new("ShaderNodeMix")
        mix_grain.data_type = "RGBA"
        mix_grain.blend_type = "MULTIPLY"
        mix_grain.location = (-180, 240)
        mix_grain.inputs["Factor"].default_value = 0.28
        links.new(brick.outputs["Color"], mix_grain.inputs["A"])
        links.new(wave.outputs["Color"], mix_grain.inputs["B"])
        raw_albedo = mix_grain.outputs["Result"]

        h_mix = nodes.new("ShaderNodeMath")
        h_mix.operation = "MULTIPLY_ADD"
        h_mix.location = (-160, -140)
        h_mix.inputs[1].default_value = 0.72
        links.new(brick.outputs["Fac"], h_mix.inputs[0])
        links.new(wave.outputs["Fac"], h_mix.inputs[2])
        height_out = h_mix.outputs["Value"]

    elif pattern == "stone":
        # Carved sandstone strata + weathered desert rock fracture fissures (zero plastic smoothness!)
        wave = nodes.new("ShaderNodeTexWave")
        wave.location = (-680, 280)
        wave.wave_type = "BANDS"
        wave.bands_direction = "Z"
        wave.inputs["Scale"].default_value = 5.4
        wave.inputs["Distortion"].default_value = 4.2
        wave.inputs["Detail"].default_value = 6.0
        links.new(texcoord.outputs["Object"], wave.inputs["Vector"])

        vor_crack = nodes.new("ShaderNodeTexVoronoi")
        vor_crack.location = (-680, 40)
        vor_crack.feature = "DISTANCE_TO_EDGE"
        vor_crack.inputs["Scale"].default_value = 3.2
        vor_crack.inputs["Randomness"].default_value = 0.65
        links.new(texcoord.outputs["Object"], vor_crack.inputs["Vector"])

        crack_ramp = nodes.new("ShaderNodeValToRGB")
        crack_ramp.location = (-440, 40)
        crack_ramp.color_ramp.elements[0].position = 0.02
        crack_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
        crack_ramp.color_ramp.elements[1].position = 0.12
        crack_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        links.new(vor_crack.outputs["Distance"], crack_ramp.inputs["Fac"])

        links.new(wave.outputs["Fac"], mix_col.inputs["Factor"])
        mix_crack = nodes.new("ShaderNodeMix")
        mix_crack.data_type = "RGBA"
        mix_crack.location = (40, 220)
        mix_crack.inputs["A"].default_value = c_seam
        links.new(crack_ramp.outputs["Color"], mix_crack.inputs["Factor"])
        links.new(mix_col.outputs["Result"], mix_crack.inputs["B"])
        raw_albedo = mix_crack.outputs["Result"]

        h_mix = nodes.new("ShaderNodeMath")
        h_mix.operation = "MULTIPLY_ADD"
        h_mix.location = (-160, -140)
        h_mix.inputs[1].default_value = 0.60
        links.new(crack_ramp.outputs["Color"], h_mix.inputs[0])
        links.new(wave.outputs["Fac"], h_mix.inputs[2])
        height_out = h_mix.outputs["Value"]

    elif pattern == "tread":
        # Heavy metallic track link ribs with sand-grit recesses
        wave = nodes.new("ShaderNodeTexWave")
        wave.location = (-680, 220)
        wave.wave_type = "BANDS"
        wave.bands_direction = "Y"
        wave.inputs["Scale"].default_value = 14.0
        wave.inputs["Distortion"].default_value = 0.4
        links.new(texcoord.outputs["Object"], wave.inputs["Vector"])
        links.new(wave.outputs["Fac"], mix_col.inputs["Factor"])
        raw_albedo = mix_col.outputs["Result"]
        height_out = wave.outputs["Fac"]

    else:
        links.new(noise.outputs["Fac"], mix_col.inputs["Factor"])
        raw_albedo = mix_col.outputs["Result"]

    # Crisp Cavity Ambient Occlusion baked right into Albedo so joints, rivets & turrets POP!
    cavity_ao = nodes.new("ShaderNodeAmbientOcclusion")
    cavity_ao.samples = 16
    cavity_ao.location = (40, 420)
    cavity_ao.inputs["Distance"].default_value = 0.45

    ao_contrast = nodes.new("ShaderNodeValToRGB")
    ao_contrast.location = (220, 420)
    ao_contrast.color_ramp.elements[0].position = 0.18
    ao_contrast.color_ramp.elements[0].color = (0.28, 0.24, 0.20, 1.0)
    ao_contrast.color_ramp.elements[1].position = 0.92
    ao_contrast.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    links.new(cavity_ao.outputs["AO"], ao_contrast.inputs["Fac"])

    albedo_with_ao = nodes.new("ShaderNodeMix")
    albedo_with_ao.data_type = "RGBA"
    albedo_with_ao.blend_type = "MULTIPLY"
    albedo_with_ao.location = (340, 220)
    albedo_with_ao.inputs["Factor"].default_value = 0.0 if emit_strength > 0.5 else 0.72
    links.new(raw_albedo, albedo_with_ao.inputs["A"])
    links.new(ao_contrast.outputs["Color"], albedo_with_ao.inputs["B"])
    links.new(albedo_with_ao.outputs["Result"], bsdf.inputs["Base Color"])

    # Strong crisp Bump node for hammered copper / riveted armor seams / stone fissures
    bump = nodes.new("ShaderNodeBump")
    bump.location = (180, -140)
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.032
    links.new(height_out, bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Crisp roughness variation so wear catches bright glints
    rough_map = nodes.new("ShaderNodeMapRange")
    rough_map.location = (180, 40)
    rough_map.inputs["To Min"].default_value = max(0.08, roughness - 0.16)
    rough_map.inputs["To Max"].default_value = min(0.95, roughness + 0.14)
    links.new(noise.outputs["Fac"], rough_map.inputs["Value"])
    links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # --- AOV 1: Bumped World Normal encoded to [0, 1] RGB ---
    vec_mul = nodes.new("ShaderNodeVectorMath")
    vec_mul.operation = "MULTIPLY_ADD"
    vec_mul.location = (520, -280)
    vec_mul.inputs[1].default_value = (0.5, 0.5, 0.5)
    vec_mul.inputs[2].default_value = (0.5, 0.5, 0.5)
    links.new(bump.outputs["Normal"], vec_mul.inputs[0])

    aov_norm = nodes.new("ShaderNodeOutputAOV")
    aov_norm.aov_name = "AOV_Normal"
    aov_norm.location = (820, -280)
    links.new(vec_mul.outputs["Vector"], aov_norm.inputs["Color"])

    # --- AOV 2: Raytraced Ambient Occlusion ---
    ao_node = nodes.new("ShaderNodeAmbientOcclusion")
    ao_node.samples = 16
    ao_node.location = (520, -460)
    ao_node.inputs["Distance"].default_value = 1.4

    aov_ao = nodes.new("ShaderNodeOutputAOV")
    aov_ao.aov_name = "AOV_AO"
    aov_ao.location = (820, -460)
    links.new(ao_node.outputs["AO"], aov_ao.inputs["Value"])

    # --- AOV 3: PBR Mask (R=Roughness, G=Metallic, B=Emissive Glow Mask) ---
    comb_mask = nodes.new("ShaderNodeCombineColor")
    comb_mask.location = (520, -640)
    links.new(rough_map.outputs["Result"], comb_mask.inputs["Red"])
    comb_mask.inputs["Green"].default_value = metallic
    comb_mask.inputs["Blue"].default_value = min(1.0, emit_strength / 2.5)

    aov_mask = nodes.new("ShaderNodeOutputAOV")
    aov_mask.aov_name = "AOV_Mask"
    aov_mask.location = (820, -640)
    links.new(comb_mask.outputs["Color"], aov_mask.inputs["Color"])

    MAT_CACHE[name] = mat
    return mat


def get_palette():
    return {
        "copper": make_pbr_material("Copper", (0.78, 0.35, 0.14), metallic=0.88, roughness=0.28, bump_scale=28.0, bump_strength=0.44, pattern="hammered"),
        "brass": make_pbr_material("Brass", (0.88, 0.64, 0.20), metallic=0.92, roughness=0.22, bump_scale=32.0, bump_strength=0.38, pattern="hammered"),
        "bronze_dark": make_pbr_material("BronzeDark", (0.36, 0.21, 0.10), metallic=0.84, roughness=0.36, bump_scale=26.0, bump_strength=0.46, pattern="hammered"),
        "iron": make_pbr_material("Iron", (0.23, 0.25, 0.29), metallic=0.86, roughness=0.40, bump_scale=28.0, bump_strength=0.48, pattern="hammered"),
        "tread": make_pbr_material("Tread", (0.14, 0.13, 0.12), metallic=0.52, roughness=0.64, bump_scale=34.0, bump_strength=0.54, pattern="tread"),
        "alabaster": make_pbr_material("Alabaster", (0.89, 0.80, 0.66), metallic=0.04, roughness=0.62, bump_scale=20.0, bump_strength=0.42, pattern="stone"),
        "sandstone": make_pbr_material("Sandstone", (0.76, 0.54, 0.31), metallic=0.0, roughness=0.76, bump_scale=16.0, bump_strength=0.58, pattern="stone"),
        "red_rock": make_pbr_material("RedRock", (0.64, 0.27, 0.13), metallic=0.0, roughness=0.80, bump_scale=14.0, bump_strength=0.62, pattern="stone"),
        "cedar": make_pbr_material("Cedar", (0.44, 0.22, 0.09), metallic=0.0, roughness=0.60, bump_scale=18.0, bump_strength=0.44, pattern="planks"),
        "sail": make_pbr_material("Sailcloth", (0.96, 0.91, 0.81), metallic=0.02, roughness=0.70, bump_scale=24.0, bump_strength=0.22, pattern="geometric_sail"),
        "teal_water": make_pbr_material("TealWater", (0.08, 0.58, 0.60), metallic=0.22, roughness=0.12, bump_scale=16.0, bump_strength=0.14, emit_strength=0.40, emit_color=(0.14, 0.76, 0.76), pattern="smooth"),
        "lantern": make_pbr_material("Lantern", (1.0, 0.74, 0.24), metallic=0.10, roughness=0.14, bump_scale=10.0, bump_strength=0.04, emit_strength=2.6, emit_color=(1.0, 0.68, 0.20), pattern="smooth"),
        "mirror": make_pbr_material("SolarMirror", (0.96, 0.89, 0.68), metallic=0.98, roughness=0.08, bump_scale=32.0, bump_strength=0.06, emit_strength=0.48, emit_color=(1.0, 0.90, 0.62), pattern="smooth"),
        "enemy_steel": make_pbr_material("EnemySteel", (0.18, 0.18, 0.22), metallic=0.88, roughness=0.34, bump_scale=28.0, bump_strength=0.52, pattern="hammered"),
        "enemy_crimson": make_pbr_material("EnemyCrimson", (0.64, 0.14, 0.09), metallic=0.62, roughness=0.32, bump_scale=26.0, bump_strength=0.44, pattern="hammered"),
        "enemy_furnace": make_pbr_material("EnemyFurnace", (1.0, 0.36, 0.08), metallic=0.1, roughness=0.2, bump_scale=12.0, bump_strength=0.05, emit_strength=2.5, emit_color=(1.0, 0.32, 0.06), pattern="smooth"),
    }


# ---------------------------------------------------------------------------
# Geometry Primitive Builders (Clean Beveled BMesh Modeling)
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MAT_CACHE.clear()


def add_box(col, name, loc, size, mat, rot=(0, 0, 0), bevel=0.04, taper_top=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
        if v.co.z > 0 and taper_top != 1.0:
            v.co.x *= taper_top
            v.co.y *= taper_top
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.28), segments=2, affect="EDGES", clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def add_cyl(col, name, loc, radius, depth, mat, rot=(0, 0, 0), segs=20, radius2=None):
    bm = bmesh.new()
    r2 = radius if radius2 is None else radius2
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=r2, depth=depth)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    col.objects.link(obj)
    return obj


def add_wedge(col, name, loc, width, length, height, mat, rot=(0, 0, 0)):
    """Armored ramming prow wedge pointing along +Y."""
    bm = bmesh.new()
    hw = width * 0.5
    hl = length * 0.5
    hh = height * 0.5
    # Back rectangle (y = -hl), front prow tip (y = +hl)
    v0 = bm.verts.new((-hw, -hl, -hh))
    v1 = bm.verts.new((hw, -hl, -hh))
    v2 = bm.verts.new((hw * 0.85, -hl, hh))
    v3 = bm.verts.new((-hw * 0.85, -hl, hh))
    v4 = bm.verts.new((0.0, hl, -hh * 0.85))
    v5 = bm.verts.new((0.0, hl * 0.72, hh * 0.55))
    bm.faces.new((v0, v1, v2, v3))
    bm.faces.new((v0, v4, v1))
    bm.faces.new((v3, v2, v5))
    bm.faces.new((v0, v3, v5, v4))
    bm.faces.new((v1, v4, v5, v2))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.03, segments=2, affect="EDGES", clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def add_treads(col, pal, x_offset=0.72, length=1.75, width=0.28, height=0.34, y_center=0.0):
    """Articulated left & right caterpillar treads with brass drive sprockets and cleats."""
    for side in (-1, 1):
        x = side * x_offset
        add_box(col, f"TreadBelt_{side}", (x, y_center, height * 0.5), (width, length, height), pal["tread"], bevel=0.08)
        # Front & rear brass drive wheels
        for end in (-1, 1):
            add_cyl(col, f"Sprocket_{side}_{end}", (x + side * 0.04, y_center + end * (length * 0.38), height * 0.5), height * 0.44, width * 1.12, pal["brass"], rot=(0, math.pi / 2, 0), segs=14)
        # Tread cleats
        cleats = max(5, int(length * 4.5))
        for i in range(cleats):
            cy = y_center - length * 0.44 + (length * 0.88) * (i / max(1, cleats - 1))
            add_box(col, f"Cleat_{side}_{i}", (x, cy, height + 0.015), (width * 1.04, 0.05, 0.035), pal["bronze_dark"], bevel=0.008)
        # Armored mudguard skirt
        add_box(col, f"Fender_{side}", (x, y_center, height + 0.08), (width * 1.18, length * 0.92, 0.08), pal["copper"], bevel=0.02)


def add_couplings(col, pal, y_front=1.02, y_back=-1.02, front=True, back=True):
    """Brass hose coupling sockets at front/back of carriage."""
    if front:
        add_cyl(col, "CouplingF", (0, y_front, 0.30), 0.13, 0.22, pal["brass"], rot=(math.pi / 2, 0, 0), segs=12)
    if back:
        add_cyl(col, "CouplingB", (0, y_back, 0.30), 0.13, 0.22, pal["brass"], rot=(math.pi / 2, 0, 0), segs=12)


def add_rivet_row(col, pal, xs, ys, z, r=0.038):
    for i, (x, y) in enumerate(zip(xs, ys)):
        add_cyl(col, f"Rivet_{i}", (x, y, z), r, 0.05, pal["brass"], segs=8)


def add_lanterns(col, pal, positions):
    for i, pos in enumerate(positions):
        add_cyl(col, f"LanternBase_{i}", (pos[0], pos[1], pos[2] - 0.04), 0.08, 0.06, pal["brass"], segs=10)
        add_cyl(col, f"LanternGlow_{i}", pos, 0.065, 0.11, pal["lantern"], segs=10)
        add_cyl(col, f"LanternCap_{i}", (pos[0], pos[1], pos[2] + 0.065), 0.085, 0.04, pal["copper"], radius2=0.02, segs=10)


def add_geometric_sail(col, pal, mast_pos=(0, 0, 0.45), mast_h=1.45, span=1.55, sweep=0.28, angle_z=0.0):
    """Curved Arabian-industrial lateen/square desert sail on brass spars."""
    add_cyl(col, "Mast", (mast_pos[0], mast_pos[1], mast_pos[2] + mast_h * 0.5), 0.055, mast_h, pal["brass"], segs=12)
    # Crossbar yard
    yard_z = mast_pos[2] + mast_h * 0.84
    add_cyl(col, "YardTop", (mast_pos[0], mast_pos[1] - 0.04, yard_z), 0.036, span * 1.06, pal["cedar"], rot=(0, math.pi / 2, angle_z), segs=10)
    # Curved billowing sail mesh
    bm = bmesh.new()
    cols, rows = 8, 5
    verts_grid = []
    for r in range(rows):
        v_row = []
        tv = r / (rows - 1)
        z = mast_pos[2] + 0.28 + tv * (mast_h * 0.62)
        w_scale = 0.76 + 0.24 * math.sin(tv * math.pi * 0.85)
        for c in range(cols):
            tu = c / (cols - 1) - 0.5
            x = tu * span * w_scale
            # Billow forward (+Y) in center
            bulge = math.cos(tu * math.pi) * math.sin(tv * math.pi) * sweep
            y = bulge - 0.06
            # Rotate around Z by angle_z
            rx = x * math.cos(angle_z) - y * math.sin(angle_z)
            ry = x * math.sin(angle_z) + y * math.cos(angle_z)
            v_row.append(bm.verts.new((mast_pos[0] + rx, mast_pos[1] + ry, z)))
        verts_grid.append(v_row)
    for r in range(rows - 1):
        for c in range(cols - 1):
            bm.faces.new((verts_grid[r][c], verts_grid[r][c + 1], verts_grid[r + 1][c + 1], verts_grid[r + 1][c]))
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=0.035)
    mesh = bpy.data.meshes.new("GeoSail")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("GeoSail", mesh)
    obj.data.materials.append(pal["sail"])
    for p in obj.data.polygons:
        p.use_smooth = True
    col.objects.link(obj)


# ---------------------------------------------------------------------------
# 23 Distinct 3D Asset Builders
# ---------------------------------------------------------------------------
def build_loco_rammer(col, pal):
    """Lead Locomotive 1: Heavy Ram-Engine with serrated bronze wedge prow & twin smokestacks."""
    add_treads(col, pal, x_offset=0.78, length=2.05, width=0.30, height=0.36, y_center=-0.10)
    add_box(col, "Chassis", (0, -0.10, 0.42), (1.32, 1.95, 0.34), pal["bronze_dark"], bevel=0.05)
    add_box(col, "UpperDeck", (0, -0.22, 0.68), (1.16, 1.55, 0.24), pal["copper"], bevel=0.06, taper_top=0.90)
    # Alabaster inlaid deck ribs
    add_box(col, "AlabasterTrim", (0, -0.55, 0.82), (0.94, 0.72, 0.10), pal["alabaster"], bevel=0.03)
    # Heavy Bronze Ram Prow
    add_wedge(col, "RamProw", (0, 1.18, 0.40), 1.48, 1.05, 0.52, pal["brass"])
    for sx in (-0.36, 0.0, 0.36):
        add_box(col, f"RamRib_{sx}", (sx, 1.08, 0.56), (0.10, 0.65, 0.14), pal["copper"], rot=(0.22, 0, -sx * 0.55), bevel=0.02)
    # Pressurized Copper Boiler Cylinder
    add_cyl(col, "BoilerTank", (0, 0.22, 0.92), 0.36, 1.05, pal["copper"], rot=(math.pi / 2, 0, 0), segs=22)
    for by in (-0.15, 0.18, 0.50):
        add_cyl(col, f"BoilerBand_{by}", (0, by, 0.92), 0.39, 0.07, pal["brass"], rot=(math.pi / 2, 0, 0), segs=22)
    # Twin Brass Smokestacks
    for sx in (-0.36, 0.36):
        add_cyl(col, f"Stack_{sx}", (sx, 0.20, 1.24), 0.11, 0.56, pal["iron"], segs=14)
        add_cyl(col, f"StackRim_{sx}", (sx, 0.20, 1.52), 0.145, 0.08, pal["brass"], segs=14)
    # Armored Pilot Cupola (pure geometric faceted dome — zero faces)
    add_cyl(col, "Cupola", (0, -0.62, 1.02), 0.32, 0.36, pal["brass"], radius2=0.22, segs=8)
    add_lanterns(col, pal, [(-0.56, 0.78, 0.72), (0.56, 0.78, 0.72), (0, -0.96, 0.96)])
    add_couplings(col, pal, y_back=-1.12, front=False, back=True)


def build_loco_glider(col, pal):
    """Lead Locomotive 2: Twin-Sail Glider with swept geometric sails & sleek brass sand-skis."""
    # Sleek sand-skis + compact center drive treads
    for sx in (-0.82, 0.82):
        add_box(col, f"Ski_{sx}", (sx, 0.05, 0.14), (0.20, 2.35, 0.14), pal["brass"], bevel=0.05)
        add_wedge(col, f"SkiTip_{sx}", (sx, 1.38, 0.20), 0.22, 0.42, 0.18, pal["copper"])
        add_box(col, f"Strut_{sx}", (sx * 0.65, 0.15, 0.36), (0.52, 0.16, 0.12), pal["bronze_dark"], bevel=0.02)
    add_treads(col, pal, x_offset=0.38, length=1.35, width=0.22, height=0.28, y_center=-0.25)
    # Sleek cedar & alabaster trimaran hull
    add_box(col, "GliderHull", (0, 0.05, 0.46), (1.02, 2.05, 0.28), pal["cedar"], bevel=0.06, taper_top=0.88)
    add_box(col, "AlabasterSpine", (0, 0.12, 0.62), (0.76, 1.65, 0.12), pal["alabaster"], bevel=0.03)
    add_wedge(col, "GliderProw", (0, 1.28, 0.44), 0.96, 0.85, 0.34, pal["copper"])
    # Twin angled geometric sails
    add_geometric_sail(col, pal, mast_pos=(-0.38, 0.20, 0.56), mast_h=1.22, span=1.20, sweep=0.24, angle_z=0.32)
    add_geometric_sail(col, pal, mast_pos=(0.38, 0.20, 0.56), mast_h=1.22, span=1.20, sweep=0.24, angle_z=-0.32)
    add_lanterns(col, pal, [(0, 1.05, 0.66), (-0.42, -0.82, 0.72), (0.42, -0.82, 0.72)])
    add_couplings(col, pal, y_back=-1.04, front=False, back=True)


def build_loco_solar(col, pal):
    """Lead Locomotive 3: Solar-Mirror Rig with parabolic polished copper collector dish."""
    add_treads(col, pal, x_offset=0.76, length=1.95, width=0.28, height=0.34, y_center=-0.05)
    add_box(col, "SolarDeck", (0, -0.05, 0.44), (1.32, 1.90, 0.30), pal["alabaster"], bevel=0.06)
    add_box(col, "CopperTrim", (0, -0.05, 0.62), (1.18, 1.72, 0.12), pal["copper"], bevel=0.03)
    add_wedge(col, "SolarProw", (0, 1.08, 0.38), 1.28, 0.68, 0.36, pal["brass"])
    # Octagonal collector ring + mirrored dish
    add_cyl(col, "DishOuter", (0, -0.08, 0.88), 0.64, 0.18, pal["brass"], radius2=0.72, segs=8)
    add_cyl(col, "MirrorCore", (0, -0.08, 0.96), 0.56, 0.08, pal["mirror"], segs=16)
    # Thermal receiver tower
    add_cyl(col, "ReceiverSpire", (0, -0.08, 1.28), 0.12, 0.62, pal["copper"], radius2=0.06, segs=12)
    add_cyl(col, "ThermalCore", (0, -0.08, 1.56), 0.14, 0.18, pal["lantern"], segs=12)
    # Side condenser coils
    for sx in (-0.54, 0.54):
        add_cyl(col, f"Coil_{sx}", (sx, 0.52, 0.78), 0.14, 0.58, pal["teal_water"], rot=(math.pi / 2, 0, 0), segs=12)
    add_lanterns(col, pal, [(-0.48, 0.82, 0.68), (0.48, 0.82, 0.68)])
    add_couplings(col, pal, y_back=-1.04, front=False, back=True)


def build_loco_hauler(col, pal):
    """Lead Locomotive 4: Armored Cargo Hauler with heavy crane gantry & twin storage drums."""
    add_treads(col, pal, x_offset=0.84, length=2.12, width=0.34, height=0.38, y_center=0.0)
    add_box(col, "HaulerBed", (0, 0.0, 0.48), (1.46, 2.08, 0.38), pal["bronze_dark"], bevel=0.06)
    add_box(col, "CedarPlatform", (0, -0.10, 0.70), (1.28, 1.72, 0.12), pal["cedar"], bevel=0.03)
    add_wedge(col, "DozerBlade", (0, 1.18, 0.36), 1.62, 0.55, 0.44, pal["iron"])
    # Armored brass vault crates + crane arch
    add_box(col, "VaultLeft", (-0.34, -0.35, 0.92), (0.50, 0.78, 0.38), pal["brass"], bevel=0.04)
    add_box(col, "VaultRight", (0.34, -0.35, 0.92), (0.50, 0.78, 0.38), pal["copper"], bevel=0.04)
    # Crane gantry arch
    for sx in (-0.58, 0.58):
        add_box(col, f"GantryPost_{sx}", (sx, 0.32, 1.04), (0.14, 0.16, 0.72), pal["brass"], bevel=0.02)
    add_box(col, "GantryBeam", (0, 0.32, 1.40), (1.36, 0.20, 0.14), pal["copper"], bevel=0.03)
    add_lanterns(col, pal, [(-0.56, 0.92, 0.76), (0.56, 0.92, 0.76)])
    add_couplings(col, pal, y_back=-1.10, front=False, back=True)


def build_loco_siege(col, pal):
    """Lead Locomotive 5: Siege Crawler with massive armored glacis & nose bombard."""
    add_treads(col, pal, x_offset=0.86, length=2.15, width=0.36, height=0.40, y_center=-0.04)
    add_box(col, "SiegeHull", (0, -0.06, 0.52), (1.48, 2.02, 0.46), pal["iron"], bevel=0.07, taper_top=0.86)
    add_box(col, "BrassCasemate", (0, -0.14, 0.86), (1.16, 1.38, 0.34), pal["copper"], bevel=0.06, taper_top=0.84)
    add_wedge(col, "SiegeGlacis", (0, 1.12, 0.44), 1.56, 0.78, 0.52, pal["bronze_dark"])
    # Massive fixed bronze siege bombard barrel
    add_cyl(col, "BombardBarrel", (0, 0.88, 0.92), 0.24, 1.24, pal["brass"], rot=(math.pi / 2 - 0.14, 0, 0), segs=18)
    add_cyl(col, "BombardBore", (0, 1.48, 1.00), 0.15, 0.14, pal["tread"], rot=(math.pi / 2 - 0.14, 0, 0), segs=14)
    for sx in (-0.52, 0.52):
        add_cyl(col, f"Exhaust_{sx}", (sx, -0.58, 1.15), 0.12, 0.44, pal["iron"], segs=12)
    add_lanterns(col, pal, [(-0.58, 0.68, 0.86), (0.58, 0.68, 0.86)])
    add_couplings(col, pal, y_back=-1.10, front=False, back=True)


def build_car_boiler(col, pal):
    """Carriage: Condenser Boiler Car with horizontal riveted copper pressure tank & brass gauges."""
    add_treads(col, pal, x_offset=0.72, length=1.74, width=0.26, height=0.32)
    add_box(col, "Bed", (0, 0, 0.38), (1.26, 1.72, 0.26), pal["bronze_dark"], bevel=0.04)
    add_box(col, "Deck", (0, 0, 0.54), (1.14, 1.56, 0.10), pal["cedar"], bevel=0.02)
    # Giant horizontal riveted copper boiler tank
    add_cyl(col, "Tank", (0, 0, 0.86), 0.44, 1.38, pal["copper"], rot=(math.pi / 2, 0, 0), segs=22)
    for y in (-0.48, 0.0, 0.48):
        add_cyl(col, f"Strap_{y}", (0, y, 0.86), 0.47, 0.075, pal["brass"], rot=(math.pi / 2, 0, 0), segs=22)
    # Top steam dome & pressure valve pipes
    add_cyl(col, "SteamDome", (0, 0.18, 1.34), 0.20, 0.30, pal["brass"], segs=16)
    add_cyl(col, "ExhaustPipe", (0, -0.34, 1.32), 0.11, 0.38, pal["iron"], segs=12)
    add_lanterns(col, pal, [(-0.50, 0.66, 0.66), (0.50, -0.66, 0.66)])
    add_couplings(col, pal, y_front=0.92, y_back=-0.92)


def build_car_sail(col, pal):
    """Carriage: Sand-Sail Dynamo Car with geometric sailcloth & bronze dynamo flywheel."""
    add_treads(col, pal, x_offset=0.72, length=1.74, width=0.26, height=0.32)
    add_box(col, "Bed", (0, 0, 0.38), (1.26, 1.72, 0.26), pal["cedar"], bevel=0.05)
    add_box(col, "AlabasterInlay", (0, 0, 0.54), (1.06, 1.50, 0.10), pal["alabaster"], bevel=0.03)
    # Brass dynamo flywheel ring
    add_cyl(col, "DynamoBase", (0, -0.38, 0.68), 0.38, 0.16, pal["brass"], segs=16)
    add_cyl(col, "DynamoCore", (0, -0.38, 0.78), 0.20, 0.18, pal["copper"], segs=12)
    add_geometric_sail(col, pal, mast_pos=(0, 0.16, 0.52), mast_h=1.42, span=1.68, sweep=0.32, angle_z=0.08)
    add_lanterns(col, pal, [(-0.48, -0.68, 0.68), (0.48, -0.68, 0.68)])
    add_couplings(col, pal, y_front=0.92, y_back=-0.92)


def build_car_cistern(col, pal):
    """Carriage: Water Cistern Car with sunlit teal water reservoir & alabaster cooling ribs."""
    add_treads(col, pal, x_offset=0.72, length=1.74, width=0.26, height=0.32)
    add_box(col, "Bed", (0, 0, 0.38), (1.26, 1.72, 0.26), pal["alabaster"], bevel=0.05)
    # Twin side alabaster cradles + central glowing sunlit teal cistern cylinder
    add_cyl(col, "WaterTank", (0, 0, 0.84), 0.42, 1.34, pal["teal_water"], rot=(math.pi / 2, 0, 0), segs=22)
    for y in (-0.58, -0.20, 0.20, 0.58):
        add_cyl(col, f"CoolingFin_{y}", (0, y, 0.84), 0.48, 0.08, pal["brass"], rot=(math.pi / 2, 0, 0), segs=22)
    # Top condenser funnel & gauge cap
    add_cyl(col, "CondenserCap", (0, 0, 1.32), 0.24, 0.18, pal["alabaster"], radius2=0.32, segs=12)
    add_cyl(col, "SightGlass", (0, 0, 1.42), 0.14, 0.08, pal["teal_water"], segs=12)
    add_lanterns(col, pal, [(-0.48, 0.68, 0.64), (0.48, 0.68, 0.64)])
    add_couplings(col, pal, y_front=0.92, y_back=-0.92)


def build_car_artillery(col, pal):
    """Carriage: Artillery Platform Wagon with circular brass turret azimuth ring & armored bulwarks."""
    add_treads(col, pal, x_offset=0.74, length=1.76, width=0.28, height=0.34)
    add_box(col, "Bed", (0, 0, 0.40), (1.30, 1.74, 0.28), pal["bronze_dark"], bevel=0.05)
    add_box(col, "CedarFloor", (0, 0, 0.56), (1.16, 1.56, 0.08), pal["cedar"], bevel=0.02)
    # Side armored gunwale plates
    for sx in (-0.56, 0.56):
        add_box(col, f"Bulwark_{sx}", (sx, 0, 0.72), (0.12, 1.42, 0.28), pal["copper"], bevel=0.02)
    # Central raised brass turret ring (rotating turret overlay sits right here!)
    add_cyl(col, "TurretRing", (0, 0, 0.68), 0.48, 0.18, pal["brass"], segs=20)
    add_cyl(col, "TurretWell", (0, 0, 0.76), 0.36, 0.06, pal["iron"], segs=16)
    add_lanterns(col, pal, [(-0.48, 0.70, 0.72), (0.48, -0.70, 0.72)])
    add_couplings(col, pal, y_front=0.92, y_back=-0.92)


def build_car_vault(col, pal):
    """Carriage: Armored Cargo Vault & Salvage Workshop Car with riveted alabaster-brass strongbox."""
    add_treads(col, pal, x_offset=0.72, length=1.74, width=0.26, height=0.32)
    add_box(col, "Bed", (0, 0, 0.38), (1.28, 1.72, 0.28), pal["copper"], bevel=0.05)
    add_box(col, "VaultBody", (0, -0.04, 0.78), (1.06, 1.38, 0.54), pal["alabaster"], bevel=0.06, taper_top=0.92)
    # Brass geometric cross-straps & heavy vault lock wheel
    add_box(col, "StrapX", (0, -0.04, 0.80), (1.12, 0.16, 0.56), pal["brass"], bevel=0.02)
    add_box(col, "StrapY", (0, -0.04, 0.80), (0.16, 1.44, 0.56), pal["brass"], bevel=0.02)
    add_cyl(col, "VaultWheel", (0, -0.04, 1.12), 0.24, 0.08, pal["copper"], segs=12)
    add_lanterns(col, pal, [(-0.48, 0.68, 0.68), (0.48, 0.68, 0.68)])
    add_couplings(col, pal, y_front=0.92, y_back=-0.92)


def build_car_booster(col, pal):
    """Carriage: Pressure Booster & Heat-Vent Manifold Car (distinct silhouette for synergy visibility)."""
    add_treads(col, pal, x_offset=0.72, length=1.74, width=0.26, height=0.32)
    add_box(col, "Bed", (0, 0, 0.38), (1.28, 1.72, 0.26), pal["iron"], bevel=0.05)
    # Twin parallel copper pressure cylinders
    for sx in (-0.30, 0.30):
        add_cyl(col, f"Pipe_{sx}", (sx, 0, 0.74), 0.22, 1.46, pal["copper"], rot=(math.pi / 2, 0, 0), segs=16)
    # Central octagonal heat-vent chimney with warm amber inner glow
    add_cyl(col, "VentHousing", (0, 0, 0.96), 0.34, 0.42, pal["brass"], segs=8)
    add_cyl(col, "VentCore", (0, 0, 1.16), 0.22, 0.08, pal["lantern"], segs=8)
    add_couplings(col, pal, y_front=0.92, y_back=-0.92)


# --- Roof Turrets (Rendered centered, pointing UP +Y so WebGL2 rotates them smoothly!) ---
def build_turret_ballista(col, pal):
    add_cyl(col, "Base", (0, 0, 0.16), 0.38, 0.22, pal["brass"], segs=16)
    add_box(col, "Stock", (0, 0.18, 0.36), (0.20, 1.25, 0.18), pal["cedar"], bevel=0.03)
    # Twin torsion bow arms
    add_box(col, "ArmL", (-0.42, 0.38, 0.38), (0.76, 0.14, 0.12), pal["brass"], rot=(0, 0, -0.34), bevel=0.02)
    add_box(col, "ArmR", (0.42, 0.38, 0.38), (0.76, 0.14, 0.12), pal["brass"], rot=(0, 0, 0.34), bevel=0.02)
    # Iron bolt loaded on rail
    add_cyl(col, "Bolt", (0, 0.36, 0.49), 0.045, 1.10, pal["iron"], rot=(math.pi / 2, 0, 0), segs=8)
    add_wedge(col, "BoltTip", (0, 0.96, 0.49), 0.14, 0.24, 0.08, pal["brass"])


def build_turret_blaster(col, pal):
    add_cyl(col, "Base", (0, 0, 0.18), 0.40, 0.24, pal["copper"], segs=16)
    add_box(col, "Hopper", (0, -0.18, 0.44), (0.56, 0.52, 0.34), pal["brass"], bevel=0.05)
    # Dual pressurized grit nozzles
    for sx in (-0.18, 0.18):
        add_cyl(col, f"Nozzle_{sx}", (sx, 0.42, 0.40), 0.10, 0.88, pal["iron"], rot=(math.pi / 2, 0, 0), segs=14)
        add_cyl(col, f"Flare_{sx}", (sx, 0.86, 0.40), 0.15, 0.16, pal["brass"], radius2=0.10, rot=(math.pi / 2, 0, 0), segs=14)


def build_turret_mortar(col, pal):
    add_cyl(col, "Base", (0, 0, 0.18), 0.44, 0.24, pal["bronze_dark"], segs=16)
    for sx in (-0.30, 0.30):
        add_box(col, f"Cheek_{sx}", (sx, -0.04, 0.40), (0.12, 0.56, 0.38), pal["copper"], bevel=0.03)
    # Wide elevated bronze mortar tube
    add_cyl(col, "MortarTube", (0, 0.24, 0.56), 0.25, 0.92, pal["brass"], rot=(math.pi / 2 - 0.52, 0, 0), segs=18)
    add_cyl(col, "MortarMouth", (0, 0.62, 0.78), 0.18, 0.10, pal["tread"], rot=(math.pi / 2 - 0.52, 0, 0), segs=14)


def build_turret_mirror(col, pal):
    add_cyl(col, "Base", (0, 0, 0.18), 0.38, 0.24, pal["alabaster"], segs=16)
    add_cyl(col, "Ring", (0, 0.08, 0.48), 0.42, 0.14, pal["brass"], rot=(math.pi / 2 - 0.25, 0, 0), segs=16)
    add_cyl(col, "Lens", (0, 0.12, 0.48), 0.32, 0.10, pal["mirror"], rot=(math.pi / 2 - 0.25, 0, 0), segs=16)
    add_cyl(col, "EmitterTip", (0, 0.56, 0.58), 0.08, 0.46, pal["lantern"], rot=(math.pi / 2 - 0.25, 0, 0), segs=10)


# --- Enemy Mechanical Desert Raiders (Zero Humans / Zero Creatures) ---
def build_enemy_skiff(col, pal):
    """Fast mechanical dune-raider skiff with iron razor prow & crimson stabilizer fins."""
    add_treads(col, pal, x_offset=0.56, length=1.35, width=0.20, height=0.24, y_center=-0.10)
    add_box(col, "SkiffBody", (0, -0.05, 0.34), (0.86, 1.40, 0.28), pal["enemy_steel"], bevel=0.05, taper_top=0.84)
    add_wedge(col, "RazorProw", (0, 0.92, 0.30), 0.96, 0.80, 0.32, pal["enemy_crimson"])
    for sx in (-0.54, 0.54):
        add_box(col, f"Fin_{sx}", (sx, -0.42, 0.46), (0.36, 0.52, 0.08), pal["enemy_crimson"], rot=(0, sx * 0.4, sx * 0.3), bevel=0.02)
    add_cyl(col, "CoreGlow", (0, -0.20, 0.56), 0.18, 0.14, pal["enemy_furnace"], segs=12)


def build_enemy_driller(col, pal):
    """Automated Sand-Driller with spinning fluted conical auger nose."""
    add_treads(col, pal, x_offset=0.74, length=1.68, width=0.28, height=0.34, y_center=-0.16)
    add_box(col, "DrillHull", (0, -0.18, 0.48), (1.24, 1.52, 0.44), pal["enemy_steel"], bevel=0.06, taper_top=0.88)
    add_box(col, "CrimsonTrim", (0, -0.26, 0.74), (0.92, 1.10, 0.14), pal["enemy_crimson"], bevel=0.03)
    # Conical iron drill auger pointing +Y
    add_cyl(col, "AugerCone", (0, 1.05, 0.46), 0.44, 1.15, pal["brass"], radius2=0.05, rot=(-math.pi / 2, 0, 0), segs=14)
    for k in range(3):
        add_cyl(col, f"AugerBand_{k}", (0, 0.65 + k * 0.28, 0.46), 0.42 - k * 0.11, 0.08, pal["iron"], rot=(-math.pi / 2, 0, 0), segs=14)
    add_cyl(col, "FurnaceVent", (0, -0.52, 0.88), 0.22, 0.18, pal["enemy_furnace"], segs=12)


def build_enemy_guntruck(col, pal):
    """Armored Flank Gun-Crawler with twin side cannons."""
    add_treads(col, pal, x_offset=0.76, length=1.80, width=0.28, height=0.34)
    add_box(col, "Hull", (0, 0, 0.46), (1.26, 1.72, 0.38), pal["enemy_steel"], bevel=0.06)
    add_box(col, "TurretBox", (0, 0.05, 0.78), (0.86, 0.96, 0.34), pal["enemy_crimson"], bevel=0.05)
    for sx in (-0.24, 0.24):
        add_cyl(col, f"Gun_{sx}", (sx, 0.82, 0.78), 0.08, 0.92, pal["iron"], rot=(math.pi / 2, 0, 0), segs=12)
    add_cyl(col, "SensorCore", (0, -0.15, 0.98), 0.16, 0.10, pal["enemy_furnace"], segs=10)


def build_enemy_mortar_rig(col, pal):
    """Long-range Bombard Track-Barge."""
    add_treads(col, pal, x_offset=0.82, length=1.90, width=0.32, height=0.36)
    add_box(col, "BargeDeck", (0, 0, 0.44), (1.42, 1.84, 0.34), pal["enemy_steel"], bevel=0.05)
    add_cyl(col, "Ring", (0, -0.05, 0.68), 0.54, 0.18, pal["enemy_crimson"], segs=16)
    add_cyl(col, "SiegeTube", (0, 0.20, 0.96), 0.28, 1.05, pal["iron"], rot=(math.pi / 2 - 0.56, 0, 0), segs=16)
    add_cyl(col, "VentGlow", (0, -0.66, 0.72), 0.22, 0.18, pal["enemy_furnace"], segs=12)


def build_boss_dreadnought(col, pal):
    """Colossal Multi-Tracked Rail-Fortress Mega-Crawler Boss."""
    # Quad heavy caterpillar treads
    add_treads(col, pal, x_offset=1.32, length=3.10, width=0.42, height=0.48, y_center=0.0)
    add_treads(col, pal, x_offset=0.72, length=2.60, width=0.28, height=0.40, y_center=-0.10)
    # Massive tiered fortress superstructure
    add_box(col, "FortressBase", (0, -0.05, 0.60), (2.30, 3.00, 0.58), pal["enemy_steel"], bevel=0.08, taper_top=0.92)
    add_box(col, "CitadelTier", (0, -0.15, 1.08), (1.76, 2.25, 0.46), pal["enemy_crimson"], bevel=0.07, taper_top=0.88)
    add_box(col, "BridgeDeck", (0, -0.35, 1.48), (1.16, 1.28, 0.36), pal["bronze_dark"], bevel=0.05)
    # Twin prow crushing rams
    for sx in (-0.68, 0.68):
        add_wedge(col, f"BossRam_{sx}", (sx, 1.86, 0.52), 0.92, 1.10, 0.58, pal["brass"])
    # Central furnace grate
    add_box(col, "FurnaceGrate", (0, 1.38, 0.68), (0.64, 0.24, 0.44), pal["enemy_furnace"], bevel=0.03)
    # Quad heavy battery turrets
    for sx in (-0.82, 0.82):
        for sy in (-0.75, 0.58):
            add_cyl(col, f"BossTurret_{sx}_{sy}", (sx, sy, 1.14), 0.32, 0.26, pal["iron"], segs=14)
            add_cyl(col, f"BossGun_{sx}_{sy}", (sx, sy + 0.46, 1.18), 0.08, 0.82, pal["brass"], rot=(math.pi / 2, 0, 0), segs=10)
    # Central colossal bombard cannon
    add_cyl(col, "MegaCannon", (0, 0.65, 1.66), 0.28, 1.65, pal["iron"], rot=(math.pi / 2 - 0.16, 0, 0), segs=18)
    add_cyl(col, "ReactorCore", (0, -0.45, 1.72), 0.34, 0.16, pal["enemy_furnace"], segs=12)


# --- Desert Environment Props (3D Baked) ---
def build_prop_mesa(col, pal):
    """Craggy wind-carved stratified sandstone desert mesa with rocky outcrops."""
    add_cyl(col, "MesaBase", (0, 0, 0.30), 1.42, 0.60, pal["sandstone"], radius2=1.16, segs=9)
    add_cyl(col, "MesaMid", (0.08, -0.06, 0.76), 1.08, 0.42, pal["red_rock"], radius2=0.88, segs=8)
    add_cyl(col, "MesaCap", (0.04, -0.04, 1.08), 0.84, 0.24, pal["sandstone"], radius2=0.72, segs=7)
    add_box(col, "CapRidgeA", (-0.18, 0.12, 1.24), (0.62, 0.44, 0.22), pal["red_rock"], rot=(0.06, -0.08, 0.45), bevel=0.06)
    add_box(col, "CapRidgeB", (0.24, -0.18, 1.20), (0.48, 0.38, 0.18), pal["alabaster"], rot=(-0.05, 0.07, -0.35), bevel=0.05)
    add_box(col, "BaseBoulderA", (-1.05, -0.52, 0.22), (0.46, 0.42, 0.36), pal["red_rock"], rot=(0.12, 0.18, 0.7), bevel=0.07)
    add_box(col, "BaseBoulderB", (0.98, 0.54, 0.20), (0.40, 0.36, 0.30), pal["sandstone"], rot=(-0.10, -0.12, -0.5), bevel=0.06)


def build_prop_spire(col, pal):
    """Wind-carved sandstone rock arch/spire."""
    add_cyl(col, "SpireL", (-0.52, 0.0, 0.62), 0.44, 1.24, pal["sandstone"], radius2=0.22, segs=8)
    add_cyl(col, "SpireR", (0.56, 0.14, 0.46), 0.38, 0.92, pal["red_rock"], radius2=0.18, segs=7)
    add_box(col, "RockLintel", (0.02, 0.06, 1.10), (1.30, 0.42, 0.26), pal["sandstone"], rot=(0, -0.14, 0.12), bevel=0.08)


def build_prop_ruin_wall(col, pal):
    """Ancient geometric alabaster aqueduct/wall segment."""
    add_box(col, "Plinth", (0, 0, 0.18), (2.20, 0.72, 0.36), pal["sandstone"], bevel=0.05)
    for sx in (-0.82, 0.0, 0.82):
        add_box(col, f"Pillar_{sx}", (sx, 0, 0.68), (0.38, 0.56, 0.86), pal["alabaster"], bevel=0.04)
    add_box(col, "Cornice", (0, 0, 1.18), (2.10, 0.62, 0.22), pal["alabaster"], bevel=0.04)
    add_box(col, "BrassInlay", (0, 0, 1.31), (1.92, 0.20, 0.06), pal["brass"], bevel=0.01)


# v3.3 Ultra-Sharp High-Res Cells (fills 100% of 2048x2048 atlas — 2.25x more pixels per sprite!)
ASSETS = [
    ("loco_rammer", build_loco_rammer, 384, 3.6),
    ("loco_glider", build_loco_glider, 384, 3.6),
    ("loco_solar", build_loco_solar, 384, 3.6),
    ("loco_hauler", build_loco_hauler, 384, 3.6),
    ("loco_siege", build_loco_siege, 384, 3.6),
    ("car_boiler", build_car_boiler, 384, 3.1),
    ("car_sail", build_car_sail, 384, 3.2),
    ("car_cistern", build_car_cistern, 384, 3.1),
    ("car_artillery", build_car_artillery, 384, 3.1),
    ("car_vault", build_car_vault, 384, 3.1),
    ("car_booster", build_car_booster, 384, 3.1),
    ("turret_ballista", build_turret_ballista, 288, 2.3),
    ("turret_blaster", build_turret_blaster, 288, 2.3),
    ("turret_mortar", build_turret_mortar, 288, 2.3),
    ("turret_mirror", build_turret_mirror, 288, 2.3),
    ("enemy_skiff", build_enemy_skiff, 384, 2.8),
    ("enemy_driller", build_enemy_driller, 384, 3.2),
    ("enemy_guntruck", build_enemy_guntruck, 384, 3.1),
    ("enemy_mortar_rig", build_enemy_mortar_rig, 384, 3.2),
    ("boss_dreadnought", build_boss_dreadnought, 512, 5.4),
    ("prop_mesa", build_prop_mesa, 384, 3.4),
    ("prop_spire", build_prop_spire, 384, 3.2),
    ("prop_ruin_wall", build_prop_ruin_wall, 384, 3.2),
]


# ---------------------------------------------------------------------------
# Cycles Single-Pass 4-Channel PBR Scene & Compositor Setup (Razor-Sharp, ZERO OIDN blur!)
# ---------------------------------------------------------------------------
def configure_render_scene(res: int, ortho_scale: float, asset_id: str):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 36
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.015
    scene.cycles.use_denoising = False  # ZERO OIDN smear on fine rivets, seams & sandstone strata!
    scene.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
    scene.cycles.filter_width = 1.05
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2

    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"

    # Standard color management so Albedo is crisp & vibrant (not muddy Filmic)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.08

    # Clean warm desert studio world lighting (neutral-warm sunlight so WebGL2 normal lighting adds real-time directional sheen!)
    world = bpy.data.worlds.new("DesertStudio")
    scene.world = world
    world.use_nodes = True
    wnodes = world.node_tree.nodes
    bg = wnodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.98, 0.92, 0.82, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    # Crisp desert KeySun (4.5 deg sharp shadows so rivets, sprockets & deck seams pop razor-sharp!)
    sun_data = bpy.data.lights.new("KeySun", type="SUN")
    sun_data.energy = 3.1
    sun_data.color = (1.0, 0.93, 0.80)
    sun_data.angle = math.radians(4.5)
    sun_obj = bpy.data.objects.new("KeySun", sun_data)
    sun_obj.rotation_euler = (math.radians(34), math.radians(-22), math.radians(28))
    scene.collection.objects.link(sun_obj)

    fill_data = bpy.data.lights.new("TealFill", type="SUN")
    fill_data.energy = 0.68
    fill_data.color = (0.72, 0.90, 0.96)
    fill_obj = bpy.data.objects.new("TealFill", fill_data)
    fill_obj.rotation_euler = (math.radians(-30), math.radians(35), math.radians(-140))
    scene.collection.objects.link(fill_obj)

    # 2.5D Tilted Orthographic Camera (20 deg pitch shows prow height, sails & treads crisply!)
    cam_data = bpy.data.cameras.new("Ortho25D")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("Ortho25D", cam_data)
    tilt = math.radians(20.0)
    dist = 12.0
    cam_obj.location = (0.0, -math.sin(tilt) * dist, math.cos(tilt) * dist + 0.55)
    cam_obj.rotation_euler = (tilt, 0.0, 0.0)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # Register Shader AOVs on View Layer
    vl = scene.view_layers[0]
    for aov_name, aov_type in [("AOV_Normal", "COLOR"), ("AOV_AO", "VALUE"), ("AOV_Mask", "COLOR")]:
        aov = vl.aovs.add()
        aov.name = aov_name
        aov.type = aov_type

    # Compositor graph to write all 4 pixel-aligned RGBA PNG maps in ONE render
    scene.use_nodes = True
    ct = scene.node_tree
    cnodes = ct.nodes
    clinks = ct.links
    cnodes.clear()

    rl = cnodes.new("CompositorNodeRLayers")
    rl.location = (-300, 0)

    def make_file_out(sub_dir: str, color_sock, is_raw: bool = False):
        sa = cnodes.new("CompositorNodeSetAlpha")
        sa.mode = "REPLACE_ALPHA"
        clinks.new(color_sock, sa.inputs["Image"])
        clinks.new(rl.outputs["Alpha"], sa.inputs["Alpha"])

        fo = cnodes.new("CompositorNodeOutputFile")
        fo.base_path = os.path.join(OUT_DIR, sub_dir)
        fo.format.file_format = "PNG"
        fo.format.color_mode = "RGBA"
        fo.format.color_depth = "8"
        if is_raw:
            fo.format.color_management = "OVERRIDE"
            fo.format.view_settings.view_transform = "Raw"
        fo.file_slots[0].path = f"{asset_id}_"
        clinks.new(sa.outputs["Image"], fo.inputs[0])
        return fo

    make_file_out("albedo", rl.outputs["Image"], is_raw=False)
    make_file_out("normal", rl.outputs["AOV_Normal"], is_raw=True)
    make_file_out("ao", rl.outputs["AOV_AO"], is_raw=True)
    make_file_out("mask", rl.outputs["AOV_Mask"], is_raw=True)

    # Also wire dummy Composite node so Blender doesn't warn
    comp = cnodes.new("CompositorNodeComposite")
    clinks.new(rl.outputs["Image"], comp.inputs["Image"])


def bake_all():
    manifest = []
    for idx, (asset_id, builder, res, ortho_scale) in enumerate(ASSETS, start=1):
        print(f"[{idx}/{len(ASSETS)}] Baking 3D asset '{asset_id}' ({res}x{res}, 4 PBR passes)...", flush=True)
        clear_scene()
        pal = get_palette()
        col = bpy.data.collections.new(asset_id)
        bpy.context.scene.collection.children.link(col)
        builder(col, pal)
        configure_render_scene(res, ortho_scale, asset_id)

        bpy.context.scene.frame_set(1)
        bpy.ops.render.render(write_still=False)

        # Rename Blender's frame-suffixed output (e.g., loco_rammer_0001.png -> loco_rammer.png)
        for sub in ("albedo", "normal", "ao", "mask"):
            src = os.path.join(OUT_DIR, sub, f"{asset_id}_0001.png")
            dst = os.path.join(OUT_DIR, sub, f"{asset_id}.png")
            if os.path.exists(dst):
                os.remove(dst)
            if os.path.exists(src):
                os.rename(src, dst)
            else:
                raise RuntimeError(f"Expected baked pass missing: {src}")

        manifest.append({"id": asset_id, "size": res, "orthoScale": ortho_scale})

    with open(os.path.join(OUT_DIR, "bake_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"DONE! Baked {len(manifest)} 3D assets x 4 PBR maps to {OUT_DIR}", flush=True)


if __name__ == "__main__":
    bake_all()
