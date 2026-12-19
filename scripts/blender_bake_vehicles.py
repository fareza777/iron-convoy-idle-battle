import bpy
import math
import os
from mathutils import Vector

OUT_DIR = r"d:\Convoy Idle\public\assets\sprites"
os.makedirs(OUT_DIR, exist_ok=True)


def srgb(r, g, b):
    """Convert 0-255 sRGB color to Blender linear RGB so rendered colors match Nano Banana sprites 1:1."""
    def f(c):
        x = c / 255.0
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cel_render(width=480, height=300, ortho_scale=5.4, cam_z=1.15, line_w=2.4):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 20
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'

    # Crisp hand-inked dark outline matching Nano Banana sprites (#1B1714)
    scene.render.use_freestyle = True
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(122)
    ls = fs.linesets.new("InkOutline") if len(fs.linesets) == 0 else fs.linesets[0]
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new("InkStyle")
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_contour = True
    ls.select_external_contour = True
    ls.linestyle.color = srgb(26, 22, 20)
    ls.linestyle.thickness = line_w

    # Calibrated warm desert daylight world (matches car_gatling & turret_autocannon!)
    world = bpy.data.worlds.new("DesertWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*srgb(236, 218, 192), 1.0)
        bg.inputs[1].default_value = 0.58

    cam_data = bpy.data.cameras.new("SideCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("SideCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, -9.2, cam_z + 1.25)
    direction = Vector((0.0, 0.0, cam_z)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj

    sun_d = bpy.data.lights.new("SunKey", type='SUN')
    sun_d.energy = 2.65
    sun_d.color = srgb(255, 240, 214)
    sun_o = bpy.data.objects.new("SunKey", sun_d)
    scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = (math.radians(46), math.radians(-24), math.radians(-30))

    fill_d = bpy.data.lights.new("CoolFill", type='AREA')
    fill_d.energy = 52
    fill_d.color = srgb(185, 210, 238)
    fill_d.size = 5.0
    fill_o = bpy.data.objects.new("CoolFill", fill_d)
    scene.collection.objects.link(fill_o)
    fill_o.location = (3.2, -4.5, 3.2)


def make_weathered_mat(name, rgb255, metallic=0.22, roughness=0.58, grime=0.38, emit_rgb=None, emit_str=0.0):
    """
    Procedural weathered armor shader with Ambient Occlusion crevice dirt + subtle desert grime noise
    so every Blender vehicle matches Nano Banana's hand-painted weathered steel & khaki look!
    """
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")

    base_col = srgb(*rgb255)
    dark_col = (base_col[0] * 0.42, base_col[1] * 0.40, base_col[2] * 0.38)

    if grime > 0.01 and emit_rgb is None:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 9.5
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.65
        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 0.42

        # Combine noise grit + AO crevice darkening
        mix_grime = nt.nodes.new("ShaderNodeMix")
        mix_grime.data_type = 'RGBA'
        mix_grime.inputs["Factor"].default_value = grime
        mix_grime.inputs["A"].default_value = (*base_col, 1.0)
        mix_grime.inputs["B"].default_value = (*dark_col, 1.0)
        nt.links.new(noise.outputs["Fac"], mix_grime.inputs["Factor"])

        # Multiply AO into weathered color for crisp hand-inked panel recesses
        mix_ao = nt.nodes.new("ShaderNodeMix")
        mix_ao.data_type = 'RGBA'
        mix_ao.blend_type = 'MULTIPLY'
        mix_ao.inputs["Factor"].default_value = 0.68
        nt.links.new(mix_grime.outputs["Result"], mix_ao.inputs["A"])
        nt.links.new(ao.outputs["Color"], mix_ao.inputs["B"])

        nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*base_col, 1.0)

    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit_rgb and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*srgb(*emit_rgb), 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


# Palette presets sampled directly from Nano Banana car_gatling.png & boss_juggernaut.png!
def convoy_palette():
    return {
        "khaki": make_weathered_mat("Khaki", (166, 147, 114), metallic=0.18, roughness=0.58, grime=0.45),
        "khaki_dk": make_weathered_mat("KhakiDk", (124, 108, 82), metallic=0.22, roughness=0.62, grime=0.48),
        "steel": make_weathered_mat("Steel", (102, 108, 116), metallic=0.65, roughness=0.42, grime=0.35),
        "dark": make_weathered_mat("DarkSteel", (54, 58, 64), metallic=0.55, roughness=0.48, grime=0.32),
        "amber": make_weathered_mat("Amber", (214, 134, 42), metallic=0.25, roughness=0.42, grime=0.30),
        "tire": make_weathered_mat("Tire", (42, 43, 46), metallic=0.05, roughness=0.84, grime=0.22),
        "visor": make_weathered_mat("Visor", (30, 56, 74), metallic=0.80, roughness=0.18, grime=0.0),
        "light": make_weathered_mat("Light", (255, 232, 148), emit_rgb=(255, 224, 128), emit_str=2.2, grime=0.0),
        "cyan": make_weathered_mat("Cyan", (48, 220, 248), emit_rgb=(48, 226, 255), emit_str=2.8, grime=0.0),
        "flame": make_weathered_mat("Flame", (245, 98, 36), emit_rgb=(255, 118, 32), emit_str=2.6, grime=0.0),
        "ice": make_weathered_mat("Ice", (142, 234, 255), emit_rgb=(128, 228, 255), emit_str=2.4, grime=0.0),
        "copper": make_weathered_mat("Copper", (184, 106, 56), metallic=0.78, roughness=0.32, grime=0.25),
    }


def enemy_palette():
    return {
        "iron": make_weathered_mat("Iron", (86, 82, 80), metallic=0.58, roughness=0.50, grime=0.48),
        "dark": make_weathered_mat("DarkIron", (52, 50, 52), metallic=0.62, roughness=0.48, grime=0.40),
        "rust": make_weathered_mat("Rust", (112, 76, 62), metallic=0.38, roughness=0.60, grime=0.50),
        "steel": make_weathered_mat("Steel", (134, 138, 144), metallic=0.75, roughness=0.36, grime=0.32),
        "crimson": make_weathered_mat("Crimson", (174, 46, 38), metallic=0.28, roughness=0.44, grime=0.34),
        "tire": make_weathered_mat("Tire", (38, 38, 40), metallic=0.08, roughness=0.85, grime=0.25),
        "red": make_weathered_mat("RedOptic", (255, 62, 28), emit_rgb=(255, 68, 26), emit_str=3.6, grime=0.0),
        "orange": make_weathered_mat("Magma", (255, 132, 34), emit_rgb=(255, 138, 28), emit_str=3.4, grime=0.0),
        "purple": make_weathered_mat("Jammer", (196, 68, 255), emit_rgb=(196, 68, 255), emit_str=3.0, grime=0.0),
    }


def add_box(loc, scale, rot=(0, 0, 0), mat=None, bevel=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        m = o.modifiers.new("Bevel", 'BEVEL')
        m.width = bevel
        m.segments = 2
    if mat:
        o.data.materials.append(mat)
    return o


def add_cyl(loc, radius, depth, rot=(math.radians(90), 0, 0), verts=18, mat=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    if mat:
        o.data.materials.append(mat)
    return o


def add_cone(loc, r1, r2, depth, rot=(0, 0, 0), verts=16, mat=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    if mat:
        o.data.materials.append(mat)
    return o


def add_wheel(x, z, radius=0.42, width=0.38, y_pair=0.62, m_tire=None, m_hub=None, m_bolt=None):
    for sy in (-y_pair, y_pair):
        out_dir = -1.0 if sy < 0 else 1.0
        add_cyl((x, sy, z), radius, width, rot=(math.radians(90), 0, 0), verts=22, mat=m_tire)
        add_cyl((x, sy + out_dir * 0.05, z), radius * 0.62, width, rot=(math.radians(90), 0, 0), verts=16, mat=m_hub)
        add_cyl((x, sy + out_dir * 0.09, z), radius * 0.28, width, rot=(math.radians(90), 0, 0), verts=12, mat=m_bolt)
        if sy < 0:
            # Tire tread lugs + rim bolts for rich Nano-Banana-level mechanical detail!
            for k in range(6):
                a = k * (2 * math.pi / 6)
                lx = x + math.cos(a) * radius * 0.44
                lz = z + math.sin(a) * radius * 0.44
                add_cyl((lx, sy - width * 0.5 - 0.015, lz), radius * 0.075, 0.05, rot=(math.radians(90), 0, 0), verts=8, mat=m_bolt)
            for k in range(10):
                a = k * (2 * math.pi / 10)
                tx = x + math.cos(a) * (radius + 0.02)
                tz = z + math.sin(a) * (radius + 0.02)
                add_box((tx, sy, tz), (0.09, width * 0.85, 0.07), rot=(0, -a, 0), mat=m_tire, bevel=0.01)


def add_treads(x_min, x_max, z_bot, height, y_pair=0.62, m_tire=None, m_hub=None):
    cx = (x_min + x_max) / 2.0
    length = x_max - x_min
    cz = z_bot + height / 2.0
    for sy in (-y_pair, y_pair):
        add_box((cx, sy, cz), (length, 0.36, height), mat=m_tire, bevel=0.14)
        for wx in (x_min + 0.30, cx, x_max - 0.30):
            add_cyl((wx, sy - 0.04 if sy < 0 else sy + 0.04, cz), height * 0.33, 0.38, verts=14, mat=m_hub)


def add_hazard_stripes(x_start, x_end, y, z, count, mat):
    step = (x_end - x_start) / max(1, count)
    for i in range(count):
        sx = x_start + (i + 0.5) * step
        add_box((sx, y, z), (step * 0.42, 0.05, 0.16), rot=(0, math.radians(-24), 0), mat=mat, bevel=0.006)


def add_standard_trailer(p, length=2.85, wheels=2):
    """Unified armored desert war-car trailer matching car_gatling.png proportions & colors!"""
    add_box((0.0, 0.0, 0.62), (length, 1.32, 0.40), mat=p["dark"], bevel=0.04)
    add_box((0.0, 0.0, 1.04), (length * 0.94, 1.36, 0.64), mat=p["khaki"], bevel=0.05)
    # Sloped front nose & hitch coupler on RIGHT (+X)
    add_box((length * 0.46, 0.0, 0.92), (0.48, 1.28, 0.56), rot=(0, math.radians(24), 0), mat=p["khaki"], bevel=0.04)
    add_box((length * 0.5 + 0.24, 0.0, 0.58), (0.46, 0.22, 0.14), mat=p["steel"], bevel=0.02)
    # Side armor door + diagonal amber hazard stripes
    add_box((0.05, -0.70, 0.96), (0.64, 0.06, 0.52), mat=p["khaki_dk"], bevel=0.02)
    add_hazard_stripes(-length * 0.42, -0.35, -0.70, 1.12, 4, p["amber"])
    add_hazard_stripes(0.45, length * 0.38, -0.70, 1.12, 3, p["amber"])
    # Wheel fenders + wheels
    xs = [-length * 0.32, length * 0.28] if wheels == 2 else [-length * 0.36, -0.05, length * 0.32]
    for wx in xs:
        add_box((wx, -0.66, 0.66), (0.98, 0.22, 0.22), mat=p["khaki_dk"], bevel=0.03)
        add_wheel(wx, 0.42, radius=0.42, width=0.34, y_pair=0.64, m_tire=p["tire"], m_hub=p["steel"], m_bolt=p["dark"])


def render_sprite(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {filename}")


# ================== 1. UNIFIED FLAGSHIP RIGS (TIERS 1-3) ==================
def build_flagship_rig(tier=1):
    clear_scene()
    setup_cel_render(520, 330, ortho_scale=5.7 if tier < 3 else 6.2, cam_z=1.18, line_w=2.4)
    p = convoy_palette()

    chassis_len = 3.55 if tier == 1 else (3.95 if tier == 2 else 4.35)
    add_box((0.0, 0.0, 0.60), (chassis_len, 1.34, 0.42), mat=p["dark"], bevel=0.04)
    add_box((-chassis_len / 2 - 0.20, 0.0, 0.56), (0.42, 0.26, 0.16), mat=p["steel"], bevel=0.02)

    xs = [-1.25, -0.30, 1.15] if tier == 1 else ([-1.45, -0.62, 0.48, 1.35] if tier == 2 else [-1.62, -0.72, 0.52, 1.48])
    for wx in xs:
        add_box((wx, -0.66, 0.72), (0.96, 0.24, 0.22), mat=p["khaki_dk"], bevel=0.03)
        add_wheel(wx, 0.44, radius=0.44 if tier < 3 else 0.47, width=0.36, y_pair=0.66, m_tire=p["tire"], m_hub=p["steel"], m_bolt=p["amber"])

    hood_x = chassis_len / 2 - 0.68
    add_box((hood_x, 0.0, 1.14), (1.32, 1.38, 0.72), mat=p["khaki"], bevel=0.05)
    add_box((hood_x + 0.66, 0.0, 1.12), (0.14, 1.18, 0.58), mat=p["steel"], bevel=0.02)
    for gz in (0.94, 1.08, 1.22):
        add_box((hood_x + 0.73, 0.0, gz), (0.06, 1.04, 0.06), mat=p["dark"], bevel=0.01)
    for sy in (-0.48, 0.48):
        add_box((hood_x + 0.68, sy, 0.96), (0.08, 0.20, 0.15), mat=p["light"], bevel=0.01)

    cab_x = hood_x - 0.98
    add_box((cab_x, 0.0, 1.54), (1.18, 1.46, 1.12), mat=p["khaki"], bevel=0.06)
    add_box((cab_x, -0.75, 1.24), (0.86, 0.07, 0.58), mat=p["khaki_dk"], bevel=0.02)
    add_box((cab_x + 0.58, 0.0, 1.72), (0.12, 1.24, 0.34), mat=p["steel"], bevel=0.02)
    add_box((cab_x + 0.62, 0.0, 1.72), (0.06, 1.08, 0.16), mat=p["visor"], bevel=0.01)
    add_box((cab_x + 0.05, -0.75, 1.72), (0.68, 0.07, 0.22), mat=p["visor"], bevel=0.01)
    # Hazard stripes matching Nano Banana war cars!
    add_hazard_stripes(-chassis_len * 0.42, chassis_len * 0.35, -0.73, 0.90, 6, p["amber"])

    rear_x = -chassis_len / 2 + 0.78
    add_box((rear_x, 0.0, 1.34), (1.36, 1.44, 0.96), mat=p["khaki_dk"], bevel=0.06)
    add_box((rear_x, -0.74, 1.34), (0.96, 0.06, 0.54), mat=p["steel"], bevel=0.02)
    add_cyl((rear_x + 0.15, 0.0, 1.88), 0.44, 0.16, rot=(0, 0, 0), verts=18, mat=p["steel"])

    for i in range(1 if tier == 1 else 2):
        sx = cab_x - 0.62 - i * 0.22
        add_cyl((sx, -0.68, 1.76), 0.09, 1.28, rot=(0, 0, 0), verts=12, mat=p["steel"])
        add_cyl((sx, -0.68, 2.40), 0.11, 0.18, rot=(0, math.radians(-22), 0), verts=12, mat=p["dark"])

    front_x = chassis_len / 2
    if tier == 1:
        add_box((front_x + 0.14, 0.0, 0.72), (0.28, 1.48, 0.44), mat=p["steel"], bevel=0.03)
    elif tier == 2:
        add_box((front_x + 0.26, 0.0, 0.74), (0.50, 1.56, 0.64), rot=(0, math.radians(-22), 0), mat=p["steel"], bevel=0.04)
        add_box((cab_x + 0.08, 0.0, 2.18), (1.08, 1.38, 0.18), mat=p["amber"], bevel=0.02)
    else:
        add_box((front_x + 0.34, 0.0, 0.80), (0.68, 1.66, 0.84), rot=(0, math.radians(-26), 0), mat=p["steel"], bevel=0.05)
        for sz in (0.48, 0.74, 1.00):
            add_box((front_x + 0.68, 0.0, sz), (0.26, 1.46, 0.12), rot=(0, math.radians(-18), 0), mat=p["amber"], bevel=0.01)
        add_box((0.0, -0.74, 0.74), (chassis_len * 0.88, 0.14, 0.34), mat=p["steel"], bevel=0.03)
        for cx in (rear_x - 0.25, rear_x + 0.18, hood_x):
            add_box((cx, -0.75, 1.24), (0.28, 0.10, 0.18), mat=p["cyan"], bevel=0.02)
        add_box((cab_x, 0.0, 2.22), (1.28, 1.48, 0.22), mat=p["amber"], bevel=0.04)

    render_sprite(f"rig_t{tier}.png")


# ================== 2. 6 NEW MODULAR CONVOY WAR CARS ==================
def build_car_flamer():
    clear_scene()
    setup_cel_render(460, 290, ortho_scale=4.5, cam_z=1.08)
    p = convoy_palette()
    add_standard_trailer(p, length=2.85, wheels=2)
    # Pressurized fuel cylinders + twin flamer projector
    for sy in (-0.34, 0.34):
        add_cyl((-0.45, sy, 1.62), 0.26, 1.18, rot=(0, math.radians(90), 0), verts=14, mat=p["flame"])
    add_box((0.42, 0.0, 1.66), (0.62, 0.68, 0.44), mat=p["steel"], bevel=0.04)
    add_cyl((1.05, -0.14, 1.68), 0.10, 0.88, rot=(0, math.radians(90), 0), verts=12, mat=p["dark"])
    add_cyl((1.05, 0.14, 1.68), 0.10, 0.88, rot=(0, math.radians(90), 0), verts=12, mat=p["dark"])
    add_cyl((1.50, 0.0, 1.68), 0.14, 0.18, rot=(0, math.radians(90), 0), verts=12, mat=p["amber"])
    render_sprite("car_flamer.png")


def build_car_flak():
    clear_scene()
    setup_cel_render(460, 290, ortho_scale=4.5, cam_z=1.15)
    p = convoy_palette()
    add_standard_trailer(p, length=2.95, wheels=2)
    # Quad elevated AA Flak cannon mount
    add_cyl((-0.10, 0.0, 1.46), 0.50, 0.22, rot=(0, 0, 0), verts=16, mat=p["steel"])
    add_box((-0.12, 0.0, 1.78), (0.86, 0.82, 0.52), mat=p["khaki_dk"], bevel=0.04)
    for dy, dz in [(-0.22, 1.88), (0.22, 1.88), (-0.22, 1.66), (0.22, 1.66)]:
        add_cyl((0.55, dy, dz + 0.34), 0.075, 1.38, rot=(0, math.radians(58), 0), verts=10, mat=p["dark"])
    render_sprite("car_flak.png")


def build_car_mortar():
    clear_scene()
    setup_cel_render(480, 300, ortho_scale=4.6, cam_z=1.18)
    p = convoy_palette()
    add_standard_trailer(p, length=3.15, wheels=3)
    # Heavy wide-bore siege mortar breech + barrel
    add_box((-0.25, 0.0, 1.64), (1.18, 0.96, 0.62), mat=p["steel"], bevel=0.05)
    add_cyl((0.32, 0.0, 2.08), 0.26, 1.55, rot=(0, math.radians(48), 0), verts=16, mat=p["dark"])
    add_cyl((0.88, 0.0, 2.58), 0.33, 0.28, rot=(0, math.radians(48), 0), verts=16, mat=p["amber"])
    render_sprite("car_mortar.png")


def build_car_tesla():
    clear_scene()
    setup_cel_render(460, 320, ortho_scale=4.7, cam_z=1.28)
    p = convoy_palette()
    add_standard_trailer(p, length=2.90, wheels=2)
    # Towering brass/cyan Tesla Arc Coil spire!
    add_cyl((-0.10, 0.0, 1.48), 0.56, 0.26, rot=(0, 0, 0), verts=16, mat=p["steel"])
    add_cyl((-0.10, 0.0, 2.05), 0.22, 1.15, rot=(0, 0, 0), verts=14, mat=p["copper"])
    for tz in (1.76, 2.06, 2.36):
        add_cyl((-0.10, 0.0, tz), 0.42 - (tz - 1.76) * 0.18, 0.11, rot=(0, 0, 0), verts=16, mat=p["cyan"])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.28, location=(-0.10, 0.0, 2.74))
    bpy.context.active_object.data.materials.append(p["cyan"])
    render_sprite("car_tesla.png")


def build_car_cryo():
    clear_scene()
    setup_cel_render(460, 290, ortho_scale=4.5, cam_z=1.10)
    p = convoy_palette()
    add_standard_trailer(p, length=2.90, wheels=2)
    # Liquid nitrogen cryo canisters + frosted ice-beam emitter
    for cx in (-0.82, -0.32):
        add_cyl((cx, 0.0, 1.72), 0.28, 0.84, rot=(0, 0, 0), verts=14, mat=p["ice"])
        add_cyl((cx, 0.0, 2.16), 0.30, 0.12, rot=(0, 0, 0), verts=14, mat=p["steel"])
    add_box((0.40, 0.0, 1.66), (0.68, 0.72, 0.48), mat=p["steel"], bevel=0.04)
    add_cone((1.05, 0.0, 1.66), 0.14, 0.32, 0.78, rot=(0, math.radians(90), 0), verts=14, mat=p["ice"])
    render_sprite("car_cryo.png")


def build_car_orbital():
    clear_scene()
    setup_cel_render(480, 320, ortho_scale=4.7, cam_z=1.25)
    p = convoy_palette()
    add_standard_trailer(p, length=3.20, wheels=3)
    # Orbital Satellite Uplink Dish & Golden-Cyan Laser Relay
    add_box((-0.78, 0.0, 1.56), (0.88, 0.96, 0.56), mat=p["dark"], bevel=0.04)
    add_cyl((0.18, 0.0, 1.72), 0.24, 0.72, rot=(0, 0, 0), verts=14, mat=p["steel"])
    add_cone((0.26, 0.0, 2.34), 0.86, 0.18, 0.46, rot=(0, math.radians(-22), 0), verts=18, mat=p["amber"])
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.22, location=(0.40, 0.0, 2.52))
    bpy.context.active_object.data.materials.append(p["cyan"])
    render_sprite("car_orbital.png")


# ================== 3. UNIFIED GROUND RAIDERS (4 EXISTING + 5 NEW) ==================
def build_enemy_buggy():
    clear_scene()
    setup_cel_render(384, 256, ortho_scale=3.8, cam_z=0.92)
    p = enemy_palette()
    add_box((0.0, 0.0, 0.56), (2.25, 1.05, 0.38), mat=p["dark"], bevel=0.04)
    add_box((-0.15, 0.0, 0.88), (1.35, 0.96, 0.42), rot=(0, math.radians(-10), 0), mat=p["rust"], bevel=0.05)
    add_hazard_stripes(-0.75, 0.75, -0.54, 0.64, 4, p["crimson"])
    add_box((-0.82, 0.0, 0.88), (0.14, 0.72, 0.14), mat=p["red"], bevel=0.01)
    add_box((0.15, 0.0, 1.24), (1.05, 0.88, 0.44), mat=p["iron"], bevel=0.06)
    add_box((-1.22, 0.0, 0.56), (0.28, 1.12, 0.34), rot=(0, math.radians(22), 0), mat=p["crimson"], bevel=0.02)
    add_box((0.10, 0.0, 1.56), (0.52, 0.36, 0.24), mat=p["iron"], bevel=0.02)
    add_cyl((-0.42, 0.0, 1.58), 0.06, 0.78, rot=(0, math.radians(90), 0), verts=10, mat=p["steel"])
    add_wheel(-0.78, 0.44, radius=0.44, width=0.34, y_pair=0.58, m_tire=p["tire"], m_hub=p["crimson"], m_bolt=p["dark"])
    add_wheel(0.76, 0.48, radius=0.48, width=0.38, y_pair=0.60, m_tire=p["tire"], m_hub=p["crimson"], m_bolt=p["dark"])
    render_sprite("enemy_buggy.png")


def build_enemy_rammer():
    clear_scene()
    setup_cel_render(400, 260, ortho_scale=4.0, cam_z=0.88)
    p = enemy_palette()
    add_treads(-0.85, 1.25, 0.02, 0.68, y_pair=0.58, m_tire=p["tire"], m_hub=p["crimson"])
    add_box((0.20, 0.0, 0.88), (2.20, 1.18, 0.66), mat=p["iron"], bevel=0.06)
    add_box((0.45, 0.0, 1.32), (1.35, 1.02, 0.42), mat=p["dark"], bevel=0.05)
    add_hazard_stripes(-0.65, 1.05, -0.61, 0.88, 5, p["crimson"])
    add_box((-0.24, 0.0, 1.32), (0.12, 0.78, 0.14), mat=p["red"], bevel=0.01)
    add_box((-1.05, 0.0, 0.68), (0.55, 0.62, 0.24), mat=p["crimson"], bevel=0.02)
    add_cyl((-1.38, 0.0, 0.68), 0.56, 0.16, rot=(math.radians(90), 0, 0), verts=16, mat=p["steel"])
    add_cyl((-1.38, 0.0, 0.68), 0.22, 0.26, rot=(math.radians(90), 0, 0), verts=12, mat=p["crimson"])
    for i in range(10):
        ang = i * (2 * math.pi / 10)
        add_box((-1.38 + math.cos(ang) * 0.56, 0.0, 0.68 + math.sin(ang) * 0.56), (0.18, 0.12, 0.14), rot=(0, -ang, 0), mat=p["steel"], bevel=0.01)
    render_sprite("enemy_rammer.png")


def build_enemy_artillery():
    clear_scene()
    setup_cel_render(440, 290, ortho_scale=4.5, cam_z=1.08)
    p = enemy_palette()
    add_box((0.0, 0.0, 0.62), (3.25, 1.24, 0.42), mat=p["dark"], bevel=0.04)
    for wx in (-1.15, 0.12, 1.12):
        add_wheel(wx, 0.44, radius=0.44, width=0.36, y_pair=0.64, m_tire=p["tire"], m_hub=p["crimson"], m_bolt=p["dark"])
    add_box((-1.05, 0.0, 1.25), (1.05, 1.26, 0.92), mat=p["rust"], bevel=0.05)
    add_box((-1.58, 0.0, 1.34), (0.10, 0.94, 0.16), mat=p["red"], bevel=0.01)
    add_hazard_stripes(-1.35, 1.35, -0.64, 0.72, 6, p["crimson"])
    add_box((0.68, 0.0, 1.24), (1.42, 1.12, 0.76), mat=p["iron"], bevel=0.05)
    add_cyl((0.18, 0.0, 1.88), 0.20, 1.95, rot=(0, math.radians(-62), 0), verts=16, mat=p["steel"])
    add_cyl((-0.68, 0.0, 2.34), 0.26, 0.34, rot=(0, math.radians(-62), 0), verts=16, mat=p["crimson"])
    render_sprite("enemy_artillery.png")


def build_enemy_mech():
    clear_scene()
    setup_cel_render(384, 384, ortho_scale=4.3, cam_z=1.55)
    p = enemy_palette()
    add_box((-0.45, -0.42, 0.18), (0.86, 0.42, 0.26), mat=p["dark"], bevel=0.03)
    add_box((-0.26, -0.42, 0.68), (0.34, 0.32, 0.88), rot=(0, math.radians(18), 0), mat=p["iron"], bevel=0.03)
    add_box((-0.34, -0.42, 1.24), (0.42, 0.36, 0.68), rot=(0, math.radians(-22), 0), mat=p["dark"], bevel=0.04)
    add_box((0.48, 0.42, 0.18), (0.86, 0.42, 0.26), mat=p["dark"], bevel=0.03)
    add_box((0.52, 0.42, 0.68), (0.34, 0.32, 0.88), rot=(0, math.radians(-14), 0), mat=p["iron"], bevel=0.03)
    add_box((0.28, 0.42, 1.24), (0.42, 0.36, 0.68), rot=(0, math.radians(18), 0), mat=p["dark"], bevel=0.04)
    add_box((0.0, 0.0, 1.56), (1.05, 1.12, 0.42), mat=p["dark"], bevel=0.04)
    add_box((-0.05, 0.0, 2.24), (1.58, 1.38, 1.12), mat=p["iron"], bevel=0.08)
    add_hazard_stripes(-0.65, 0.55, -0.71, 2.08, 4, p["crimson"])
    add_box((-0.84, 0.0, 2.38), (0.14, 0.96, 0.18), mat=p["red"], bevel=0.01)
    for sy in (-0.84, 0.84):
        add_box((0.05, sy, 2.52), (0.98, 0.42, 0.46), mat=p["crimson"], bevel=0.04)
        add_cyl((-0.82, sy, 2.52), 0.10, 1.15, rot=(0, math.radians(90), 0), verts=12, mat=p["steel"])
        add_cyl((-1.38, sy, 2.52), 0.13, 0.18, rot=(0, math.radians(90), 0), verts=12, mat=p["crimson"])
    add_box((0.86, 0.0, 2.30), (0.36, 1.04, 0.82), mat=p["dark"], bevel=0.04)
    render_sprite("enemy_mech.png")


def build_enemy_trike():
    """NEW: Fast 3-Wheel Incendiary Flame Trike facing LEFT."""
    clear_scene()
    setup_cel_render(360, 240, ortho_scale=3.6, cam_z=0.86)
    p = enemy_palette()
    add_box((0.1, 0.0, 0.72), (1.95, 0.82, 0.46), rot=(0, math.radians(-12), 0), mat=p["crimson"], bevel=0.05)
    add_box((-0.45, 0.0, 1.12), (0.82, 0.72, 0.44), mat=p["dark"], bevel=0.04)
    add_box((-0.88, 0.0, 1.12), (0.12, 0.54, 0.14), mat=p["orange"], bevel=0.01)
    add_cyl((0.82, 0.0, 1.18), 0.24, 0.78, rot=(0, math.radians(82), 0), verts=12, mat=p["orange"])
    add_cyl((-1.05, 0.0, 0.92), 0.08, 0.74, rot=(0, math.radians(90), 0), verts=10, mat=p["steel"])
    add_wheel(-0.88, 0.44, radius=0.44, width=0.32, y_pair=0.22, m_tire=p["tire"], m_hub=p["orange"], m_bolt=p["dark"])
    add_wheel(0.76, 0.48, radius=0.48, width=0.38, y_pair=0.56, m_tire=p["tire"], m_hub=p["crimson"], m_bolt=p["dark"])
    render_sprite("enemy_trike.png")


def build_enemy_apc():
    """NEW: 6-Wheel Shielded Armored Carrier facing LEFT."""
    clear_scene()
    setup_cel_render(440, 280, ortho_scale=4.5, cam_z=1.05)
    p = enemy_palette()
    add_box((0.0, 0.0, 0.98), (3.15, 1.32, 0.94), mat=p["iron"], bevel=0.07)
    add_box((-1.42, 0.0, 0.92), (0.58, 1.36, 0.88), rot=(0, math.radians(22), 0), mat=p["dark"], bevel=0.04)
    add_box((-1.72, 0.0, 0.96), (0.12, 1.24, 0.64), rot=(0, math.radians(22), 0), mat=p["orange"], bevel=0.02)
    add_hazard_stripes(-1.05, 1.25, -0.68, 1.02, 5, p["crimson"])
    add_box((0.25, 0.0, 1.62), (1.05, 0.88, 0.40), mat=p["dark"], bevel=0.04)
    add_cyl((-0.55, 0.0, 1.64), 0.08, 0.92, rot=(0, math.radians(90), 0), verts=10, mat=p["steel"])
    for wx in (-1.05, 0.05, 1.12):
        add_wheel(wx, 0.44, radius=0.44, width=0.36, y_pair=0.66, m_tire=p["tire"], m_hub=p["steel"], m_bolt=p["crimson"])
    render_sprite("enemy_apc.png")


def build_enemy_jammer():
    """NEW: Stealth EMP Jammer Hover-Drone facing LEFT."""
    clear_scene()
    setup_cel_render(380, 260, ortho_scale=3.8, cam_z=1.15)
    p = enemy_palette()
    add_cyl((0.0, 0.0, 1.15), 1.15, 0.34, rot=(0, 0, 0), verts=16, mat=p["dark"])
    add_cyl((0.0, 0.0, 1.15), 1.28, 0.12, rot=(0, 0, 0), verts=18, mat=p["purple"])
    add_box((-0.55, 0.0, 1.42), (0.85, 0.72, 0.34), mat=p["iron"], bevel=0.04)
    add_box((-0.98, 0.0, 1.42), (0.10, 0.56, 0.12), mat=p["red"], bevel=0.01)
    add_cone((0.25, 0.0, 1.68), 0.48, 0.12, 0.38, rot=(0, math.radians(-18), 0), verts=14, mat=p["steel"])
    render_sprite("enemy_jammer.png")


def build_enemy_tank():
    """NEW: Heavy Twin-Barrel Siege Tank facing LEFT."""
    clear_scene()
    setup_cel_render(460, 290, ortho_scale=4.6, cam_z=1.08)
    p = enemy_palette()
    add_treads(-1.55, 1.55, 0.02, 0.74, y_pair=0.68, m_tire=p["tire"], m_hub=p["steel"])
    add_box((0.0, 0.0, 0.96), (3.15, 1.44, 0.62), mat=p["iron"], bevel=0.06)
    add_hazard_stripes(-1.25, 1.25, -0.74, 0.96, 6, p["crimson"])
    # Heavy turret with dual long cannon barrels pointing LEFT
    add_box((0.15, 0.0, 1.54), (1.62, 1.18, 0.62), mat=p["dark"], bevel=0.06)
    add_box((-0.66, 0.0, 1.62), (0.12, 0.86, 0.14), mat=p["red"], bevel=0.01)
    for sy in (-0.22, 0.22):
        add_cyl((-1.32, sy, 1.56), 0.11, 1.85, rot=(0, math.radians(90), 0), verts=12, mat=p["steel"])
        add_cyl((-2.20, sy, 1.56), 0.15, 0.24, rot=(0, math.radians(90), 0), verts=12, mat=p["crimson"])
    render_sprite("enemy_tank.png")


def build_enemy_gunship():
    """NEW: Heavy Twin-Rotor Rocket Gunship facing LEFT."""
    clear_scene()
    setup_cel_render(440, 280, ortho_scale=4.6, cam_z=1.22)
    p = enemy_palette()
    add_box((-0.15, 0.0, 1.15), (2.75, 0.96, 0.72), mat=p["iron"], bevel=0.08)
    add_box((-1.55, 0.0, 1.06), (0.62, 0.82, 0.50), rot=(0, math.radians(26), 0), mat=p["dark"], bevel=0.04)
    add_box((-1.78, 0.0, 1.16), (0.12, 0.64, 0.18), mat=p["red"], bevel=0.01)
    add_box((1.55, 0.0, 1.32), (1.15, 0.36, 0.32), mat=p["dark"], bevel=0.03)
    add_box((2.05, 0.0, 1.66), (0.38, 0.18, 0.78), mat=p["crimson"], bevel=0.02)
    # Stub wings + rocket pods + twin ducted rotors
    add_box((-0.25, 0.0, 1.10), (0.72, 2.35, 0.16), mat=p["dark"], bevel=0.02)
    for sy in (-0.92, 0.92):
        add_cyl((-0.35, sy, 0.88), 0.22, 0.88, rot=(0, math.radians(90), 0), verts=12, mat=p["crimson"])
    for rx in (-0.65, 0.65):
        add_cyl((rx, 0.0, 1.72), 0.85, 0.08, rot=(0, 0, 0), verts=18, mat=p["steel"])
    render_sprite("enemy_gunship.png")


# ================== 4. 3 NEW COLOSSAL CHASE BOSSES ==================
def build_boss_train():
    """NEW BOSS (Stage 40): Ironclad Rail-Train facing LEFT."""
    clear_scene()
    setup_cel_render(560, 320, ortho_scale=6.4, cam_z=1.35, line_w=2.6)
    p = enemy_palette()
    add_box((0.0, 0.0, 0.78), (5.2, 1.56, 0.56), mat=p["dark"], bevel=0.05)
    for wx in (-1.9, -1.0, -0.1, 0.9, 1.8):
        add_wheel(wx, 0.48, radius=0.48, width=0.38, y_pair=0.76, m_tire=p["tire"], m_hub=p["crimson"], m_bolt=p["steel"])
    # Armored locomotive boiler + spiked cowcatcher on LEFT
    add_cyl((-0.75, 0.0, 1.56), 0.78, 2.85, rot=(0, math.radians(90), 0), verts=18, mat=p["iron"])
    add_box((1.35, 0.0, 1.88), (1.95, 1.62, 1.65), mat=p["dark"], bevel=0.07)
    add_box((0.36, 0.0, 2.28), (0.14, 1.28, 0.22), mat=p["red"], bevel=0.01)
    add_hazard_stripes(-2.0, 2.1, -0.82, 0.94, 8, p["crimson"])
    # Spiked cowcatcher prow
    add_cone((-2.62, 0.0, 0.86), 0.82, 0.14, 1.15, rot=(0, math.radians(-90), 0), verts=6, mat=p["steel"])
    # Smokestack + twin siege railguns on roof
    add_cyl((-1.55, 0.0, 2.48), 0.26, 0.82, rot=(0, 0, 0), verts=14, mat=p["dark"])
    add_cyl((-1.55, 0.0, 2.92), 0.34, 0.18, rot=(0, 0, 0), verts=14, mat=p["orange"])
    add_box((1.25, 0.0, 2.92), (1.15, 0.92, 0.46), mat=p["iron"], bevel=0.04)
    add_cyl((0.15, 0.0, 2.98), 0.14, 1.95, rot=(0, math.radians(90), 0), verts=12, mat=p["steel"])
    render_sprite("boss_train.png")


def build_boss_behemoth():
    """NEW BOSS (Stage 50): Magma Behemoth Quad-Walker facing LEFT."""
    clear_scene()
    setup_cel_render(560, 380, ortho_scale=6.2, cam_z=1.95, line_w=2.6)
    p = enemy_palette()
    # Four massive spider-mech armored legs
    for lx, ly, tilt in [(-1.65, -0.75, 22), (-0.45, 0.75, 12), (0.65, -0.75, -14), (1.75, 0.75, -24)]:
        add_box((lx, ly, 0.24), (0.92, 0.46, 0.32), mat=p["dark"], bevel=0.04)
        add_box((lx * 0.88, ly, 0.92), (0.38, 0.36, 1.25), rot=(0, math.radians(tilt), 0), mat=p["iron"], bevel=0.04)
        add_box((lx * 0.65, ly, 1.65), (0.48, 0.42, 0.92), rot=(0, math.radians(-tilt), 0), mat=p["dark"], bevel=0.04)
    # Colossal armored dome hull + glowing magma furnace core
    add_box((0.0, 0.0, 2.38), (3.35, 1.95, 1.38), mat=p["iron"], bevel=0.10)
    add_box((-0.15, -0.98, 2.34), (1.28, 0.16, 0.56), mat=p["orange"], bevel=0.03)
    add_hazard_stripes(-1.45, 1.45, -0.99, 1.88, 7, p["crimson"])
    add_box((-1.68, 0.0, 2.54), (0.16, 1.42, 0.24), mat=p["red"], bevel=0.01)
    # Twin massive shoulder magma cannons
    for sy in (-1.08, 1.08):
        add_box((0.25, sy, 3.12), (1.42, 0.56, 0.62), mat=p["crimson"], bevel=0.05)
        add_cyl((-1.12, sy, 3.12), 0.18, 1.95, rot=(0, math.radians(90), 0), verts=14, mat=p["steel"])
        add_cyl((-2.08, sy, 3.12), 0.24, 0.26, rot=(0, math.radians(90), 0), verts=14, mat=p["orange"])
    render_sprite("boss_behemoth.png")


def build_boss_omega():
    """NEW FINAL BOSS (Stage 60 & Stage 100 Apex): Omega Sky-Citadel facing LEFT."""
    clear_scene()
    setup_cel_render(580, 340, ortho_scale=6.8, cam_z=1.65, line_w=2.6)
    p = enemy_palette()
    # Gargantuan multi-deck flying dreadnought citadel
    add_box((0.0, 0.0, 1.55), (5.45, 1.82, 0.96), mat=p["dark"], bevel=0.08)
    add_box((-0.25, 0.0, 2.28), (3.45, 1.48, 0.76), mat=p["iron"], bevel=0.07)
    add_box((0.35, 0.0, 2.94), (1.65, 1.12, 0.68), mat=p["dark"], bevel=0.06)
    add_box((-0.48, 0.0, 2.98), (0.14, 0.96, 0.20), mat=p["red"], bevel=0.01)
    add_hazard_stripes(-2.3, 2.3, -0.92, 1.58, 9, p["crimson"])
    # Glowing crimson-orange central reactor core + quad hover turbines
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.52, location=(-0.15, -0.82, 1.62))
    bpy.context.active_object.data.materials.append(p["orange"])
    for tx in (-1.65, 1.55):
        add_cyl((tx, -0.95, 1.28), 0.44, 0.98, rot=(0, 0, 0), verts=16, mat=p["steel"])
        add_cyl((tx, -0.95, 0.78), 0.36, 0.16, rot=(0, 0, 0), verts=14, mat=p["orange"])
    # Underbelly orbital lance + dual bow cannons pointing LEFT
    add_cyl((-2.85, 0.0, 1.18), 0.22, 1.85, rot=(0, math.radians(90), 0), verts=14, mat=p["steel"])
    add_cyl((-3.75, 0.0, 1.18), 0.28, 0.28, rot=(0, math.radians(90), 0), verts=14, mat=p["red"])
    add_cyl((-2.25, 0.0, 2.32), 0.14, 1.65, rot=(0, math.radians(90), 0), verts=12, mat=p["crimson"])
    render_sprite("boss_omega.png")


if __name__ == "__main__":
    print("=== Iron Convoy Unified Weathered Cel-Shader Renderer (21 Sprites) ===")
    build_flagship_rig(1)
    build_flagship_rig(2)
    build_flagship_rig(3)
    build_car_flamer()
    build_car_flak()
    build_car_mortar()
    build_car_tesla()
    build_car_cryo()
    build_car_orbital()
    build_enemy_buggy()
    build_enemy_rammer()
    build_enemy_artillery()
    build_enemy_mech()
    build_enemy_trike()
    build_enemy_apc()
    build_enemy_jammer()
    build_enemy_tank()
    build_enemy_gunship()
    build_boss_train()
    build_boss_behemoth()
    build_boss_omega()
    print("=== ALL 21 UNIFIED SPRITES RENDERED ===")
