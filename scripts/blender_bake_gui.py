import bpy
import bmesh
import math
import os
from mathutils import Vector

OUT_DIR = r"d:\Convoy Idle\public\assets\gui"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(width, height, samples=20):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'

    # Clean neutral-warm studio world lighting
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.72, 0.74, 0.78, 1.0)
        bg.inputs[1].default_value = 0.75


def setup_camera_and_lights(ortho_scale=2.0):
    scene = bpy.context.scene

    cam_data = bpy.data.cameras.new("OrthoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_obj = bpy.data.objects.new("OrthoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0, 0, 5.0)
    cam_obj.rotation_euler = (0, 0, 0)
    scene.camera = cam_obj

    # Key light (top-left warm sunlight)
    key_data = bpy.data.lights.new("KeyLight", type='AREA')
    key_data.energy = 140
    key_data.color = (1.0, 0.96, 0.90)
    key_data.size = 3.5
    key_obj = bpy.data.objects.new("KeyLight", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.location = (-2.2, 2.4, 3.8)
    key_obj.rotation_euler = (math.radians(-30), math.radians(-26), 0)

    # Rim light (bottom-right cool steel reflection)
    rim_data = bpy.data.lights.new("RimLight", type='AREA')
    rim_data.energy = 65
    rim_data.color = (0.80, 0.90, 1.0)
    rim_data.size = 3.0
    rim_obj = bpy.data.objects.new("RimLight", rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.location = (2.4, -2.2, 2.6)
    rim_obj.rotation_euler = (math.radians(34), math.radians(32), 0)


def make_material(name, color, metallic=0.65, roughness=0.32, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_chamfer_plate(name, sx, sy, sz, chamfer=0.12, bevel_w=0.035, z_offset=0.0, mat=None):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)

    bm = bmesh.new()
    hx, hy, hz = sx / 2.0, sy / 2.0, sz / 2.0
    c = min(chamfer, hx * 0.45, hy * 0.45)

    # Octagonal chamfered profile
    pts_2d = [
        (-hx + c, -hy), (hx - c, -hy),
        (hx, -hy + c), (hx, hy - c),
        (hx - c, hy), (-hx + c, hy),
        (-hx, hy - c), (-hx, -hy + c)
    ]
    bottom = [bm.verts.new((x, y, -hz + z_offset)) for x, y in pts_2d]
    top = [bm.verts.new((x, y, hz + z_offset)) for x, y in pts_2d]

    bm.faces.new(list(reversed(bottom)))
    bm.faces.new(top)
    n = len(pts_2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bottom[i], bottom[j], top[j], top[i]])

    bm.normal_update()
    if bevel_w > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel_w,
            offset_type='OFFSET',
            segments=3,
            profile=0.55,
            affect='EDGES',
            clamp_overlap=True
        )
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_hollow_frame(name, outer_x, outer_y, border, sz, chamfer=0.10, bevel_w=0.02, z_offset=0.0, mat=None):
    """Build a crisp hollow rectangular chamfered bezel using 4 mitered bars (clean alpha hole)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)

    bm = bmesh.new()
    ox, oy = outer_x / 2.0, outer_y / 2.0
    ix, iy = ox - border, oy - border
    hz = sz / 2.0
    c = min(chamfer, border * 0.85)

    outer_pts = [
        (-ox + c, -oy), (ox - c, -oy),
        (ox, -oy + c), (ox, oy - c),
        (ox - c, oy), (-ox + c, oy),
        (-ox, oy - c), (-ox, -oy + c)
    ]
    ic = c * 0.45
    inner_pts = [
        (-ix + ic, -iy), (ix - ic, -iy),
        (ix, -iy + ic), (ix, iy - ic),
        (ix - ic, iy), (-ix + ic, iy),
        (-ix, iy - ic), (-ix, -iy + ic)
    ]

    ob = [bm.verts.new((x, y, -hz + z_offset)) for x, y in outer_pts]
    ot = [bm.verts.new((x, y, hz + z_offset)) for x, y in outer_pts]
    ib = [bm.verts.new((x, y, -hz + z_offset)) for x, y in inner_pts]
    it = [bm.verts.new((x, y, hz + z_offset)) for x, y in inner_pts]

    n = len(outer_pts)
    for i in range(n):
        j = (i + 1) % n
        # top ring
        bm.faces.new([ot[i], ot[j], it[j], it[i]])
        # bottom ring
        bm.faces.new([ib[i], ib[j], ob[j], ob[i]])
        # outer wall
        bm.faces.new([ob[i], ob[j], ot[j], ot[i]])
        # inner wall
        bm.faces.new([it[i], it[j], ib[j], ib[i]])

    bm.normal_update()
    if bevel_w > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel_w,
            offset_type='OFFSET',
            segments=2,
            profile=0.5,
            affect='EDGES',
            clamp_overlap=True
        )
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_rivets(coords, radius=0.036, z=0.085, mat=None):
    for idx, (x, y) in enumerate(coords):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=8, radius=radius, location=(x, y, z))
        r = bpy.context.active_object
        r.scale = (1.0, 1.0, 0.45)
        for p in r.data.polygons:
            p.use_smooth = True
        if mat:
            r.data.materials.append(mat)


def render_to(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"BAKED: {path}")


def bake_panel(filename, size, base_col, frame_col, accent_col, rivet_col, is_card=False):
    clear_scene()
    setup_render(size, size, samples=22)
    setup_camera_and_lights(ortho_scale=2.04)

    m_frame = make_material("Frame", frame_col, metallic=0.72, roughness=0.30)
    m_base = make_material("Base", base_col, metallic=0.18, roughness=0.52)
    m_accent = make_material("Accent", accent_col, metallic=0.45, roughness=0.25, emission=accent_col, emission_strength=0.35)
    m_rivet = make_material("Rivet", rivet_col, metallic=0.88, roughness=0.22)

    chamfer = 0.14 if not is_card else 0.11
    border = 0.13 if not is_card else 0.09

    # Outer steel armor backing
    create_chamfer_plate("BackPlate", 1.94, 1.94, 0.10, chamfer=chamfer, bevel_w=0.03, z_offset=0.0, mat=m_frame)
    # Recessed inner field
    create_chamfer_plate("InnerField", 1.94 - border * 1.4, 1.94 - border * 1.4, 0.08, chamfer=chamfer * 0.65, bevel_w=0.02, z_offset=0.028, mat=m_base)
    # Raised metallic bezel rim
    create_hollow_frame("OuterBezel", 1.94, 1.94, border, 0.075, chamfer=chamfer, bevel_w=0.022, z_offset=0.052, mat=m_frame)
    # Thin accent inlay line along top & bottom edges
    if not is_card:
        create_chamfer_plate("TopAccent", 1.24, 0.035, 0.02, chamfer=0.01, bevel_w=0.005, z_offset=0.092, mat=m_accent)
        create_chamfer_plate("BotAccent", 1.24, 0.035, 0.02, chamfer=0.01, bevel_w=0.005, z_offset=0.092, mat=m_accent)
        # Re-position accents to top/bottom bezel
        bpy.data.objects["TopAccent"].location.y = 0.905
        bpy.data.objects["BotAccent"].location.y = -0.905

    off = 0.86 if not is_card else 0.88
    add_rivets([(-off, -off), (off, -off), (off, off), (-off, off)], radius=0.032 if not is_card else 0.026, z=0.090, mat=m_rivet)
    render_to(filename)


def bake_button(filename, face_col, rim_col, accent_col, pressed=False, disabled=False):
    clear_scene()
    setup_render(256, 96, samples=22)
    setup_camera_and_lights(ortho_scale=2.72)

    m_rim = make_material("Rim", rim_col, metallic=0.78 if not disabled else 0.35, roughness=0.28 if not disabled else 0.58)
    m_face = make_material("Face", face_col, metallic=0.25 if not disabled else 0.15, roughness=0.35 if not disabled else 0.65)
    m_accent = make_material("Accent", accent_col, metallic=0.4, roughness=0.25, emission=accent_col, emission_strength=0.15 if not (pressed or disabled) else 0.0)
    m_rivet = make_material("Rivet", (0.78, 0.82, 0.86), metallic=0.9, roughness=0.2)

    z_shift = -0.035 if pressed else 0.0
    # Outer metallic chassis
    create_chamfer_plate("BtnBase", 2.60, 0.94, 0.12, chamfer=0.12, bevel_w=0.035, z_offset=0.0, mat=m_rim)
    # Raised button cap
    cap_h = 0.065 if pressed else 0.115
    create_chamfer_plate("BtnCap", 2.40, 0.76, cap_h, chamfer=0.09, bevel_w=0.035, z_offset=0.06 + z_shift, mat=m_face)
    # Top specular trim strip
    strip = create_chamfer_plate("TopStrip", 1.80, 0.045, 0.02, chamfer=0.01, bevel_w=0.005, z_offset=0.12 + z_shift, mat=m_accent)
    strip.location.y = 0.31
    # Side rivets
    add_rivets([(-1.12, 0.0), (1.12, 0.0)], radius=0.032, z=0.12 + z_shift, mat=m_rivet)
    render_to(filename)


def bake_bar_frame(filename):
    clear_scene()
    setup_render(256, 48, samples=22)
    setup_camera_and_lights(ortho_scale=2.70)

    m_steel = make_material("Steel", (0.28, 0.33, 0.39), metallic=0.80, roughness=0.28)
    m_trim = make_material("Trim", (0.58, 0.64, 0.70), metallic=0.85, roughness=0.22)

    create_hollow_frame("BarBezel", 2.62, 0.46, 0.075, 0.11, chamfer=0.055, bevel_w=0.018, z_offset=0.0, mat=m_steel)
    # Corner highlight lugs
    for sx in (-1.24, 1.24):
        lug = create_chamfer_plate(f"Lug_{sx}", 0.06, 0.28, 0.13, chamfer=0.015, bevel_w=0.008, z_offset=0.01, mat=m_trim)
        lug.location.x = sx
    render_to(filename)


def bake_tab(filename, active=True):
    clear_scene()
    setup_render(160, 88, samples=20)
    setup_camera_and_lights(ortho_scale=1.95)

    if active:
        m_body = make_material("Body", (0.94, 0.91, 0.85), metallic=0.22, roughness=0.40)
        m_rim = make_material("Rim", (0.34, 0.40, 0.47), metallic=0.75, roughness=0.28)
        m_lip = make_material("Lip", (0.92, 0.48, 0.12), metallic=0.35, roughness=0.22, emission=(0.95, 0.52, 0.14), emission_strength=0.45)
    else:
        m_body = make_material("Body", (0.76, 0.79, 0.83), metallic=0.35, roughness=0.48)
        m_rim = make_material("Rim", (0.48, 0.54, 0.60), metallic=0.65, roughness=0.38)
        m_lip = make_material("Lip", (0.55, 0.60, 0.65), metallic=0.65, roughness=0.38)

    create_chamfer_plate("TabBase", 1.84, 0.96, 0.10, chamfer=0.11, bevel_w=0.028, z_offset=0.0, mat=m_rim)
    create_chamfer_plate("TabFace", 1.68, 0.82, 0.08, chamfer=0.08, bevel_w=0.024, z_offset=0.045, mat=m_body)
    lip = create_chamfer_plate("TopLip", 1.32, 0.07, 0.03, chamfer=0.015, bevel_w=0.006, z_offset=0.095, mat=m_lip)
    lip.location.y = 0.37
    render_to(filename)


def bake_badge(filename):
    clear_scene()
    setup_render(96, 96, samples=22)
    setup_camera_and_lights(ortho_scale=2.04)

    m_ring = make_material("Ring", (0.32, 0.38, 0.45), metallic=0.82, roughness=0.26)
    m_gold = make_material("Gold", (0.92, 0.62, 0.18), metallic=0.82, roughness=0.24)
    create_hollow_frame("BadgeOuter", 1.88, 1.88, 0.24, 0.14, chamfer=0.48, bevel_w=0.03, z_offset=0.0, mat=m_ring)
    create_hollow_frame("BadgeInner", 1.56, 1.56, 0.07, 0.16, chamfer=0.38, bevel_w=0.015, z_offset=0.02, mat=m_gold)
    render_to(filename)


if __name__ == "__main__":
    print("=== Iron Convoy Blender 4.5 Headless GUI Baker ===")
    # 1. Panels & Cards (Light + Dark)
    bake_panel("panel_light.png", 256, (0.93, 0.90, 0.84), (0.62, 0.67, 0.72), (0.91, 0.48, 0.12), (0.78, 0.82, 0.86), is_card=False)
    bake_panel("panel_dark.png", 256, (0.11, 0.15, 0.20), (0.24, 0.30, 0.37), (0.95, 0.56, 0.12), (0.45, 0.52, 0.60), is_card=False)
    bake_panel("card_light.png", 192, (0.97, 0.95, 0.91), (0.72, 0.76, 0.80), (0.91, 0.48, 0.12), (0.65, 0.70, 0.75), is_card=True)
    bake_panel("card_dark.png", 192, (0.15, 0.20, 0.26), (0.28, 0.35, 0.43), (0.95, 0.56, 0.12), (0.45, 0.52, 0.60), is_card=True)

    # 2. Primary Amber Tactical Buttons (Normal / Pressed / Disabled)
    bake_button("btn_primary_normal.png", (0.92, 0.47, 0.11), (0.26, 0.31, 0.36), (1.0, 0.76, 0.36), pressed=False)
    bake_button("btn_primary_pressed.png", (0.74, 0.36, 0.08), (0.20, 0.24, 0.29), (0.85, 0.55, 0.20), pressed=True)
    bake_button("btn_primary_disabled.png", (0.66, 0.70, 0.74), (0.48, 0.52, 0.56), (0.60, 0.64, 0.68), disabled=True)

    # 3. Secondary Brushed-Steel Tactical Buttons
    bake_button("btn_secondary_normal.png", (0.24, 0.34, 0.44), (0.58, 0.64, 0.70), (0.36, 0.78, 0.96), pressed=False)
    bake_button("btn_secondary_pressed.png", (0.17, 0.25, 0.33), (0.45, 0.51, 0.57), (0.25, 0.60, 0.78), pressed=True)

    # 4. Nitro Overdrive High-Energy Buttons
    bake_button("btn_nitro_normal.png", (0.84, 0.20, 0.16), (0.22, 0.24, 0.28), (1.0, 0.68, 0.16), pressed=False)
    bake_button("btn_nitro_pressed.png", (0.64, 0.14, 0.11), (0.18, 0.20, 0.24), (0.85, 0.48, 0.12), pressed=True)

    # 5. Recessed Bar Frame, Tabs & Badge
    bake_bar_frame("bar_frame.png")
    bake_tab("tab_active.png", active=True)
    bake_tab("tab_inactive.png", active=False)
    bake_badge("badge_frame.png")
    print("=== ALL 15 GUI ASSETS BAKED SUCCESSFULLY ===")
