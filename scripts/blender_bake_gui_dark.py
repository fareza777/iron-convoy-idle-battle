import bpy
import os
import sys

sys.path.insert(0, r"d:\Convoy Idle\scripts")
import blender_bake_gui as base

OUT_DIR = r"d:\Convoy Idle\public\assets\gui"


def bake_dark_tab(filename, active=True):
    base.clear_scene()
    base.setup_render(160, 88, samples=22)
    base.setup_camera_and_lights(ortho_scale=1.95)

    if active:
        m_body = base.make_material("Body", (0.16, 0.22, 0.30), metallic=0.45, roughness=0.36)
        m_rim = base.make_material("Rim", (0.34, 0.42, 0.52), metallic=0.80, roughness=0.28)
        m_lip = base.make_material("Lip", (0.98, 0.60, 0.14), metallic=0.30, roughness=0.20, emission=(1.0, 0.62, 0.16), emission_strength=0.65)
    else:
        m_body = base.make_material("Body", (0.10, 0.14, 0.20), metallic=0.42, roughness=0.46)
        m_rim = base.make_material("Rim", (0.22, 0.28, 0.36), metallic=0.72, roughness=0.36)
        m_lip = base.make_material("Lip", (0.28, 0.34, 0.42), metallic=0.65, roughness=0.40)

    base.create_chamfer_plate("TabBase", 1.84, 0.96, 0.10, chamfer=0.11, bevel_w=0.028, z_offset=0.0, mat=m_rim)
    base.create_chamfer_plate("TabFace", 1.68, 0.82, 0.08, chamfer=0.08, bevel_w=0.024, z_offset=0.045, mat=m_body)
    lip = base.create_chamfer_plate("TopLip", 1.32, 0.07, 0.03, chamfer=0.015, bevel_w=0.006, z_offset=0.095, mat=m_lip)
    lip.location.y = 0.37
    base.render_to(filename)


if __name__ == "__main__":
    print("=== Baking Dark Mode Tabs & Disabled Button ===")
    bake_dark_tab("tab_dark_active.png", active=True)
    bake_dark_tab("tab_dark_inactive.png", active=False)
    base.bake_button("btn_dark_disabled.png", (0.22, 0.27, 0.34), (0.14, 0.18, 0.24), (0.30, 0.36, 0.44), disabled=True)
    print("=== DARK GUI ASSETS BAKED ===")
