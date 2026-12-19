import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_DIR = r"d:\Convoy Idle\public\assets\sprites"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cel_render(width=512, height=320, ortho_scale=5.4, cam_z=1.15):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'

    # Crisp dark cel-shaded ink outlines via Freestyle!
    scene.render.use_freestyle = True
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(130)
    if len(fs.linesets) == 0:
        ls = fs.linesets.new("InkOutline")
    else:
        ls = fs.linesets[0]
    if ls.linestyle is None:
        ls.linestyle = bpy.data.linestyles.new("InkStyle")
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_contour = True
    ls.select_external_contour = True
    ls.linestyle.color = (0.09, 0.08, 0.08)
    ls.linestyle.thickness = 2.4

    # Warm sunlit ambient world
    world = bpy.data.worlds.new("SunWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.95, 0.88, 0.78, 1.0)
        bg.inputs[1].default_value = 0.65

    # Slight 2.5D side-profile orthographic camera (matches Nano Banana convoy_cars_sheet angle!)
    cam_data = bpy.data.cameras.new("SideCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("SideCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, -9.0, cam_z + 1.15)
    direction = Vector((0.0, 0.0, cam_z)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj

    # Sun key light (top-left warm sunlight)
    sun_d = bpy.data.lights.new("SunKey", type='SUN')
    sun_d.energy = 3.2
    sun_d.color = (1.0, 0.94, 0.84)
    sun_o = bpy.data.objects.new("SunKey", sun_d)
    scene.collection.objects.link(sun_o)
    sun_o.rotation_euler = (math.radians(48), math.radians(-22), math.radians(-28))

    # Cool rim fill
    fill_d = bpy.data.lights.new("RimFill", type='AREA')
    fill_d.energy = 80
    fill_d.color = (0.72, 0.86, 1.0)
    fill_d.size = 5.0
    fill_o = bpy.data.objects.new("RimFill", fill_d)
    scene.collection.objects.link(fill_o)
    fill_o.location = (3.0, -4.0, 3.5)


def make_mat(name, col, metallic=0.25, roughness=0.48, emit=None, emit_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit and emit_str > 0:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_str
    return mat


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


def add_cyl(loc, radius, depth, rot=(math.radians(90), 0, 0), verts=20, mat=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    if mat:
        o.data.materials.append(mat)
    return o


def add_wheel(x, z, radius=0.42, width=0.38, y_pair=0.58, m_tire=None, m_hub=None, m_bolt=None):
    for sy in (-y_pair, y_pair):
        # Camera is at -Y looking toward +Y, so outward on the visible side is -Y!
        out_dir = -1.0 if sy < 0 else 1.0
        add_cyl((x, sy, z), radius, width, rot=(math.radians(90), 0, 0), verts=22, mat=m_tire)
        # Inner steel rim well
        add_cyl((x, sy + out_dir * 0.04, z), radius * 0.64, width, rot=(math.radians(90), 0, 0), verts=16, mat=m_hub)
        # Raised center hubcap
        add_cyl((x, sy + out_dir * 0.09, z), radius * 0.30, width, rot=(math.radians(90), 0, 0), verts=12, mat=m_bolt)
        # 5 lug nuts around the visible rim
        if sy < 0:
            for k in range(5):
                a = k * (2 * math.pi / 5)
                lx = x + math.cos(a) * radius * 0.46
                lz = z + math.sin(a) * radius * 0.46
                add_cyl((lx, sy - width * 0.5 - 0.02, lz), radius * 0.08, 0.06, rot=(math.radians(90), 0, 0), verts=8, mat=m_bolt)


def add_treads(x_min, x_max, z_bot, height, y_pair=0.62, m_tire=None, m_hub=None):
    cx = (x_min + x_max) / 2.0
    length = x_max - x_min
    cz = z_bot + height / 2.0
    for sy in (-y_pair, y_pair):
        add_box((cx, sy, cz), (length, 0.36, height), mat=m_tire, bevel=0.14)
        for wx in (x_min + 0.28, cx, x_max - 0.28):
            add_cyl((wx, sy - 0.03 if sy < 0 else sy + 0.03, cz), height * 0.34, 0.38, verts=14, mat=m_hub)


def render_sprite(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED SPRITE: {path}")


def build_flagship_rig(tier=1):
    """Build Flagship Iron Battle Rig facing RIGHT (+X), matching Nano Banana desert tan/steel/amber palette."""
    clear_scene()
    setup_cel_render(540, 340, ortho_scale=5.6 if tier < 3 else 6.1, cam_z=1.18)

    m_khaki = make_mat("Khaki", (0.64, 0.56, 0.42), metallic=0.20, roughness=0.52)
    m_khaki_dk = make_mat("KhakiDk", (0.46, 0.40, 0.30), metallic=0.25, roughness=0.55)
    m_steel = make_mat("Steel", (0.34, 0.37, 0.41), metallic=0.68, roughness=0.38)
    m_dark = make_mat("DarkSteel", (0.16, 0.18, 0.21), metallic=0.55, roughness=0.45)
    m_amber = make_mat("Amber", (0.90, 0.54, 0.12), metallic=0.30, roughness=0.35)
    m_tire = make_mat("Tire", (0.11, 0.11, 0.12), metallic=0.05, roughness=0.82)
    m_visor = make_mat("Visor", (0.08, 0.16, 0.22), metallic=0.85, roughness=0.15)
    m_light = make_mat("Headlight", (1.0, 0.90, 0.55), emit=(1.0, 0.88, 0.45), emit_str=2.2)
    m_cyan = make_mat("CyanCore", (0.15, 0.85, 1.0), emit=(0.18, 0.88, 1.0), emit_str=2.8)

    # Chassis Frame
    chassis_len = 3.55 if tier == 1 else (3.95 if tier == 2 else 4.35)
    add_box((0.0, 0.0, 0.62), (chassis_len, 1.32, 0.42), mat=m_dark, bevel=0.04)
    # Rear hitch coupler (connects to trailing cars on the left)
    add_box((-chassis_len / 2 - 0.20, 0.0, 0.56), (0.42, 0.26, 0.16), mat=m_steel, bevel=0.02)

    # Wheels (6-wheel T1, 8-wheel T2, heavy 8-wheel + armor skirts T3)
    if tier == 1:
        xs = [-1.25, -0.30, 1.15]
    elif tier == 2:
        xs = [-1.45, -0.62, 0.48, 1.35]
    else:
        xs = [-1.62, -0.72, 0.52, 1.48]
    for wx in xs:
        add_wheel(wx, 0.45, radius=0.45 if tier < 3 else 0.48, width=0.36, y_pair=0.66, m_tire=m_tire, m_hub=m_steel, m_bolt=m_amber)

    # Engine Hood (Right front)
    hood_x = chassis_len / 2 - 0.68
    add_box((hood_x, 0.0, 1.16), (1.32, 1.38, 0.72), mat=m_khaki, bevel=0.05)
    # Front armored grille slats
    add_box((hood_x + 0.66, 0.0, 1.12), (0.12, 1.18, 0.56), mat=m_steel, bevel=0.02)
    for gz in (0.96, 1.10, 1.24):
        add_box((hood_x + 0.72, 0.0, gz), (0.06, 1.05, 0.06), mat=m_dark, bevel=0.01)
    # Headlights
    for sy in (-0.48, 0.48):
        add_box((hood_x + 0.67, sy, 0.96), (0.08, 0.20, 0.15), mat=m_light, bevel=0.01)

    # Armored Cab (Center-Right, strictly louvered dark visor, ZERO human face)
    cab_x = hood_x - 0.98
    add_box((cab_x, 0.0, 1.56), (1.18, 1.46, 1.12), mat=m_khaki, bevel=0.06)
    # Side armor door plate & hazard stripe
    add_box((cab_x, -0.74, 1.28), (0.94, 0.06, 0.58), mat=m_khaki_dk, bevel=0.02)
    add_box((0.0, -0.70, 0.88), (chassis_len * 0.82, 0.08, 0.14), mat=m_amber, bevel=0.01)
    # Armored Visor Slit (front & side)
    add_box((cab_x + 0.58, 0.0, 1.72), (0.12, 1.24, 0.34), mat=m_steel, bevel=0.02)
    add_box((cab_x + 0.62, 0.0, 1.72), (0.06, 1.08, 0.16), mat=m_visor, bevel=0.01)
    add_box((cab_x + 0.05, -0.74, 1.72), (0.68, 0.06, 0.22), mat=m_visor, bevel=0.01)

    # Rear Armored Cargo/Reactor Module (Left)
    rear_x = -chassis_len / 2 + 0.78
    add_box((rear_x, 0.0, 1.36), (1.35, 1.44, 0.96), mat=m_khaki_dk, bevel=0.06)
    # Roof Turret Mount Ring
    add_cyl((rear_x + 0.15, 0.0, 1.90), 0.42, 0.16, rot=(0, 0, 0), verts=18, mat=m_steel)

    # Exhaust Stacks behind cab
    stack_count = 1 if tier == 1 else 2
    for i in range(stack_count):
        sx = cab_x - 0.62 - i * 0.22
        add_cyl((sx, -0.68, 1.75), 0.09, 1.25, rot=(0, 0, 0), verts=12, mat=m_steel)
        add_cyl((sx, -0.68, 2.38), 0.11, 0.18, rot=(0, math.radians(-22), 0), verts=12, mat=m_dark)

    # Front Bullbar / Spiked Plow Ram (scales dramatically across Tiers 1 -> 2 -> 3!)
    front_x = chassis_len / 2
    if tier == 1:
        add_box((front_x + 0.14, 0.0, 0.72), (0.28, 1.48, 0.42), mat=m_steel, bevel=0.03)
    elif tier == 2:
        # Angled heavy wedge plow + amber chevrons
        add_box((front_x + 0.26, 0.0, 0.74), (0.48, 1.56, 0.62), rot=(0, math.radians(-22), 0), mat=m_steel, bevel=0.04)
        add_box((front_x + 0.36, -0.58, 0.68), (0.26, 0.12, 0.42), rot=(0, math.radians(-25), 0), mat=m_amber, bevel=0.01)
        # Roof armor visor bar
        add_box((cab_x + 0.1, 0.0, 2.18), (1.05, 1.36, 0.16), mat=m_amber, bevel=0.02)
    else:
        # Tier 3 Titan Dreadnought: huge serrated kinetic prow + side reactive plates + glowing cyan core vents!
        add_box((front_x + 0.34, 0.0, 0.80), (0.66, 1.66, 0.82), rot=(0, math.radians(-26), 0), mat=m_steel, bevel=0.05)
        for sz in (0.48, 0.74, 1.00):
            add_box((front_x + 0.66, 0.0, sz), (0.26, 1.45, 0.12), rot=(0, math.radians(-18), 0), mat=m_amber, bevel=0.01)
        # Heavy side reactive armor skirts & glowing cyan turbine vents
        add_box((0.0, -0.74, 0.74), (chassis_len * 0.88, 0.14, 0.34), mat=m_steel, bevel=0.03)
        for cx in (rear_x - 0.25, rear_x + 0.18, hood_x):
            add_box((cx, -0.74, 1.24), (0.28, 0.10, 0.18), mat=m_cyan, bevel=0.02)
        # Elite amber-gold command crest
        add_box((cab_x, 0.0, 2.22), (1.28, 1.48, 0.22), mat=m_amber, bevel=0.04)
        add_box((cab_x + 0.62, 0.0, 1.72), (0.08, 1.10, 0.14), mat=m_cyan, bevel=0.01)

    render_sprite(f"rig_t{tier}.png")


def build_enemy_buggy():
    """Raider Buggy facing LEFT (-X), dark charcoal iron + crimson stripe + spiked bumper + roof gun."""
    clear_scene()
    setup_cel_render(384, 256, ortho_scale=3.8, cam_z=0.92)

    m_iron = make_mat("Iron", (0.22, 0.23, 0.26), metallic=0.65, roughness=0.42)
    m_rust = make_mat("Rust", (0.42, 0.28, 0.22), metallic=0.40, roughness=0.55)
    m_crimson = make_mat("Crimson", (0.78, 0.14, 0.14), metallic=0.28, roughness=0.38)
    m_tire = make_mat("Tire", (0.10, 0.10, 0.11), metallic=0.05, roughness=0.85)
    m_red = make_mat("RedOptic", (1.0, 0.18, 0.10), emit=(1.0, 0.20, 0.08), emit_str=3.5)

    # Low aggressive dune buggy chassis
    add_box((0.0, 0.0, 0.56), (2.25, 1.05, 0.38), mat=m_iron, bevel=0.04)
    add_box((-0.15, 0.0, 0.88), (1.35, 0.96, 0.42), rot=(0, math.radians(-10), 0), mat=m_rust, bevel=0.05)
    # Crimson raider stripe
    add_box((0.05, -0.54, 0.64), (1.65, 0.06, 0.14), mat=m_crimson, bevel=0.01)
    # Armored unmanned sensor slit facing LEFT
    add_box((-0.82, 0.0, 0.88), (0.14, 0.72, 0.14), mat=m_red, bevel=0.01)
    # Rollcage frame
    add_box((0.15, 0.0, 1.24), (1.05, 0.88, 0.44), mat=m_iron, bevel=0.06)
    # Spiked front bullbar on LEFT (-X)
    add_box((-1.22, 0.0, 0.56), (0.28, 1.12, 0.34), rot=(0, math.radians(22), 0), mat=m_crimson, bevel=0.02)
    # Rear exhaust booster
    add_cyl((1.15, -0.25, 0.88), 0.14, 0.52, rot=(0, math.radians(78), 0), verts=12, mat=m_iron)
    # Roof rapid gun pointing LEFT
    add_box((0.10, 0.0, 1.56), (0.52, 0.36, 0.24), mat=m_iron, bevel=0.02)
    add_cyl((-0.42, 0.0, 1.58), 0.06, 0.78, rot=(0, math.radians(90), 0), verts=10, mat=m_iron)

    # Oversized knobby wheels
    add_wheel(-0.78, 0.44, radius=0.44, width=0.34, y_pair=0.58, m_tire=m_tire, m_hub=m_crimson, m_bolt=m_iron)
    add_wheel(0.76, 0.48, radius=0.48, width=0.38, y_pair=0.60, m_tire=m_tire, m_hub=m_crimson, m_bolt=m_iron)
    render_sprite("enemy_buggy.png")


def build_enemy_rammer():
    """Armored Saw-Blade Rammer Crawler facing LEFT (-X)."""
    clear_scene()
    setup_cel_render(400, 260, ortho_scale=4.0, cam_z=0.88)

    m_iron = make_mat("Iron", (0.20, 0.22, 0.25), metallic=0.72, roughness=0.38)
    m_steel = make_mat("Steel", (0.58, 0.62, 0.66), metallic=0.85, roughness=0.25)
    m_crimson = make_mat("Crimson", (0.82, 0.16, 0.12), metallic=0.30, roughness=0.38)
    m_tire = make_mat("Tread", (0.11, 0.11, 0.12), metallic=0.10, roughness=0.80)
    m_red = make_mat("RedOptic", (1.0, 0.22, 0.08), emit=(1.0, 0.22, 0.08), emit_str=3.5)

    # Heavy crawler treads
    add_treads(-0.85, 1.25, 0.02, 0.68, y_pair=0.58, m_tire=m_tire, m_hub=m_crimson)
    # Wedge armored hull
    add_box((0.20, 0.0, 0.88), (2.20, 1.18, 0.66), mat=m_iron, bevel=0.06)
    add_box((0.45, 0.0, 1.32), (1.35, 1.02, 0.42), mat=m_iron, bevel=0.05)
    add_box((0.25, -0.60, 0.88), (1.75, 0.06, 0.18), mat=m_crimson, bevel=0.01)
    # Glowing red optic visor slit facing LEFT
    add_box((-0.24, 0.0, 1.32), (0.12, 0.78, 0.14), mat=m_red, bevel=0.01)
    # Massive spinning front circular saw-blade mounted on LEFT nose (-X)
    add_box((-1.05, 0.0, 0.68), (0.55, 0.62, 0.24), mat=m_crimson, bevel=0.02)
    add_cyl((-1.38, 0.0, 0.68), 0.56, 0.16, rot=(math.radians(90), 0, 0), verts=16, mat=m_steel)
    add_cyl((-1.38, 0.0, 0.68), 0.22, 0.26, rot=(math.radians(90), 0, 0), verts=12, mat=m_crimson)
    # Saw teeth around rim
    for i in range(10):
        ang = i * (2 * math.pi / 10)
        tx = -1.38 + math.cos(ang) * 0.56
        tz = 0.68 + math.sin(ang) * 0.56
        add_box((tx, 0.0, tz), (0.18, 0.12, 0.14), rot=(0, -ang, 0), mat=m_steel, bevel=0.01)

    render_sprite("enemy_rammer.png")


def build_enemy_artillery():
    """6-Wheel Heavy Artillery Siege Truck facing LEFT (-X)."""
    clear_scene()
    setup_cel_render(440, 290, ortho_scale=4.5, cam_z=1.08)

    m_iron = make_mat("Iron", (0.24, 0.25, 0.28), metallic=0.62, roughness=0.44)
    m_olive = make_mat("DarkOlive", (0.32, 0.30, 0.26), metallic=0.35, roughness=0.52)
    m_crimson = make_mat("Crimson", (0.78, 0.15, 0.14), metallic=0.30, roughness=0.38)
    m_tire = make_mat("Tire", (0.10, 0.10, 0.11), metallic=0.05, roughness=0.82)
    m_red = make_mat("RedOptic", (1.0, 0.22, 0.08), emit=(1.0, 0.22, 0.08), emit_str=3.5)

    # Flatbed chassis
    add_box((0.0, 0.0, 0.62), (3.25, 1.24, 0.42), mat=m_iron, bevel=0.04)
    for wx in (-1.15, 0.12, 1.12):
        add_wheel(wx, 0.44, radius=0.44, width=0.36, y_pair=0.64, m_tire=m_tire, m_hub=m_crimson, m_bolt=m_iron)
    # Front armored cab on LEFT (-X)
    add_box((-1.05, 0.0, 1.25), (1.05, 1.26, 0.92), mat=m_olive, bevel=0.05)
    add_box((-1.58, 0.0, 1.34), (0.10, 0.94, 0.16), mat=m_red, bevel=0.01)
    add_box((0.0, -0.64, 0.72), (2.75, 0.06, 0.14), mat=m_crimson, bevel=0.01)
    # Rear heavy siege mortar breech + elevated barrel pointing forward-left!
    add_box((0.68, 0.0, 1.24), (1.42, 1.12, 0.76), mat=m_iron, bevel=0.05)
    add_cyl((0.18, 0.0, 1.88), 0.20, 1.95, rot=(0, math.radians(-62), 0), verts=16, mat=m_iron)
    add_cyl((-0.68, 0.0, 2.34), 0.26, 0.34, rot=(0, math.radians(-62), 0), verts=16, mat=m_crimson)
    render_sprite("enemy_artillery.png")


def build_enemy_mech():
    """Chunky Bipedal Heavy Mech Walker facing LEFT (-X), 100% industrial machine, single glowing red visor slit."""
    clear_scene()
    setup_cel_render(384, 384, ortho_scale=4.3, cam_z=1.55)

    m_iron = make_mat("Iron", (0.24, 0.26, 0.30), metallic=0.68, roughness=0.38)
    m_armor = make_mat("Armor", (0.38, 0.36, 0.34), metallic=0.48, roughness=0.46)
    m_crimson = make_mat("Crimson", (0.80, 0.16, 0.14), metallic=0.32, roughness=0.38)
    m_red = make_mat("RedOptic", (1.0, 0.18, 0.08), emit=(1.0, 0.18, 0.08), emit_str=4.0)

    # Heavy mechanical feet & reverse-jointed hydraulic legs (mid-stride pose!)
    # Front leg (left)
    add_box((-0.45, -0.42, 0.18), (0.86, 0.42, 0.26), mat=m_iron, bevel=0.03)
    add_box((-0.26, -0.42, 0.68), (0.34, 0.32, 0.88), rot=(0, math.radians(18), 0), mat=m_armor, bevel=0.03)
    add_box((-0.34, -0.42, 1.24), (0.42, 0.36, 0.68), rot=(0, math.radians(-22), 0), mat=m_iron, bevel=0.04)
    # Rear leg (right)
    add_box((0.48, 0.42, 0.18), (0.86, 0.42, 0.26), mat=m_iron, bevel=0.03)
    add_box((0.52, 0.42, 0.68), (0.34, 0.32, 0.88), rot=(0, math.radians(-14), 0), mat=m_armor, bevel=0.03)
    add_box((0.28, 0.42, 1.24), (0.42, 0.36, 0.68), rot=(0, math.radians(18), 0), mat=m_iron, bevel=0.04)

    # Pelvis & Heavy Armored Box Torso
    add_box((0.0, 0.0, 1.56), (1.05, 1.12, 0.42), mat=m_iron, bevel=0.04)
    add_box((-0.05, 0.0, 2.24), (1.58, 1.38, 1.12), mat=m_armor, bevel=0.08)
    # Crimson hazard chest stripe & armor hood
    add_box((-0.10, -0.70, 2.18), (1.18, 0.08, 0.22), mat=m_crimson, bevel=0.01)
    # Single horizontal glowing red sensor visor slit facing LEFT (-X)
    add_box((-0.84, 0.0, 2.38), (0.14, 0.96, 0.18), mat=m_red, bevel=0.01)
    # Twin Shoulder Autocannons pointing LEFT (-X)
    for sy in (-0.84, 0.84):
        add_box((0.05, sy, 2.52), (0.98, 0.42, 0.46), mat=m_crimson, bevel=0.04)
        add_cyl((-0.82, sy, 2.52), 0.10, 1.15, rot=(0, math.radians(90), 0), verts=12, mat=m_iron)
        add_cyl((-1.38, sy, 2.52), 0.13, 0.18, rot=(0, math.radians(90), 0), verts=12, mat=m_crimson)
    # Rear cooling vents
    add_box((0.86, 0.0, 2.30), (0.36, 1.04, 0.82), mat=m_iron, bevel=0.04)
    render_sprite("enemy_mech.png")


if __name__ == "__main__":
    print("=== Iron Convoy Blender 4.5 Cel-Shaded Vehicle Sprite Renderer ===")
    build_flagship_rig(1)
    build_flagship_rig(2)
    build_flagship_rig(3)
    build_enemy_buggy()
    build_enemy_rammer()
    build_enemy_artillery()
    build_enemy_mech()
    print("=== ALL 7 VEHICLE SPRITES RENDERED ===")
